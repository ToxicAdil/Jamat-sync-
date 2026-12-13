import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { sendNotification, setVapidDetails } from "web-push";
import {
  addMinutesToTime,
  cleanAlAdhanTimeTo12h,
  parseTimeToMinutes,
} from "@/lib/aladhan";
import type { PrayerName } from "@/lib/types";

export const dynamic = "force-dynamic";

const PRAYER_NAMES: PrayerName[] = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

interface PushSubscriberRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  lat: number | null;
  lng: number | null;
  masjid_id: string | null;
  enabled_prayers: Record<string, boolean> | null;
  last_notified_key: string | null;
}

interface AlAdhanCacheEntry {
  timezone: string;
  times: Record<PrayerName, string>;
}

function getLocalClockInTimezone(timeZone: string): {
  dateKey: string;
  minutesSinceMidnight: number;
} {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = fmt.formatToParts(now);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = parseInt(map.hour ?? "0", 10) % 24;
  const minute = parseInt(map.minute ?? "0", 10);
  return {
    dateKey: `${map.year}-${map.month}-${map.day}`,
    minutesSinceMidnight: hour * 60 + minute,
  };
}

async function fetchAlAdhanForCoords(
  lat: number,
  lng: number,
  cache: Map<string, AlAdhanCacheEntry>
): Promise<AlAdhanCacheEntry | null> {
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = cache.get(key);
  if (cached) return cached;

  try {
    const url = `https://api.aladhan.com/v1/timings?latitude=${encodeURIComponent(
      lat
    )}&longitude=${encodeURIComponent(lng)}&method=1&school=1`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: {
        timings?: Record<string, string>;
        meta?: { timezone?: string };
      };
    };
    const t = json.data?.timings;
    if (!t) return null;

    const entry: AlAdhanCacheEntry = {
      timezone: json.data?.meta?.timezone || "Asia/Kolkata",
      times: {
        Fajr: cleanAlAdhanTimeTo12h(t.Fajr ?? "05:18"),
        Dhuhr: cleanAlAdhanTimeTo12h(t.Dhuhr ?? "12:18"),
        Asr: cleanAlAdhanTimeTo12h(t.Asr ?? "16:18"),
        Maghrib: cleanAlAdhanTimeTo12h(t.Maghrib ?? "17:51"),
        Isha: cleanAlAdhanTimeTo12h(t.Isha ?? "19:12"),
      },
    };
    cache.set(key, entry);
    return entry;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (cronSecret) {
    const authHeader = request.headers.get("authorization") ?? "";
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const vapidPublic = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const vapidPrivate = process.env.VAPID_PRIVATE_KEY;
  const vapidSubject =
    process.env.VAPID_SUBJECT || "mailto:admin@jamaahsync.app";

  if (!supabaseUrl || !supabaseKey || !vapidPublic || !vapidPrivate) {
    return NextResponse.json(
      { error: "Missing Supabase or VAPID configuration." },
      { status: 500 }
    );
  }

  setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);

  const supabase = createClient(supabaseUrl, supabaseKey);
  const { data: subscribers, error: subErr } = await supabase
    .from("push_subscriptions")
    .select("*");

  if (subErr || !subscribers) {
    return NextResponse.json(
      { error: "Failed to load push subscriptions." },
      { status: 500 }
    );
  }

  const masjidIds = Array.from(
    new Set(
      (subscribers as PushSubscriberRow[])
        .map((s) => s.masjid_id)
        .filter((id): id is string => Boolean(id))
    )
  );

  const masjidMap = new Map<
    string,
    {
      name: string;
      fajr: string | null;
      dhuhr: string | null;
      asr: string | null;
      maghrib: string | null;
      maghrib_offset: number | null;
      isha: string | null;
    }
  >();

  if (masjidIds.length > 0) {
    const { data: masjidRows } = await supabase
      .from("masjids")
      .select(
        "id, name, masjid_timings(fajr, dhuhr, asr, maghrib, maghrib_offset, isha)"
      )
      .in("id", masjidIds);

    for (const row of masjidRows ?? []) {
      const t = Array.isArray(row.masjid_timings)
        ? row.masjid_timings[0]
        : row.masjid_timings;
      masjidMap.set(row.id, {
        name: row.name,
        fajr: t?.fajr ?? null,
        dhuhr: t?.dhuhr ?? null,
        asr: t?.asr ?? null,
        maghrib: t?.maghrib ?? null,
        maghrib_offset: t?.maghrib_offset ?? 5,
        isha: t?.isha ?? null,
      });
    }
  }

  const aladhanCache = new Map<string, AlAdhanCacheEntry>();
  let sentCount = 0;
  let removedCount = 0;

  for (const sub of subscribers as PushSubscriberRow[]) {
    const lat = typeof sub.lat === "number" ? sub.lat : 23.2599;
    const lng = typeof sub.lng === "number" ? sub.lng : 77.4126;
    const aladhan = await fetchAlAdhanForCoords(lat, lng, aladhanCache);
    if (!aladhan) continue;

    const linked = sub.masjid_id ? masjidMap.get(sub.masjid_id) : undefined;
    const prayerTimes: Record<PrayerName, string> = {
      Fajr: linked?.fajr ?? aladhan.times.Fajr,
      Dhuhr: linked?.dhuhr ?? aladhan.times.Dhuhr,
      Asr: linked?.asr ?? aladhan.times.Asr,
      Maghrib:
        linked?.maghrib ??
        addMinutesToTime(aladhan.times.Maghrib, linked?.maghrib_offset ?? 5),
      Isha: linked?.isha ?? aladhan.times.Isha,
    };

    const { dateKey, minutesSinceMidnight } = getLocalClockInTimezone(
      aladhan.timezone
    );
    const enabled = sub.enabled_prayers ?? {
      Fajr: true,
      Dhuhr: true,
      Asr: true,
      Maghrib: true,
      Isha: true,
    };

    for (const prayer of PRAYER_NAMES) {
      if (enabled[prayer] === false) continue;
      const targetMins = parseTimeToMinutes(prayerTimes[prayer]);
      if (targetMins === null) continue;

      const diff = minutesSinceMidnight - targetMins;
      if (diff < 0 || diff >= 5) continue;

      const notifyKey = `${dateKey}:${prayer}`;
      if (sub.last_notified_key === notifyKey) continue;

      const title = `🕌 ${prayer} Adhan • ${prayerTimes[prayer]}`;
      const body = linked
        ? `Time for ${prayer} at ${linked.name}. Tap to sync with your squad.`
        : `Time for ${prayer} prayer. Tap to open Jama'ah Sync.`;

      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify({ title, body, url: "/" })
        );
        sentCount += 1;
        await supabase
          .from("push_subscriptions")
          .update({
            last_notified_key: notifyKey,
            updated_at: new Date().toISOString(),
          })
          .eq("id", sub.id);
      } catch (err) {
        const statusCode = (err as { statusCode?: number }).statusCode;
        if (statusCode === 404 || statusCode === 410) {
          removedCount += 1;
          await supabase.from("push_subscriptions").delete().eq("id", sub.id);
        }
      }
      break;
    }
  }

  return NextResponse.json({
    ok: true,
    checked: subscribers.length,
    sent: sentCount,
    removedExpired: removedCount,
  });
}

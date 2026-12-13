import { FALLBACK_ADHAN_TIMES } from "@/data/initial-data";
import type {
  DailyAdhanTimes,
  MasjidRecord,
  PrayerName,
  PrayerTimetable,
} from "@/lib/types";

interface AlAdhanDayEntry {
  timings: {
    Fajr: string;
    Sunrise: string;
    Dhuhr: string;
    Asr: string;
    Maghrib: string;
    Isha: string;
  };
  date: {
    readable: string;
    gregorian: {
      day: string;
      month: { number: number; en: string };
      year: string;
      weekday: { en: string };
    };
    hijri: {
      day: string;
      month: { en: string };
      year: string;
    };
  };
}

export function cleanAlAdhanTimeTo12h(raw: string): string {
  const match = raw.match(/(\d{1,2}):(\d{2})/);
  if (!match) return raw;
  const hour24 = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${period}`;
}

export function parseTimeToMinutes(timeStr: string): number | null {
  const trimmed = timeStr.trim().toUpperCase();
  const ampmMatch = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (ampmMatch) {
    let hour = parseInt(ampmMatch[1], 10);
    const minute = parseInt(ampmMatch[2], 10);
    const period = ampmMatch[3];
    if (hour < 1 || hour > 12 || minute < 0 || minute > 59) return null;
    if (period === "AM" && hour === 12) hour = 0;
    if (period === "PM" && hour !== 12) hour += 12;
    return hour * 60 + minute;
  }

  const h24Match = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (h24Match) {
    const hour = parseInt(h24Match[1], 10);
    const minute = parseInt(h24Match[2], 10);
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
    return hour * 60 + minute;
  }
  return null;
}

export function formatMinutesTo12h(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const hour24 = Math.floor(normalized / 60);
  const minute = normalized % 60;
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${period}`;
}

export function addMinutesToTime(timeStr: string, offsetMinutes: number): string {
  const mins = parseTimeToMinutes(timeStr);
  if (mins === null) return timeStr;
  return formatMinutesTo12h(mins + offsetMinutes);
}

export function getMaghribJamaahTime(adhanTimes: DailyAdhanTimes, offsetMinutes: number): string {
  return addMinutesToTime(adhanTimes.maghrib, offsetMinutes);
}

export function resolveMaghribJamaahTime(
  adhanTimes: DailyAdhanTimes,
  timetable?: Pick<PrayerTimetable, "maghrib" | "maghribOffset"> | null
): string {
  const exact = timetable?.maghrib?.trim();
  if (exact) {
    const mins = parseTimeToMinutes(exact);
    if (mins !== null) return formatMinutesTo12h(mins);
  }
  return getMaghribJamaahTime(adhanTimes, timetable?.maghribOffset ?? 5);
}

function mapAlAdhanEntry(entry: AlAdhanDayEntry): DailyAdhanTimes {
  const g = entry.date.gregorian;
  const h = entry.date.hijri;
  const shortMonth = g.month.en.slice(0, 3);
  return {
    dateReadable: `${g.weekday.en}, ${shortMonth} ${parseInt(g.day, 10)}`,
    hijriDate: `${parseInt(h.day, 10)} ${h.month.en} ${h.year}`,
    fajr: cleanAlAdhanTimeTo12h(entry.timings.Fajr),
    sunrise: cleanAlAdhanTimeTo12h(entry.timings.Sunrise),
    dhuhr: cleanAlAdhanTimeTo12h(entry.timings.Dhuhr),
    asr: cleanAlAdhanTimeTo12h(entry.timings.Asr),
    maghrib: cleanAlAdhanTimeTo12h(entry.timings.Maghrib),
    isha: cleanAlAdhanTimeTo12h(entry.timings.Isha),
  };
}

export function getCachedMonthlyAdhan(
  city = "Bhopal",
  country = "India",
  method = 1
): { today: DailyAdhanTimes; source: "cache" | "fallback" } {
  if (typeof window === "undefined") {
    return { today: FALLBACK_ADHAN_TIMES, source: "fallback" };
  }

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const dayIndex = now.getDate() - 1;
  const key = `jamaah_sync_aladhan_${city}_${country}_${method}_${year}-${String(month).padStart(2, "0")}`;

  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as AlAdhanDayEntry[];
      const entry = parsed[dayIndex] ?? parsed[0];
      if (entry?.timings) {
        return { today: mapAlAdhanEntry(entry), source: "cache" };
      }
    }
  } catch {
    // ignore storage errors
  }

  return { today: FALLBACK_ADHAN_TIMES, source: "fallback" };
}

export async function fetchAndCacheMonthlyAdhan(
  city = "Bhopal",
  country = "India",
  method = 1
): Promise<{ today: DailyAdhanTimes; source: "network" | "cache" | "fallback" }> {
  const cached = getCachedMonthlyAdhan(city, country, method);
  if (cached.source === "cache") {
    return cached;
  }

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const dayIndex = now.getDate() - 1;
  const key = `jamaah_sync_aladhan_${city}_${country}_${method}_${year}-${String(month).padStart(2, "0")}`;

  try {
    const url = `https://api.aladhan.com/v1/calendarByCity/${year}/${month}?city=${encodeURIComponent(
      city
    )}&country=${encodeURIComponent(country)}&method=${method}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("AlAdhan response not ok");
    const json = (await res.json()) as { data?: AlAdhanDayEntry[] };
    if (Array.isArray(json.data) && json.data.length > 0) {
      try {
        window.localStorage.setItem(key, JSON.stringify(json.data));
      } catch {
        // ignore quota errors
      }
      const entry = json.data[dayIndex] ?? json.data[0];
      return { today: mapAlAdhanEntry(entry), source: "network" };
    }
  } catch {
    // Offline fallback
  }

  return { today: FALLBACK_ADHAN_TIMES, source: "fallback" };
}

export function getNextJamaahTarget(
  masjid: MasjidRecord | undefined,
  adhan: DailyAdhanTimes,
  fallbackTimetable?: PrayerTimetable
): {
  prayer: PrayerName;
  adhanTime: string;
  jamaahTime: string;
  secondsRemaining: number;
} {
  const effectiveTable = masjid?.timetable ?? fallbackTimetable;
  const schedule: Array<{ prayer: PrayerName; adhanTime: string; jamaahTime: string }> = [
    {
      prayer: "Fajr",
      adhanTime: adhan.fajr,
      jamaahTime: effectiveTable?.fajr ?? addMinutesToTime(adhan.fajr, 20),
    },
    {
      prayer: "Dhuhr",
      adhanTime: adhan.dhuhr,
      jamaahTime: effectiveTable?.dhuhr ?? addMinutesToTime(adhan.dhuhr, 15),
    },
    {
      prayer: "Asr",
      adhanTime: adhan.asr,
      jamaahTime: effectiveTable?.asr ?? addMinutesToTime(adhan.asr, 15),
    },
    {
      prayer: "Maghrib",
      adhanTime: adhan.maghrib,
      jamaahTime: resolveMaghribJamaahTime(adhan, effectiveTable),
    },
    {
      prayer: "Isha",
      adhanTime: adhan.isha,
      jamaahTime: effectiveTable?.isha ?? addMinutesToTime(adhan.isha, 15),
    },
  ];

  const now = new Date();
  const nowSeconds = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();

  for (const item of schedule) {
    const targetMins = parseTimeToMinutes(item.jamaahTime);
    if (targetMins !== null) {
      const targetSeconds = targetMins * 60;
      if (targetSeconds > nowSeconds) {
        return {
          ...item,
          secondsRemaining: targetSeconds - nowSeconds,
        };
      }
    }
  }

  // Wrap to tomorrow's Fajr
  const fajrMins = parseTimeToMinutes(schedule[0].jamaahTime) ?? 5 * 60 + 45;
  const secondsUntilMidnight = 24 * 3600 - nowSeconds;
  return {
    ...schedule[0],
    secondsRemaining: secondsUntilMidnight + fajrMins * 60,
  };
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(
    secs
  ).padStart(2, "0")}`;
}

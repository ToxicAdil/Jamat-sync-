import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      subscription?: {
        endpoint?: string;
        keys?: { p256dh?: string; auth?: string };
      };
      userCode?: string;
      lat?: number;
      lng?: number;
      masjidId?: string | null;
      enabledPrayers?: Record<string, boolean>;
    };

    const endpoint = body.subscription?.endpoint?.trim();
    const p256dh = body.subscription?.keys?.p256dh?.trim();
    const auth = body.subscription?.keys?.auth?.trim();

    if (!endpoint || !p256dh || !auth) {
      return NextResponse.json(
        { error: "Invalid Web Push subscription payload." },
        { status: 400 }
      );
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anonKey) {
      return NextResponse.json(
        { error: "Supabase environment variables not configured." },
        { status: 500 }
      );
    }

    const supabase = createClient(url, anonKey);
    const validMasjidId =
      body.masjidId && UUID_RE.test(body.masjidId) ? body.masjidId : null;

    const { error } = await supabase.from("push_subscriptions").upsert(
      {
        user_code: body.userCode?.trim() || null,
        endpoint,
        p256dh,
        auth,
        lat: typeof body.lat === "number" && Number.isFinite(body.lat) ? body.lat : null,
        lng: typeof body.lng === "number" && Number.isFinite(body.lng) ? body.lng : null,
        masjid_id: validMasjidId,
        enabled_prayers: body.enabledPrayers ?? {
          Fajr: true,
          Dhuhr: true,
          Asr: true,
          Maghrib: true,
          Isha: true,
        },
        updated_at: new Date().toISOString(),
      },
      { onConflict: "endpoint" }
    );

    if (error) {
      return NextResponse.json(
        { error: "Failed to save push subscription." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Malformed push subscription request." },
      { status: 400 }
    );
  }
}

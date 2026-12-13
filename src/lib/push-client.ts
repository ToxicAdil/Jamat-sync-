import type { PrayerName } from "@/lib/types";

export type EnabledPrayersMap = Record<PrayerName, boolean>;

export const DEFAULT_ENABLED_PRAYERS: EnabledPrayersMap = {
  Fajr: true,
  Dhuhr: true,
  Asr: true,
  Maghrib: true,
  Isha: true,
};

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export interface PushSubscribeParams {
  userCode?: string;
  lat?: number;
  lng?: number;
  masjidId?: string | null;
  enabledPrayers: EnabledPrayersMap;
}

export async function subscribeBrowserToSalahPush(
  params: PushSubscribeParams
): Promise<{ status: "subscribed" | "denied" | "unsupported" | "error" }> {
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("Notification" in window)
  ) {
    return { status: "unsupported" };
  }

  const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  if (!vapidKey) {
    return { status: "unsupported" };
  }

  try {
    let permission = Notification.permission;
    if (permission === "default") {
      permission = await Notification.requestPermission();
    }
    if (permission !== "granted") {
      return { status: "denied" };
    }

    const registration = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;

    if (!registration.pushManager) {
      return { status: "unsupported" };
    }

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });
    }

    const res = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        userCode: params.userCode,
        lat: params.lat,
        lng: params.lng,
        masjidId: params.masjidId,
        enabledPrayers: params.enabledPrayers,
      }),
    });

    if (!res.ok) return { status: "error" };
    return { status: "subscribed" };
  } catch {
    return { status: "error" };
  }
}

export async function syncPushPreferencesIfSubscribed(
  params: PushSubscribeParams
): Promise<void> {
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("Notification" in window) ||
    Notification.permission !== "granted"
  ) {
    return;
  }

  try {
    const registration = await navigator.serviceWorker.getRegistration("/sw.js");
    const subscription = await registration?.pushManager?.getSubscription();
    if (!subscription) return;

    await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        userCode: params.userCode,
        lat: params.lat,
        lng: params.lng,
        masjidId: params.masjidId,
        enabledPrayers: params.enabledPrayers,
      }),
    });
  } catch {
    // Offline-safe
  }
}

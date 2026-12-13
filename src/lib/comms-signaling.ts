import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase";
import { startGroupRingtone, stopGroupRingtone } from "@/lib/commsAudio";

export interface CommsTarget {
  type: "group" | "dm";
  channelId: string;
  title: string;
  subtitle?: string;
  peerCode?: string;
}

export interface CommsMessageRecord {
  id: string;
  channel_id: string;
  sender_code: string;
  sender_name: string;
  body: string;
  created_at: string;
}

export interface IncomingCallEvent {
  channelId: string;
  callerCode: string;
  callerName: string;
  targetType: "group" | "dm";
  targetTitle: string;
  timestamp: string;
}

export function buildGroupCommsChannelId(groupId: string): string {
  return `group:${groupId}`;
}

export function buildDmCommsChannelId(codeA: string, codeB: string): string {
  const sorted = [codeA.trim().toUpperCase(), codeB.trim().toUpperCase()].sort();
  return `dm:${sorted[0]}_${sorted[1]}`;
}

export async function sendRingSignalToChannel(
  ringChannelName: string,
  event: string,
  payload: Record<string, unknown>
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  const tempChannel = supabase.channel(ringChannelName);
  await new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    const timer = window.setTimeout(() => {
      void supabase.removeChannel(tempChannel);
      done();
    }, 3000);

    tempChannel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        window.clearTimeout(timer);
        await tempChannel.send({ type: "broadcast", event, payload });
        void supabase.removeChannel(tempChannel);
        done();
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        window.clearTimeout(timer);
        void supabase.removeChannel(tempChannel);
        done();
      }
    });
  });
}

/**
 * Listens globally for incoming group or 1-to-1 calls so the user receives
 * an incoming call banner and gentle ringtone anywhere in the app.
 */
export function subscribeIncomingCalls(params: {
  groupId?: string | null;
  groupName?: string;
  userCode?: string | null;
  onIncomingCall: (call: IncomingCallEvent) => void;
  onCallEnded: (channelId: string) => void;
}): () => void {
  const supabase = getSupabaseClient();
  if (!supabase) return () => {};

  const channels: RealtimeChannel[] = [];
  const cleanUserCode = params.userCode?.trim().toUpperCase();

  const attachListeners = (ch: RealtimeChannel) => {
    ch.on("broadcast", { event: "call-ringing" }, ({ payload }) => {
      const evt = payload as IncomingCallEvent | undefined;
      if (!evt?.channelId || !evt?.callerCode) return;
      if (cleanUserCode && evt.callerCode.toUpperCase() === cleanUserCode) {
        return;
      }
      startGroupRingtone();
      params.onIncomingCall(evt);
    }).on("broadcast", { event: "call-ended" }, ({ payload }) => {
      const data = payload as { channelId?: string } | undefined;
      stopGroupRingtone();
      if (data?.channelId) {
        params.onCallEnded(data.channelId);
      }
    });
  };

  if (params.groupId) {
    const groupChannel = supabase.channel(
      `ring:${buildGroupCommsChannelId(params.groupId)}`,
      { config: { broadcast: { self: false } } }
    );
    attachListeners(groupChannel);
    groupChannel.subscribe();
    channels.push(groupChannel);
  }

  if (cleanUserCode) {
    const userChannel = supabase.channel(`ring:user:${cleanUserCode}`, {
      config: { broadcast: { self: false } },
    });
    attachListeners(userChannel);
    userChannel.subscribe();
    channels.push(userChannel);
  }

  return () => {
    stopGroupRingtone();
    for (const ch of channels) {
      void supabase.removeChannel(ch);
    }
  };
}

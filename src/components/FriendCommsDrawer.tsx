"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { AppIcon } from "@/components/AppIcon";
import {
  sendRingSignalToChannel,
  type CommsMessageRecord,
  type CommsTarget,
  type IncomingCallEvent,
} from "@/lib/comms-signaling";
import {
  isCommsMuted,
  playMessageChime,
  setCommsMuted,
  stopGroupRingtone,
  unlockCommsAudio,
} from "@/lib/commsAudio";
import { getSupabaseClient } from "@/lib/supabase";

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

interface FriendCommsDrawerProps {
  target: CommsTarget;
  initialTab: "chat" | "call";
  currentUserCode: string;
  currentUserName: string;
  autoAcceptCall?: IncomingCallEvent | null;
  onClose: () => void;
}

type CallState = "idle" | "ringing" | "connected" | "error";

interface RemotePeerAudio {
  peerCode: string;
  peerName: string;
  stream: MediaStream;
}

function RemoteAudioPlayer({ stream }: { stream: MediaStream }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.srcObject = stream;
    }
  }, [stream]);
  return <audio ref={audioRef} autoPlay playsInline className="hidden" />;
}

export function FriendCommsDrawer({
  target,
  initialTab,
  currentUserCode,
  currentUserName,
  autoAcceptCall = null,
  onClose,
}: FriendCommsDrawerProps) {
  const [tab, setTab] = useState<"chat" | "call">(initialTab);
  const [soundsMuted, setSoundsMuted] = useState<boolean>(() => isCommsMuted());

  // Chat state
  const [messages, setMessages] = useState<CommsMessageRecord[]>([]);
  const [isLoadingChat, setIsLoadingChat] = useState(true);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  // Voice call state
  const [callState, setCallState] = useState<CallState>("idle");
  const [callStatusText, setCallStatusText] = useState<string>("Ready for voice call");
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [remotePeers, setRemotePeers] = useState<RemotePeerAudio[]>([]);

  const ringChannelRef = useRef<RealtimeChannel | null>(null);
  const ringReadyRef = useRef<Promise<void> | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const peerNamesRef = useRef<Map<string, string>>(new Map());
  const inCallRef = useRef<boolean>(false);
  const autoTriggeredRef = useRef<boolean>(false);

  const normalizedMyCode = currentUserCode.trim().toUpperCase();

  const handleToggleSoundsMute = () => {
    const next = !soundsMuted;
    setCommsMuted(next);
    setSoundsMuted(next);
  };

  // Load latest 50 comms_messages & subscribe to Realtime INSERTs
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setIsLoadingChat(false);
      return;
    }

    let active = true;
    setIsLoadingChat(true);

    void supabase
      .from("comms_messages")
      .select("id, channel_id, sender_code, sender_name, body, created_at")
      .eq("channel_id", target.channelId)
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data }) => {
        if (!active) return;
        const rows = ((data ?? []) as CommsMessageRecord[]).reverse();
        setMessages(rows);
        setIsLoadingChat(false);
      });

    const chatChannel = supabase
      .channel(`comms-chat:${target.channelId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "comms_messages",
          filter: `channel_id=eq.${target.channelId}`,
        },
        (payload) => {
          const row = payload.new as CommsMessageRecord | undefined;
          if (!row?.id || !row?.body) return;

          setMessages((prev) => {
            if (prev.some((m) => m.id === row.id)) return prev;
            const next = [...prev, row].slice(-50);
            return next;
          });

          if (
            row.sender_code?.trim().toUpperCase() !== normalizedMyCode
          ) {
            playMessageChime();
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(chatChannel);
    };
  }, [target.channelId, normalizedMyCode]);

  useEffect(() => {
    if (chatScrollRef.current && tab === "chat") {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages.length, tab]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body || isSending) return;
    unlockCommsAudio();

    const newId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `msg-${Date.now()}`;

    const optimistic: CommsMessageRecord = {
      id: newId,
      channel_id: target.channelId,
      sender_code: normalizedMyCode || "DEVICE",
      sender_name: currentUserName || "Member",
      body,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimistic].slice(-50));
    setDraft("");

    const supabase = getSupabaseClient();
    if (!supabase) return;

    setIsSending(true);
    await supabase.from("comms_messages").insert({
      id: newId,
      channel_id: target.channelId,
      sender_code: optimistic.sender_code,
      sender_name: optimistic.sender_name,
      body,
    });
    setIsSending(false);
  };

  // Call duration timer
  useEffect(() => {
    if (callState !== "connected") {
      setCallSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setCallSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [callState]);

  const closeAllPeers = useCallback((broadcastEnd: boolean) => {
    inCallRef.current = false;
    stopGroupRingtone();

    for (const pc of peersRef.current.values()) {
      try {
        pc.close();
      } catch {
        // ignore
      }
    }
    peersRef.current.clear();
    pendingIceRef.current.clear();

    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }

    setRemotePeers([]);
    setIsMicMuted(false);

    if (broadcastEnd && ringChannelRef.current) {
      void ringChannelRef.current.send({
        type: "broadcast",
        event: "call-ended",
        payload: {
          channelId: target.channelId,
          senderCode: normalizedMyCode,
        },
      });
      if (target.type === "dm" && target.peerCode) {
        void sendRingSignalToChannel(
          `ring:user:${target.peerCode.toUpperCase()}`,
          "call-ended",
          { channelId: target.channelId, senderCode: normalizedMyCode }
        );
      }
    }
  }, [normalizedMyCode, target.channelId, target.peerCode, target.type]);

  const getOrCreatePeerConnection = useCallback(
    (remoteCode: string, remoteName: string): RTCPeerConnection => {
      const existing = peersRef.current.get(remoteCode);
      if (existing) return existing;

      peerNamesRef.current.set(remoteCode, remoteName);
      const pc = new RTCPeerConnection(RTC_CONFIG);

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      pc.onicecandidate = (evt) => {
        if (!evt.candidate || !ringChannelRef.current) return;
        void ringChannelRef.current.send({
          type: "broadcast",
          event: "webrtc-ice",
          payload: {
            channelId: target.channelId,
            fromCode: normalizedMyCode,
            toCode: remoteCode,
            candidate: evt.candidate.toJSON(),
          },
        });
      };

      pc.ontrack = (evt) => {
        const stream = evt.streams?.[0];
        if (!stream) return;
        setCallState("connected");
        setCallStatusText("Connected");
        setRemotePeers((prev) => {
          if (prev.some((p) => p.peerCode === remoteCode)) {
            return prev.map((p) =>
              p.peerCode === remoteCode ? { ...p, stream } : p
            );
          }
          return [
            ...prev,
            {
              peerCode: remoteCode,
              peerName: peerNamesRef.current.get(remoteCode) || remoteCode,
              stream,
            },
          ];
        });
      };

      pc.onconnectionstatechange = () => {
        if (
          pc.connectionState === "failed" ||
          pc.connectionState === "closed" ||
          pc.connectionState === "disconnected"
        ) {
          peersRef.current.delete(remoteCode);
          setRemotePeers((prev) => prev.filter((p) => p.peerCode !== remoteCode));
        }
      };

      peersRef.current.set(remoteCode, pc);
      return pc;
    },
    [normalizedMyCode, target.channelId]
  );

  const flushPendingIce = useCallback(async (remoteCode: string, pc: RTCPeerConnection) => {
    const queued = pendingIceRef.current.get(remoteCode) ?? [];
    pendingIceRef.current.delete(remoteCode);
    for (const cand of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // ignore stale ICE
      }
    }
  }, []);

  const initiateOfferToPeer = useCallback(
    async (remoteCode: string, remoteName: string) => {
      if (!ringChannelRef.current) return;
      const pc = getOrCreatePeerConnection(remoteCode, remoteName);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await ringChannelRef.current.send({
        type: "broadcast",
        event: "webrtc-offer",
        payload: {
          channelId: target.channelId,
          fromCode: normalizedMyCode,
          fromName: currentUserName,
          toCode: remoteCode,
          sdp: offer,
        },
      });
    },
    [currentUserName, getOrCreatePeerConnection, normalizedMyCode, target.channelId]
  );

  // Subscribe to WebRTC signaling channel ring:<channelId>
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const ringChannel = supabase.channel(`ring:${target.channelId}`, {
      config: { broadcast: { self: false } },
    });

    ringChannel
      .on("broadcast", { event: "call-accepted" }, async ({ payload }) => {
        const data = payload as {
          peerCode?: string;
          peerName?: string;
          isAck?: boolean;
        };
        const remoteCode = data.peerCode?.trim().toUpperCase();
        if (!remoteCode || remoteCode === normalizedMyCode || !inCallRef.current) {
          return;
        }
        const remoteName = data.peerName || remoteCode;
        peerNamesRef.current.set(remoteCode, remoteName);

        if (normalizedMyCode < remoteCode) {
          await initiateOfferToPeer(remoteCode, remoteName);
        } else if (!data.isAck) {
          await ringChannel.send({
            type: "broadcast",
            event: "call-accepted",
            payload: {
              channelId: target.channelId,
              peerCode: normalizedMyCode,
              peerName: currentUserName,
              isAck: true,
            },
          });
        }
      })
      .on("broadcast", { event: "webrtc-offer" }, async ({ payload }) => {
        const data = payload as {
          fromCode?: string;
          fromName?: string;
          toCode?: string;
          sdp?: RTCSessionDescriptionInit;
        };
        if (
          !inCallRef.current ||
          data.toCode?.trim().toUpperCase() !== normalizedMyCode ||
          !data.fromCode ||
          !data.sdp
        ) {
          return;
        }
        const remoteCode = data.fromCode.trim().toUpperCase();
        const pc = getOrCreatePeerConnection(
          remoteCode,
          data.fromName || remoteCode
        );
        await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
        await flushPendingIce(remoteCode, pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await ringChannel.send({
          type: "broadcast",
          event: "webrtc-answer",
          payload: {
            channelId: target.channelId,
            fromCode: normalizedMyCode,
            toCode: remoteCode,
            sdp: answer,
          },
        });
      })
      .on("broadcast", { event: "webrtc-answer" }, async ({ payload }) => {
        const data = payload as {
          fromCode?: string;
          toCode?: string;
          sdp?: RTCSessionDescriptionInit;
        };
        if (
          data.toCode?.trim().toUpperCase() !== normalizedMyCode ||
          !data.fromCode ||
          !data.sdp
        ) {
          return;
        }
        const remoteCode = data.fromCode.trim().toUpperCase();
        const pc = peersRef.current.get(remoteCode);
        if (!pc) return;
        await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
        await flushPendingIce(remoteCode, pc);
      })
      .on("broadcast", { event: "webrtc-ice" }, async ({ payload }) => {
        const data = payload as {
          fromCode?: string;
          toCode?: string;
          candidate?: RTCIceCandidateInit;
        };
        if (
          data.toCode?.trim().toUpperCase() !== normalizedMyCode ||
          !data.fromCode ||
          !data.candidate
        ) {
          return;
        }
        const remoteCode = data.fromCode.trim().toUpperCase();
        const pc = peersRef.current.get(remoteCode);
        if (!pc || !pc.remoteDescription) {
          const list = pendingIceRef.current.get(remoteCode) ?? [];
          pendingIceRef.current.set(remoteCode, [...list, data.candidate]);
          return;
        }
        try {
          await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
        } catch {
          // ignore
        }
      })
      .on("broadcast", { event: "call-ended" }, ({ payload }) => {
        const data = payload as { senderCode?: string } | undefined;
        if (data?.senderCode?.toUpperCase() === normalizedMyCode) return;
        stopGroupRingtone();
        if (peersRef.current.size <= 1) {
          closeAllPeers(false);
          setCallState("idle");
          setCallStatusText("Call ended");
        }
      });

    ringChannelRef.current = ringChannel;
    ringReadyRef.current = new Promise<void>((resolve) => {
      const guard = window.setTimeout(resolve, 2500);
      ringChannel.subscribe((status) => {
        if (
          status === "SUBSCRIBED" ||
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT"
        ) {
          window.clearTimeout(guard);
          resolve();
        }
      });
    });

    return () => {
      closeAllPeers(inCallRef.current);
      ringChannelRef.current = null;
      ringReadyRef.current = null;
      void supabase.removeChannel(ringChannel);
    };
  }, [
    closeAllPeers,
    currentUserName,
    flushPendingIce,
    getOrCreatePeerConnection,
    initiateOfferToPeer,
    normalizedMyCode,
    target.channelId,
  ]);

  const acquireMicrophone = async (): Promise<boolean> => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setCallState("error");
      setCallStatusText("Voice calls require microphone support over HTTPS or localhost.");
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localStreamRef.current = stream;
      return true;
    } catch {
      setCallState("error");
      setCallStatusText("Microphone permission blocked. Allow mic access to talk.");
      return false;
    }
  };

  const handleStartCall = useCallback(async () => {
    unlockCommsAudio();
    stopGroupRingtone();
    setTab("call");
    setCallState("ringing");
    setCallStatusText(
      target.type === "group" ? "Ringing squad members..." : `Ringing ${target.title}...`
    );

    const micOk = await acquireMicrophone();
    if (!micOk) return;

    if (ringReadyRef.current) {
      await ringReadyRef.current;
    }

    inCallRef.current = true;
    const callPayload: IncomingCallEvent = {
      channelId: target.channelId,
      callerCode: normalizedMyCode,
      callerName: currentUserName,
      targetType: target.type,
      targetTitle: target.title,
      timestamp: new Date().toISOString(),
    };

    if (ringChannelRef.current) {
      await ringChannelRef.current.send({
        type: "broadcast",
        event: "call-ringing",
        payload: callPayload,
      });
    }
    if (target.type === "dm" && target.peerCode) {
      await sendRingSignalToChannel(
        `ring:user:${target.peerCode.toUpperCase()}`,
        "call-ringing",
        callPayload as unknown as Record<string, unknown>
      );
    }
  }, [currentUserName, normalizedMyCode, target]);

  const handleAcceptCall = useCallback(async () => {
    unlockCommsAudio();
    stopGroupRingtone();
    setTab("call");
    setCallState("ringing");
    setCallStatusText("Connecting voice...");

    const micOk = await acquireMicrophone();
    if (!micOk) return;

    if (ringReadyRef.current) {
      await ringReadyRef.current;
    }

    inCallRef.current = true;
    if (ringChannelRef.current) {
      await ringChannelRef.current.send({
        type: "broadcast",
        event: "call-accepted",
        payload: {
          channelId: target.channelId,
          peerCode: normalizedMyCode,
          peerName: currentUserName,
        },
      });
    }
  }, [currentUserName, normalizedMyCode, target.channelId]);

  useEffect(() => {
    if (autoTriggeredRef.current) return;
    if (autoAcceptCall) {
      autoTriggeredRef.current = true;
      void handleAcceptCall();
    } else if (initialTab === "call") {
      autoTriggeredRef.current = true;
      void handleStartCall();
    }
  }, [autoAcceptCall, handleAcceptCall, handleStartCall, initialTab]);

  const handleToggleMic = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextMuted = !isMicMuted;
    for (const track of stream.getAudioTracks()) {
      track.enabled = !nextMuted;
    }
    setIsMicMuted(nextMuted);
  };

  const handleEndCall = () => {
    closeAllPeers(true);
    setCallState("idle");
    setCallStatusText("Call ended");
  };

  const formattedDuration = `${String(Math.floor(callSeconds / 60)).padStart(
    2,
    "0"
  )}:${String(callSeconds % 60).padStart(2, "0")}`;

  return (
    <div
      className="fixed inset-0 z-50 max-w-[390px] mx-auto flex flex-col justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="comms-drawer-title"
    >
      <div
        className="absolute inset-0 bg-surface/80 backdrop-blur-xs"
        onClick={() => {
          closeAllPeers(inCallRef.current);
          onClose();
        }}
        aria-hidden="true"
      />

      <section className="relative z-10 w-full rounded-t-xl bg-surface-container border-t border-x border-outline flex flex-col max-h-[86vh] min-h-[62vh]">
        {/* Header */}
        <div className="pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1 rounded-full bg-outline-variant" aria-hidden="true" />
        </div>

        <header className="px-page-margin py-2.5 border-b border-outline flex items-center justify-between gap-gutter-sm shrink-0">
          <div className="min-w-0">
            <h1
              id="comms-drawer-title"
              className="font-headline text-title-lg text-on-surface truncate"
            >
              {target.title}
            </h1>
            <p className="font-body text-body-sm text-on-surface-muted truncate">
              {target.subtitle ??
                (target.type === "group" ? "Squad chat & voice call" : "Direct friend channel")}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleSoundsMute}
              aria-label={soundsMuted ? "Unmute notification sounds" : "Mute notification sounds"}
              title={soundsMuted ? "Notification sounds muted" : "Notification sounds ON"}
              className={`inline-flex items-center justify-center w-9 h-9 rounded-full border transition-colors ${
                soundsMuted
                  ? "bg-surface-container-low border-outline text-on-surface-muted"
                  : "bg-primary-container/50 border-primary/40 text-on-primary-container"
              }`}
            >
              <AppIcon name={soundsMuted ? "volume_off" : "volume_up"} className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                closeAllPeers(inCallRef.current);
                onClose();
              }}
              aria-label="Close chat and call drawer"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-container-low border border-outline text-on-surface-muted hover:text-on-surface"
            >
              <AppIcon name="close" className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Segmented Tab Switcher */}
        <div className="px-page-margin pt-3 shrink-0">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-surface-container-low border border-outline">
            <button
              type="button"
              onClick={() => setTab("chat")}
              className={`min-h-[38px] rounded-md font-label text-label-md flex items-center justify-center gap-1.5 transition-colors ${
                tab === "chat"
                  ? "bg-secondary text-on-secondary"
                  : "text-on-surface-muted hover:text-on-surface"
              }`}
            >
              <AppIcon name="chat_bubble_outline" className="w-4 h-4" />
              <span>Chat</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("call")}
              className={`min-h-[38px] rounded-md font-label text-label-md flex items-center justify-center gap-1.5 transition-colors ${
                tab === "call"
                  ? "bg-secondary text-on-secondary"
                  : "text-on-surface-muted hover:text-on-surface"
              }`}
            >
              <AppIcon name="phone" className="w-4 h-4" />
              <span>Voice Call</span>
            </button>
          </div>
        </div>

        {/* Hidden Remote Audio Players */}
        {remotePeers.map((peer) => (
          <RemoteAudioPlayer key={peer.peerCode} stream={peer.stream} />
        ))}

        {/* Body */}
        {tab === "chat" ? (
          <>
            <div
              ref={chatScrollRef}
              className="flex-1 overflow-y-auto px-page-margin py-3 flex flex-col gap-gutter-sm"
            >
              {isLoadingChat ? (
                <p className="font-body text-body-sm text-on-surface-muted text-center py-6">
                  Loading messages...
                </p>
              ) : messages.length === 0 ? (
                <div className="rounded-lg bg-surface-container-low border border-outline p-5 text-center my-auto">
                  <p className="font-title text-title-md text-on-surface">
                    No messages yet
                  </p>
                  <p className="font-body text-body-sm text-on-surface-muted mt-1">
                    Say Assalamu Alaikum to coordinate Jama&apos;ah together.
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isSelf =
                    msg.sender_code?.trim().toUpperCase() === normalizedMyCode;
                  const timeLabel = new Date(msg.created_at).toLocaleTimeString([], {
                    hour: "numeric",
                    minute: "2-digit",
                  });
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col max-w-[82%] ${
                        isSelf ? "self-end items-end" : "self-start items-start"
                      }`}
                    >
                      <span className="font-label text-[11px] text-on-surface-muted mb-0.5 px-1">
                        {isSelf ? "You" : msg.sender_name} • {timeLabel}
                      </span>
                      <div
                        className={`rounded-lg px-3 py-2 font-body text-body-md leading-snug ${
                          isSelf
                            ? "bg-secondary text-on-secondary"
                            : "bg-surface-container-low border border-outline text-on-surface"
                        }`}
                      >
                        {msg.body}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <form
              onSubmit={handleSendMessage}
              className="px-page-margin py-3 border-t border-outline bg-surface-container flex items-center gap-gutter-sm shrink-0"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={`Message ${target.title}...`}
                aria-label="Comms message input"
                className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 rounded-full bg-surface-container-low border border-outline text-body-md text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={isSending || !draft.trim()}
                aria-label="Send message"
                className="shrink-0 w-11 h-11 rounded-full bg-primary text-on-primary flex items-center justify-center transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <AppIcon name="send" className="w-4 h-4" />
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 px-page-margin py-6 flex flex-col items-center justify-between gap-gutter-lg">
            <div className="flex flex-col items-center text-center gap-gutter-sm mt-4">
              <div
                className={`w-16 h-16 rounded-full flex items-center justify-center border ${
                  callState === "connected"
                    ? "bg-secondary-container border-secondary text-on-secondary-container"
                    : callState === "ringing"
                    ? "bg-primary-container border-primary text-on-primary-container stitch-adhan-glow"
                    : "bg-surface-container-low border-outline text-on-surface-muted"
                }`}
              >
                <AppIcon name="phone" className="w-7 h-7" />
              </div>

              <h2 className="font-headline text-title-lg text-on-surface">
                {target.title}
              </h2>
              <p className="font-body text-body-md text-on-surface-muted">
                {callState === "connected"
                  ? `Connected • ${formattedDuration}`
                  : callStatusText}
              </p>

              {remotePeers.length > 0 && (
                <div className="flex flex-wrap justify-center gap-1.5 mt-2">
                  {remotePeers.map((p) => (
                    <span
                      key={p.peerCode}
                      className="px-2.5 py-1 rounded-full bg-secondary-container/50 border border-secondary/40 font-label text-label-sm text-on-secondary-container"
                    >
                      {p.peerName} (Audio live)
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="w-full flex items-center justify-center gap-gutter-md pb-2">
              {callState === "idle" || callState === "error" ? (
                <button
                  type="button"
                  onClick={() => void handleStartCall()}
                  className="w-full min-h-[48px] px-4 py-3 rounded-md bg-secondary text-on-secondary font-label text-label-lg flex items-center justify-center gap-2 hover:opacity-95"
                >
                  <AppIcon name="phone" className="w-4 h-4" />
                  <span>
                    {target.type === "group" ? "Start Group Call" : "Start Voice Call"}
                  </span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleToggleMic}
                    aria-pressed={isMicMuted}
                    className={`min-h-[48px] px-4 py-3 rounded-md border font-label text-label-md flex items-center gap-2 ${
                      isMicMuted
                        ? "bg-primary-container border-primary text-on-primary-container"
                        : "bg-surface-container-low border-outline text-on-surface"
                    }`}
                  >
                    <AppIcon
                      name={isMicMuted ? "mic_off" : "mic"}
                      className="w-4 h-4"
                    />
                    <span>{isMicMuted ? "Unmute Mic" : "Mute Mic"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleEndCall}
                    className="flex-1 min-h-[48px] px-4 py-3 rounded-md bg-error text-on-error font-label text-label-lg flex items-center justify-center gap-2 hover:opacity-95"
                  >
                    <AppIcon name="phone_off" className="w-4 h-4" />
                    <span>End Call</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

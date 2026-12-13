"use client";

import React, { useEffect, useRef, useState } from "react";
import { AppIcon } from "@/components/AppIcon";
import type { ChatMessage, PrayerName } from "@/lib/types";

interface QuickChatSheetProps {
  squadName: string;
  nextPrayer: PrayerName;
  activeCount: number;
  linkedMasjidName: string;
  isLiveSynced?: boolean;
  pendingFriendCount?: number;
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  onOpenFriends: () => void;
  onClose: () => void;
}

const QUICK_CHIPS = [
  "🚶 Leaving in 5m",
  "🕌 At Masjid gate",
  "🛵 Need a ride",
  "🏠 Praying at home",
];

export function QuickChatSheet({
  squadName,
  nextPrayer,
  activeCount,
  linkedMasjidName,
  isLiveSynced = false,
  pendingFriendCount = 0,
  messages,
  onSendMessage,
  onOpenFriends,
  onClose,
}: QuickChatSheetProps) {
  const [draft, setDraft] = useState("");
  const threadRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [messages.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setDraft("");
  };

  return (
    <div
      className="fixed inset-0 z-40 max-w-[390px] mx-auto flex flex-col justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="chat-sheet-title"
    >
      {/* Scrim */}
      <div
        className="absolute inset-0 bg-surface/75 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Bottom Sheet Container */}
      <section className="relative z-10 w-full rounded-t-xl bg-surface-container border-t border-x border-outline flex flex-col max-h-[82vh]">
        {/* Drag Handle */}
        <div className="pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1 rounded-full bg-outline-variant" aria-hidden="true" />
        </div>

        {/* Header */}
        <header className="px-page-margin py-2.5 border-b border-outline flex items-center justify-between gap-gutter-sm">
          <div className="flex flex-col">
            <h1 id="chat-sheet-title" className="font-headline text-title-lg text-on-surface">
              {squadName} • {nextPrayer} Coordination
            </h1>
            <span className="font-body text-body-sm text-secondary inline-flex items-center gap-1.5">
              {isLiveSynced && (
                <span
                  title="Live Realtime chat"
                  className="w-1.5 h-1.5 rounded-full bg-secondary shrink-0"
                />
              )}
              <span>
                {activeCount} members active • {linkedMasjidName}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenFriends}
              aria-label="Invite friends to group chat"
              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-full bg-surface-container-low border border-outline font-label text-label-sm text-on-surface hover:bg-surface-container-high"
            >
              <AppIcon name="person_add" className="w-3.5 h-3.5 text-secondary" />
              <span>Friends</span>
              {pendingFriendCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-primary text-on-primary font-label text-[10px] leading-none">
                  {pendingFriendCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close quick chat"
              className="shrink-0 inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full bg-surface-container-low border border-outline text-on-surface-muted transition-colors duration-state-change ease-state-change hover:text-on-surface hover:bg-surface-container-high focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <AppIcon name="close" className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Horizontal Row of 1-Tap Quick Status Chips */}
        <div
          className="px-page-margin py-3 border-b border-outline flex items-center gap-gutter-sm overflow-x-auto no-scrollbar"
          role="group"
          aria-label="Quick status replies"
        >
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => onSendMessage(chip)}
              className="shrink-0 inline-flex items-center min-h-[36px] px-3 py-1.5 rounded-full bg-surface-container-low border border-outline text-on-surface font-label text-label-sm transition-colors duration-state-change ease-state-change hover:border-primary/60 hover:bg-surface-container-high focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary whitespace-nowrap"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Compact Chat Thread */}
        <div
          ref={threadRef}
          className="flex-1 overflow-y-auto px-page-margin py-4 flex flex-col gap-gutter-md"
        >
          {messages.length === 0 ? (
            <p className="font-body text-body-sm text-on-surface-muted text-center py-6">
              No messages yet — tap a quick chip above or say Salam to coordinate.
            </p>
          ) : (
            messages.map((msg) => (
            <div key={msg.id} className="flex items-start gap-gutter-sm">
              <div
                role="img"
                aria-label={msg.sender}
                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                  msg.isSelf
                    ? "bg-secondary text-on-secondary"
                    : msg.tone === "secondary"
                    ? "bg-secondary-container text-on-secondary-container"
                    : msg.tone === "primary"
                    ? "bg-primary-container text-on-primary-container"
                    : "bg-surface-container-highest text-on-surface"
                }`}
              >
                <span className="font-label text-label-sm">{msg.initials}</span>
              </div>

              <div
                className={`flex-1 min-w-0 rounded-lg rounded-tl-sm border px-3 py-2.5 flex flex-col gap-gutter-xs ${
                  msg.isSelf
                    ? "bg-secondary-container/40 border-secondary/40"
                    : "bg-surface-container-low border-outline"
                }`}
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-md text-on-surface">
                    {msg.sender}
                  </span>
                  <span className="font-body text-body-sm text-on-surface-muted tabular-nums">
                    {msg.timestamp}
                  </span>
                </div>
                <p
                  className={`font-body text-body-md ${
                    msg.isSelf ? "text-on-surface" : "text-on-surface-muted"
                  }`}
                >
                  {msg.text}
                </p>
              </div>
            </div>
            ))
          )}
        </div>

        {/* Bottom Text Input Bar with Send Button */}
        <form
          onSubmit={handleSubmit}
          className="px-page-margin py-3 border-t border-outline bg-surface-container-low flex items-center gap-gutter-sm"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Message ${squadName}...`}
            aria-label={`Message ${squadName}`}
            className="flex-1 min-w-0 min-h-[44px] px-4 py-2 rounded-full bg-surface-container border border-outline text-body-md text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Send message"
            className="shrink-0 w-11 h-11 rounded-full bg-primary text-on-primary flex items-center justify-center transition-colors duration-state-change ease-state-change hover:bg-on-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary active:scale-[0.96]"
          >
            <AppIcon name="send" className="w-5 h-5" />
          </button>
        </form>
      </section>
    </div>
  );
}

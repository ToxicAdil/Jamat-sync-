"use client";

import React, { useState } from "react";
import { AppIcon } from "@/components/AppIcon";
import type {
  FriendshipItem,
  SquadMember,
  UserProfileRecord,
} from "@/lib/types";

interface FriendsSheetProps {
  squadName: string;
  myUserName: string;
  myFriendCode: string;
  initialFriendCode?: string;
  friendships: FriendshipItem[];
  squadMembers: SquadMember[];
  onSendRequest: (
    query: string
  ) => Promise<{ ok: boolean; message: string }>;
  onRespondRequest: (
    friendshipId: string,
    status: "accepted" | "declined"
  ) => void;
  onAddFriendToSquad: (
    friend: UserProfileRecord
  ) => Promise<{ ok: boolean; message: string }>;
  onUpdateDisplayName?: (nextName: string) => Promise<void> | void;
  onOpenFriendComms?: (friend: UserProfileRecord, initialTab: "chat" | "call") => void;
  onClose: () => void;
}

export function FriendsSheet({
  squadName,
  myUserName,
  myFriendCode,
  initialFriendCode = "",
  friendships,
  squadMembers,
  onSendRequest,
  onRespondRequest,
  onAddFriendToSquad,
  onUpdateDisplayName,
  onOpenFriendComms,
  onClose,
}: FriendsSheetProps) {
  const [query, setQuery] = useState(initialFriendCode);
  const [isSending, setIsSending] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [addingFriendId, setAddingFriendId] = useState<string | null>(null);
  const [isEditingName, setIsEditingName] = useState(false);
  const [draftName, setDraftName] = useState(myUserName);
  const [isSavingName, setIsSavingName] = useState(false);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftName.trim();
    if (!trimmed || !onUpdateDisplayName) return;
    setIsSavingName(true);
    await onUpdateDisplayName(trimmed);
    setIsSavingName(false);
    setIsEditingName(false);
  };

  const incomingPending = friendships.filter(
    (f) => f.direction === "incoming" && f.status === "pending"
  );
  const outgoingPending = friendships.filter(
    (f) => f.direction === "outgoing" && f.status === "pending"
  );
  const acceptedFriends = friendships.filter((f) => f.status === "accepted");

  const squadMemberNames = new Set(
    squadMembers.map((m) => m.name.trim().toLowerCase())
  );

  const handleCopyCode = () => {
    const shareUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/?friend=${encodeURIComponent(myFriendCode)}`
        : myFriendCode;
    const shareText = `Add me on Jama'ah Sync (${myFriendCode}): ${shareUrl}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareText).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setIsSending(true);
    setFeedback(null);
    const res = await onSendRequest(trimmed);
    setIsSending(false);
    setFeedback({
      type: res.ok ? "success" : "error",
      text: res.message,
    });
    if (res.ok) setQuery("");
  };

  const handleAddToSquad = async (friend: UserProfileRecord) => {
    setAddingFriendId(friend.id);
    setFeedback(null);
    const res = await onAddFriendToSquad(friend);
    setAddingFriendId(null);
    setFeedback({
      type: res.ok ? "success" : "error",
      text: res.message,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 max-w-[390px] mx-auto flex flex-col justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="friends-sheet-title"
    >
      {/* Scrim */}
      <div
        className="absolute inset-0 bg-surface/80 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <section className="relative z-10 w-full rounded-t-xl bg-surface-container border-t border-x border-outline flex flex-col max-h-[88vh] overflow-y-auto">
        {/* Sticky Handle & Header */}
        <div className="sticky top-0 z-10 bg-surface-container rounded-t-xl">
          <div className="pt-3 pb-1 flex justify-center">
            <div
              className="w-10 h-1 rounded-full bg-outline-variant"
              aria-hidden="true"
            />
          </div>

          <header className="px-page-margin py-2.5 border-b border-outline flex items-center justify-between gap-gutter-sm">
            <div className="flex flex-col">
              <h1
                id="friends-sheet-title"
                className="font-headline text-title-lg text-on-surface"
              >
                Friends &amp; Squad Invites
              </h1>
              <span className="font-body text-body-sm text-on-surface-muted">
                Add friends to {squadName} polls &amp; quick chat
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close friends sheet"
              className="shrink-0 inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full bg-surface-container-low border border-outline text-on-surface-muted transition-colors duration-state-change ease-state-change hover:text-on-surface hover:bg-surface-container-high focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <AppIcon name="close" className="w-5 h-5" />
            </button>
          </header>
        </div>

        <div className="px-page-margin py-4 flex flex-col gap-gutter-lg">
          {/* 1. My Friend Code Card + Editable Display Name */}
          <div className="rounded-lg bg-surface-container-low border border-outline p-3.5 flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-sm">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="font-label text-label-sm text-on-surface-muted uppercase tracking-wider truncate">
                    My Friend Code • {myUserName || "Member"}
                  </p>
                  {onUpdateDisplayName && !isEditingName && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftName(myUserName);
                        setIsEditingName(true);
                      }}
                      aria-label="Edit display name"
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-surface-container border border-outline text-[11px] font-label text-on-surface-muted hover:text-on-surface"
                    >
                      <AppIcon name="edit" className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                  )}
                </div>
                <p className="font-mono text-headline-md text-primary tracking-wider truncate">
                  {myFriendCode || "Generating..."}
                </p>
              </div>
              <button
                type="button"
                disabled={!myFriendCode}
                onClick={handleCopyCode}
                className="shrink-0 inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-md bg-primary-container border border-primary/40 text-on-primary-container font-label text-label-sm transition-colors hover:bg-primary/20 disabled:opacity-50"
              >
                <AppIcon
                  name={copied ? "check" : "content_copy"}
                  className="w-4 h-4"
                />
                <span>{copied ? "Copied" : "Copy Friend Code"}</span>
              </button>
            </div>

            {isEditingName && (
              <form onSubmit={handleSaveName} className="flex items-center gap-1.5 pt-1 border-t border-outline">
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="Your display name"
                  aria-label="Edit display name input"
                  maxLength={32}
                  className="flex-1 min-w-0 min-h-[38px] px-2.5 py-1 rounded-md bg-surface-container border border-outline text-body-sm text-on-surface focus:border-primary focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isSavingName || !draftName.trim()}
                  className="shrink-0 min-h-[38px] px-3 py-1 rounded-md bg-secondary text-on-secondary font-label text-label-sm disabled:opacity-60"
                >
                  {isSavingName ? "Saving..." : "Save"}
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingName(false)}
                  className="shrink-0 min-h-[38px] px-2.5 py-1 rounded-md bg-surface-container border border-outline text-on-surface-muted font-label text-label-sm"
                >
                  Cancel
                </button>
              </form>
            )}
          </div>

          {/* 2. Add Friend Input */}
          <form onSubmit={handleSend} className="flex flex-col gap-gutter-sm">
            <label
              htmlFor="add-friend-input"
              className="font-label text-label-sm text-on-surface-muted"
            >
              Add a Friend by Code or Name
            </label>
            <div className="flex items-center gap-gutter-sm">
              <input
                id="add-friend-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g., TARIQ-4096 or Tariq"
                className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 rounded-md bg-surface-container-low border border-outline text-body-md text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={isSending || !query.trim()}
                className="shrink-0 inline-flex items-center justify-center gap-1 min-h-[44px] px-3.5 py-2 rounded-md bg-primary text-on-primary font-label text-label-md transition-colors hover:bg-on-primary-container disabled:opacity-60"
              >
                <AppIcon name="person_add" className="w-4 h-4" />
                <span>{isSending ? "Sending..." : "Send Request"}</span>
              </button>
            </div>

            {feedback && (
              <div
                className={`rounded-md border px-3 py-2 ${
                  feedback.type === "success"
                    ? "bg-secondary-container/40 border-secondary/50 text-on-secondary-container"
                    : "bg-error-container border-error/50 text-on-error-container"
                }`}
              >
                <p className="font-body text-body-sm">{feedback.text}</p>
              </div>
            )}
          </form>

          {/* 3. Pending Requests Section */}
          {(incomingPending.length > 0 || outgoingPending.length > 0) && (
            <section
              aria-label="Pending friend requests"
              className="flex flex-col gap-gutter-sm"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-title text-title-md text-on-surface">
                  Pending Requests
                </h2>
                {incomingPending.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm">
                    {incomingPending.length} incoming
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-gutter-xs">
                {incomingPending.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-md bg-surface-container-low border border-primary/40 px-3 py-2.5 flex items-center justify-between gap-gutter-sm"
                  >
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <div className="w-8 h-8 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm flex items-center justify-center shrink-0">
                        {req.friend.avatarInitials}
                      </div>
                      <div className="min-w-0">
                        <p className="font-title text-title-md text-on-surface truncate">
                          {req.friend.userName}
                        </p>
                        <p className="font-mono text-label-sm text-on-surface-muted truncate">
                          {req.friend.friendCode}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onRespondRequest(req.id, "accepted")}
                        className="min-h-[36px] px-3 py-1.5 rounded-md bg-secondary text-on-secondary font-label text-label-sm hover:opacity-90"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => onRespondRequest(req.id, "declined")}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-md bg-surface-container border border-outline text-on-surface-muted font-label text-label-sm hover:text-on-surface"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}

                {outgoingPending.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-md bg-surface-container-low border border-outline px-3 py-2 flex items-center justify-between gap-gutter-sm"
                  >
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <div className="w-7 h-7 rounded-full bg-surface-container-high text-on-surface font-label text-label-sm flex items-center justify-center shrink-0">
                        {req.friend.avatarInitials}
                      </div>
                      <span className="font-body text-body-md text-on-surface truncate">
                        {req.friend.userName} ({req.friend.friendCode})
                      </span>
                    </div>
                    <span className="font-label text-label-sm text-on-surface-muted shrink-0">
                      Sent • Pending
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 4. My Friends List + Add to Squad */}
          <section aria-label="My Friends" className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-md text-on-surface">
                My Friends ({acceptedFriends.length})
              </h2>
              <span className="font-body text-body-sm text-on-surface-muted">
                Active: {squadName}
              </span>
            </div>

            {acceptedFriends.length === 0 ? (
              <div className="rounded-md bg-surface-container-low border border-outline p-4 text-center">
                <p className="font-body text-body-sm text-on-surface-muted">
                  No friends added yet. Share your code or send a request above!
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-xs">
                {acceptedFriends.map((item) => {
                  const alreadyInSquad = squadMemberNames.has(
                    item.friend.userName.trim().toLowerCase()
                  );
                  const isBusy = addingFriendId === item.friend.id;
                  return (
                    <div
                      key={item.id}
                      className="rounded-md bg-surface-container-low border border-outline px-3 py-2.5 flex items-center justify-between gap-gutter-sm"
                    >
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <div className="flex items-center gap-gutter-sm min-w-0">
                          <div className="w-8 h-8 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm flex items-center justify-center shrink-0">
                            {item.friend.avatarInitials}
                          </div>
                          <div className="min-w-0">
                            <p className="font-title text-title-md text-on-surface truncate">
                              {item.friend.userName}
                            </p>
                            <p className="font-mono text-label-sm text-on-surface-muted truncate">
                              {item.friend.friendCode}
                            </p>
                          </div>
                        </div>

                        {alreadyInSquad ? (
                          <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-container/40 text-on-secondary-container font-label text-label-sm">
                            <AppIcon name="check_circle" className="w-3.5 h-3.5" />
                            <span>In Squad</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleAddToSquad(item.friend)}
                            className="shrink-0 inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-md bg-secondary text-on-secondary font-label text-label-sm hover:opacity-90 disabled:opacity-60"
                          >
                            <AppIcon name="add" className="w-3.5 h-3.5" />
                            <span>{isBusy ? "Adding..." : "Add to Squad"}</span>
                          </button>
                        )}
                      </div>

                      {onOpenFriendComms && (
                        <div className="flex items-center gap-1.5 pt-2 mt-2 border-t border-outline">
                          <button
                            type="button"
                            onClick={() => onOpenFriendComms(item.friend, "chat")}
                            aria-label={`Chat with ${item.friend.userName}`}
                            className="flex-1 min-h-[34px] px-2.5 py-1 rounded-md bg-surface-container border border-outline text-on-surface font-label text-label-sm inline-flex items-center justify-center gap-1 hover:bg-surface-container-high"
                          >
                            <AppIcon name="chat_bubble_outline" className="w-3.5 h-3.5 text-secondary" />
                            <span>Chat</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenFriendComms(item.friend, "call")}
                            aria-label={`Call ${item.friend.userName}`}
                            className="flex-1 min-h-[34px] px-2.5 py-1 rounded-md bg-primary-container/50 border border-primary/40 text-on-primary-container font-label text-label-sm inline-flex items-center justify-center gap-1 hover:bg-primary/20"
                          >
                            <AppIcon name="phone" className="w-3.5 h-3.5" />
                            <span>Call</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </section>
    </div>
  );
}

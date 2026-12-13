"use client";

import React, { useState } from "react";
import { AppIcon } from "@/components/AppIcon";
import {
  createSquadInSupabase,
  joinSquadInSupabase,
} from "@/lib/supabase";
import type { MemberProfile } from "@/lib/types";

interface SquadOnboardingSheetProps {
  currentProfile: MemberProfile | null;
  deviceUserCode?: string;
  displayName?: string | null;
  defaultMasjidId?: string | null;
  initialInviteCode?: string;
  canDismiss: boolean;
  onComplete: (profile: MemberProfile) => Promise<void> | void;
  onClose: () => void;
}

type OnboardingTab = "join" | "create";

export function SquadOnboardingSheet({
  currentProfile,
  deviceUserCode,
  displayName,
  defaultMasjidId,
  initialInviteCode = "",
  canDismiss,
  onComplete,
  onClose,
}: SquadOnboardingSheetProps) {
  const [tab, setTab] = useState<OnboardingTab>("join");
  const [userName, setUserName] = useState<string>(
    currentProfile?.userName || displayName || ""
  );
  const [inviteCode, setInviteCode] = useState<string>(initialInviteCode);
  const [squadName, setSquadName] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdProfile, setCreatedProfile] = useState<MemberProfile | null>(
    null
  );
  const [copiedKey, setCopiedKey] = useState<"current" | "created" | null>(
    null
  );

  const copyInvite = (code: string, which: "current" | "created") => {
    const shareUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/?join=${encodeURIComponent(code)}`
        : code;
    const text = `Join my Jama'ah Sync squad (${code}): ${shareUrl}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedKey(which);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const res = await joinSquadInSupabase({
      userName,
      inviteCode,
      profileId: currentProfile?.profileId,
      friendCode: deviceUserCode || currentProfile?.friendCode,
    });

    if (res.error || !res.profile) {
      setIsSubmitting(false);
      setError(res.error ?? "Unable to join squad.");
      return;
    }
    await onComplete(res.profile);
    setIsSubmitting(false);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const res = await createSquadInSupabase({
      userName,
      squadName,
      defaultMasjidId,
      profileId: currentProfile?.profileId,
      friendCode: deviceUserCode || currentProfile?.friendCode,
    });
    setIsSubmitting(false);

    if (res.error || !res.profile) {
      setError(res.error ?? "Unable to create squad.");
      return;
    }
    setCreatedProfile(res.profile);
  };

  const handleDemoContinue = async () => {
    setError(null);
    setIsSubmitting(true);
    const activeName =
      userName.trim() || currentProfile?.userName || displayName || "Member";
    const res = await joinSquadInSupabase({
      userName: activeName,
      inviteCode: "FAJR42",
      profileId: currentProfile?.profileId,
      friendCode: deviceUserCode || currentProfile?.friendCode,
    });

    if (res.profile) {
      await onComplete(res.profile);
    } else {
      await onComplete({
        profileId: currentProfile?.profileId,
        friendCode: deviceUserCode || currentProfile?.friendCode,
        memberId: "m-local",
        userName: activeName,
        groupId: "local-demo",
        inviteCode: "FAJR42",
        groupName: "Hostel Squad",
      });
    }
    setIsSubmitting(false);
  };

  return (
    <div
      className="fixed inset-0 z-40 max-w-[390px] mx-auto flex flex-col justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="squad-onboarding-title"
    >
      {/* Scrim */}
      <div
        className="absolute inset-0 bg-surface/80 backdrop-blur-xs"
        onClick={canDismiss ? onClose : undefined}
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
                id="squad-onboarding-title"
                className="font-headline text-title-lg text-on-surface"
              >
                {currentProfile ? "Switch or Create Squad" : "Welcome to Jama'ah Sync"}
              </h1>
              <span className="font-body text-body-sm text-on-surface-muted">
                Pray on time together with your hostel or masjid squad
              </span>
            </div>

            {canDismiss && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close squad sheet"
                className="shrink-0 inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full bg-surface-container-low border border-outline text-on-surface-muted transition-colors duration-state-change ease-state-change hover:text-on-surface hover:bg-surface-container-high focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <AppIcon name="close" className="w-5 h-5" />
              </button>
            )}
          </header>
        </div>

        <div className="px-page-margin py-4 flex flex-col gap-gutter-md">
          {/* Active Squad Quick-Copy Strip */}
          {currentProfile && !createdProfile && (
            <div className="rounded-md bg-surface-container-low border border-outline px-3.5 py-2.5 flex items-center justify-between gap-gutter-sm">
              <div className="min-w-0">
                <p className="font-label text-label-sm text-secondary uppercase tracking-wider">
                  Active Squad • {currentProfile.userName}
                </p>
                <p className="font-title text-title-md text-on-surface truncate">
                  {currentProfile.groupName} ({currentProfile.inviteCode})
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyInvite(currentProfile.inviteCode, "current")}
                className="shrink-0 inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm transition-colors hover:opacity-90"
              >
                <AppIcon
                  name={copiedKey === "current" ? "check" : "content_copy"}
                  className="w-3.5 h-3.5"
                />
                <span>{copiedKey === "current" ? "Copied" : "Copy Invite"}</span>
              </button>
            </div>
          )}

          {/* Created Squad Success State */}
          {createdProfile ? (
            <div className="rounded-lg bg-secondary-container/30 border border-secondary/50 p-4 flex flex-col gap-gutter-md">
              <div className="flex items-center gap-gutter-sm">
                <div className="w-9 h-9 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                  <AppIcon name="check_circle" className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-title text-title-md text-on-surface">
                    {createdProfile.groupName} Created
                  </h2>
                  <p className="font-body text-body-sm text-on-surface-muted">
                    Share this 6-character code with your friends
                  </p>
                </div>
              </div>

              <div className="rounded-md bg-surface-container border border-outline px-4 py-3 flex items-center justify-between gap-gutter-sm">
                <span className="font-mono text-headline-md text-primary tracking-widest">
                  {createdProfile.inviteCode}
                </span>
                <button
                  type="button"
                  onClick={() => copyInvite(createdProfile.inviteCode, "created")}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-md bg-primary-container border border-primary/40 text-on-primary-container font-label text-label-sm"
                >
                  <AppIcon
                    name={copiedKey === "created" ? "check" : "content_copy"}
                    className="w-4 h-4"
                  />
                  <span>
                    {copiedKey === "created" ? "Copied Link & Code" : "Copy Invite Link / Code"}
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onComplete(createdProfile)}
                className="w-full min-h-[48px] px-4 py-3 rounded-md bg-secondary text-on-secondary font-label text-label-lg flex items-center justify-center gap-gutter-xs"
              >
                <span>Open {createdProfile.groupName} →</span>
              </button>
            </div>
          ) : (
            <>
              {/* Segmented Tabs: Join vs Create */}
              <div
                role="tablist"
                aria-label="Squad onboarding options"
                className="grid grid-cols-2 gap-gutter-xs p-1 rounded-md bg-surface-container-low border border-outline"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "join"}
                  onClick={() => {
                    setTab("join");
                    setError(null);
                  }}
                  className={`min-h-[44px] px-3 py-2 rounded-sm font-label text-label-md transition-colors duration-state-change ease-state-change ${
                    tab === "join"
                      ? "bg-primary text-on-primary"
                      : "text-on-surface-muted hover:text-on-surface"
                  }`}
                >
                  Join a Squad
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "create"}
                  onClick={() => {
                    setTab("create");
                    setError(null);
                  }}
                  className={`min-h-[44px] px-3 py-2 rounded-sm font-label text-label-md transition-colors duration-state-change ease-state-change ${
                    tab === "create"
                      ? "bg-primary text-on-primary"
                      : "text-on-surface-muted hover:text-on-surface"
                  }`}
                >
                  Create a Squad
                </button>
              </div>

              {tab === "join" ? (
                <form onSubmit={handleJoin} className="flex flex-col gap-gutter-md">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-muted">
                      Your Name
                    </span>
                    <input
                      type="text"
                      value={userName}
                      onChange={(e) => setUserName(e.target.value)}
                      placeholder="e.g., Your name"
                      className="min-h-[44px] px-3.5 py-2 rounded-md bg-surface-container-low border border-outline text-body-md text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-muted">
                      6-Character Invite Code
                    </span>
                    <input
                      type="text"
                      maxLength={6}
                      value={inviteCode}
                      onChange={(e) =>
                        setInviteCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
                      }
                      placeholder="FAJR42"
                      className="min-h-[44px] px-3.5 py-2 rounded-md bg-surface-container-low border border-outline font-mono text-title-md text-on-surface tracking-widest uppercase placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
                    />
                  </label>

                  {error && (
                    <div className="rounded-md bg-error-container border border-error/50 px-3 py-2">
                      <p className="font-body text-body-sm text-on-error-container">
                        {error}
                      </p>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full min-h-[48px] px-4 py-3 rounded-md bg-primary text-on-primary font-label text-label-lg flex items-center justify-center gap-gutter-xs disabled:opacity-70"
                  >
                    <AppIcon name="groups" className="w-4 h-4" />
                    <span>{isSubmitting ? "Joining Squad..." : "Join Squad"}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleCreate} className="flex flex-col gap-gutter-md">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-muted">
                      Your Name
                    </span>
                    <input
                      type="text"
                      value={userName}
                      onChange={(e) => setUserName(e.target.value)}
                      placeholder="e.g., Tariq"
                      className="min-h-[44px] px-3.5 py-2 rounded-md bg-surface-container-low border border-outline text-body-md text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-muted">
                      Squad Name
                    </span>
                    <input
                      type="text"
                      value={squadName}
                      onChange={(e) => setSquadName(e.target.value)}
                      placeholder="e.g., Bhopal Fajr Crew"
                      className="min-h-[44px] px-3.5 py-2 rounded-md bg-surface-container-low border border-outline text-body-md text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
                    />
                  </label>

                  {error && (
                    <div className="rounded-md bg-error-container border border-error/50 px-3 py-2">
                      <p className="font-body text-body-sm text-on-error-container">
                        {error}
                      </p>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full min-h-[48px] px-4 py-3 rounded-md bg-secondary text-on-secondary font-label text-label-lg flex items-center justify-center gap-gutter-xs disabled:opacity-70"
                  >
                    <AppIcon name="add" className="w-4 h-4" />
                    <span>
                      {isSubmitting ? "Creating Squad..." : "Create Squad & Get Code"}
                    </span>
                  </button>
                </form>
              )}

              {/* Quick-Entry Demo Squad Link */}
              <div className="pt-1 border-t border-outline flex justify-center">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleDemoContinue()}
                  className="min-h-[40px] px-3 py-2 font-label text-label-md text-secondary hover:text-on-surface underline underline-offset-4 transition-colors disabled:opacity-60"
                >
                  Continue with Demo Squad (FAJR42)
                </button>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

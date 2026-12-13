"use client";

import React, { useEffect, useState } from "react";
import { AppIcon } from "@/components/AppIcon";
import { HeaderThemeSwitcher } from "@/components/HeaderThemeSwitcher";
import { unlockAdhanAlertAudio } from "@/lib/adhan-audio";
import {
  addMinutesToTime,
  formatCountdown,
  getNextJamaahTarget,
  resolveMaghribJamaahTime,
} from "@/lib/aladhan";
import type { EnabledPrayersMap } from "@/lib/push-client";
import type {
  DailyAdhanTimes,
  MasjidRecord,
  PollChoice,
  PrayerName,
  PrayerTimetable,
  SquadMember,
  ThemeId,
} from "@/lib/types";

interface TodayScreenProps {
  theme: ThemeId;
  onSelectTheme: (t: ThemeId) => void;
  squadName: string;
  inviteCode: string;
  memberCount: number;
  isLivePresence: boolean;
  linkedMasjid?: MasjidRecord;
  localTimetable?: PrayerTimetable;
  locationLabel?: string;
  adhanTimes: DailyAdhanTimes;
  adhanAudioEnabled: boolean;
  onToggleAdhanAudio: () => void;
  enabledPrayers: EnabledPrayersMap;
  onTogglePrayerAlert: (prayer: PrayerName) => void;
  onTestAdhanAlert: () => void;
  pushStatusLabel?: string | null;
  myChoice: PollChoice;
  onSelectPollChoice: (choice: PollChoice, prayerName?: PrayerName) => void;
  squadMembers: SquadMember[];
  currentMemberId?: string;
  displayName?: string | null;
  showIosInstallTip?: boolean;
  onDismissIosTip?: () => void;
  pendingFriendCount?: number;
  onNudgeGroup: (prayerName: PrayerName, pendingCount: number) => void;
  onOpenFriends: () => void;
  onOpenSquadSheet: () => void;
  onOpenChat: () => void;
  onOpenGroupComms: (initialTab: "chat" | "call") => void;
  onOpenMasjids: () => void;
}

const PRAYER_ORDER: PrayerName[] = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

function formatDeviceDate(): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(new Date());
}

export function TodayScreen({
  theme,
  onSelectTheme,
  squadName,
  inviteCode,
  memberCount,
  isLivePresence,
  linkedMasjid,
  localTimetable,
  locationLabel,
  adhanTimes,
  adhanAudioEnabled,
  onToggleAdhanAudio,
  enabledPrayers,
  onTogglePrayerAlert,
  onTestAdhanAlert,
  pushStatusLabel = null,
  myChoice,
  onSelectPollChoice,
  squadMembers,
  currentMemberId = "",
  displayName,
  showIosInstallTip = false,
  onDismissIosTip,
  pendingFriendCount = 0,
  onNudgeGroup,
  onOpenFriends,
  onOpenSquadSheet,
  onOpenChat,
  onOpenGroupComms,
  onOpenMasjids,
}: TodayScreenProps) {
  const [nudgeCooldown, setNudgeCooldown] = useState<number>(0);
  const [deviceDate, setDeviceDate] = useState<string>(adhanTimes.dateReadable);
  const [secondsLeft, setSecondsLeft] = useState<number>(() => {
    // Initialize cleanly to avoid hydration mismatch; effect updates immediately
    return 42 * 60 + 18;
  });

  const nextTarget = getNextJamaahTarget(
    linkedMasjid,
    adhanTimes,
    localTimetable
  );

  useEffect(() => {
    const sync = () => {
      const target = getNextJamaahTarget(
        linkedMasjid,
        adhanTimes,
        localTimetable
      );
      setSecondsLeft(target.secondsRemaining);
      setDeviceDate(formatDeviceDate());
    };
    sync();
    const timer = window.setInterval(sync, 1000);
    return () => window.clearInterval(timer);
  }, [linkedMasjid, adhanTimes, localTimetable]);

  useEffect(() => {
    if (nudgeCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setNudgeCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [nudgeCooldown]);

  const handleNudgeTap = () => {
    if (nudgeCooldown > 0) return;
    setNudgeCooldown(15);
    onNudgeGroup(nextTarget.prayer, pendingCount);
  };

  const handleAdhanToggle = () => {
    unlockAdhanAlertAudio();
    onToggleAdhanAudio();
  };

  const renderBellToggle = (prayer: PrayerName) => {
    const enabled = enabledPrayers[prayer] !== false;
    return (
      <button
        type="button"
        onClick={() => onTogglePrayerAlert(prayer)}
        aria-label={`Toggle ${prayer} Adhan alert`}
        aria-pressed={enabled}
        title={enabled ? `${prayer} Adhan alert ON` : `${prayer} Adhan alert OFF`}
        className={`shrink-0 w-9 h-9 rounded-full border flex items-center justify-center transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
          enabled
            ? "bg-primary-container/60 border-primary/50 text-on-primary-container hover:bg-primary/20"
            : "bg-surface-container-low border-outline text-on-surface-muted hover:text-on-surface"
        }`}
      >
        <AppIcon
          name={enabled ? "notifications_active" : "notifications_off"}
          className="w-4 h-4"
        />
      </button>
    );
  };

  // Compute live poll counts optimistically from squadMembers + current user's choice
  const selfMember = squadMembers.find((m) => m.id === currentMemberId);
  const otherMembers = squadMembers.filter((m) => m.id !== currentMemberId);
  const joiningOthers = otherMembers.filter((m) => m.choice === "joining");
  const lateOthers = otherMembers.filter((m) => m.choice === "late");
  const outOthers = otherMembers.filter((m) => m.choice === "out");

  const joiningCount = joiningOthers.length + (myChoice === "joining" ? 1 : 0);
  const lateCount = lateOthers.length + (myChoice === "late" ? 1 : 0);
  const outCount = outOthers.length + (myChoice === "out" ? 1 : 0);
  const pendingCount = Math.max(0, memberCount - joiningCount);

  const joiningPeople = [
    ...(myChoice === "joining"
      ? [
          {
            id: currentMemberId,
            name: selfMember?.name ?? (displayName || "You"),
            initials: selfMember?.initials ?? "A",
            tone: "secondary" as const,
          },
        ]
      : []),
    ...joiningOthers,
  ];

  const prayerRows: Array<{
    name: PrayerName;
    jamaah: string;
    pollOpensAt: string;
    status: "completed" | "active" | "upcoming";
  }> = (() => {
    const activeIndex = PRAYER_ORDER.indexOf(nextTarget.prayer);
    const activeTable = linkedMasjid?.timetable ?? localTimetable;
    const maghribJamaah = resolveMaghribJamaahTime(adhanTimes, activeTable);
    const timesMap: Record<PrayerName, string> = {
      Fajr: activeTable?.fajr ?? addMinutesToTime(adhanTimes.fajr, 20),
      Dhuhr: activeTable?.dhuhr ?? addMinutesToTime(adhanTimes.dhuhr, 15),
      Asr: activeTable?.asr ?? addMinutesToTime(adhanTimes.asr, 15),
      Maghrib: maghribJamaah,
      Isha: activeTable?.isha ?? addMinutesToTime(adhanTimes.isha, 15),
    };
    const opensMap: Record<PrayerName, string> = {
      Fajr: addMinutesToTime(timesMap.Fajr, -30),
      Dhuhr: addMinutesToTime(timesMap.Dhuhr, -30),
      Asr: addMinutesToTime(timesMap.Asr, -30),
      Maghrib: addMinutesToTime(maghribJamaah, -25),
      Isha: addMinutesToTime(timesMap.Isha, -30),
    };

    return PRAYER_ORDER.map((name, idx) => ({
      name,
      jamaah: timesMap[name],
      pollOpensAt: opensMap[name],
      status:
        idx < activeIndex ? "completed" : idx === activeIndex ? "active" : "upcoming",
    }));
  })();

  return (
    <div className="flex flex-col flex-1">
      {/* 1. Top Header Bar */}
      <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-sm border-b border-outline px-page-margin py-3 flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-xs">
          {/* Left: Group pill badge to switch/manage squads */}
          <button
            type="button"
            onClick={onOpenSquadSheet}
            aria-label={`Manage or switch squad ${squadName} (${inviteCode})`}
            className="inline-flex items-center gap-gutter-xs min-h-[36px] px-2.5 py-1.5 rounded-full bg-surface-container border border-outline text-on-surface transition-colors duration-state-change ease-state-change hover:bg-surface-container-high focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span className="font-label text-label-md text-on-surface whitespace-nowrap">
              {squadName} • {inviteCode}
            </span>
            <AppIcon
              name="groups"
              className="w-3.5 h-3.5 text-secondary"
            />
          </button>

          {/* Right: Theme switcher + Linked masjid chip */}
          <div className="flex items-center gap-1.5 shrink-0">
            <HeaderThemeSwitcher theme={theme} onSelectTheme={onSelectTheme} />
            <button
              type="button"
              onClick={onOpenMasjids}
              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-full bg-surface-container border border-outline text-on-surface-muted transition-colors duration-state-change ease-state-change hover:text-on-surface hover:bg-surface-container-high focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <AppIcon name="mosque" className="w-3.5 h-3.5 text-secondary" />
              <span className="font-label text-label-md text-on-surface whitespace-nowrap max-w-[92px] truncate">
                {linkedMasjid?.name ??
                  (locationLabel ? `${locationLabel} Adhan` : "Local Adhan")}
              </span>
            </button>
          </div>
        </div>

        {/* Date, Live Member Count & Glowing Amber Adhan Audio Pill */}
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-body text-body-sm text-on-surface-muted truncate">
              {deviceDate} •{" "}
              {memberCount === 1 ? "1 member" : `${memberCount} members`}
            </span>
            {isLivePresence && (
              <span
                title="Live Supabase squad presence"
                className="w-1.5 h-1.5 rounded-full bg-secondary shrink-0"
              />
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenFriends}
              aria-label={`Open Friends (${pendingFriendCount} pending requests)`}
              className="relative inline-flex items-center gap-1 min-h-[32px] px-2 py-1 rounded-full bg-surface-container border border-outline font-label text-label-sm text-on-surface transition-colors duration-state-change ease-state-change hover:bg-surface-container-high focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <AppIcon name="person_add" className="w-3.5 h-3.5 text-secondary" />
              <span className="whitespace-nowrap">Friends</span>
              {pendingFriendCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-primary text-on-primary font-label text-[10px] leading-none">
                  {pendingFriendCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleAdhanToggle}
              aria-pressed={adhanAudioEnabled}
              className={`inline-flex items-center gap-gutter-xs min-h-[32px] px-3 py-1 rounded-full border font-label text-label-sm transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                adhanAudioEnabled
                  ? "bg-primary-container border-primary/50 text-on-primary-container stitch-adhan-glow hover:bg-primary/20"
                  : "bg-surface-container border-outline text-on-surface-muted hover:text-on-surface"
              }`}
            >
              <AppIcon
                name={adhanAudioEnabled ? "volume_up" : "volume_off"}
                className="w-3.5 h-3.5"
              />
              <span className="whitespace-nowrap">
                {adhanAudioEnabled ? "Adhan Audio ON" : "Adhan Audio OFF"}
              </span>
            </button>
          </div>
        </div>

        {/* Test Adhan Alert & Background Push Row */}
        <div className="flex items-center justify-between gap-gutter-sm">
          <button
            type="button"
            onClick={() => {
              unlockAdhanAlertAudio();
              onTestAdhanAlert();
            }}
            className="inline-flex items-center gap-1.5 min-h-[30px] px-2.5 py-1 rounded-full bg-surface-container border border-outline text-on-surface font-label text-label-sm hover:border-primary/50 hover:bg-surface-container-high transition-colors"
          >
            <AppIcon name="notifications_active" className="w-3.5 h-3.5 text-primary" />
            <span>Test Adhan Alert</span>
          </button>

          {pushStatusLabel && (
            <span className="font-body text-body-sm text-secondary truncate">
              {pushStatusLabel}
            </span>
          )}
        </div>

        {/* Dismissible iOS Safari Add to Home Screen Tip */}
        {showIosInstallTip && (
          <div className="rounded-md bg-primary-container/60 border border-primary/40 px-2.5 py-1.5 flex items-center justify-between gap-gutter-xs">
            <p className="font-body text-body-sm text-on-primary-container leading-snug">
              On iPhone, tap Share → Add to Home Screen to enable lock-screen prayer alerts.
            </p>
            <button
              type="button"
              onClick={onDismissIosTip}
              aria-label="Dismiss iPhone install tip"
              className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-on-primary-container hover:bg-primary/20"
            >
              <AppIcon name="close" className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </header>

      {/* Main Scrollable Content */}
      <main className="relative z-10 flex-1 px-page-margin pt-4 pb-24 flex flex-col gap-section">
        {/* 2. Hero Countdown Card */}
        <section aria-label="Next Jama'ah Countdown">
          <article className="stitch-gradient-card rounded-lg border border-transparent p-4 flex flex-col gap-gutter-md">
            <header className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-sm text-primary uppercase tracking-wider">
                NEXT JAMA&apos;AH • {nextTarget.prayer.toUpperCase()}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary pointer-events-none" aria-hidden="true" />
                {joiningCount} Joining
              </span>
            </header>

            <div className="flex flex-col gap-gutter-xs">
              <div
                aria-live="polite"
                className="font-display text-display-lg-mobile text-on-surface tabular-nums tracking-tight"
              >
                {formatCountdown(secondsLeft)}
              </div>
            </div>

            {/* Side-by-side time pill row (Polish Fix #1: Shortened Jama'ah pill) */}
            <div className="flex items-center gap-gutter-sm">
              <div className="flex-1 min-w-0 px-2.5 py-2 rounded-md bg-surface-container-low border border-outline flex items-center gap-gutter-xs">
                <AppIcon name="wb_twilight" className="w-4 h-4 text-on-surface-muted" />
                <span className="font-label text-label-sm text-on-surface tabular-nums whitespace-nowrap">
                  Adhan {nextTarget.adhanTime}
                </span>
              </div>
              <div className="flex-1 min-w-0 px-2.5 py-2 rounded-md bg-surface-container-low border border-outline flex items-center gap-gutter-xs">
                <AppIcon name="groups" className="w-4 h-4 text-secondary" />
                <span className="font-label text-label-sm text-on-surface tabular-nums whitespace-nowrap">
                  Jama&apos;ah {nextTarget.jamaahTime}
                </span>
              </div>
            </div>

            {/* Action row */}
            <footer className="flex items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={handleNudgeTap}
                disabled={nudgeCooldown > 0}
                className={`flex-1 min-w-0 inline-flex items-center justify-center gap-1 min-h-[44px] px-2.5 py-2 rounded-md bg-primary text-on-primary font-label text-label-sm transition-colors duration-state-change ease-state-change hover:bg-on-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.98] ${
                  nudgeCooldown > 0 ? "opacity-80" : ""
                }`}
              >
                <AppIcon name="notifications_active" className="w-4 h-4" />
                <span className="truncate">
                  {nudgeCooldown > 0
                    ? `Nudged (${nudgeCooldown}s)`
                    : `Nudge (${pendingCount} pending)`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onOpenGroupComms("chat")}
                aria-label={`Open ${squadName} chat`}
                className="shrink-0 inline-flex items-center justify-center gap-1 min-h-[44px] px-2.5 py-2 rounded-md bg-surface-container-high border border-outline text-on-surface font-label text-label-sm transition-colors duration-state-change ease-state-change hover:bg-surface-container-highest focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.98]"
              >
                <AppIcon name="chat_bubble_outline" className="w-4 h-4 text-secondary" />
                <span>Chat</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenGroupComms("call")}
                aria-label={`Start ${squadName} voice call`}
                className="shrink-0 inline-flex items-center justify-center gap-1 min-h-[44px] px-2.5 py-2 rounded-md bg-secondary-container border border-secondary/50 text-on-secondary-container font-label text-label-sm transition-colors duration-state-change ease-state-change hover:bg-secondary hover:text-on-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary active:scale-[0.98]"
              >
                <AppIcon name="phone" className="w-4 h-4" />
                <span>Call</span>
              </button>
            </footer>
          </article>
        </section>

        {/* 3. Daily Salah Attendance Polls */}
        <section aria-label="Daily Salah Attendance Polls" className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-title-lg text-on-surface">Daily Salah Polls</h2>
            <span className="font-body text-body-sm text-on-surface-muted">5 prayers today</span>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            {prayerRows.map((row) => {
              if (row.status === "completed") {
                return (
                  <article
                    key={row.name}
                    className="rounded-lg bg-surface-container-low border border-outline px-4 py-3 flex items-center justify-between gap-gutter-sm opacity-85"
                  >
                    <div className="flex items-center gap-gutter-md">
                      <div className="w-9 h-9 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                        <AppIcon name="check_circle" className="w-4 h-4" />
                      </div>
                      <div className="flex flex-col">
                        <h3 className="font-title text-title-md text-on-surface">{row.name}</h3>
                        <p className="font-body text-body-sm text-secondary">
                          Prayed together • {joiningCount}/{memberCount}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-gutter-sm shrink-0">
                      <span className="font-label text-label-md text-on-surface-muted tabular-nums">
                        {row.jamaah}
                      </span>
                      {renderBellToggle(row.name)}
                    </div>
                  </article>
                );
              }

              if (row.status === "active") {
                return (
                  <article
                    key={row.name}
                    className="rounded-lg bg-surface-container border border-secondary/60 p-4 flex flex-col gap-gutter-md"
                  >
                    <header className="flex items-center justify-between gap-gutter-sm">
                      <div className="flex items-center gap-gutter-sm">
                        <h3 className="font-title text-title-lg text-on-surface">{row.name}</h3>
                        <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm">
                          Active
                        </span>
                      </div>
                      <div className="flex items-center gap-gutter-sm shrink-0">
                        <span className="font-label text-label-md text-on-surface-muted tabular-nums">
                          Jama&apos;ah {row.jamaah}
                        </span>
                        {renderBellToggle(row.name)}
                      </div>
                    </header>

                    {/* 3 segmented 1-tap poll buttons (0 ms optimistic update) */}
                    <div
                      className="grid grid-cols-3 gap-gutter-xs"
                      role="group"
                      aria-label={`${row.name} attendance poll`}
                    >
                      <button
                        type="button"
                        aria-pressed={myChoice === "joining"}
                        onClick={() => onSelectPollChoice("joining", row.name)}
                        className={`min-h-[44px] px-1.5 py-2 rounded-md border font-label text-label-sm transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                          myChoice === "joining"
                            ? "bg-secondary-container border-secondary text-on-secondary-container"
                            : "bg-surface-container-low border-outline text-on-surface-muted hover:text-on-surface hover:bg-surface-container-high"
                        }`}
                      >
                        ✅ Joining ({joiningCount})
                      </button>

                      <button
                        type="button"
                        aria-pressed={myChoice === "late"}
                        onClick={() => onSelectPollChoice("late", row.name)}
                        className={`min-h-[44px] px-1.5 py-2 rounded-md border font-label text-label-sm transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                          myChoice === "late"
                            ? "bg-primary-container border-primary text-on-primary-container"
                            : "bg-surface-container-low border-outline text-on-surface-muted hover:text-on-surface hover:bg-surface-container-high"
                        }`}
                      >
                        ⏳ 5m Late ({lateCount})
                      </button>

                      <button
                        type="button"
                        aria-pressed={myChoice === "out"}
                        onClick={() => onSelectPollChoice("out", row.name)}
                        className={`min-h-[44px] px-1.5 py-2 rounded-md border font-label text-label-sm transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                          myChoice === "out"
                            ? "bg-error-container border-error text-on-error-container"
                            : "bg-surface-container-low border-outline text-on-surface-muted hover:text-on-surface hover:bg-surface-container-high"
                        }`}
                      >
                        ❌ Out ({outCount})
                      </button>
                    </div>

                    {/* Tiny overlapping circular friend avatars */}
                    <footer className="flex items-center gap-gutter-sm pt-0.5">
                      <div className="flex items-center -space-x-2 shrink-0">
                        {joiningPeople.map((person) => (
                          <div
                            key={person.id}
                            role="img"
                            aria-label={person.name}
                            className={`w-6 h-6 rounded-full ring-2 ring-surface-container flex items-center justify-center ${
                              person.tone === "secondary"
                                ? "bg-secondary-container text-on-secondary-container"
                                : person.tone === "primary"
                                ? "bg-primary-container text-on-primary-container"
                                : "bg-surface-container-highest text-on-surface"
                            }`}
                          >
                            <span className="font-label text-label-sm">{person.initials}</span>
                          </div>
                        ))}
                      </div>
                      <p className="font-body text-body-sm text-on-surface-muted truncate">
                        {joiningPeople.length > 0 ? (
                          <>
                            Joining:{" "}
                            <span className="text-on-surface font-medium">
                              {joiningPeople.map((p) => p.name).join(", ")}
                            </span>
                          </>
                        ) : (
                          "No one confirmed yet — tap Joining above"
                        )}
                      </p>
                    </footer>
                  </article>
                );
              }

              return (
                <article
                  key={row.name}
                  className="rounded-lg bg-surface-container border border-outline px-4 py-3 flex items-center justify-between gap-gutter-sm"
                >
                  <div className="flex items-center gap-gutter-md">
                    <div className="w-9 h-9 rounded-full bg-surface-container-high text-on-surface-muted flex items-center justify-center shrink-0">
                      <AppIcon
                        name={row.name === "Isha" ? "dark_mode" : "schedule"}
                        className="w-4 h-4"
                      />
                    </div>
                    <div className="flex flex-col">
                      <h3 className="font-title text-title-md text-on-surface">{row.name}</h3>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        Upcoming • Poll opens at {row.pollOpensAt}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-gutter-sm shrink-0">
                    <span className="font-label text-label-md text-on-surface tabular-nums shrink-0 whitespace-nowrap">
                      {row.jamaah}
                    </span>
                    {renderBellToggle(row.name)}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}

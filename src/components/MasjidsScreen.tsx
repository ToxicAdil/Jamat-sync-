"use client";

import React, { useMemo, useState } from "react";
import { AppIcon } from "@/components/AppIcon";
import { HeaderThemeSwitcher } from "@/components/HeaderThemeSwitcher";
import { resolveMaghribJamaahTime } from "@/lib/aladhan";
import type { DailyAdhanTimes, MasjidRecord, ThemeId } from "@/lib/types";

interface MasjidsScreenProps {
  theme: ThemeId;
  onSelectTheme: (t: ThemeId) => void;
  masjids: MasjidRecord[];
  suggestedMasjids: MasjidRecord[];
  adhanTimes?: DailyAdhanTimes;
  squadName?: string;
  isLiveSynced?: boolean;
  onConfirmMasjid: (masjidId: string) => void;
  onFlagMasjid: (masjidId: string) => void;
  onOpenUpdateSheet: (masjid: MasjidRecord) => void;
  onOpenAddSheet: () => void;
  onLinkMasjid: (masjidId: string) => void;
  onAdoptSuggestedMasjid: (masjid: MasjidRecord) => void;
}

export function MasjidsScreen({
  theme,
  onSelectTheme,
  masjids,
  suggestedMasjids,
  adhanTimes,
  squadName = "Hostel Squad",
  isLiveSynced = false,
  onConfirmMasjid,
  onFlagMasjid,
  onOpenUpdateSheet,
  onOpenAddSheet,
  onLinkMasjid,
  onAdoptSuggestedMasjid,
}: MasjidsScreenProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<string>("All");

  const filterChips = useMemo(() => {
    const areaSet = new Set<string>();
    for (const m of masjids) {
      if (m.area?.trim()) areaSet.add(m.area.trim());
      if (areaSet.size >= 3) break;
    }
    return ["All", ...Array.from(areaSet), "Verified"];
  }, [masjids]);

  const filteredMasjids = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return masjids.filter((m) => {
      const matchesQuery =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.area.toLowerCase().includes(q) ||
        (m.city?.toLowerCase().includes(q) ?? false);
      if (!matchesQuery) return false;

      if (activeFilter === "All") return true;
      if (activeFilter === "Verified") return m.verified;
      return m.area.trim() === activeFilter;
    });
  }, [masjids, searchQuery, activeFilter]);

  const filteredSuggested = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return suggestedMasjids;
    return suggestedMasjids.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.area.toLowerCase().includes(q) ||
        (m.city?.toLowerCase().includes(q) ?? false) ||
        (m.suggestedByNames?.some((n) => n.toLowerCase().includes(q)) ?? false)
    );
  }, [suggestedMasjids, searchQuery]);

  const linkedMasjid = masjids.find((m) => m.isLinked);

  const renderTimetableGrid = (masjid: MasjidRecord) => (
    <>
      <div className="grid grid-cols-5 gap-gutter-xs">
        <div className="rounded-md bg-surface-container-low border border-outline px-1 py-2 flex flex-col items-center gap-0.5 text-center">
          <span className="font-label text-label-sm text-on-surface-muted">
            Fajr
          </span>
          <span className="font-label text-label-sm text-on-surface tabular-nums whitespace-nowrap">
            {masjid.timetable.fajr}
          </span>
        </div>
        <div className="rounded-md bg-surface-container-low border border-outline px-1 py-2 flex flex-col items-center gap-0.5 text-center">
          <span className="font-label text-label-sm text-on-surface-muted">
            Dhuhr
          </span>
          <span className="font-label text-label-sm text-on-surface tabular-nums whitespace-nowrap">
            {masjid.timetable.dhuhr}
          </span>
        </div>
        <div className="rounded-md bg-primary-container/60 border border-primary/40 px-1 py-2 flex flex-col items-center gap-0.5 text-center">
          <span className="font-label text-label-sm text-on-primary-container">
            Asr
          </span>
          <span className="font-label text-label-sm text-on-surface tabular-nums whitespace-nowrap">
            {masjid.timetable.asr}
          </span>
        </div>
        <div className="rounded-md bg-surface-container-low border border-outline px-1 py-2 flex flex-col items-center gap-0.5 text-center">
          <span className="font-label text-label-sm text-on-surface-muted">
            Maghrib
          </span>
          <span className="font-label text-label-sm text-on-surface tabular-nums whitespace-nowrap">
            {adhanTimes
              ? resolveMaghribJamaahTime(adhanTimes, masjid.timetable)
              : masjid.timetable.maghrib?.trim() || `+${masjid.timetable.maghribOffset}m`}
          </span>
        </div>
        <div className="rounded-md bg-surface-container-low border border-outline px-1 py-2 flex flex-col items-center gap-0.5 text-center">
          <span className="font-label text-label-sm text-on-surface-muted">
            Isha
          </span>
          <span className="font-label text-label-sm text-on-surface tabular-nums whitespace-nowrap">
            {masjid.timetable.isha}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-gutter-sm">
        <span className="inline-flex items-center gap-gutter-xs px-2.5 py-1 rounded-full bg-surface-container-low border border-outline font-label text-label-sm text-on-surface-muted">
          <AppIcon name="calendar_today" className="w-3.5 h-3.5 text-primary" />
          Jumu&apos;ah Khutbah •{" "}
          <span className="text-on-surface tabular-nums">
            {masjid.timetable.jumuah}
          </span>
        </span>

        {!masjid.verified && (
          <span className="px-2 py-0.5 rounded-full bg-primary-container/70 border border-primary/40 font-label text-label-sm text-on-primary-container">
            Needs 2nd confirm
          </span>
        )}
      </div>
    </>
  );

  return (
    <div className="flex flex-col flex-1">
      {/* 1. Header */}
      <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-sm border-b border-outline px-page-margin py-3 flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-xs">
          <div className="flex items-center gap-1.5 min-w-0">
            <h1 className="font-headline text-headline-lg text-on-surface truncate">
              Local Masjids
            </h1>
            {isLiveSynced && (
              <span
                title="Synced live with Supabase"
                className="w-1.5 h-1.5 rounded-full bg-secondary shrink-0"
              />
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <HeaderThemeSwitcher theme={theme} onSelectTheme={onSelectTheme} />
            <button
              type="button"
              onClick={onOpenAddSheet}
              className="shrink-0 inline-flex items-center justify-center gap-gutter-xs min-h-[40px] px-3 py-2 rounded-md bg-primary text-on-primary font-label text-label-md transition-colors duration-state-change ease-state-change hover:bg-on-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-[0.98]"
            >
              <AppIcon name="add" className="w-4 h-4" />
              <span className="whitespace-nowrap">Add Masjid</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-gutter-sm">
          <span className="font-body text-body-sm text-on-surface-muted truncate">
            {linkedMasjid
              ? `${squadName} • ${linkedMasjid.name}`
              : `${squadName} • No squad masjid linked yet`}
          </span>
          <span className="font-body text-body-sm text-on-surface-muted tabular-nums shrink-0">
            {masjids.length} {masjids.length === 1 ? "saved" : "saved"}
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 px-page-margin pt-4 pb-24 flex flex-col gap-gutter-lg">
        {/* 2. Search & Filter Row */}
        <section aria-label="Search and filter masjids" className="flex flex-col gap-gutter-md">
          <div className="relative">
            <span className="text-on-surface-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
              <AppIcon name="search" className="w-4 h-4" />
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search masjid or area..."
              aria-label="Search masjid or area"
              className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-full bg-surface-container border border-outline text-body-md text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </div>

          <div
            className="flex items-center gap-gutter-sm overflow-x-auto no-scrollbar"
            role="group"
            aria-label="Area filters"
          >
            {filterChips.map((filter) => {
              const selected = activeFilter === filter;
              return (
                <button
                  key={filter}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setActiveFilter(filter)}
                  className={`shrink-0 inline-flex items-center min-h-[36px] px-3 py-1.5 rounded-full border font-label text-label-md transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                    selected
                      ? "bg-secondary-container border-secondary text-on-secondary-container"
                      : "bg-surface-container border-outline text-on-surface-muted hover:text-on-surface hover:bg-surface-container-high"
                  }`}
                >
                  <span className="whitespace-nowrap">{filter}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. My Masjids */}
        <section aria-label="My Masjids" className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-title-md text-on-surface">
              My Masjids
            </h2>
            <span className="font-label text-label-sm text-on-surface-muted tabular-nums">
              {filteredMasjids.length}
            </span>
          </div>

          {masjids.length === 0 ? (
            <div className="rounded-lg bg-surface-container border border-secondary/40 p-6 text-center flex flex-col items-center gap-gutter-md">
              <div className="w-12 h-12 rounded-full bg-secondary-container/60 border border-secondary/40 flex items-center justify-center text-secondary">
                <AppIcon name="mosque" className="w-6 h-6" />
              </div>
              <div className="flex flex-col gap-1">
                <p className="font-title text-title-md text-on-surface">
                  No Masjids Saved Yet
                </p>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Add your local masjid timetable or adopt one from a friend below to sync Jama&apos;ah times with {squadName}.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAddSheet}
                className="inline-flex items-center justify-center gap-gutter-xs min-h-[44px] px-4 py-2.5 rounded-md bg-secondary text-on-secondary font-label text-label-md transition-colors hover:bg-on-secondary-container"
              >
                <AppIcon name="add" className="w-4 h-4" />
                <span>+ Add Your Masjid</span>
              </button>
            </div>
          ) : filteredMasjids.length === 0 ? (
            <div className="rounded-lg bg-surface-container border border-outline p-5 text-center flex flex-col gap-gutter-xs">
              <p className="font-title text-title-md text-on-surface">No masjids match</p>
              <p className="font-body text-body-sm text-on-surface-muted">
                Clear the search or add your neighborhood masjid timetable.
              </p>
            </div>
          ) : (
            filteredMasjids.map((masjid) => {
              const hasProposal = Boolean(masjid.pendingProposal);
              return (
                <article
                  key={masjid.id}
                  className={`rounded-lg bg-surface-container border p-4 flex flex-col gap-gutter-md ${
                    masjid.isLinked ? "border-secondary/50" : "border-outline"
                  }`}
                >
                  <header className="flex items-start justify-between gap-gutter-sm">
                    <div className="flex flex-col gap-gutter-xs min-w-0">
                      <h3 className="font-title text-title-lg text-on-surface truncate">
                        {masjid.name}
                      </h3>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        {masjid.area}
                        {masjid.city && masjid.city !== masjid.area
                          ? `, ${masjid.city}`
                          : ""}
                      </p>
                    </div>

                    {masjid.isLinked ? (
                      <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm whitespace-nowrap">
                        <AppIcon name="link" className="w-3.5 h-3.5" />
                        Linked to Your Group
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onLinkMasjid(masjid.id)}
                        title={`Set ${masjid.name} as ${squadName} masjid`}
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-high border border-outline text-on-surface-muted hover:text-on-surface hover:border-secondary/50 font-label text-label-sm whitespace-nowrap transition-colors duration-state-change"
                      >
                        Set as Squad Masjid
                      </button>
                    )}
                  </header>

                  {renderTimetableGrid(masjid)}

                  {/* Quorum Pending Banner */}
                  {masjid.pendingProposal && (
                    <div className="rounded-md bg-primary-container/50 border border-primary/40 px-3 py-2 flex items-center justify-between gap-gutter-sm">
                      <p className="font-body text-body-sm text-on-primary-container">
                        Proposed edit ({masjid.pendingProposal.confirmations}/2 quorum): Asr{" "}
                        <span className="font-semibold tabular-nums">
                          {masjid.pendingProposal.timetable.asr}
                        </span>
                      </p>
                      <span className="font-label text-label-sm text-primary shrink-0">
                        Tap Confirm
                      </span>
                    </div>
                  )}

                  {/* Flag / Rollback Banner */}
                  {masjid.rollbackNotice && (
                    <div className="rounded-md bg-error-container/60 border border-error/40 px-3 py-2">
                      <p className="font-body text-body-sm text-on-error-container">
                        {masjid.rollbackNotice}
                      </p>
                    </div>
                  )}

                  {/* Trust & Freshness Footer */}
                  <footer className="pt-2 border-t border-outline flex flex-col gap-gutter-sm">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <p className="font-body text-body-sm text-on-surface-muted">
                        {masjid.updatedLabel} • Confirmed by{" "}
                        <span className="text-on-surface font-medium">
                          {masjid.confirmCount}
                        </span>{" "}
                        people
                      </p>
                      <button
                        type="button"
                        onClick={() => onFlagMasjid(masjid.id)}
                        className="shrink-0 inline-flex items-center gap-1 font-label text-label-sm text-on-surface-muted hover:text-error underline underline-offset-2 transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        <AppIcon name="flag" className="w-3 h-3" />
                        <span>
                          {masjid.flagCount > 0
                            ? `Flagged (${masjid.flagCount}/2)`
                            : "Flag wrong time"}
                        </span>
                      </button>
                    </div>

                    <div className="flex items-center gap-gutter-sm">
                      <button
                        type="button"
                        onClick={() => onConfirmMasjid(masjid.id)}
                        className={`shrink-0 inline-flex items-center justify-center gap-1 min-h-[44px] px-3 py-2 rounded-md border border-secondary/60 text-on-secondary-container font-label text-label-sm transition-colors duration-state-change ease-state-change hover:bg-secondary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                          masjid.confirmedByMe && !hasProposal
                            ? "bg-secondary-container"
                            : "bg-secondary-container/40"
                        }`}
                      >
                        <AppIcon name="verified" className="w-4 h-4" />
                        <span className="whitespace-nowrap">
                          {hasProposal
                            ? `Confirm Edit (${masjid.pendingProposal?.confirmations ?? 1}/2)`
                            : masjid.confirmedByMe
                            ? "Confirmed"
                            : "Confirm Accurate"}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenUpdateSheet(masjid)}
                        className="flex-1 min-w-0 inline-flex items-center justify-center gap-1 min-h-[44px] px-2.5 py-2 rounded-md bg-primary-container/40 border border-primary/50 text-on-primary-container font-label text-label-sm transition-colors duration-state-change ease-state-change hover:bg-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        <AppIcon name="photo_camera" className="w-4 h-4" />
                        <span className="whitespace-nowrap truncate">
                          Suggest Edit / Scan Board
                        </span>
                      </button>
                    </div>
                  </footer>
                </article>
              );
            })
          )}
        </section>

        {/* 4. Optional Suggested by Friends */}
        {filteredSuggested.length > 0 && (
          <section aria-label="Suggested by Friends" className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center justify-between gap-gutter-sm">
                <h2 className="font-headline text-title-md text-on-surface">
                  Suggested by Friends
                </h2>
                <span className="font-label text-label-sm text-on-surface-muted tabular-nums">
                  {filteredSuggested.length}
                </span>
              </div>
              <p className="font-body text-body-sm text-on-surface-muted">
                Optional — adopt any friend&apos;s saved masjid into My Masjids.
              </p>
            </div>

            {filteredSuggested.map((masjid) => {
              const friendLabel =
                masjid.suggestedByNames && masjid.suggestedByNames.length > 0
                  ? `Suggested by ${masjid.suggestedByNames.join(", ")}`
                  : "Suggested by Friend";
              return (
                <article
                  key={masjid.id}
                  className="rounded-lg bg-surface-container border border-outline p-4 flex flex-col gap-gutter-md"
                >
                  <header className="flex items-start justify-between gap-gutter-sm">
                    <div className="flex flex-col gap-gutter-xs min-w-0">
                      <span className="self-start inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary-container/60 border border-primary/40 font-label text-[11px] text-on-primary-container">
                        <AppIcon name="groups" className="w-3 h-3" />
                        <span>{friendLabel}</span>
                      </span>
                      <h3 className="font-title text-title-lg text-on-surface truncate">
                        {masjid.name}
                      </h3>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        {masjid.area}
                        {masjid.city && masjid.city !== masjid.area
                          ? `, ${masjid.city}`
                          : ""}
                      </p>
                    </div>
                  </header>

                  {renderTimetableGrid(masjid)}

                  <footer className="pt-2 border-t border-outline flex items-center gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => onAdoptSuggestedMasjid(masjid)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-md bg-secondary-container border border-secondary/60 text-on-secondary-container font-label text-label-md flex items-center justify-center gap-1.5 transition-colors hover:bg-secondary hover:text-on-secondary"
                    >
                      <AppIcon name="add" className="w-4 h-4" />
                      <span>+ Add to My Masjids</span>
                    </button>
                  </footer>
                </article>
              );
            })}
          </section>
        )}
      </main>
    </div>
  );
}

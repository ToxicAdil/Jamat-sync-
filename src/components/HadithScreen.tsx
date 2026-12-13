"use client";

import React, { useState } from "react";
import { AppIcon } from "@/components/AppIcon";
import { HeaderThemeSwitcher } from "@/components/HeaderThemeSwitcher";
import { DAILY_HADITHS, QUICK_READS } from "@/data/hadith-data";
import type { DailyAdhanTimes, QuickReadArticle, ThemeId } from "@/lib/types";

interface HadithScreenProps {
  theme: ThemeId;
  onSelectTheme: (t: ThemeId) => void;
  adhanTimes: DailyAdhanTimes;
  squadName: string;
  bookmarkedIds: string[];
  onToggleBookmark: (hadithId: string) => void;
  completedReadIds: string[];
  onToggleReadComplete: (articleId: string) => void;
  onShareHadithToGroup: (text: string) => void;
}

export function HadithScreen({
  theme,
  onSelectTheme,
  adhanTimes,
  squadName,
  bookmarkedIds,
  onToggleBookmark,
  completedReadIds,
  onToggleReadComplete,
  onShareHadithToGroup,
}: HadithScreenProps) {
  const [hadithIndex, setHadithIndex] = useState(0);
  const [sharedToast, setSharedToast] = useState(false);
  const [activeArticle, setActiveArticle] = useState<QuickReadArticle | null>(null);

  const featuredHadith = DAILY_HADITHS[hadithIndex];
  const isBookmarked = bookmarkedIds.includes(featuredHadith.id);
  const completedCount = QUICK_READS.filter((q) =>
    completedReadIds.includes(q.id)
  ).length;

  const handleShare = () => {
    onShareHadithToGroup(
      `${featuredHadith.text} — ${featuredHadith.source}`
    );
    setSharedToast(true);
    window.setTimeout(() => setSharedToast(false), 2000);
  };

  return (
    <div className="flex flex-col flex-1">
      {/* 1. Header */}
      <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-sm border-b border-outline px-page-margin py-3 flex flex-col gap-gutter-xs">
        <div className="flex items-center justify-between gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-on-surface truncate">
            Daily Hadith &amp; Reminders
          </h1>
          <HeaderThemeSwitcher theme={theme} onSelectTheme={onSelectTheme} />
        </div>
        <p className="font-body text-body-sm text-on-surface-muted">
          {adhanTimes.hijriDate} • {adhanTimes.dateReadable}
        </p>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 px-page-margin pt-4 pb-24 flex flex-col gap-section">
        {/* 2. Featured "Hadith of the Day" Hero Card */}
        <section aria-label="Hadith of the Day">
          <article className="stitch-gradient-card relative overflow-hidden rounded-lg border border-transparent p-5 flex flex-col gap-gutter-md">
            {/* Subtle geometric Islamic corner pattern watermark */}
            <svg
              viewBox="0 0 120 120"
              className="w-28 h-28 absolute -top-4 -right-4 opacity-15 pointer-events-none"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <g stroke="var(--color-primary)" strokeWidth="1.2">
                <rect x="28" y="28" width="64" height="64" rx="2" />
                <rect
                  x="28"
                  y="28"
                  width="64"
                  height="64"
                  rx="2"
                  transform="rotate(45 60 60)"
                />
                <circle cx="60" cy="60" r="22" stroke="var(--color-secondary)" />
                <circle
                  cx="60"
                  cy="60"
                  r="40"
                  stroke="var(--color-secondary)"
                  strokeDasharray="3 3"
                />
              </g>
            </svg>

            <header className="relative z-10 flex items-center justify-between gap-gutter-sm">
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-primary-container border border-primary/40 font-label text-label-sm text-on-primary-container uppercase tracking-wider">
                {featuredHadith.category}
              </span>
              <button
                type="button"
                onClick={() =>
                  setHadithIndex((idx) => (idx + 1) % DAILY_HADITHS.length)
                }
                className="font-label text-label-sm text-on-surface-muted hover:text-on-surface transition-colors"
              >
                Next ({hadithIndex + 1}/{DAILY_HADITHS.length})
              </button>
            </header>

            <blockquote className="relative z-10 flex flex-col gap-gutter-sm">
              <p className="font-headline text-headline-md text-on-surface text-pretty leading-snug">
                {featuredHadith.text}
              </p>
              <footer className="font-label text-label-md text-secondary">
                {featuredHadith.source}
              </footer>
            </blockquote>

            {/* Action row */}
            <footer className="relative z-10 flex items-center gap-gutter-sm pt-1">
              <button
                type="button"
                onClick={handleShare}
                className="flex-1 inline-flex items-center justify-center gap-gutter-xs min-h-[44px] px-4 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md transition-colors duration-state-change ease-state-change hover:bg-on-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary active:scale-[0.98]"
              >
                <AppIcon name="send" className="w-4 h-4" />
                <span className="whitespace-nowrap">
                  {sharedToast ? `Shared to ${squadName}` : "Share to Group"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onToggleBookmark(featuredHadith.id)}
                aria-label="Bookmark Hadith"
                aria-pressed={isBookmarked}
                className={`shrink-0 inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-md border transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                  isBookmarked
                    ? "text-primary border-primary/50 bg-primary-container/40"
                    : "text-on-surface-muted border-outline bg-surface-container-high hover:text-on-surface hover:bg-surface-container-highest"
                }`}
              >
                <AppIcon
                  name={isBookmarked ? "bookmark" : "bookmark_border"}
                  className="w-5 h-5"
                />
              </button>
            </footer>
          </article>
        </section>

        {/* 3. Section: 2-Minute Quick Reads */}
        <section aria-label="2-Minute Quick Reads" className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-title-lg text-on-surface">
              2-Minute Quick Reads
            </h2>
            <span className="font-body text-body-sm text-on-surface-muted">
              {completedCount} of {QUICK_READS.length} completed
            </span>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            {QUICK_READS.map((article) => {
              const isCompleted = completedReadIds.includes(article.id);
              return (
                <button
                  key={article.id}
                  type="button"
                  onClick={() => setActiveArticle(article)}
                  className={`w-full text-left rounded-lg border p-4 flex items-center justify-between gap-gutter-md transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                    isCompleted
                      ? "bg-surface-container-low border-outline hover:bg-surface-container"
                      : "bg-surface-container border-outline hover:bg-surface-container-high"
                  }`}
                >
                  <div className="flex items-start gap-gutter-md min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                        isCompleted
                          ? "bg-secondary-container text-on-secondary-container"
                          : "bg-surface-container-high border border-outline text-on-surface-muted"
                      }`}
                    >
                      <AppIcon
                        name={isCompleted ? "check_circle" : article.icon}
                        className="w-4 h-4"
                      />
                    </div>
                    <div className="flex flex-col gap-gutter-xs min-w-0">
                      <h3 className="font-title text-title-md text-on-surface leading-snug">
                        {article.title}
                      </h3>
                      <div className="flex items-center gap-gutter-sm">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full border font-label text-label-sm ${
                            article.readTime.startsWith("3")
                              ? "bg-primary-container/60 border-primary/40 text-on-primary-container"
                              : "bg-surface-container border-outline text-on-surface-muted"
                          }`}
                        >
                          {article.readTime}
                        </span>
                        <span
                          className={`font-label text-label-sm ${
                            isCompleted ? "text-secondary" : "text-on-surface-muted"
                          }`}
                        >
                          {isCompleted ? "Completed" : "Unread"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <AppIcon
                    name="chevron_right"
                    className="w-4 h-4 text-on-surface-muted"
                  />
                </button>
              );
            })}
          </div>
        </section>
      </main>

      {/* Offline Quick Read Drawer */}
      {activeArticle && (
        <div
          className="fixed inset-0 z-40 max-w-[390px] mx-auto flex flex-col justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-read-title"
        >
          <div
            className="absolute inset-0 bg-surface/75 backdrop-blur-xs"
            onClick={() => setActiveArticle(null)}
          />
          <section className="relative z-10 w-full rounded-t-xl bg-surface-container border-t border-x border-outline flex flex-col max-h-[82vh] overflow-y-auto">
            <div className="pt-3 pb-1 flex justify-center">
              <div className="w-10 h-1 rounded-full bg-outline-variant" />
            </div>
            <header className="px-page-margin py-2.5 border-b border-outline flex items-center justify-between gap-gutter-sm">
              <div className="flex flex-col">
                <h2
                  id="quick-read-title"
                  className="font-headline text-title-lg text-on-surface"
                >
                  {activeArticle.title}
                </h2>
                <span className="font-body text-body-sm text-on-surface-muted">
                  {activeArticle.readTime} • Available offline
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveArticle(null)}
                aria-label="Close article"
                className="shrink-0 inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full bg-surface-container-low border border-outline text-on-surface-muted hover:text-on-surface"
              >
                <AppIcon name="close" className="w-5 h-5" />
              </button>
            </header>

            <div className="px-page-margin py-4 flex flex-col gap-gutter-md">
              <p className="font-body text-body-md text-on-primary-container font-medium">
                {activeArticle.summary}
              </p>
              {activeArticle.paragraphs.map((p, idx) => (
                <p
                  key={idx}
                  className="font-body text-body-md text-on-surface leading-relaxed"
                >
                  {p}
                </p>
              ))}
              <div className="rounded-md bg-secondary-container/40 border border-secondary/40 p-3">
                <p className="font-label text-label-sm text-on-secondary-container uppercase mb-1">
                  Key Takeaway
                </p>
                <p className="font-body text-body-md text-on-surface">
                  {activeArticle.takeaway}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  onToggleReadComplete(activeArticle.id);
                  setActiveArticle(null);
                }}
                className="w-full min-h-[48px] px-4 py-3 rounded-md bg-secondary text-on-secondary font-label text-label-lg flex items-center justify-center gap-gutter-xs"
              >
                <AppIcon name="check_circle" className="w-4 h-4" />
                <span>
                  {completedReadIds.includes(activeArticle.id)
                    ? "Completed • Keep Marked"
                    : "Mark as Completed"}
                </span>
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppIcon } from "@/components/AppIcon";
import { HeaderThemeSwitcher } from "@/components/HeaderThemeSwitcher";
import {
  RAKAH_CHART,
  RAKAH_FLOW_GUIDES,
  SALAH_STEPS,
  SHORT_SURAH_OPTIONS,
  WUDU_STEPS,
} from "@/data/learn-namaz";
import {
  startSalahRecitation,
  type ActiveRecitationController,
  type PlaybackRate,
} from "@/lib/salah-audio";
import type {
  RakahFilterId,
  SalahStep,
  ShortSurahOption,
  ThemeId,
} from "@/lib/types";

interface LearnNamazScreenProps {
  theme: ThemeId;
  onSelectTheme: (t: ThemeId) => void;
}

type LearnTab = "salah" | "wudu" | "rakah";

const WAVE_HEIGHTS = [
  "h-3",
  "h-5",
  "h-7",
  "h-4",
  "h-6",
  "h-3",
  "h-5",
  "h-7",
  "h-4",
  "h-6",
];

function PostureSvg({ posture }: { posture: SalahStep["postureKey"] }) {
  return (
    <svg
      viewBox="0 0 96 96"
      className="w-12 h-12 pointer-events-none"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label={`Illustration of ${posture} posture`}
    >
      <line
        x1="16"
        y1="80"
        x2="80"
        y2="80"
        stroke="var(--color-outline)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {posture === "ruku" && (
        <>
          <circle
            cx="28"
            cy="40"
            r="6.5"
            stroke="var(--color-primary)"
            strokeWidth="2.5"
            fill="var(--color-primary-container)"
          />
          <path
            d="M35 41 L60 41"
            stroke="var(--color-on-surface)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M60 41 L60 77"
            stroke="var(--color-on-surface)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M40 41 L57 57 L60 57"
            stroke="var(--color-secondary)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}

      {(posture === "niyyah" || posture === "qiyam" || posture === "qaumah") && (
        <>
          <circle
            cx="48"
            cy="22"
            r="6.5"
            stroke="var(--color-primary)"
            strokeWidth="2.5"
            fill="var(--color-primary-container)"
          />
          <path
            d="M48 30 L48 54"
            stroke="var(--color-on-surface)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M48 54 L44 77 M48 54 L52 77"
            stroke="var(--color-on-surface)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d={
              posture === "qiyam"
                ? "M48 35 L39 43 L49 43"
                : "M48 35 L40 50 M48 35 L56 50"
            }
            stroke="var(--color-secondary)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}

      {posture === "takbir" && (
        <>
          <circle
            cx="48"
            cy="22"
            r="6.5"
            stroke="var(--color-primary)"
            strokeWidth="2.5"
            fill="var(--color-primary-container)"
          />
          <path
            d="M48 30 L48 55"
            stroke="var(--color-on-surface)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M48 55 L44 77 M48 55 L52 77"
            stroke="var(--color-on-surface)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M48 36 L36 31 L36 22 M48 36 L60 31 L60 22"
            stroke="var(--color-secondary)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}

      {posture === "sujood" && (
        <>
          <circle
            cx="26"
            cy="70"
            r="6"
            stroke="var(--color-primary)"
            strokeWidth="2.5"
            fill="var(--color-primary-container)"
          />
          <path
            d="M32 68 C40 54 50 50 58 55"
            stroke="var(--color-on-surface)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M58 55 L64 76 L74 76"
            stroke="var(--color-on-surface)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M38 62 L32 76"
            stroke="var(--color-secondary)"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </>
      )}

      {(posture === "jalsa" || posture === "tashahhud" || posture === "salam") && (
        <>
          <circle
            cx="48"
            cy="34"
            r="6.5"
            stroke="var(--color-primary)"
            strokeWidth="2.5"
            fill="var(--color-primary-container)"
          />
          <path
            d="M48 42 L48 63"
            stroke="var(--color-on-surface)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M48 63 L34 75 L58 75"
            stroke="var(--color-on-surface)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={
              posture === "tashahhud"
                ? "M48 48 L36 60 L29 56"
                : "M48 48 L38 61"
            }
            stroke="var(--color-secondary)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {posture === "salam" && (
            <path
              d="M36 34 L28 34 M60 34 L68 34"
              stroke="var(--color-primary)"
              strokeWidth="2"
              strokeLinecap="round"
            />
          )}
        </>
      )}
    </svg>
  );
}

interface InlineRecitationBarProps {
  label: string;
  durationSec: number;
  isActive: boolean;
  isPaused: boolean;
  progress: number;
  activeBars: number;
  sourceTag: string;
  onTogglePlay: () => void;
  onReplay: () => void;
}

function InlineRecitationBar({
  label,
  durationSec,
  isActive,
  isPaused,
  progress,
  activeBars,
  sourceTag,
  onTogglePlay,
  onReplay,
}: InlineRecitationBarProps) {
  const isPlaying = isActive && !isPaused;
  return (
    <div className="rounded-md bg-surface-container-low border border-outline px-3 py-2 flex flex-col gap-1.5">
      <div className="flex items-center gap-gutter-sm">
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? `Pause ${label}` : `Play ${label}`}
          aria-pressed={isPlaying}
          className="shrink-0 w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center transition-colors duration-state-change ease-state-change hover:bg-on-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary active:scale-[0.97]"
        >
          <AppIcon
            name={isPlaying ? "pause" : "play_arrow"}
            className="w-5 h-5"
          />
        </button>

        <div className="flex-1 min-w-0 flex flex-col gap-1">
          <div className="flex items-center justify-between gap-1">
            <span className="font-label text-label-sm text-on-surface truncate">
              {isPlaying
                ? `Playing • ${sourceTag}`
                : isPaused && isActive
                ? "Paused"
                : sourceTag}
            </span>
            <span className="font-label text-label-sm text-on-surface-muted tabular-nums shrink-0">
              0:{String(durationSec).padStart(2, "0")}
            </span>
          </div>

          {/* Animated waveform + progress track */}
          <div
            className="flex items-center gap-1 h-4 pointer-events-none"
            aria-hidden="true"
          >
            {WAVE_HEIGHTS.map((hClass, idx) => {
              const threshold = ((idx + 1) / WAVE_HEIGHTS.length) * 100;
              const filled = isActive
                ? progress >= threshold || (isPlaying && idx < activeBars)
                : idx < 3;
              return (
                <span
                  key={idx}
                  className={`flex-1 max-w-[6px] ${hClass} rounded-full transition-colors duration-state-change ${
                    filled ? "bg-primary" : "bg-outline-variant"
                  }`}
                />
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onReplay}
          aria-label={`Replay ${label}`}
          title="Replay"
          className="shrink-0 min-h-[36px] px-2.5 py-1 rounded-full bg-surface-container border border-outline text-on-surface-muted hover:text-on-surface hover:bg-surface-container-high font-label text-label-sm transition-colors"
        >
          ↻ Replay
        </button>
      </div>
    </div>
  );
}

export function LearnNamazScreen({ theme, onSelectTheme }: LearnNamazScreenProps) {
  const [activeTab, setActiveTab] = useState<LearnTab>("salah");
  const [rakahFilter, setRakahFilter] = useState<RakahFilterId>("all");
  const [selectedSurahId, setSelectedSurahId] =
    useState<ShortSurahOption["id"]>("ikhlas");
  const [speedRate, setSpeedRate] = useState<PlaybackRate>(1.0);

  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [activeBars, setActiveBars] = useState(4);
  const [isSequencePlaying, setIsSequencePlaying] = useState(false);

  const controllerRef = useRef<ActiveRecitationController | null>(null);
  const sequenceIndexRef = useRef<number>(-1);
  const sequenceActiveRef = useRef<boolean>(false);
  const speedRateRef = useRef<PlaybackRate>(speedRate);
  speedRateRef.current = speedRate;

  const selectedSurah =
    SHORT_SURAH_OPTIONS.find((s) => s.id === selectedSurahId) ??
    SHORT_SURAH_OPTIONS[0];

  const selectedSurahRef = useRef<ShortSurahOption>(selectedSurah);
  selectedSurahRef.current = selectedSurah;

  const stopPlayback = useCallback(() => {
    sequenceActiveRef.current = false;
    sequenceIndexRef.current = -1;
    setIsSequencePlaying(false);
    controllerRef.current?.stop();
    controllerRef.current = null;
    setActiveTrackId(null);
    setIsPaused(false);
    setProgress(0);
  }, []);

  useEffect(() => {
    return () => {
      controllerRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (!activeTrackId || isPaused) return;
    const interval = window.setInterval(() => {
      setActiveBars((prev) => (prev >= WAVE_HEIGHTS.length ? 1 : prev + 1));
    }, 240);
    return () => window.clearInterval(interval);
  }, [activeTrackId, isPaused]);

  const buildSequenceQueue = useCallback(() => {
    const surah = selectedSurahRef.current;
    const queue: Array<{
      trackId: string;
      surahNumber?: number;
      audioUrls?: string[];
      isChimeOnly?: boolean;
      durationSec: number;
    }> = [];

    for (const s of SALAH_STEPS) {
      queue.push({
        trackId: `step-${s.step}`,
        surahNumber: s.quranSurahNumber,
        audioUrls: s.audioUrls,
        isChimeOnly: s.isChimeOnly,
        durationSec: s.durationSec,
      });

      if (s.step === 2) {
        queue.push({
          trackId: "short-surah",
          surahNumber: surah.surahNumber,
          durationSec: surah.durationSec,
        });
      }
    }
    return queue;
  }, []);

  const playTrack = useCallback(
    (params: {
      trackId: string;
      surahNumber?: number;
      audioUrls?: string[];
      isChimeOnly?: boolean;
      durationSec: number;
      fromSequence?: boolean;
    }) => {
      controllerRef.current?.stop();
      if (!params.fromSequence) {
        sequenceActiveRef.current = false;
        sequenceIndexRef.current = -1;
        setIsSequencePlaying(false);
      }

      setActiveTrackId(params.trackId);
      setIsPaused(false);
      setProgress(0);
      setActiveBars(1);

      controllerRef.current = startSalahRecitation({
        surahNumber: params.surahNumber,
        audioUrls: params.audioUrls,
        isChimeOnly: params.isChimeOnly,
        durationSec: params.durationSec,
        rate: speedRateRef.current,
        onProgress: (pct) => setProgress(pct),
        onEnd: () => {
          if (sequenceActiveRef.current) {
            const queue = buildSequenceQueue();
            const nextIdx = sequenceIndexRef.current + 1;
            if (nextIdx < queue.length) {
              sequenceIndexRef.current = nextIdx;
              const nextItem = queue[nextIdx];
              playTrack({ ...nextItem, fromSequence: true });
              return;
            }
          }
          sequenceActiveRef.current = false;
          sequenceIndexRef.current = -1;
          setIsSequencePlaying(false);
          setActiveTrackId(null);
          setIsPaused(false);
          setProgress(0);
        },
      });
    },
    [buildSequenceQueue]
  );

  const handleToggleTrack = (params: {
    trackId: string;
    surahNumber?: number;
    audioUrls?: string[];
    isChimeOnly?: boolean;
    durationSec: number;
  }) => {
    if (activeTrackId === params.trackId) {
      if (isPaused) {
        setIsPaused(false);
        controllerRef.current?.resume();
      } else {
        setIsPaused(true);
        controllerRef.current?.pause();
      }
      return;
    }
    playTrack(params);
  };

  const handleReplayTrack = (params: {
    trackId: string;
    surahNumber?: number;
    audioUrls?: string[];
    isChimeOnly?: boolean;
    durationSec: number;
  }) => {
    if (activeTrackId === params.trackId && controllerRef.current) {
      setIsPaused(false);
      controllerRef.current.replay();
      return;
    }
    playTrack(params);
  };

  const handleToggleSequence = () => {
    if (isSequencePlaying) {
      stopPlayback();
      return;
    }
    const queue = buildSequenceQueue();
    if (queue.length === 0) return;
    sequenceActiveRef.current = true;
    sequenceIndexRef.current = 0;
    setIsSequencePlaying(true);
    playTrack({ ...queue[0], fromSequence: true });
  };

  const handleToggleSpeed = () => {
    const nextRate: PlaybackRate = speedRate === 0.85 ? 1.0 : 0.85;
    setSpeedRate(nextRate);
    controllerRef.current?.setRate(nextRate);
  };

  const activeGuide =
    RAKAH_FLOW_GUIDES.find((g) => g.id === rakahFilter) ?? RAKAH_FLOW_GUIDES[0];

  const headerPillLabel =
    activeTab === "salah"
      ? `${SALAH_STEPS.length} Steps`
      : activeTab === "wudu"
      ? `${WUDU_STEPS.length} Steps`
      : "5 Prayers";

  return (
    <div className="flex flex-col flex-1">
      {/* 1. Header */}
      <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-sm border-b border-outline px-page-margin py-3 flex items-center justify-between gap-gutter-xs">
        <h1 className="font-headline text-headline-lg text-on-surface truncate">
          Learn Namaz
        </h1>
        <div className="flex items-center gap-1.5 shrink-0">
          <HeaderThemeSwitcher theme={theme} onSelectTheme={onSelectTheme} />
          <span className="shrink-0 inline-flex items-center px-2.5 py-1.5 rounded-full bg-surface-container border border-outline font-label text-label-sm text-on-surface-muted tabular-nums whitespace-nowrap">
            {headerPillLabel}
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 px-page-margin pt-4 pb-24 flex flex-col gap-gutter-lg">
        {/* 2. Segmented Tab Switcher */}
        <div
          role="tablist"
          aria-label="Learning sections"
          className="grid grid-cols-3 gap-gutter-xs p-1 rounded-md bg-surface-container border border-outline"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "salah"}
            onClick={() => {
              stopPlayback();
              setActiveTab("salah");
            }}
            className={`min-h-[44px] px-1.5 py-2 rounded-sm font-label text-label-sm text-center leading-tight transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
              activeTab === "salah"
                ? "bg-primary text-on-primary"
                : "text-on-surface-muted hover:text-on-surface hover:bg-surface-container-high"
            }`}
          >
            Step-by-Step Salah
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "wudu"}
            onClick={() => {
              stopPlayback();
              setActiveTab("wudu");
            }}
            className={`min-h-[44px] px-1.5 py-2 rounded-sm font-label text-label-sm text-center leading-tight transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
              activeTab === "wudu"
                ? "bg-primary text-on-primary"
                : "text-on-surface-muted hover:text-on-surface hover:bg-surface-container-high"
            }`}
          >
            Wudu Guide
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "rakah"}
            onClick={() => {
              stopPlayback();
              setActiveTab("rakah");
            }}
            className={`min-h-[44px] px-1.5 py-2 rounded-sm font-label text-label-sm text-center leading-tight transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
              activeTab === "rakah"
                ? "bg-primary text-on-primary"
                : "text-on-surface-muted hover:text-on-surface hover:bg-surface-container-high"
            }`}
          >
            Rak&apos;ah Chart
          </button>
        </div>

        {/* 3A. Step-by-Step Salah & Recitation Audio Guide */}
        {activeTab === "salah" && (
          <section
            aria-label="Step-by-Step Salah Guide"
            className="flex flex-col gap-gutter-md"
          >
            {/* Rak'ah / Prayer Filter Pills */}
            <div
              className="flex items-center gap-gutter-xs overflow-x-auto no-scrollbar"
              role="group"
              aria-label="Prayer Rak'ah guide filter"
            >
              {RAKAH_FLOW_GUIDES.map((guide) => {
                const selected = rakahFilter === guide.id;
                return (
                  <button
                    key={guide.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setRakahFilter(guide.id)}
                    className={`shrink-0 inline-flex items-center min-h-[36px] px-3 py-1.5 rounded-full border font-label text-label-sm transition-colors duration-state-change ease-state-change ${
                      selected
                        ? "bg-secondary-container border-secondary text-on-secondary-container"
                        : "bg-surface-container border-outline text-on-surface-muted hover:text-on-surface"
                    }`}
                  >
                    <span className="whitespace-nowrap">{guide.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Selected Rak'ah Flow Breakdown */}
            <div className="rounded-lg bg-surface-container-low border border-outline p-3.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-gutter-sm">
                <h2 className="font-title text-title-md text-on-surface">
                  {activeGuide.label}
                </h2>
                <span className="font-label text-label-sm text-secondary">
                  Step-by-step
                </span>
              </div>
              <p className="font-body text-body-sm text-on-surface-muted">
                {activeGuide.summary}
              </p>
              <div className="flex flex-col gap-1 pt-1">
                {activeGuide.rakahBreakdown.map((line, i) => (
                  <p
                    key={i}
                    className="font-body text-body-sm text-on-surface leading-snug"
                  >
                    • {line}
                  </p>
                ))}
              </div>
            </div>

            {/* Play Full Sequence + Speed Toggle */}
            <div className="flex items-center gap-gutter-sm">
              <button
                type="button"
                onClick={handleToggleSequence}
                aria-pressed={isSequencePlaying}
                className={`flex-1 min-h-[44px] px-3.5 py-2.5 rounded-md font-label text-label-md flex items-center justify-center gap-gutter-xs transition-colors duration-state-change ease-state-change ${
                  isSequencePlaying
                    ? "bg-secondary text-on-secondary"
                    : "bg-primary text-on-primary hover:bg-on-primary-container"
                }`}
              >
                <AppIcon
                  name={isSequencePlaying ? "pause" : "play_arrow"}
                  className="w-4 h-4"
                />
                <span className="whitespace-nowrap">
                  {isSequencePlaying
                    ? "Stop Full Sequence"
                    : "Play Full Sequence"}
                </span>
              </button>

              <button
                type="button"
                onClick={handleToggleSpeed}
                aria-pressed={speedRate === 0.85}
                className="shrink-0 min-h-[44px] px-3 py-2 rounded-md bg-primary-container border border-primary/40 text-on-primary-container font-label text-label-sm hover:bg-primary/20 whitespace-nowrap"
              >
                {speedRate === 0.85 ? "Slow 0.85x" : "Normal 1.0x"}
              </button>
            </div>

            {/* Complete 8 Salah Step Cards */}
            <div className="flex flex-col gap-gutter-md">
              {SALAH_STEPS.map((s) => {
                const trackId = `step-${s.step}`;
                const isCardActive = activeTrackId === trackId;
                const isSurahStep = s.step === 2;

                const sourceTag = s.quranSurahNumber
                  ? "Mishary Alafasy • MP3"
                  : s.isChimeOnly
                  ? "Completion Chime"
                  : "Sheikh Al-Durayhim • MP3";

                const stepBadge =
                  rakahFilter === "maghrib" || rakahFilter === "four"
                    ? s.step === 6
                      ? "Rak'ah 2 & Final"
                      : s.step === 7
                      ? "Final Rak'ah Only"
                      : s.badge
                    : s.badge;

                return (
                  <article
                    key={s.step}
                    className={`rounded-lg bg-surface-container border p-4 flex flex-col gap-gutter-md transition-colors ${
                      isCardActive ||
                      (isSurahStep && activeTrackId === "short-surah")
                        ? "border-secondary ring-1 ring-secondary/50"
                        : "border-outline"
                    }`}
                  >
                    {/* Header: Posture SVG + Title + Badge */}
                    <header className="flex items-start gap-gutter-sm">
                      <div className="w-14 h-14 rounded-md bg-surface-container-low border border-outline flex items-center justify-center shrink-0 pointer-events-none">
                        <PostureSvg posture={s.postureKey} />
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col gap-1">
                        <div className="flex items-start justify-between gap-gutter-xs">
                          <h3 className="font-title text-title-md text-on-surface leading-snug">
                            {s.title}
                          </h3>
                          <span className="shrink-0 inline-flex items-center px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-[10px] whitespace-nowrap">
                            {stepBadge}
                          </span>
                        </div>
                        <p className="font-label text-label-sm text-primary">
                          {s.postureCue}
                        </p>
                      </div>
                    </header>

                    {/* Physical Posture Instructions */}
                    <p className="font-body text-body-sm text-on-surface-muted leading-relaxed">
                      {s.instructions}
                    </p>

                    {/* Primary Vowelled Arabic, Transliteration & Meaning */}
                    <div className="rounded-md bg-surface-container-low border border-outline p-3.5 flex flex-col gap-gutter-sm">
                      <p
                        dir="rtl"
                        lang="ar"
                        className="font-arabic text-title-lg text-on-surface text-right leading-loose"
                      >
                        {s.arabic}
                      </p>
                      <div className="pt-2 border-t border-outline flex flex-col gap-1">
                        <p className="font-body text-body-sm italic text-on-primary-container">
                          {s.transliteration}
                        </p>
                        <p className="font-body text-body-sm text-on-surface-muted">
                          {s.translation}
                        </p>
                      </div>
                    </div>

                    {/* Primary Audio Player */}
                    <InlineRecitationBar
                      label={s.shortName}
                      durationSec={s.durationSec}
                      isActive={isCardActive}
                      isPaused={isCardActive && isPaused}
                      progress={isCardActive ? progress : 0}
                      activeBars={activeBars}
                      sourceTag={sourceTag}
                      onTogglePlay={() =>
                        handleToggleTrack({
                          trackId,
                          surahNumber: s.quranSurahNumber,
                          audioUrls: s.audioUrls,
                          isChimeOnly: s.isChimeOnly,
                          durationSec: s.durationSec,
                        })
                      }
                      onReplay={() =>
                        handleReplayTrack({
                          trackId,
                          surahNumber: s.quranSurahNumber,
                          audioUrls: s.audioUrls,
                          isChimeOnly: s.isChimeOnly,
                          durationSec: s.durationSec,
                        })
                      }
                    />

                    {/* Step 2: Interactive Short Surah Practice Switcher */}
                    {isSurahStep && (
                      <div className="rounded-md bg-surface-container-low border border-outline p-3.5 flex flex-col gap-gutter-sm">
                        <div className="flex items-center justify-between gap-gutter-xs">
                          <span className="font-label text-label-sm text-secondary uppercase tracking-wider">
                            Short Surah (Rak&apos;ah 1 &amp; 2)
                          </span>
                          <span className="font-body text-body-sm text-on-surface-muted">
                            Pick to practice
                          </span>
                        </div>

                        <div
                          className="grid grid-cols-3 gap-gutter-xs"
                          role="group"
                          aria-label="Choose short Surah to practice"
                        >
                          {SHORT_SURAH_OPTIONS.map((opt) => {
                            const selected = opt.id === selectedSurahId;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => {
                                  if (activeTrackId === "short-surah") {
                                    stopPlayback();
                                  }
                                  setSelectedSurahId(opt.id);
                                }}
                                className={`min-h-[36px] px-1.5 py-1 rounded-sm border font-label text-label-sm transition-colors ${
                                  selected
                                    ? "bg-primary-container border-primary text-on-primary-container"
                                    : "bg-surface-container border-outline text-on-surface-muted hover:text-on-surface"
                                }`}
                              >
                                {opt.name.replace("Surah ", "")}
                              </button>
                            );
                          })}
                        </div>

                        <p
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-title-lg text-on-surface text-right leading-loose pt-1"
                        >
                          {selectedSurah.arabic}
                        </p>
                        <p className="font-body text-body-sm italic text-on-primary-container">
                          {selectedSurah.transliteration}
                        </p>
                        <p className="font-body text-body-sm text-on-surface-muted">
                          {selectedSurah.translation}
                        </p>

                        <InlineRecitationBar
                          label={selectedSurah.name}
                          durationSec={selectedSurah.durationSec}
                          isActive={activeTrackId === "short-surah"}
                          isPaused={
                            activeTrackId === "short-surah" && isPaused
                          }
                          progress={
                            activeTrackId === "short-surah" ? progress : 0
                          }
                          activeBars={activeBars}
                          sourceTag={`Mishary Alafasy • ${selectedSurah.name}`}
                          onTogglePlay={() =>
                            handleToggleTrack({
                              trackId: "short-surah",
                              surahNumber: selectedSurah.surahNumber,
                              durationSec: selectedSurah.durationSec,
                            })
                          }
                          onReplay={() =>
                            handleReplayTrack({
                              trackId: "short-surah",
                              surahNumber: selectedSurah.surahNumber,
                              durationSec: selectedSurah.durationSec,
                            })
                          }
                        />
                      </div>
                    )}

                    {/* Secondary Recitation Block (Jalsa between Sajdahs / Dua Masura) */}
                    {s.secondaryArabic && (
                      <div className="rounded-md bg-surface-container-low border border-outline p-3.5 flex flex-col gap-gutter-xs">
                        <span className="font-label text-label-sm text-secondary">
                          {s.secondaryLabel}
                        </span>
                        <p
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-title-lg text-on-surface text-right leading-loose"
                        >
                          {s.secondaryArabic}
                        </p>
                        {s.secondaryTransliteration && (
                          <p className="font-body text-body-sm italic text-on-primary-container">
                            {s.secondaryTransliteration}
                          </p>
                        )}
                        {s.secondaryTranslation && (
                          <p className="font-body text-body-sm text-on-surface-muted">
                            {s.secondaryTranslation}
                          </p>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* 3B. Wudu Guide (Offline) */}
        {activeTab === "wudu" && (
          <section aria-label="Wudu Guide" className="flex flex-col gap-gutter-sm">
            {WUDU_STEPS.map((w) => (
              <article
                key={w.step}
                className="rounded-lg bg-surface-container border border-outline p-4 flex flex-col gap-gutter-sm"
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="w-7 h-7 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm flex items-center justify-center shrink-0">
                      {w.step}
                    </span>
                    <h2 className="font-title text-title-md text-on-surface">{w.title}</h2>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm">
                    {w.times}
                  </span>
                </div>
                <p className="font-body text-body-md text-on-surface-muted">{w.detail}</p>
                {w.arabic && (
                  <div className="rounded-md bg-surface-container-low border border-outline p-3 flex flex-col gap-1">
                    <p
                      dir="rtl"
                      lang="ar"
                      className="font-arabic text-title-lg text-on-surface text-right leading-loose"
                    >
                      {w.arabic}
                    </p>
                    {w.transliteration && (
                      <p className="font-body text-body-sm italic text-on-primary-container">
                        {w.transliteration}
                      </p>
                    )}
                  </div>
                )}
              </article>
            ))}
          </section>
        )}

        {/* 3C. Rak'ah Chart (Offline) */}
        {activeTab === "rakah" && (
          <section aria-label="Daily Rak'ah Chart" className="flex flex-col gap-gutter-sm">
            <article className="rounded-lg bg-surface-container border border-outline overflow-hidden">
              <div className="grid grid-cols-5 gap-1 px-3 py-2.5 bg-surface-container-low border-b border-outline font-label text-label-sm text-on-surface-muted">
                <span>Prayer</span>
                <span className="text-center">Before</span>
                <span className="text-center text-secondary">Fard</span>
                <span className="text-center">After</span>
                <span className="text-right">Total</span>
              </div>
              {RAKAH_CHART.map((row) => (
                <div
                  key={row.prayer}
                  className="grid grid-cols-5 gap-1 items-center px-3 py-3 border-b last:border-b-0 border-outline text-body-sm"
                >
                  <span className="font-title text-title-md text-on-surface">
                    {row.prayer}
                  </span>
                  <span className="text-center text-on-surface-muted">{row.sunnahBefore}</span>
                  <span className="text-center font-label text-label-sm text-secondary">
                    {row.fard}
                  </span>
                  <span className="text-center text-on-surface-muted">{row.sunnahAfter}</span>
                  <span className="text-right font-label text-label-md text-primary tabular-nums">
                    {row.total}
                  </span>
                </div>
              ))}
            </article>
            <p className="font-body text-body-sm text-on-surface-muted px-1">
              Note: Jumu&apos;ah replaces Dhuhr on Friday with 2 Fard in Jama&apos;ah preceded
              and followed by Sunnah prayers.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}

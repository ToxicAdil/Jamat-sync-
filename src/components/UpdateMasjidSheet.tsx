"use client";

import React, { useRef, useState } from "react";
import { AppIcon } from "@/components/AppIcon";
import {
  formatMinutesTo12h,
  parseTimeToMinutes,
  resolveMaghribJamaahTime,
} from "@/lib/aladhan";
import { scanMasjidBoardPhoto } from "@/lib/board-scanner";
import { validateTimetableAgainstAdhan } from "@/lib/masjid-validation";
import type { DailyAdhanTimes, MasjidRecord, PrayerTimetable } from "@/lib/types";

interface UpdateMasjidSheetProps {
  masjid: MasjidRecord;
  adhanTimes: DailyAdhanTimes;
  isLiveSynced?: boolean;
  onClose: () => void;
  onSubmitUpdate: (
    masjidId: string,
    update: { name: string; area: string; timetable: PrayerTimetable }
  ) => {
    mode: "applied" | "pending_quorum";
  };
}

export function UpdateMasjidSheet({
  masjid,
  adhanTimes,
  isLiveSynced = false,
  onClose,
  onSubmitUpdate,
}: UpdateMasjidSheetProps) {
  const [name, setName] = useState(masjid.name);
  const [area, setArea] = useState(masjid.area);
  const [form, setForm] = useState<PrayerTimetable>(() => ({
    ...masjid.timetable,
    maghrib: resolveMaghribJamaahTime(adhanTimes, masjid.timetable),
  }));
  const [scanStatus, setScanStatus] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleScanFile = async (file: File) => {
    setIsScanning(true);
    setScanStatus("Compressing & scanning board photo...");
    setErrors([]);

    const outcome = await scanMasjidBoardPhoto(file, form, adhanTimes);
    if (outcome.ok && outcome.timetable) {
      setForm(outcome.timetable);
    }
    setScanStatus(outcome.statusMessage);
    if (outcome.warnings.length > 0) {
      setErrors(outcome.warnings);
    }
    setIsScanning(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedArea = area.trim();
    const validation = validateTimetableAgainstAdhan(form, adhanTimes);
    const nextErrors: string[] = [];

    if (!trimmedName) {
      nextErrors.push("Masjid name cannot be empty.");
    }
    if (!trimmedArea) {
      nextErrors.push("Area / locality cannot be empty.");
    }
    if (!validation.valid) {
      nextErrors.push(...validation.errors);
    }

    if (nextErrors.length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors([]);
    const parsedMaghribMins = parseTimeToMinutes(form.maghrib ?? "");
    const adhanMaghribMins = parseTimeToMinutes(adhanTimes.maghrib);
    const normalizedMaghrib =
      parsedMaghribMins !== null
        ? formatMinutesTo12h(parsedMaghribMins)
        : form.maghrib?.trim() || resolveMaghribJamaahTime(adhanTimes, form);
    const computedOffset =
      parsedMaghribMins !== null && adhanMaghribMins !== null
        ? Math.max(0, Math.min(25, parsedMaghribMins - adhanMaghribMins))
        : form.maghribOffset;

    const result = onSubmitUpdate(masjid.id, {
      name: trimmedName,
      area: trimmedArea,
      timetable: {
        ...form,
        maghrib: normalizedMaghrib,
        maghribOffset: computedOffset,
      },
    });
    setSubmittedNotice(
      result.mode === "pending_quorum"
        ? isLiveSynced
          ? "Saved name • Timings queued for 2nd confirm"
          : "Proposed • Waiting for 2nd community confirmation"
        : isLiveSynced
        ? "Saved live • Thank you!"
        : "Saved • Thank you!"
    );
    window.setTimeout(() => {
      onClose();
    }, 900);
  };

  return (
    <div
      className="fixed inset-0 z-40 max-w-[390px] mx-auto flex flex-col justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-masjid-title"
    >
      {/* Scrim */}
      <div
        className="absolute inset-0 bg-surface/75 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Sheet Container — Polish Fix #4: max-h-[85vh] overflow-y-auto */}
      <section className="relative z-10 w-full rounded-t-xl bg-surface-container border-t border-x border-outline flex flex-col max-h-[85vh] overflow-y-auto">
        {/* Sticky Drag Handle & Header */}
        <div className="sticky top-0 z-10 bg-surface-container rounded-t-xl">
          <div className="pt-3 pb-1 flex justify-center">
            <div className="w-10 h-1 rounded-full bg-outline-variant" aria-hidden="true" />
          </div>

          <header className="px-page-margin py-2.5 border-b border-outline flex items-center justify-between gap-gutter-sm">
            <div className="flex flex-col min-w-0">
              <h1
                id="update-masjid-title"
                className="font-headline text-title-lg text-on-surface truncate"
              >
                Update {name.trim() || masjid.name}
              </h1>
              <span className="font-body text-body-sm text-on-surface-muted truncate">
                {area.trim() || masjid.area} •{" "}
                {masjid.confirmCount >= 2 ? "Community verified (2-person quorum)" : "Community draft"}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close update modal"
              className="shrink-0 inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full bg-surface-container-low border border-outline text-on-surface-muted transition-colors duration-state-change ease-state-change hover:text-on-surface hover:bg-surface-container-high focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <AppIcon name="close" className="w-5 h-5" />
            </button>
          </header>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          className="px-page-margin py-4 flex flex-col gap-gutter-md"
        >
          {/* Editable Masjid Name & Area / Locality */}
          <div className="grid grid-cols-1 gap-gutter-sm">
            <label className="rounded-md bg-surface-container-low border border-outline px-3.5 py-2.5 flex flex-col gap-1 focus-within:border-primary">
              <span className="font-label text-label-sm text-on-surface-muted">
                Masjid Name
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Noor Masjid"
                aria-label="Masjid Name"
                className="w-full bg-transparent font-title text-title-md text-on-surface placeholder:text-on-surface-muted/60 focus:outline-none"
              />
            </label>

            <label className="rounded-md bg-surface-container-low border border-outline px-3.5 py-2.5 flex flex-col gap-1 focus-within:border-primary">
              <span className="font-label text-label-sm text-on-surface-muted">
                Area / Locality
              </span>
              <input
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="e.g. Ashoka Garden"
                aria-label="Area or Locality"
                className="w-full bg-transparent font-body text-body-md text-on-surface placeholder:text-on-surface-muted/60 focus:outline-none"
              />
            </label>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleScanFile(file);
            }}
          />

          {/* Highlighted Amber Banner Button */}
          <button
            type="button"
            disabled={isScanning}
            onClick={() => fileInputRef.current?.click()}
            className="w-full min-h-[48px] px-4 py-3 rounded-md bg-primary-container border border-primary/50 text-on-primary-container font-label text-label-md flex items-center justify-center gap-gutter-sm stitch-adhan-glow transition-colors duration-state-change ease-state-change hover:bg-primary/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary active:scale-[0.99] disabled:opacity-70"
          >
            <span>
              {isScanning
                ? "Scanning Masjid Board..."
                : "📷 Scan Masjid Board Photo (Auto-Fill with AI)"}
            </span>
          </button>

          {scanStatus && (
            <p className="font-body text-body-sm text-on-primary-container px-1">
              {scanStatus}
            </p>
          )}

          {/* 5 Time Picker Rows + Jumu'ah Input */}
          <div className="flex flex-col gap-gutter-sm">
            {/* Fajr */}
            <label className="rounded-md bg-surface-container-low border border-outline px-3.5 py-2.5 flex items-center justify-between gap-gutter-sm min-h-[48px]">
              <div className="flex items-center gap-gutter-sm">
                <AppIcon name="wb_twilight" className="w-4 h-4 text-on-surface-muted" />
                <span className="font-title text-title-md text-on-surface">Fajr</span>
              </div>
              <input
                type="text"
                value={form.fajr}
                onChange={(e) => setForm((f) => ({ ...f, fajr: e.target.value }))}
                aria-label="Fajr Jama'ah time"
                className="w-28 text-right bg-surface-container border border-outline rounded-sm px-2.5 py-1.5 font-label text-label-md text-on-surface tabular-nums focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            {/* Dhuhr */}
            <label className="rounded-md bg-surface-container-low border border-outline px-3.5 py-2.5 flex items-center justify-between gap-gutter-sm min-h-[48px]">
              <div className="flex items-center gap-gutter-sm">
                <AppIcon name="light_mode" className="w-4 h-4 text-on-surface-muted" />
                <span className="font-title text-title-md text-on-surface">Dhuhr</span>
              </div>
              <input
                type="text"
                value={form.dhuhr}
                onChange={(e) => setForm((f) => ({ ...f, dhuhr: e.target.value }))}
                aria-label="Dhuhr Jama'ah time"
                className="w-28 text-right bg-surface-container border border-outline rounded-sm px-2.5 py-1.5 font-label text-label-md text-on-surface tabular-nums focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            {/* Asr */}
            <label className="rounded-md bg-surface-container-low border border-outline px-3.5 py-2.5 flex items-center justify-between gap-gutter-sm min-h-[48px]">
              <div className="flex items-center gap-gutter-sm">
                <AppIcon name="wb_sunny" className="w-4 h-4 text-primary" />
                <span className="font-title text-title-md text-on-surface">Asr</span>
              </div>
              <input
                type="text"
                value={form.asr}
                onChange={(e) => setForm((f) => ({ ...f, asr: e.target.value }))}
                aria-label="Asr Jama'ah time"
                className="w-28 text-right bg-surface-container border border-outline rounded-sm px-2.5 py-1.5 font-label text-label-md text-on-surface tabular-nums focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            {/* Maghrib */}
            <label className="rounded-md bg-surface-container-low border border-outline px-3.5 py-2.5 flex items-center justify-between gap-gutter-sm min-h-[48px]">
              <div className="flex items-center gap-gutter-sm">
                <AppIcon name="wb_shade" className="w-4 h-4 text-on-surface-muted" />
                <div className="flex flex-col">
                  <span className="font-title text-title-md text-on-surface">
                    Maghrib
                  </span>
                  {!masjid.timetable.maghrib && (
                    <span className="font-body text-[11px] text-on-surface-muted">
                      Sunset {adhanTimes.maghrib} (+{masjid.timetable.maghribOffset}m)
                    </span>
                  )}
                </div>
              </div>
              <input
                type="text"
                value={form.maghrib ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, maghrib: e.target.value }))}
                placeholder="5:42 PM"
                aria-label="Maghrib Jama'ah time"
                className="w-28 text-right bg-surface-container border border-outline rounded-sm px-2.5 py-1.5 font-label text-label-md text-on-surface tabular-nums focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            {/* Isha */}
            <label className="rounded-md bg-surface-container-low border border-outline px-3.5 py-2.5 flex items-center justify-between gap-gutter-sm min-h-[48px]">
              <div className="flex items-center gap-gutter-sm">
                <AppIcon name="dark_mode" className="w-4 h-4 text-on-surface-muted" />
                <span className="font-title text-title-md text-on-surface">Isha</span>
              </div>
              <input
                type="text"
                value={form.isha}
                onChange={(e) => setForm((f) => ({ ...f, isha: e.target.value }))}
                aria-label="Isha Jama'ah time"
                className="w-28 text-right bg-surface-container border border-outline rounded-sm px-2.5 py-1.5 font-label text-label-md text-on-surface tabular-nums focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            {/* Jumu'ah Khutbah */}
            <label className="rounded-md bg-surface-container-low border border-outline px-3.5 py-2.5 flex items-center justify-between gap-gutter-sm min-h-[48px]">
              <div className="flex items-center gap-gutter-sm">
                <AppIcon name="calendar_today" className="w-4 h-4 text-secondary" />
                <span className="font-title text-title-md text-on-surface">
                  Jumu&apos;ah Khutbah
                </span>
              </div>
              <input
                type="text"
                value={form.jumuah}
                onChange={(e) => setForm((f) => ({ ...f, jumuah: e.target.value }))}
                aria-label="Jumu'ah Khutbah time"
                className="w-28 text-right bg-surface-container border border-outline rounded-sm px-2.5 py-1.5 font-label text-label-md text-on-surface tabular-nums focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
          </div>

          {errors.length > 0 && (
            <div className="rounded-md bg-error-container border border-error/50 px-3 py-2.5 flex flex-col gap-1">
              {errors.map((err, i) => (
                <p key={i} className="font-body text-body-sm text-on-error-container">
                  {err}
                </p>
              ))}
            </div>
          )}

          {/* Full-width Emerald Submit & Verify Timing Button */}
          <button
            type="submit"
            className="w-full min-h-[48px] px-4 py-3 rounded-md bg-secondary text-on-secondary font-label text-label-lg flex items-center justify-center gap-gutter-xs transition-colors duration-state-change ease-state-change hover:bg-on-secondary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-secondary active:scale-[0.98]"
          >
            <AppIcon name="verified" className="w-4 h-4" />
            <span>{submittedNotice ?? "Save Changes"}</span>
          </button>
        </form>
      </section>
    </div>
  );
}

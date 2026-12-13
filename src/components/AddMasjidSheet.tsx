"use client";

import React, { useRef, useState } from "react";
import { AppIcon } from "@/components/AppIcon";
import {
  addMinutesToTime,
  formatMinutesTo12h,
  parseTimeToMinutes,
} from "@/lib/aladhan";
import { scanMasjidBoardPhoto } from "@/lib/board-scanner";
import { validateTimetableAgainstAdhan } from "@/lib/masjid-validation";
import type { DailyAdhanTimes, MasjidRecord, PrayerTimetable } from "@/lib/types";

interface AddMasjidSheetProps {
  adhanTimes: DailyAdhanTimes;
  onClose: () => void;
  onCreateMasjid: (masjid: MasjidRecord) => void;
}

export function AddMasjidSheet({
  adhanTimes,
  onClose,
  onCreateMasjid,
}: AddMasjidSheetProps) {
  const [name, setName] = useState("");
  const [area, setArea] = useState("Ashoka Garden");
  const [timetable, setTimetable] = useState<PrayerTimetable>(() => ({
    fajr: "5:45 AM",
    dhuhr: "1:30 PM",
    asr: "4:45 PM",
    maghrib: addMinutesToTime(adhanTimes.maghrib, 5),
    maghribOffset: 5,
    isha: "8:30 PM",
    jumuah: "1:15 PM",
  }));
  const [errors, setErrors] = useState<string[]>([]);
  const [scanStatus, setScanStatus] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleScanFile = async (file: File) => {
    setIsScanning(true);
    setScanStatus("Compressing & scanning board photo...");
    setErrors([]);

    const outcome = await scanMasjidBoardPhoto(file, timetable, adhanTimes);
    if (outcome.ok && outcome.timetable) {
      setTimetable(outcome.timetable);
    }
    setScanStatus(outcome.statusMessage);
    if (outcome.warnings.length > 0) {
      setErrors(outcome.warnings);
    }
    setIsScanning(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const listErrors: string[] = [];
    if (!name.trim()) {
      listErrors.push("Please enter the Masjid name.");
    }
    const validation = validateTimetableAgainstAdhan(timetable, adhanTimes);
    listErrors.push(...validation.errors);

    if (listErrors.length > 0) {
      setErrors(listErrors);
      return;
    }

    const newId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `masjid-${Date.now()}`;

    const parsedMaghribMins = parseTimeToMinutes(timetable.maghrib ?? "");
    const adhanMaghribMins = parseTimeToMinutes(adhanTimes.maghrib);
    const normalizedMaghrib =
      parsedMaghribMins !== null
        ? formatMinutesTo12h(parsedMaghribMins)
        : timetable.maghrib?.trim() || addMinutesToTime(adhanTimes.maghrib, 5);
    const computedOffset =
      parsedMaghribMins !== null && adhanMaghribMins !== null
        ? Math.max(0, Math.min(25, parsedMaghribMins - adhanMaghribMins))
        : timetable.maghribOffset;

    onCreateMasjid({
      id: newId,
      name: name.trim(),
      area: area.trim() || "Local Area",
      isLinked: false,
      verified: false,
      updatedLabel: "Added just now",
      confirmCount: 1,
      confirmedByMe: true,
      flagCount: 0,
      timetable: {
        ...timetable,
        maghrib: normalizedMaghrib,
        maghribOffset: computedOffset,
      },
      pendingProposal: null,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-40 max-w-[390px] mx-auto flex flex-col justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-masjid-title"
    >
      <div
        className="absolute inset-0 bg-surface/75 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <section className="relative z-10 w-full rounded-t-xl bg-surface-container border-t border-x border-outline flex flex-col max-h-[85vh] overflow-y-auto">
        <div className="sticky top-0 z-10 bg-surface-container rounded-t-xl">
          <div className="pt-3 pb-1 flex justify-center">
            <div className="w-10 h-1 rounded-full bg-outline-variant" />
          </div>
          <header className="px-page-margin py-2.5 border-b border-outline flex items-center justify-between gap-gutter-sm">
            <div>
              <h1 id="add-masjid-title" className="font-headline text-title-lg text-on-surface">
                Add Local Masjid
              </h1>
              <p className="font-body text-body-sm text-on-surface-muted">
                Validated against today&apos;s Adhan window
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close add masjid modal"
              className="shrink-0 inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full bg-surface-container-low border border-outline text-on-surface-muted hover:text-on-surface"
            >
              <AppIcon name="close" className="w-5 h-5" />
            </button>
          </header>
        </div>

        <form onSubmit={handleSubmit} className="px-page-margin py-4 flex flex-col gap-gutter-md">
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

          <button
            type="button"
            disabled={isScanning}
            onClick={() => fileInputRef.current?.click()}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-md bg-primary-container border border-primary/50 text-on-primary-container font-label text-label-md flex items-center justify-center gap-gutter-sm transition-colors duration-state-change ease-state-change hover:bg-primary/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-70"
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

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-on-surface-muted">Masjid Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Masjid-e-Quba"
              className="min-h-[44px] px-3.5 py-2 rounded-md bg-surface-container-low border border-outline text-body-md text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-on-surface-muted">Neighborhood / Area</span>
            <input
              type="text"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              placeholder="e.g., Ashoka Garden"
              className="min-h-[44px] px-3.5 py-2 rounded-md bg-surface-container-low border border-outline text-body-md text-on-surface placeholder:text-on-surface-muted focus:border-primary focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-gutter-sm">
            {(
              [
                ["Fajr", "fajr", "5:45 AM"],
                ["Dhuhr", "dhuhr", "1:30 PM"],
                ["Asr", "asr", "4:45 PM"],
                ["Maghrib", "maghrib", "5:42 PM"],
                ["Isha", "isha", "8:30 PM"],
                ["Jumu'ah", "jumuah", "1:15 PM"],
              ] as const
            ).map(([label, key, placeholder]) => (
              <label
                key={key}
                className="rounded-md bg-surface-container-low border border-outline px-3 py-2 flex flex-col gap-1"
              >
                <span className="font-label text-label-sm text-on-surface-muted">{label}</span>
                <input
                  type="text"
                  value={timetable[key] ?? ""}
                  placeholder={placeholder}
                  aria-label={`${label} Jama'ah time`}
                  onChange={(e) =>
                    setTimetable((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  className="bg-transparent font-label text-label-md text-on-surface tabular-nums focus:outline-none"
                />
              </label>
            ))}
          </div>

          {errors.length > 0 && (
            <div className="rounded-md bg-error-container border border-error/50 px-3 py-2 flex flex-col gap-1">
              {errors.map((err, i) => (
                <p key={i} className="font-body text-body-sm text-on-error-container">
                  {err}
                </p>
              ))}
            </div>
          )}

          <button
            type="submit"
            className="w-full min-h-[48px] px-4 py-3 rounded-md bg-primary text-on-primary font-label text-label-lg flex items-center justify-center gap-gutter-xs"
          >
            <AppIcon name="add" className="w-4 h-4" />
            <span>Add Masjid Timetable</span>
          </button>
        </form>
      </section>
    </div>
  );
}

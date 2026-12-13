import {
  addMinutesToTime,
  formatMinutesTo12h,
  parseTimeToMinutes,
} from "@/lib/aladhan";
import type { DailyAdhanTimes, MasjidRecord, PrayerTimetable } from "@/lib/types";

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

const ADHAN_WINDOW_RULES = [
  { key: "fajr", label: "Fajr", maxOffsetMinutes: 75 },
  { key: "dhuhr", label: "Dhuhr", maxOffsetMinutes: 120 },
  { key: "asr", label: "Asr", maxOffsetMinutes: 90 },
  { key: "isha", label: "Isha", maxOffsetMinutes: 150 },
] as const;

const MAGHRIB_OFFSET_MAX = 25;
const JUMUAH_MIN_MINUTES = 12 * 60;
const JUMUAH_MAX_MINUTES = 15 * 60;

/**
 * Waze-Style Adhan-Window Validation:
 * Ensures submitted Jama'ah timings fall within realistic windows after astronomical Adhan.
 */
export function validateTimetableAgainstAdhan(
  timetable: PrayerTimetable,
  adhan: DailyAdhanTimes
): ValidationResult {
  const errors: string[] = [];

  for (const rule of ADHAN_WINDOW_RULES) {
    const jamaahStr = timetable[rule.key];
    const adhanStr = adhan[rule.key];
    const jMins = parseTimeToMinutes(jamaahStr);
    const aMins = parseTimeToMinutes(adhanStr);

    if (jMins === null) {
      errors.push(`${rule.label} must be formatted like "5:45 AM".`);
      continue;
    }
    if (aMins !== null && (jMins < aMins || jMins > aMins + rule.maxOffsetMinutes)) {
      errors.push(
        `${rule.label} Jama'ah (${jamaahStr}) must be between Adhan (${adhanStr}) and +${rule.maxOffsetMinutes}m.`
      );
    }
  }

  const maghribStr = timetable.maghrib?.trim();
  if (maghribStr) {
    const jMins = parseTimeToMinutes(maghribStr);
    const aMins = parseTimeToMinutes(adhan.maghrib);
    if (jMins === null) {
      errors.push('Maghrib must be formatted like "5:42 PM".');
    } else if (aMins !== null && (jMins < aMins - 30 || jMins > aMins + 60)) {
      errors.push(
        `Maghrib Jama'ah (${maghribStr}) must be close to sunset (${adhan.maghrib}).`
      );
    }
  } else if (
    timetable.maghribOffset < 0 ||
    timetable.maghribOffset > MAGHRIB_OFFSET_MAX
  ) {
    errors.push(`Maghrib offset must be between +0 and +${MAGHRIB_OFFSET_MAX} minutes.`);
  }

  const jumuahMins = parseTimeToMinutes(timetable.jumuah);
  if (
    jumuahMins === null ||
    jumuahMins < JUMUAH_MIN_MINUTES ||
    jumuahMins > JUMUAH_MAX_MINUTES
  ) {
    errors.push("Jumu'ah Khutbah should be between 12:00 PM and 3:00 PM.");
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Filters an AI-extracted timetable against today's Adhan window before pre-filling inputs.
 * Any field outside the valid Adhan window falls back to the current form value and reports a warning.
 */
export function filterExtractedTimetable(
  extracted: PrayerTimetable,
  fallback: PrayerTimetable,
  adhan: DailyAdhanTimes
): { timetable: PrayerTimetable; warnings: string[] } {
  const warnings: string[] = [];
  const next: PrayerTimetable = { ...fallback };

  for (const rule of ADHAN_WINDOW_RULES) {
    const candidate = extracted[rule.key];
    const currentVal = fallback[rule.key];
    const adhanStr = adhan[rule.key];
    const jMins = parseTimeToMinutes(candidate);
    const aMins = parseTimeToMinutes(adhanStr);

    if (jMins === null) {
      warnings.push(
        `${rule.label} ("${candidate}") could not be parsed — kept ${currentVal}.`
      );
    } else if (
      aMins !== null &&
      (jMins < aMins || jMins > aMins + rule.maxOffsetMinutes)
    ) {
      warnings.push(
        `${rule.label} (${candidate}) falls outside today's Adhan window (${adhanStr} to +${rule.maxOffsetMinutes}m) — kept ${currentVal}.`
      );
    } else {
      next[rule.key] = candidate;
    }
  }

  const jumuahMins = parseTimeToMinutes(extracted.jumuah);
  if (
    jumuahMins !== null &&
    jumuahMins >= JUMUAH_MIN_MINUTES &&
    jumuahMins <= JUMUAH_MAX_MINUTES
  ) {
    next.jumuah = extracted.jumuah;
  } else {
    warnings.push(
      `Jumu'ah (${extracted.jumuah}) must be between 12:00 PM and 3:00 PM — kept ${fallback.jumuah}.`
    );
  }

  const extractedMaghrib = extracted.maghrib?.trim();
  if (extractedMaghrib) {
    const jMins = parseTimeToMinutes(extractedMaghrib);
    const aMins = parseTimeToMinutes(adhan.maghrib);
    if (jMins === null) {
      warnings.push(
        `Maghrib ("${extractedMaghrib}") could not be parsed — kept existing value.`
      );
    } else if (aMins !== null && (jMins < aMins - 30 || jMins > aMins + 60)) {
      warnings.push(
        `Maghrib (${extractedMaghrib}) falls outside today's sunset window — kept existing value.`
      );
    } else {
      next.maghrib = formatMinutesTo12h(jMins);
    }
  } else if (
    Number.isFinite(extracted.maghribOffset) &&
    extracted.maghribOffset >= 0 &&
    extracted.maghribOffset <= MAGHRIB_OFFSET_MAX
  ) {
    next.maghribOffset = Math.round(extracted.maghribOffset);
    next.maghrib = addMinutesToTime(adhan.maghrib, next.maghribOffset);
  } else {
    warnings.push(
      `Maghrib offset (+${extracted.maghribOffset}m) must be +0 to +${MAGHRIB_OFFSET_MAX}m — kept +${fallback.maghribOffset}m.`
    );
  }

  return { timetable: next, warnings };
}

function areTimetablesEqual(a: PrayerTimetable, b: PrayerTimetable): boolean {
  return (
    a.fajr.trim().toUpperCase() === b.fajr.trim().toUpperCase() &&
    a.dhuhr.trim().toUpperCase() === b.dhuhr.trim().toUpperCase() &&
    a.asr.trim().toUpperCase() === b.asr.trim().toUpperCase() &&
    (a.maghrib ?? "").trim().toUpperCase() === (b.maghrib ?? "").trim().toUpperCase() &&
    a.maghribOffset === b.maghribOffset &&
    a.isha.trim().toUpperCase() === b.isha.trim().toUpperCase() &&
    a.jumuah.trim().toUpperCase() === b.jumuah.trim().toUpperCase()
  );
}

/**
 * Applies saved masjid name, area, and timetable updates immediately while
 * retaining previousTimetable so community flagging can still roll back if needed.
 */
export function applyMasjidTimetableUpdate(
  masjid: MasjidRecord,
  newTimetable: PrayerTimetable,
  _authorName = "You",
  metadata?: { name: string; area: string }
): { updated: MasjidRecord; mode: "applied" | "pending_quorum" } {
  const nextName = metadata?.name.trim() || masjid.name;
  const nextArea = metadata?.area.trim() || masjid.area;
  const timetableChanged = !areTimetablesEqual(masjid.timetable, newTimetable);

  if (!timetableChanged) {
    return {
      mode: "applied",
      updated: {
        ...masjid,
        name: nextName,
        area: nextArea,
        updatedLabel: "Updated just now",
        confirmCount: Math.max(1, masjid.confirmCount),
      },
    };
  }

  return {
    mode: "applied",
    updated: {
      ...masjid,
      name: nextName,
      area: nextArea,
      previousTimetable: masjid.timetable,
      timetable: newTimetable,
      updatedLabel: "Updated just now",
      confirmCount: Math.max(1, masjid.confirmCount),
      confirmedByMe: true,
      flagCount: 0,
      flaggedByMe: false,
      rollbackNotice: undefined,
      pendingProposal: null,
    },
  };
}

/**
 * Confirm either a pending proposal (quorum = 2) or the active verified timetable.
 */
export function confirmMasjidRecord(masjid: MasjidRecord): MasjidRecord {
  if (masjid.pendingProposal) {
    const nextConfirms = masjid.pendingProposal.confirmations + 1;
    if (nextConfirms >= 2) {
      return {
        ...masjid,
        previousTimetable: masjid.timetable,
        timetable: masjid.pendingProposal.timetable,
        pendingProposal: null,
        verified: true,
        updatedLabel: "Updated just now",
        confirmCount: masjid.confirmCount + 1,
        confirmedByMe: true,
        flagCount: 0,
        flaggedByMe: false,
        rollbackNotice: undefined,
      };
    }
    return {
      ...masjid,
      pendingProposal: {
        ...masjid.pendingProposal,
        confirmations: nextConfirms,
        confirmedByMe: true,
      },
    };
  }

  if (masjid.confirmedByMe) return masjid;

  const nextCount = masjid.confirmCount + 1;
  return {
    ...masjid,
    confirmCount: nextCount,
    confirmedByMe: true,
    verified: nextCount >= 2,
    rollbackNotice: undefined,
  };
}

/**
 * 2-Flag Automatic Rollback:
 * When flagCount reaches 2, revert automatically to previousTimetable.
 */
export function flagMasjidWrongTime(masjid: MasjidRecord): {
  updated: MasjidRecord;
  rolledBack: boolean;
} {
  const nextFlags = masjid.flagCount + 1;

  if (nextFlags >= 2) {
    const revertedTable = masjid.previousTimetable ?? masjid.timetable;
    return {
      rolledBack: true,
      updated: {
        ...masjid,
        timetable: revertedTable,
        pendingProposal: null,
        flagCount: 0,
        flaggedByMe: false,
        updatedLabel: "Rolled back just now",
        rollbackNotice: "2 flags reached — auto-reverted to previous verified times.",
      },
    };
  }

  return {
    rolledBack: false,
    updated: {
      ...masjid,
      flagCount: nextFlags,
      flaggedByMe: true,
      rollbackNotice: "Flagged (1/2). One more flag triggers automatic rollback.",
    },
  };
}

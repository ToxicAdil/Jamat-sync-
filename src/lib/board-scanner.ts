import { filterExtractedTimetable } from "@/lib/masjid-validation";
import type { DailyAdhanTimes, PrayerTimetable } from "@/lib/types";

const MAX_BOARD_DIMENSION = 1280;
const JPEG_QUALITY = 0.78;

/**
 * Compresses a masjid noticeboard photo client-side before upload so scanning
 * remains fast on mobile networks and stays well under serverless payload limits.
 */
export async function compressBoardImage(file: File): Promise<File> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return file;
  }
  if (!file.type.startsWith("image/") || file.size <= 180 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const scale = Math.min(
          1,
          MAX_BOARD_DIMENSION / Math.max(img.width, img.height)
        );
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }

        ctx.drawImage(img, 0, 0, targetW, targetH);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob || blob.size >= file.size) {
              resolve(file);
              return;
            }
            const compressed = new File(
              [blob],
              file.name.replace(/\.[^.]+$/, "") + ".jpg",
              { type: "image/jpeg" }
            );
            resolve(compressed);
          },
          "image/jpeg",
          JPEG_QUALITY
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

export interface ScanBoardOutcome {
  ok: boolean;
  timetable?: PrayerTimetable;
  statusMessage: string;
  warnings: string[];
}

/**
 * Compresses the photo, posts it to /api/scan-timetable, and validates extracted
 * timings against today's Adhan window before pre-filling any form inputs.
 */
export async function scanMasjidBoardPhoto(
  file: File,
  currentTimetable: PrayerTimetable,
  adhanTimes: DailyAdhanTimes
): Promise<ScanBoardOutcome> {
  try {
    const compressed = await compressBoardImage(file);
    const formData = new FormData();
    formData.append("file", compressed);

    const res = await fetch("/api/scan-timetable", {
      method: "POST",
      body: formData,
    });

    const data = (await res.json()) as {
      timetable?: PrayerTimetable;
      note?: string;
      error?: string;
      demoFallback?: boolean;
    };

    if (!res.ok || !data.timetable) {
      return {
        ok: false,
        statusMessage: data.error || "Could not read board photo.",
        warnings: [],
      };
    }

    const filtered = filterExtractedTimetable(
      data.timetable,
      currentTimetable,
      adhanTimes
    );

    return {
      ok: true,
      timetable: filtered.timetable,
      statusMessage:
        data.note || "Timetable auto-filled and validated against Adhan window.",
      warnings: filtered.warnings,
    };
  } catch {
    return {
      ok: false,
      statusMessage: "Offline — please enter timings manually.",
      warnings: [],
    };
  }
}

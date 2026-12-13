import { NextResponse } from "next/server";
import type { PrayerTimetable } from "@/lib/types";

const SAMPLE_EXTRACTED_TIMETABLE: PrayerTimetable = {
  fajr: "5:45 AM",
  dhuhr: "1:30 PM",
  asr: "4:45 PM",
  maghribOffset: 7,
  isha: "8:30 PM",
  jumuah: "1:15 PM",
};

function parseGeminiTimetable(rawText: string): PrayerTimetable {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");

  const parsed = JSON.parse(cleaned) as Partial<PrayerTimetable> & {
    maghrib_offset?: number;
  };

  const rawOffset =
    typeof parsed.maghribOffset === "number"
      ? parsed.maghribOffset
      : typeof parsed.maghrib_offset === "number"
      ? parsed.maghrib_offset
      : SAMPLE_EXTRACTED_TIMETABLE.maghribOffset;

  return {
    fajr: parsed.fajr || SAMPLE_EXTRACTED_TIMETABLE.fajr,
    dhuhr: parsed.dhuhr || SAMPLE_EXTRACTED_TIMETABLE.dhuhr,
    asr: parsed.asr || SAMPLE_EXTRACTED_TIMETABLE.asr,
    maghrib: typeof parsed.maghrib === "string" && parsed.maghrib.trim() ? parsed.maghrib.trim() : undefined,
    maghribOffset: Math.max(0, Math.min(25, Math.round(rawOffset))),
    isha: parsed.isha || SAMPLE_EXTRACTED_TIMETABLE.isha,
    jumuah: parsed.jumuah || SAMPLE_EXTRACTED_TIMETABLE.jumuah,
  };
}

export async function POST(request: Request) {
  try {
    let imageBase64 = "";
    let mimeType = "image/jpeg";

    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      if (file instanceof File) {
        const buffer = await file.arrayBuffer();
        imageBase64 = Buffer.from(buffer).toString("base64");
        mimeType = file.type || "image/jpeg";
      }
    } else {
      const body = (await request.json()) as {
        imageBase64?: string;
        mimeType?: string;
      };
      if (body.imageBase64) {
        imageBase64 = body.imageBase64.replace(/^data:[^;]+;base64,/, "");
      }
      if (body.mimeType) {
        mimeType = body.mimeType;
      }
    }

    if (!imageBase64) {
      return NextResponse.json(
        { error: "Please upload or capture a masjid timetable board photo." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({
        demoFallback: true,
        timetable: SAMPLE_EXTRACTED_TIMETABLE,
        note: "A valid GEMINI_API_KEY is needed for live AI board scanning — sample times pre-filled, or enter timings manually.",
      });
    }

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text:
                    'Extract Jama\'ah (congregation) prayer timings from this Masjid notice board photo. Return strict JSON with keys: "fajr" (e.g. "5:45 AM"), "dhuhr" ("1:30 PM"), "asr" ("4:45 PM"), "maghrib" (clock time string like "5:42 PM", or omit if only offset is shown), "maghrib_offset" (integer minutes after sunset, e.g. 7), "isha" ("8:30 PM"), "jumuah" ("1:15 PM").',
                },
                {
                  inlineData: {
                    mimeType,
                    data: imageBase64,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1,
          },
        }),
      }
    );

    if (!geminiRes.ok) {
      if (
        geminiRes.status === 400 ||
        geminiRes.status === 401 ||
        geminiRes.status === 403
      ) {
        return NextResponse.json({
          demoFallback: true,
          timetable: SAMPLE_EXTRACTED_TIMETABLE,
          note: "A valid Gemini API key (GEMINI_API_KEY) is needed for live AI scanning — sample times pre-filled, or edit manually below.",
        });
      }

      return NextResponse.json(
        {
          error:
            "Gemini Vision could not read the image. Try a clearer photo or enter timings manually.",
        },
        { status: 502 }
      );
    }

    const payload = (await geminiRes.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return NextResponse.json(
        {
          error:
            "No timetable data detected in image. You can enter timings manually below.",
        },
        { status: 422 }
      );
    }

    const timetable = parseGeminiTimetable(rawText);

    return NextResponse.json({
      demoFallback: false,
      timetable,
      note: "Auto-filled from Masjid board photo via Gemini Vision.",
    });
  } catch {
    return NextResponse.json(
      {
        error:
          "Failed to process timetable photo. Please enter timings manually below.",
      },
      { status: 500 }
    );
  }
}

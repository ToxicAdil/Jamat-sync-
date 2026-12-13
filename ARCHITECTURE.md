# Jama'ah Sync — Architecture & Engineering Contract (`ARCHITECTURE.md`)

> Zero-lag speed, offline-first resilience, Waze-style crowdsourced Masjid verification, and the 4 Stitch UI polish fixes.

---

## 1. Zero-Lag UI Interactions (0 ms Perceived Latency)

- **Optimistic 1-Tap Salah Attendance Polls:**
  - Tapping `✅ Joining`, `⏳ 5m Late`, or `❌ Out` mutates React state and `localStorage` immediately in **0 ms** (`state-change` transition `120ms ease-out`), updating the hero joining count, avatar stack, and `"Nudge Group (N pending)"` counter synchronously before any background network sync.
  - Rollback only occurs if an explicit server conflict rejects the mutation.
- **Instant Tab & Sheet Switching:**
  - Primary navigation (`Today`, `Masjids`, `Learn`, `Hadith`) switches views client-side without full-page reloads or network waterfalls, keeping the sticky header and fixed 4-tab bottom nav mounted.
  - Bottom sheets (`Group Quick Chat`, `Update Masjid Timings`, `Add Masjid`, `Quick Read Drawer`) open cleanly over an optimistic dimmed backdrop.
- **Zero Layout Shift (CLS = 0):**
  - All countdowns (`00:42:18`) and timetable slots use `tabular-nums` and fixed-height containers (`min-h-[44px]`, fixed card paddings).
  - Theme switching updates `document.documentElement.dataset.theme` (`emerald` | `parchment` | `madinah` | `kiswah`) bound to Tailwind CSS v4 `@theme inline` CSS custom properties — **0 ms**, zero DOM reflow.

---

## 2. Offline-First & Monthly Caching Strategy

### A. Monthly AlAdhan Prayer Times (`calendarByCity`)
- Endpoint: `https://api.aladhan.com/v1/calendarByCity/{year}/{month}?city={city}&country={country}&method={method}` (default: `Bhopal`, `India`, `method=1` University of Islamic Sciences, Karachi).
- **Cache Key:** `jamaah_sync_aladhan_{city}_{year}-{month}` in `localStorage`.
- **Fetch Policy:**
  1. On boot, read today's date from the cached monthly JSON immediately (**0 ms** render).
  2. If the current month's cache is missing or stale, fetch the full month (28–31 days) once in the background and persist it.
  3. If offline (`navigator.onLine === false` or fetch fails), fall back seamlessly to the cached month or an embedded deterministic fallback schedule so the countdown timer never breaks.

### B. Static Offline Knowledge Bundles
- **Learn Namaz (`src/data/learn-namaz.ts`):** Complete 9-step Salah guide (Niyyah, Takbir, Qiyam, Ruku, Qaumah, Sujood, Jalsa, Tashahhud, Salam), 8-step Wudu Guide, and 5-prayer Rak'ah Chart (Sunnah/Fard/Witr).
- **Daily Hadith & Quick Reads (`src/data/hadith-data.ts`):** Curated Hadith collection with verified Bukhari/Muslim citations and full 2-minute educational articles.
- Zero external API dependency for learning or reading offline.

### C. Audio & Service Worker (`public/sw.js` + `public/manifest.json`)
- **Adhan Audio Engine (`src/lib/adhan-audio.ts`):** Plays a gentle cached Adhan chime (`/audio/adhan-chime.wav` generated/precached locally) or clean Web Audio API harmonic chime fallback when audio files aren't decoded, plus Web Speech API (`speechSynthesis`) at `0.75x` or `1.0x` for Arabic/transliteration pronunciation in Learn Namaz.
- **Service Worker (`public/sw.js`):**
  - **Install:** Precaches `/`, `/manifest.json`, `/icons/icon-192.svg`, `/icons/icon-512.svg`, and `/audio/adhan-chime.wav`.
  - **Fetch:** Cache-First for static assets, fonts, icons, and audio; Network-First with Cache Fallback for navigation; Stale-While-Revalidate for AlAdhan monthly JSON responses.

---

## 3. Waze-Style Crowdsourced Masjid Verification

### A. Adhan-Window Validation (`src/lib/masjid-validation.ts`)
Every submitted Jama'ah timing edit is validated against the day's astronomical Adhan times before acceptance:
- **Fajr:** Between Fajr Adhan and `Adhan + 60 min` (before Sunrise)
- **Dhuhr:** Between Dhuhr Adhan and `Adhan + 90 min`
- **Asr:** Between Asr Adhan and `Adhan + 90 min`
- **Maghrib Offset:** `+0 min` to `+20 min` after Maghrib Adhan
- **Isha:** Between Isha Adhan and `Adhan + 120 min`
- **Jumu'ah Khutbah:** `12:00 PM` to `2:45 PM`

Invalid times surface an inline error immediately without corrupting verified records.

### B. 2-Person Confirmation Quorum
- **Established Masjids (`confirmCount >= 2`):** Submitted edits enter a `pendingProposal` state on the masjid card (`"1/2 confirmations needed"`). Once a second distinct community member taps `"Confirm Accurate"` (reaching quorum = 2), the proposed timings promote automatically to the live verified timetable and save the previous timetable in `previousTimetable`.
- **New / Unverified Masjids (`confirmCount < 2`):** Updates apply immediately while displaying `"Needs verification"` until 2 confirmations are recorded.

### C. 2-Flag Automatic Rollback
- Each Masjid card includes a `"Flag wrong time"` control.
- Tapping `"Flag wrong time"` increments `flagCount` (persisted per user/session to prevent duplicate self-flags).
- At **`flagCount >= 2`**, the masjid automatically rolls back to `previousTimetable` (if available), resets `flagCount` to `0`, and marks status as `"Rolled back after community flags — please re-verify"`.

### D. Gemini Vision Board Scanning (`/api/scan-timetable`)
- Route: `POST /api/scan-timetable` (`src/app/api/scan-timetable/route.ts`).
- Accepts `{ imageBase64, mimeType }` (or `multipart/form-data` image upload) from the `"📷 Scan Masjid Board Photo (Auto-Fill with AI)"` button.
- Calls Gemini Vision (`gemini-2.5-flash` via Google Generative Language REST API when `process.env.GEMINI_API_KEY` is present) with strict JSON schema prompting to extract:
  ```json
  {
    "fajr": "5:45 AM",
    "dhuhr": "1:30 PM",
    "asr": "4:45 PM",
    "maghribOffset": 7,
    "isha": "8:30 PM",
    "jumuah": "1:15 PM",
    "confidence": "high"
  }
  ```
- When `GEMINI_API_KEY` is not configured in local dev, returns a clearly flagged structured response (`demoFallback: true`) or clear guidance so the UI remains testable without crashing.

---

## 4. The 4 Stitch UI Polish Fixes

1. **Shortened Hero Jama'ah Pill (`Today` Screen):**
   - Rendered as **`Jama'ah 4:45 PM`** (removing `• Noor Masjid` from inside the narrow flex pill since the linked masjid already appears in the top header chip), preventing text truncation or overflow on `390px` viewports.
2. **Live Member Count Badge (`Today` & `Quick Chat`):**
   - Header displays dynamic `"{dateLabel} • {memberCount} members"` synced to the squad member state (and optional Supabase Realtime channel `squad:{inviteCode}` when `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY` are configured).
3. **`"Flag wrong time"` Link on Masjid Cards (`Masjids` Screen):**
   - Placed inline inside the Trust & Freshness footer beside `"Updated Xd ago • Confirmed by N people"`, wired directly to the 2-flag automatic rollback engine with immediate visual feedback.
4. **Scrollable Update Masjid Bottom Sheet (`Update Masjid Timings` Modal):**
   - Modal container uses **`max-h-[85vh] overflow-y-auto`** with sticky drag handle/header so all 5 prayer rows, Maghrib offset stepper, Jumu'ah input, AI Board Scan button, and Emerald Submit button scroll smoothly on compact mobile screens without clipping.

---

## 5. Project Structure (`src/`)

```text
jamaah-sync/
├── DESIGN.md
├── ARCHITECTURE.md
├── package.json
├── public/
│   ├── manifest.json
│   ├── sw.js
│   ├── audio/adhan-chime.wav
│   └── icons/
│       ├── icon-192.svg
│       └── icon-512.svg
└── src/
    ├── app/
    │   ├── layout.tsx              # Plus Jakarta Sans, Spline Sans Mono, Noto Naskh Arabic, PWA meta, default emerald theme
    │   ├── globals.css             # Tailwind v4 @import "tailwindcss" + @theme inline + 4 data-theme blocks
    │   ├── page.tsx                # Main PWA shell orchestrating all 6 Stitch screens & sheets
    │   └── api/
    │       └── scan-timetable/
    │           └── route.ts        # Gemini Vision Masjid notice board OCR endpoint
    ├── components/
    │   ├── HeaderThemeSwitcher.tsx # 4-swatch palette pill (emerald, parchment, madinah, kiswah)
    │   ├── BottomNav.tsx           # Fixed 4-tab navigation (Today, Masjids, Learn, Hadith)
    │   ├── TodayScreen.tsx         # Screen 1: Hero countdown, 1-tap Salah polls, nudge
    │   ├── MasjidsScreen.tsx       # Screen 2: Search, area chips, 5-col timetables, quorum & flag rollback
    │   ├── LearnNamazScreen.tsx    # Screen 3: 9-step Salah + SVG postures, Wudu, Rak'ah chart, audio player
    │   ├── HadithScreen.tsx        # Screen 4: Featured Hadith card + 2-min quick reads + reader drawer
    │   ├── UpdateMasjidSheet.tsx   # Screen 5: Scrollable max-h-[85vh] modal + Gemini board scan + validation
    │   ├── AddMasjidSheet.tsx      # Add new community masjid modal
    │   └── QuickChatSheet.tsx      # Screen 6: Group quick chat sheet + 1-tap status chips
    ├── data/
    │   ├── initial-data.ts         # Default Hostel Squad, Masjids, and fallback AlAdhan timings
    │   ├── learn-namaz.ts          # Offline 9-step Salah, 8-step Wudu, Rak'ah Chart JSON
    │   └── hadith-data.ts          # Offline Hadith collection & 2-Minute Quick Read articles
    └── lib/
        ├── aladhan.ts              # Monthly calendarByCity fetcher + localStorage cache
        ├── adhan-audio.ts          # Offline Adhan chime + Web Audio synthesis + Speech pronunciation
        ├── masjid-validation.ts    # Adhan-window validator + 2-confirm quorum + 2-flag rollback logic
        ├── supabase.ts             # Optional Supabase client & Realtime squad sync with local fallback
        └── types.ts                # Shared TypeScript interfaces
```

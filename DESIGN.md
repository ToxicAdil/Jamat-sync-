# Jama'ah Sync — Design System (`DESIGN.md`)

> Extracted from Stitch Project `3339210708728703387` (**"Jama'ah Sync Prayer App"**) across all 6 mobile screens (`390px` mobile-first viewport).

---

## 1. Visual Direction & Theme Architecture

**Midnight Emerald (`data-theme="emerald"`)** is the **mandatory default theme**, establishing a calm, distraction-free nocturnal masjid aesthetic with warm amber urgency accents and high-contrast emerald confirmation states.

### 4-Theme Instant CSS Variable System (Tailwind CSS v4 `@theme inline`)

Theme switching mutates `data-theme` on `<html>` (`emerald` | `parchment` | `madinah` | `kiswah`) and persists in `localStorage` (`jamaah_sync_theme`). Because all Tailwind color utilities bind to CSS custom properties via `@theme inline`, switching themes takes **0 ms** with zero re-renders or layout shift.

| Token | Midnight Emerald (`emerald`, **Default**) | Warm Parchment (`parchment`) | Madinah Night (`madinah`) | Kiswah Noir (`kiswah`) |
| :--- | :--- | :--- | :--- | :--- |
| `--color-surface` | `#091512` | `#FAF7F2` | `#07111E` | `#09090B` |
| `--color-surface-container-low` | `#0D1C18` | `#F4EFE6` | `#0B1726` | `#0F0F13` |
| `--color-surface-container` | `#11221D` | `#EDE6D8` | `#0F1E31` | `#141419` |
| `--color-surface-container-high` | `#162B25` | `#E4DBC9` | `#162941` | `#1C1C22` |
| `--color-surface-container-highest` | `#1E352F` | `#D8CDB8` | `#1D3552` | `#26262E` |
| `--color-outline` | `#1E352F` | `#D7CBB5` | `#1D334E` | `#27272E` |
| `--color-outline-variant` | `#27332F` | `#C4B69D` | `#264162` | `#33333D` |
| `--color-on-surface` | `#F8FAFC` | `#18181B` | `#F8FAFC` | `#FAFAFA` |
| `--color-on-surface-muted` | `#94A3B8` | `#57534E` | `#94A3B8` | `#A1A1AA` |
| `--color-primary` | `#F59E0B` | `#D97706` | `#F59E0B` | `#EAB308` |
| `--color-on-primary` | `#091512` | `#FFFFFF` | `#07111E` | `#09090B` |
| `--color-primary-container` | `#2A1700` | `#FEF3C7` | `#291A04` | `#272004` |
| `--color-on-primary-container` | `#FFB95F` | `#92400E` | `#FCD34D` | `#FDE047` |
| `--color-secondary` | `#10B981` | `#059669` | `#14B8A6` | `#10B981` |
| `--color-on-secondary` | `#091512` | `#FFFFFF` | `#07111E` | `#09090B` |
| `--color-secondary-container` | `#003824` | `#D1FAE5` | `#042F2E` | `#022C22` |
| `--color-on-secondary-container` | `#6FFBBE` | `#065F46` | `#5EEAD4` | `#6EE7B7` |
| `--color-error` | `#DE3730` | `#DC2626` | `#EF4444` | `#EF4444` |
| `--color-on-error` | `#070707` | `#FFFFFF` | `#07111E` | `#09090B` |
| `--color-error-container` | `#410002` | `#FEE2E2` | `#450A0A` | `#450A0A` |
| `--color-on-error-container` | `#FFDAD6` | `#991B1B` | `#FECACA` | `#FECACA` |

### Header Theme Switcher Control
- Placed cleanly in the top sticky header as a **compact 4-swatch palette pill** (`min-h-[32px]`, 4 circular color dots representing `emerald`, `parchment`, `madinah`, `kiswah`).
- Active swatch displays a `2px` ring in `--color-primary` with `ring-offset-1`.

---

## 2. Typography & Scale

### Font Families
- **Display / Headline / Title / Body / Label:** `"Plus Jakarta Sans"`, `sans-serif` (weights: `400`, `500`, `600`, `700`)
- **Arabic Script (Duas & Adhkar):** `"Noto Naskh Arabic"`, `serif` (weights: `500`, `600`, `700`, `dir="rtl"`, `lang="ar"`)
- **Tabular / Mono Timers:** `"Spline Sans Mono"`, `monospace` (`500`) + `tabular-nums` on all countdowns and prayer timestamps
- **Iconography:** Material Symbols Outlined (clean SVG/symbol equivalents with consistent `1em` inline alignment)

### Type Tokens
| Token | Size / Line-Height | Tracking | Weight | Usage |
| :--- | :--- | :--- | :--- | :--- |
| `display-lg` | `44px / 48px` | `-1px` | `700` | Large countdown (desktop/tablet) |
| `display-lg-mobile` | `32px / 36px` | `-0.75px` | `700` | Hero countdown timer (`00:42:18`) |
| `headline-lg` | `24px / 32px` | `-0.25px` | `700` | Page titles (`Local Masjids`, `Learn Namaz`), Arabic prayer phrases |
| `headline-md` | `20px / 28px` | `-0.15px` | `600` | Featured Hadith quote, posture step title |
| `title-lg` | `18px / 24px` | `0px` | `600` | Section headers (`Daily Salah Polls`), Masjid card titles |
| `title-md` | `16px / 22px` | `0px` | `600` | Prayer row labels (`Fajr`, `Dhuhr`), Quick Read titles |
| `body-lg` | `16px / 24px` | `0px` | `400` | Long-form article body |
| `body-md` | `14px / 20px` | `0px` | `400` | Chat messages, transliteration, translation, search input |
| `body-sm` | `12px / 16px` | `0.1px` | `400` | Subtitles, metadata (`Ashoka Garden • 350m away`) |
| `label-lg` | `14px / 20px` | `0.1px` | `600` | Primary full-width CTA labels |
| `label-md` | `12px / 16px` | `0.25px` | `600` | Chips, button labels, timestamps |
| `label-sm` | `11px / 14px` | `0.5px` | `600` | Badges, poll buttons, bottom nav labels, timetable grid |

---

## 3. Radii, Spacing & Motion Tokens

- **Container Width:** `max-w-[390px] mx-auto min-h-screen` (mobile-first PWA shell centered on desktop viewports)
- **Radii:** `sm: 6px`, `DEFAULT: 10px`, `md: 12px`, `lg: 16px`, `xl: 20px` (bottom sheet top corners), `full: 9999px`
- **Spacing:** `gutter-xs: 4px`, `gutter-sm: 8px`, `gutter-md: 12px`, `gutter-lg: 16px`, `gutter-xl: 24px`, `section: 24px`, `page-margin: 16px`
- **Motion:**
  - `state-change`: `120ms ease-out`
  - `surface-enter`: `220ms cubic-bezier(0.2, 0, 0, 1)`
  - `surface-exit`: `150ms cubic-bezier(0.3, 0, 1, 1)`
- **Minimum Touch Target:** `44px × 44px` on all primary interactive buttons, tabs, and poll toggles; `36px` on compact header chips.

---

## 4. Screen-by-Screen Stitch Layout Blueprint

### Screen 1: Jama'ah Sync — Today (`node_16159158789258872196`)
1. **Sticky Header (`bg-surface/95 border-b border-outline`):**
   - Row 1: Left squad invite chip (`Hostel Squad • FAJR42` + copy icon), Right linked masjid chip (`mosque` icon + `Noor Masjid`) + compact **4-swatch theme palette button**.
   - Row 2: Date & live member count (`Friday, Dec 11 • 5 members`) + glowing amber Adhan speaker pill (`Adhan Audio ON` / `OFF`).
2. **Hero Countdown Card:**
   - Dual-layer gradient border (`135deg`, emerald `rgba(16,185,129,0.65)` to amber `rgba(245,158,11,0.65)`).
   - Header: `NEXT JAMA'AH • ASR` (`text-primary uppercase`) + live green dot pill (`4 Joining`).
   - Live `tabular-nums` display timer (`00:42:18`).
   - Side-by-side time pills: `Adhan 4:18 PM` + shortened **`Jama'ah 4:45 PM`** (Polish Fix #1 — zero truncation).
   - Footer CTAs: Full-flex amber `Nudge Group (3 pending)` + secondary `Quick Chat` button.
3. **Daily Salah Polls (5 cards: Fajr, Dhuhr, Asr, Maghrib, Isha):**
   - Completed prayers (`Fajr`, `Dhuhr`): muted elevated card with emerald `check_circle`, `Prayed together • 5/6`, and timestamp.
   - Active prayer (`Asr`): highlighted `border-secondary/60` card with `Active` amber badge, 3 segmented 1-tap poll buttons (`✅ Joining`, `⏳ 5m Late`, `❌ Out`), overlapping initial avatars (`A`, `H`, `B`, `Z`), and joining summary.
   - Upcoming prayers (`Maghrib`, `Isha`): icon circle + `Upcoming • Poll opens at ...` + Jama'ah time.
4. **Fixed 4-Tab Bottom Navigation (`Today`, `Masjids`, `Learn`, `Hadith`).**

### Screen 2: Jama'ah Sync — Masjids (`node_11353444138967098277`)
1. **Sticky Header:** `Local Masjids` title + compact 4-swatch theme switcher + amber `+ Add Masjid` CTA.
2. **Search & Area Filters:** Pill search bar (`Search masjid or area...`) + horizontally scrollable chips (`Nearby`, `Ashoka Garden`, `MP Nagar`, `Verified`).
3. **Masjid Schedule Cards:**
   - Card header: Masjid name, area & distance (`Ashoka Garden • 350m away`), status pill (`Linked to Your Group` or `10 min walk`).
   - **5-Column Jama'ah Timetable Grid:** Fajr, Dhuhr, Asr (highlighted in `primary-container/60 border-primary/40`), Maghrib (`+7m` / `+5m`), Isha.
   - **Jumu'ah Khutbah pill:** `Jumu'ah Khutbah • 1:15 PM`.
   - **Trust & Freshness Footer:** `Updated 2d ago • Confirmed by 8 people` + subtle **`Flag wrong time`** action link (Polish Fix #3) + action buttons (`Confirm Accurate` emerald + `Suggest Edit / Scan Board` amber).

### Screen 3: Jama'ah Sync — Learn Namaz (`node_1569087373182093552`)
1. **Sticky Header:** `Learn Namaz` + theme switcher + `Step 4 of 9` pill badge.
2. **3-Tab Segmented Switcher:** `Step-by-Step Salah` | `Wudu Guide` | `Rak'ah Chart`.
3. **Interactive Posture Step Card:**
   - Centered circular badge containing clean minimalist SVG posture diagram (e.g., Ruku bowing at 90°) + posture cue caption (`Back flat • Hands resting on knees`).
   - Step header (`4. Ruku (Bowing)`) + emerald count pill (`Recite 3 times`).
   - Arabic Text Box (`Noto Naskh Arabic`, RTL, `سُبْحَانَ رَبِّيَ الْعَظِيمِ`) + amber italic transliteration + muted English meaning.
   - **Audio Pronunciation Bar:** Play/Pause amber circle, 14-bar waveform progress indicator, duration (`0:04`), and `Slow 0.75x` / `1.0x` toggle pill.
4. **Bottom Step Controls:** 2-column Prev (`← Qiyam`) / Next (`Sujood →`) buttons.

### Screen 4: Jama'ah Sync — Hadith & Reminders (`node_10054506639979857597`)
1. **Sticky Header:** `Daily Hadith & Reminders` + theme switcher + Hijri/Gregorian date (`2 Jumada al-Akhirah 1448 • Fri, Dec 11`).
2. **Featured Hadith of the Day Card:**
   - Gradient border card with subtle geometric 8-point Islamic star SVG watermark at top-right (`opacity-15`).
   - Category pill (`VIRTUES OF JAMA'AH`), `headline-md` Hadith quote, emerald source citation (`Sahih al-Bukhari 645 • Sahih Muslim 650`).
   - Actions: `Share to Group` amber CTA + `Bookmark` icon button.
3. **2-Minute Quick Reads:**
   - Section header with progress (`1 of 3 completed`).
   - Interactive read cards with completion status (`Completed` emerald check vs `Unread` icon), duration badge (`2 min read`, `3 min read`), and modal reader drawer on tap.

### Screen 5: Jama'ah Sync — Update Masjid Timings (`node_3820864561952288248`)
- **Bottom Sheet Modal (`role="dialog"`, `max-h-[85vh] overflow-y-auto` — Polish Fix #4):**
  - Drag handle + header (`Update Noor Masjid`, `Ashoka Garden • Community verified`, close button).
  - Highlighted Amber Banner Button: `📷 Scan Masjid Board Photo (Auto-Fill with AI)` triggering camera/file upload to `/api/scan-timetable`.
  - 5 Prayer Time Inputs (`Fajr`, `Dhuhr`, `Asr`, `Isha`, `Jumu'ah Khutbah`) + interactive `Maghrib offset` (`-` / `+7 min` / `+`) stepper.
  - Full-width Emerald CTA: `Submit & Verify Timing`.

### Screen 6: Jama'ah Sync — Group Quick Chat (`node_6157523480740121106`)
- **Bottom Sheet Modal (`role="dialog"`, `max-h-[82vh]`):**
  - Drag handle + header (`Hostel Squad • Asr Coordination`, `4 members active • Noor Masjid`, close button).
  - Horizontal 1-tap quick status chips (`🚶 Leaving in 5m`, `🕌 At Masjid gate`, `🛵 Need a ride`, `🏠 Praying at home`).
  - Scrollable chat thread with 2-letter initial avatars (`AD`, `HZ`, `BL`, `YOU`) and timestamps.
  - Sticky bottom composer (`Message Hostel Squad...`) with circular amber Send button.

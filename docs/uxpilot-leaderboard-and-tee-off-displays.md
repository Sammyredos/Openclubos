# Openclub Golf — Clubhouse TV Leaderboard & Tee-Off Screen Displays (UX Pilot Design Spec)

> **Purpose:** High-legibility, zero-clutter widescreen TV & tablet display specification (`1920×1080` / `16:9` landscape + responsive `1440×900` desktop) for golf clubhouses, starter tents, and tournament broadcasts. Includes an organized **Pause / Play Auto-Scroll** control, live ticker, flight tee-off queue, and real-time WHS scoring status.

---

## 1. Visual Identity & Color System

- **Typography:** `DM Sans` (Primary UI, tables, scores — `tabular-nums` on every number, tee time, hole, and score) + `Fraunces` (Editorial serif accent for tournament titles and winner callouts).
- **Color Palette:**
  - **Primary Canvas (Clubhouse Dark Mode — Default for TV):** Deep Ink `#0F172A` with Dark Forest gradient accent (`#0F3D2E`)
  - **Elevated Row / Card Surface:** `#162235` with `1px` crisp emerald hairline border `rgba(225, 239, 229, 0.12)`
  - **Zebra Alternate Row:** `#111C2D`
  - **Primary Brand Emerald:** `#009A60` (Live indicator, positive accents, primary buttons)
  - **Signature Lime Highlight:** `#C9F26B` (Active Tee-Off badge, Leader highlight, Pause/Play active pill, Under-Par hero emphasis)
  - **Score Semantic Colors:**
    - **Under Par (`-1`, `-2`, …):** `#C9F26B` (Lime) or `#4ADE80` (Bright Emerald)
    - **Even Par (`E`):** `#F8FAFC` (Crisp White)
    - **Over Par (`+1`, `+2`, …):** `#FDA4AF` (Soft Rose)
    - **Disqualified / Withdrawn / No-Return (`DQ`, `WD`, `NR`):** `bg-rose-500/15 text-rose-300 border border-rose-400/30`
- **Legibility Rule (3-Meter TV Distance):** Minimum body row text `18px–22px`, primary score numbers `24px–28px` bold `tabular-nums`, generous vertical row padding (`16px–20px`) so scores never crowd.

---

## 2. Shared Top Control Bar (Both Screens — Fixed `76px` Height)

Organize the top bar cleanly into **3 balanced zones** (`flex items-center justify-between px-8 border-b border-white/10 bg-[#0B1220]/95`):

1. **Left — Tournament Identity:**
   - Square `44×44` rounded-xl Club Crest / Logo container (`bg-white p-1.5`)
   - **Tournament Name** (`22px` Semibold White, e.g., `Ikoyi Club Championship 2026`)
   - **Metadata Sub-line** (`13px` `#94A3B8`): `Ikoyi Golf Club · Round 2 of 4 · Par 72 · Stroke Play`
2. **Center — Screen Mode Switcher (Segmented Pill):**
   - `[ Live Leaderboard ]` | `[ Tee-Off & Flights ]` | `[ Split View ]`
   - Active pill: `bg-[#C9F26B] text-[#0F3D2E] font-semibold`
   - Inactive pill: `text-white/70 hover:text-white`
3. **Right — Live Status + Playback / Pause Controls:**
   - **LIVE Pill:** Pulsing `8px` `#4ADE80` dot + `LIVE` + live clock (`10:42 AM`)
   - **Auto-Scroll Pause / Play Button (REQUIRED):**
     - Clear tactile pill button (`h-11 px-4 rounded-xl border`) showing:
       - **When Running:** `⏸` (**Pause Icon**, solid two-bar pause glyph) + label `Pause` (`bg-white/10 border-white/15 text-white hover:bg-white/15`)
       - **When Paused:** `▶` (**Play Icon**) + label `Paused` with amber/lime highlight (`bg-[#C9F26B] text-[#0F3D2E] font-semibold`) + subtle `PAUSED` badge next to the progress bar so spectators and marshals immediately know auto-rotation is frozen on the current page.
   - **Page Indicator & Manual Step Arrows:** `<` `Page 1 / 4` `>` (allows staff to manually jump pages even while paused)
   - **Fullscreen Toggle Icon** (`Maximize2` / `Minimize2`)

> **Auto-Scroll Progress Bar:** A sleek `3px` lime (`#C9F26B`) progress bar runs directly along the bottom edge of the Top Control Bar, smoothly filling over `12s` per page — and **freezing visually** with a dim amber pulse whenever the **Pause** icon is toggled on.

---

## 3. Screen A: Live Leaderboard Display (`#leaderboard-display`)

### A. Division & Cut Summary Strip (`48px` height, below Top Bar)
- Left: Division tabs (`Overall`, `Pro-Am Tour`, `Division 1 (0–12)`, `Division 2 (13–24)`, `Ladies`) — active division highlighted in `#009A60`.
- Right: Compact KPI badges (`128 Players` · `Projected Cut: +4` · `Leader: -7 (T. Adeyemi)` · `Last Updated: Just now`).

### B. Main Leaderboard Table (Clean 8-Column Grid, 10–12 Rows Per Page)

| Col | Header | Alignment | Content & Styling |
| --- | --- | --- | --- |
| 1 | `POS` | Center (`72px`) | Rank (`1`, `T2`, `3`) in `22px` bold. `#1` gets a subtle `#C9F26B` lime rank pill (`bg-[#C9F26B] text-[#0F3D2E]`). |
| 2 | `MOV` | Center (`56px`) | Rank movement delta: `▲ 2` (emerald), `▼ 1` (rose), or `—` (muted slate). |
| 3 | `PLAYER` | Left (Flex) | `40×40` circular avatar (or emerald initials), **Player Full Name** (`20px` medium white), subtle club/category tag (`PRO`, `CAT 1`, `Ikoyi GC` in `12px` muted). |
| 4 | `HCP` | Center (`72px`) | Playing handicap (`0`, `6`, `14`) in `16px` `#94A3B8` `tabular-nums`. |
| 5 | `THRU` | Center (`84px`) | Hole progress (`F` for Finished, `14`, `10*` for Back 9 start, or tee time `11:20` if not started). Active holes pulse softly. |
| 6 | `TODAY` | Center (`92px`) | Current round score to par (`-4`, `E`, `+2`) color-coded. |
| 7 | `GROSS` | Center (`92px`) | Cumulative strokes (`137`, `144`) in `18px` `#CBD5E1` `tabular-nums`. |
| 8 | `TOTAL` | Right (`110px`) | Hero score to par (`-7`, `E`, `+3`) inside a high-contrast pill (`24px` bold `tabular-nums`). |

- **Projected Cut Line Row:** Distinct dashed horizontal divider (`border-dashed border-amber-400/50`) labeled `PROJECTED CUT LINE (+4) — TOP 60 & TIES ADVANCE`.
- **Paused Overlay Toast (Subtle, Non-Blocking):** When **Pause** is clicked, show a compact floating pill in the bottom-right corner (`⏸ Auto-scroll paused · Tap Play to resume`) so it never blocks a single row of scores.

### C. Bottom Sponsor & Recent Birdie Ticker (`52px` height)
- Left badge: `ON THE COURSE` (`bg-[#009A60] text-white`)
- Scrolling live feed of notable moments:
  - `🦅 Eagle on Hole 14 — K. Okafor (-5)` · `🐦 Birdie on Hole 9 — A. Bello (-4)` · `★ Sponsored by Openclub Golf`

---

## 4. Screen B: Tee-Off & Flight Starter Display (`#tee-off-display`)

Designed specifically for the **1st Tee / 10th Tee Starter Tent** and **Clubhouse Lounge** so players never miss their tee time.

### A. Hero "NOW ON THE TEE" Split Banner (Top 32% of Canvas)
Two side-by-side high-impact cards (for **1st Tee** and **10th Tee**, or single wide hero card if 1-tee start):
- **Status Badge:** Pulsing `#C9F26B` pill → `NOW ON THE TEE · HOLE 1` (or `TEE-OFF PAUSED · WEATHER HOLD` in amber if paused/delayed).
- **Big Countdown / Tee Time:** `08:30 AM` (`36px` bold `tabular-nums`) + `Flight #4` pill.
- **4-Player Horizontal Lineup Strip:**
  - Each player shown in a clean mini-card (`Avatar` + `Name` + `HCP` + `Tee Box dot: Blue/White/Red` + `Check-In Status: ✓ Checked In` in emerald or `⏳ Pending` in amber).
- **Next Up Callout Footer:** `ON DECK IN 10 MIN → Flight #5 (08:40 AM): D. Musa, C. Eze, S. Balogun, R. Peters`.

### B. Organized Upcoming Flights Grid (Main Area — 2-Column Structured Cards)
Cleanly separated by **Tee Box / Wave** (`Morning Wave · 1st Tee` on left, `10th Tee / Afternoon Wave` on right) with auto-scroll controlled by the **same Top Bar Pause / Play button**:

Each Flight Card (`rounded-2xl bg-[#162235] border border-white/10 p-5`) displays:
1. **Card Header:**
   - **Tee Time** (`22px` bold `#C9F26B` `tabular-nums`, e.g., `08:50 AM`)
   - **Flight Label** (`Flight #6 · Hole 1`)
   - **Status Pill:**
     - `ON TEE` (`bg-[#C9F26B] text-[#0F3D2E]`)
     - `CALLING` (`bg-amber-400/20 text-amber-300 border border-amber-400/40`) — 10 min before tee-off
     - `SCHEDULED` (`bg-white/10 text-white/80`)
     - `IN PLAY` (`bg-[#009A60]/20 text-[#4ADE80]`)
     - `PAUSED` (`bg-amber-500/20 text-amber-200`) — when starter pauses rotation or tee-off
2. **Player List (Compact 2×2 Grid inside each card):**
   - Player name (`16px` medium white) + `HCP 8` + check-in dot (`●` green checked-in / `○` awaiting).
3. **1-Hour NR Cutoff Notice (Footer Strip):**
   - Subtle starter rule reminder: `Players must report to the starter 10 minutes before tee time · Official 1-hour No-Return (NR) rule applies.`

### C. Pause Controls & Starter Quick-Actions (Right Floating Dock on Tablet/Desktop)
- **Pause Auto-Scroll (`⏸`)**: Freezes screen cycling so golfers crowding around the TV can read their flight calmly without the page flipping away.
- **Weather / Pace Hold Indicator (`⏸ Play Suspended` / `Resumes at 11:15 AM`)**: Optional full-width amber banner directly under the Top Bar when tournament officials pause tee-offs due to lightning or course delay.

---

## 5. UX Pilot Prompt Summary (Ready to Paste)

> Create two dark-mode widescreen (`1920×1080`) Clubhouse TV displays for **Openclub Golf** using deep ink `#0F172A`, forest green `#0F3D2E`, emerald `#009A60`, and signature lime `#C9F26B`, with `DM Sans` (`tabular-nums`) typography:
> 1. **Live Leaderboard Display:** Fixed top control bar with club crest, tournament title, segmented switcher (`Live Leaderboard | Tee-Off & Flights`), pulsing `LIVE` badge, prominent **Pause / Play auto-scroll icon button (`⏸ Pause` / `▶ Paused`)** with a thin lime auto-scroll progress bar, and manual page arrows (`< Page 1/4 >`). Below: division filter tabs, clean 8-column leaderboard table (`POS`, `MOV`, `PLAYER`, `HCP`, `THRU`, `TODAY`, `GROSS`, `TOTAL`) with lime leader badge, dashed projected cut line, subtle bottom-right `Paused` pill when paused, and a bottom live birdie/sponsor ticker.
> 2. **Tee-Off & Flights Display:** Same fixed top control bar with the **Pause / Play icon button**, a hero **"NOW ON THE TEE"** 1st Tee & 10th Tee split banner showing big tee time, flight number, 4 checked-in players with handicaps, and an "On Deck" callout. Below: a clean 2-column grid of upcoming flight cards showing tee time in lime, status pills (`ON TEE`, `CALLING`, `SCHEDULED`, `IN PLAY`, `PAUSED`), and a 2×2 player lineup per flight.

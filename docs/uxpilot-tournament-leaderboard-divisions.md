# UX Pilot Design Brief — OpenClubOS Tournament Leaderboard (Gender & Division Standings Selector)

## 1. Objective & Core UX Pattern
Design the **Gender- & Division-Aware Tournament Leaderboard** for **OpenClubOS** across **both the Mobile App (iOS/Android)** and the **Web Admin / Public Leaderboard** using the **Segmented Control + Full-Width Dropdown Selector** pattern (matching the clean 2-tier `Segmented Toggle + Dropdown` layout).

### Why This Pattern Fits Golf Perfectly
Major mixed tournaments like **Open Masters Invitational 2027** feature **both Men (Male) and Ladies (Female)** competing across multiple playing divisions (**Professional**, **Amateur — Category 1–4**, **Seniors**, **Juniors**, and **Guests**), playing from gender-specific tee boxes (e.g., Men's Championship/Blue/White tees vs. Ladies' Red tees) for separate Men's and Ladies' prizes.

Instead of cluttering the screen with 12+ wrapping filter pills, users get a clean 2-step selector:
1. **Top Segmented Control — Gender Lens (`All` | `Men` | `Ladies`, or `Men` | `Ladies`):**
   - For **Mixed** tournaments: displays a crisp segmented bar **`All`** | **`Men`** | **`Ladies`** (or a 2-way **`Men`** | **`Ladies`** when viewing individual gender prize standings).
   - For **Men-Only (`MALE_ONLY`)** or **Ladies-Only (`FEMALE_ONLY`)** tournaments: automatically hides the redundant gender toggle and shows a subtle badge (`Men's Tournament` / `Ladies' Tournament`) so the UI stays uncluttered.
2. **Full-Width Division Dropdown Selector directly beneath the segmented bar:**
   - Clean bordered select box with a right chevron (`∨`) that dynamically filters its options and player counts based on the active Gender tab!
   - Example dropdown options when **`Men`** is selected in *Open Masters Invitational 2027*:
     - `All Divisions (72 Men)`
     - `Professional (14 Players · Gross Only)`
     - `Amateur — Category 1 · HCP 0–5 (16 Players)`
     - `Amateur — Category 2 · HCP 6–12 (15 Players)`
     - `Amateur — Category 3 · HCP 13–20 (11 Players)`
     - `Amateur — Category 4 · HCP 21–28 (6 Players)`
     - `Seniors (5 Players)`
     - `Juniors (3 Players)`
     - `Guests (2 Players)`
   - Example dropdown options when **`Ladies`** is selected in *Open Masters Invitational 2027*:
     - `All Divisions (24 Ladies)`
     - `Professional (4 Players · Gross Only)`
     - `Amateur — Category 1 · HCP 0–12 (8 Players)`
     - `Amateur — Category 2 · HCP 13–20 (6 Players)`
     - `Amateur — Category 3 · HCP 21–28 (4 Players)`
     - `Seniors (1 Player)`
     - `Juniors (1 Player)`
     - `Guests (0 Players — automatically hidden when empty)`
3. **Independent Per-Gender & Per-Division Standings:**
   - Selecting **`Men` + `Professional`** or **`Ladies` + `Amateur — Category 1`** recalculates the **Current Leader Hero Card**, **Rankings (`1, 2, T3...`)**, **Cut Line (if enabled)**, and **Player Rows** exclusively for that gender + division slice.
   - When **`Professional`** is selected (for Men or Ladies), scoring automatically locks to **Gross** (no handicap strokes applied).
   - When **`Amateur / Seniors / Juniors / Guests`** is selected, players can toggle **Net** vs. **Gross** (if tournament scoring allows both) and see each player's **HCP** clearly.
   - When **`All`** (gender) or **`All Divisions`** is selected, each player row displays compact tags (e.g., `PRO`, `CAT 1`, `SNR`, `JNR`, `GUEST` + subtle `M` / `F` indicator when viewing mixed `All`) so spectators immediately see every golfer's division and field.

---

## 2. Screen 1 — Mobile App Leaderboard (390 × 844 px)

### Design Tokens (Strict Editorial Mobile Theme)
- **Canvas Background:** Warm Cream `#f5f1e6`
- **Card / Surface:** Warm Paper `#fffdf7` (borders `1px solid rgba(15, 61, 46, 0.10)`)
- **Primary Dark Surface & Ink:** Deep Forest `#0f3d2e`
- **Secondary Accent / Labels:** Moss `#1f6b4f`
- **Highlights, Active Badges & Icon Tiles:** Lime `#c9f26b` with `#0f3d2e` text/icons
- **Typography:**
  - **Headings, Hero Scores, Ranks & Leader Name:** `Fraunces` (Editorial Serif, bold/semibold)
  - **UI Labels, Controls, Dropdown, Table Columns:** `Inter` (Sans-serif, 400 / 500 / 600 / 700)

### Layout Structure (Top to Bottom)
1. **Static Pinned Header (`#f5f1e6`):**
   - Left: Circular `40×40` white Back button (`←`) with subtle `#0f3d2e/15` border.
   - Center/Left Title Stack:
     - Eyebrow (`10.5px` uppercase `tracking-[0.16em]` `#1f6b4f` bold): `LIVE LEADERBOARD · FINAL` (with pulsing lime dot when ongoing).
     - Title (`22px` `Fraunces` bold `#0f3d2e`): `Open Masters Invitational 2027`
     - Subtitle (`12px` `Inter` `#0f3d2e/60`): `Calabar Golf Club · Par 72 · 4 Rounds`
   - Right: Circular `40×40` white Share button (`Share2`).

2. **Gender & Division Selector Block (Exact Segmented + Dropdown Pattern):**
   - **Row A — Gender Segmented Control (`h-11`, `rounded-xl`, `bg-[#fffdf7]`, `border border-[#0f3d2e]/15`, `overflow-hidden`, `grid grid-cols-3` for Mixed tournaments or `grid-cols-2` for Men/Ladies):**
     - Segments: **`All (96)`** | **`Men (72)`** | **`Ladies (24)`**
     - Active Segment: Solid Deep Forest `#0f3d2e` fill, crisp white `13.5px` `Inter` semibold text.
     - Inactive Segments: Warm Paper `#fffdf7` fill, `#0f3d2e/65` `13.5px` `Inter` medium text with subtle vertical `1px` dividers (`border-[#0f3d2e]/10`).
   - **Row B — Full-Width Division Dropdown (`mt-2.5`, `h-12`, `rounded-xl`, `bg-[#fffdf7]`, `border border-[#1f6b4f]/35`, `px-4`, `flex items-center justify-between`):**
     - Left: Lime pill badge (`PRO` / `CAT 1` / `SNR` / `JNR` / `GST`) + Selected Division Name (`14px` `Inter` semibold `#0f3d2e`, e.g., `Professional`) + dynamic count (`14 players`, `12px` `#0f3d2e/55`).
     - Right: Clean dark chevron down icon (`∨`).
     - *Tapping opens a sleek bottom sheet (warm paper `#fffdf7`, rounded top `28px`) listing all divisions that have players in the selected gender, showing player count, tee box / scoring mode (`Gross Only` vs `Net & Gross`), and a lime checkmark next to the active division.*
   - **Row C — Compact Secondary Utility Row (`mt-2.5`, `flex items-center justify-between gap-2`):**
     - Left: Round selector pill (`Total` / `R1` / `R2` / `R3` / `R4 ∨`).
     - Middle/Right: Compact `Net` / `Gross` pill toggle (auto-locked to `Gross` when `Professional` is selected) + Search icon button (expands inline player search input when tapped).

3. **Division Leader Hero Card (`rounded-[24px]`, `bg-[#0f3d2e]`, `p-5`, `text-white`):**
   - Top Row:
     - Left eyebrow (`10px` uppercase `tracking-[0.16em]` `#c9f26b` bold): `LEADER · MEN'S PROFESSIONAL` (or `LEADER · LADIES' AMATEUR CAT 1` — dynamically updates with both Gender + Division!).
     - Right pill (`bg-white/10 text-white/90 text-[11px] px-2.5 py-1 rounded-full`): `Thru F` (or `Thru 14`).
   - Main Row (`mt-3 flex items-center justify-between`):
     - Left: `48×48` rounded-2xl player avatar (or lime `#c9f26b` initials tile) + Player Name (`20px` `Fraunces` bold white, e.g., `Samuel Okafor`) + Club & Tag (`Ikeja Golf Club · Verified Pro`).
     - Right: Giant To-Par score (`32px` `Fraunces` bold `#c9f26b`, e.g., `-5`) + Total Gross/Net caption (`283 Gross`, `12px` `white/70`).

4. **Standings Table Card (`rounded-[24px]`, `bg-[#fffdf7]`, `border border-[#0f3d2e]/10`, `overflow-hidden`):**
   - Sticky Table Header (`bg-[#f5f1e6]/80`, `10.5px` uppercase `tracking-[0.12em]` `#0f3d2e/55` semibold):
     - Columns: `POS` | `PLAYER` | `THRU` | `TODAY` | `TOTAL`
   - Player Rows (`px-4 py-3.5`, `border-t border-[#0f3d2e]/8`, tappable to open full 18-hole scorecard):
     - **POS:** `Fraunces` bold `15px` `#0f3d2e` (`1`, `2`, `T3`, `4`... — top 3 get a subtle lime `#c9f26b/45` circular highlight).
     - **PLAYER:** Avatar (`32×32` rounded-xl) + Name (`14px` `Inter` semibold `#0f3d2e`) + Sub-line (`11.5px` `#0f3d2e/55`: `Calabar Golf Club · HCP 4.2` + compact division/gender tag when viewing `All`).
     - **THRU:** `12.5px` tabular-nums `#0f3d2e/70` (`F`, `14`, `9`).
     - **TODAY:** `13px` tabular-nums (`-3` in `#1f6b4f` bold, `+2` in `#b45309`, `E` in `#0f3d2e/60`).
     - **TOTAL:** Bold `14.5px` `Fraunces` tabular-nums (`-5` in `#0f3d2e` with small `283` gross/net underneath).
   - **Projected Cut Line Divider (when `enableCut` is active for that division):**
     - Full-width subtle dashed amber/moss divider row: `— PROJECTED CUT LINE (TOP 12 & TIES) —`.

---

## 3. Screen 2 — Web Admin & Public Leaderboard (1440 × 900 px Desktop)

### Design Tokens (Strict OpenClubOS Web Admin System)
- **Page Background:** `#F4F7F5`
- **Card Surface:** `#FFFFFF` with `1px solid #E1EFE5`, `rounded-3xl` (`24px`), `shadow-xs`
- **Table Header / Footer Surface:** `#FAFCFB`
- **Row Hover:** `#F8FBF9`
- **Primary Brand Emerald:** `#009A60` (hover `#008754`), soft fill `#E8F5ED`, soft surface `#F5FAF6`
- **Primary Ink:** `#0F172A` · **Secondary:** `#64748B` · **Faint / Table Headers:** `#94A3B8`
- **Typography:** `DM Sans` across the entire web app (`antialiased`):
  - Page Title: `20px` `600` `#0F172A`
  - Section Headings: `16px` `600` `#0F172A`
  - Table Player Names: `15–16px` `500` `#0F172A`
  - Table Column Headers: `12px` `500` uppercase `tracking-[0.14em]` `#94A3B8`
  - Numbers / Scores: `600` tabular-nums

### Layout Structure (Inside Standard Sidebar + TopNav Shell)
1. **Top Header & Quick Actions Bar:**
   - Left: Tournament Title (`Open Masters Invitational 2027`) + Live emerald pill (`● ONGOING · ROUND 4`) + Venue/Date subtitle (`Calabar Golf Club · Dec 1–4, 2027 · Par 72 · Mixed Field`).
   - Right: Secondary action buttons (`TV Leaderboard`, `Export Filtered CSV`, `Copy Public Link`).

2. **Horizontal KPI Stat Strip (`rounded-3xl`, `bg-white`, `border-[#E1EFE5]`, vertical `#E1EFE5` dividers):**
   - **Active View:** `Men's Professional` *(updates dynamically as Gender/Division changes)* · caption `14 of 96 total players`
   - **Division Leader:** `Samuel Okafor` · caption `-5 (283 Gross)`
   - **Low Round Today:** `67 (-5)` · caption `Round 4 · Par 72`
   - **Field Split:** `72 Men · 24 Ladies` · caption `100% scorecards attested`

3. **Gender & Division Filter Toolbar Card (`rounded-3xl`, `bg-white`, `border-[#E1EFE5]`, `p-5`):**
   - Clean toolbar mirroring the exact reference pattern:
     - **Left Group (Gender Segmented Control + Division Dropdown):**
       - **Gender Segmented Toggle (`h-11`, `rounded-xl`, `border border-[#E1EFE5]`, `overflow-hidden`, `inline-flex`):**
         - Segments: **`All (96)`** | **`Men (72)`** | **`Ladies (24)`**
         - Active segment: `bg-[#009A60] text-white font-semibold px-4`
         - Inactive segments: `bg-white text-[#475569] font-medium px-4 hover:bg-[#F5FAF6]`
       - **Division Select Dropdown (`h-11`, `min-w-[280px]`, `rounded-xl`, `bg-white`, `border border-[#009A60]/40`, `px-4`, `text-[14px] font-medium text-[#0F172A]`):**
         - Shows currently selected division with dynamic player count for the active gender and right chevron `∨` (e.g., `Professional · 14 Players ∨`, `Amateur — Category 1 (HCP 0–5) · 16 Players ∨`, `Seniors · 5 Players ∨`, `Juniors · 3 Players ∨`, `Guests · 2 Players ∨`).
     - **Right Group (Scoring & Round Controls + Search):**
       - Compact `Net` / `Gross` segmented pill (auto-locked to `Gross` with subtle lock/tooltip when `Professional` is selected).
       - Round selector dropdown (`All Rounds (Total)` / `Round 1` / `Round 2` / `Round 3` / `Round 4`).
       - Player search input (`h-11`, `bg-[#F4F7F5]`, `border-[#E1EFE5]`, `rounded-xl`, `15px`).

4. **Full Standings Table Card (`rounded-3xl`, `bg-white`, `border-[#E1EFE5]`, `overflow-hidden`):**
   - Card Header (`px-6 py-4 border-b border-[#E1EFE5]`):
     - Left: Dynamic title **`Men's Professional Standings`** (or **`Ladies' Amateur Category 1 Standings`**) + emerald count pill (`14 Players`) + scoring rule pill (`Gross Only` or `Net & Gross`).
     - Right: `Export Division PDF / CSV` button (exports only the currently selected Gender + Division official prize sheet!).
   - Table Columns (`bg-[#FAFCFB]`, `12px` uppercase `tracking-[0.14em]` `#94A3B8`):
     - `POS` | `PLAYER` | `GENDER` | `DIVISION` | `HCP` | `R1` | `R2` | `R3` | `R4` | `THRU` | `TO PAR` | `TOTAL` | `ACTION`
   - Row Highlights:
     - Top 3 rows get crisp emerald rank badges (`1`, `2`, `3`).
     - `GENDER` column shows a subtle pill (`Men` in `slate-100 / #334155`, `Ladies` in `rose-50 / rose-700`) — cleanly hidden when filtered to a single gender to save horizontal space.
     - `DIVISION` column displays a soft pill (`Professional` in `#E8F5ED / #009A60`, `Amateur Cat 1` in `sky-50 / sky-700`, `Senior` in `amber-50 / amber-700`, `Junior` in `purple-50 / purple-700`, `Guest` in `slate-100 / slate-600`).
     - `TO PAR` shows under-par scores in `#009A60` semibold, over-par in `rose-600`, even par `E` in `#64748B`.
     - `ACTION`: `View Scorecard` link button opening the slide-over 18-hole breakdown modal.
   - Footer (`bg-[#FAFCFB] border-t border-[#E1EFE5] px-6 py-3.5`):
     - `Showing 1–14 of 14 players in Men's Professional division` + clean pagination controls when > 20 players.

---

## 4. Database & Real-Time Wiring Notes (For Engineering Consistency)
- **Source of Gender & Divisions:** Populated dynamically from `Tournament.genderRestriction`, `Tournament.divisions`, `User.gender` (`MALE` / `FEMALE`), and `Registration.playerType` / `Registration.division` (plus WHS Handicap Category 1–4 derivation for Amateurs).
- **Zero Empty Options:** Only divisions that have ≥ 1 registered player (or are configured for that gender in the tournament) appear in the Division Dropdown; switching from `Men` to `Ladies` automatically updates the dropdown counts and resets to `All Divisions` if the previously chosen division has 0 players in that gender.
- **Prize-Presentation Ready:** Selecting any `Gender + Division` combination (e.g., `Ladies` + `Seniors` or `Men` + `Professional`) recalculates ties (`T1`, `T2`, `T3`) and countback order independently and updates the `Export CSV` action to export that exact prize sheet.
- **Live Socket Updates:** Real-time score updates via Socket.IO (`leaderboard:{tournamentId}`) update the active Gender + Division standings in place without resetting the user's selected filters.

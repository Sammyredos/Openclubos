# Openclub Golf — Simplified Flights & Tee Times Tab (UX Pilot Redesign Spec)

> **Purpose:** Streamline the tournament admin **Flights & Tee Times** workspace (`FlightsTab.tsx`) so club captains and organizers can set start times, group players, lock days, and publish tee sheets in half the clicks — with zero stacked chrome, zero hidden actions, and crystal-clear hierarchy following `.agents/AGENTS.md` (`#009A60` emerald, `#E1EFE5` borders, `#F4F7F5` canvas, `#0F172A` ink, `DM Sans`).

---

## 1. What Currently Feels Cluttered (Audit of Existing `FlightsTab.tsx`)

1. **Three Stacked Header Bars Before Seeing Any Flights:**
   - Bar 1: Day Linear Flow (`Back to Day X` · centered pill `Flights & Tee Times For Day 1 (date) | Start 8:00 AM [edit]` · `Proceed to Day 2`).
   - Bar 2: `Day 1 Flights` title + `X Day Tournament` badge + 3 action buttons (`Manually Tee Players`, `Auto Tee Players`, `Reset All`).
   - Bar 3: Sub-tabs (`Assigned Tee Flights`, `Unassigned Players`) + Search box.
   - *Result:* On a laptop screen, ~40% of the vertical viewport is consumed by headers and alert banners before the first flight card appears.
2. **Competing Primary Controls & Confusing Labels:**
   - `"Manually Tee Players"` vs `"Auto Tee Players"` sound similar — admins aren't sure what `"Manually Tee Players"` creates (an empty flight slot vs assigning a player).
   - Start time editing (`8:00 AM`) is buried inside a centered pill with a tiny pencil icon.
   - Publish actions (Email, WhatsApp, TV Tee-Off Display, Print/Export) sit far down or split away from the main toolbar.
3. **Heavy Solid-Green Flight Card Headers:**
   - Every single flight card has a loud solid `#009A60` banner, creating visual fatigue when scanning 15–30 flights on screen.

---

## 2. Simplified Architecture (2 Clean Zones Instead of 4)

### Zone 1: Compact Unified Command Header (Single Row, `bg-white rounded-3xl border border-[#E1EFE5]`)
- **Left — Day Switcher Pill Strip + Inline Start Time:**
  - Clean segmented Day pills: `[ Day 1 · May 14 ]` `[ Day 2 · May 15 ]` `[ Day 3 · May 16 ]` (with a tiny lock icon `🔒` on locked days — replaces `Back to Day X` / `Proceed to Day X` entirely!).
  - Right next to the Day pills: a crisp clickable chip `🕒 08:00 AM · 10m interval ✎` (clicking opens inline time popover to update the day's tee start time).
- **Right — Primary Action Pair + Overflow Menu (`⋯`):**
  - **Primary CTA (`bg-[#009A60] text-white`):** `✦ Auto-Assign Flights` (opens pairing rules modal).
  - **Secondary CTA (`bg-white border border-[#E1EFE5]`):** `+ Add Flight` (clearer than `"Manually Tee Players"` — creates an empty flight or opens quick-assign).
  - **Publish & Share Dropdown (`Send` icon):** Single clean menu combining:
    - `Publish via Email`
    - `Share to WhatsApp`
    - `Open TV Tee-Off Display` (`/tv/tournaments/[id]`)
    - `Print / Export Tee Sheet (PDF)`
  - **More (`⋯`) Menu:** `Reset All Flights` (destructive rose item — removes clutter and prevents accidental clicks!), `Unlock Day` (Super Admin only).

### Zone 2: Split Workspace (Or Toggleable Filter Strip)
- **Single Slim Toolbar Row (`bg-[#FAFCFB] border-y border-[#E1EFE5]`):**
  - Left: Segmented view pills: `Flights (12)` | `Unassigned (6)` *(with amber dot badge when `> 0`)*
  - Center: Compact live progress summary: `42 / 48 players tee'd` + mini emerald progress bar.
  - Right: Unified `15px` search input (`Search player or flight...`) + quick filter (`All Flights` / `Has Open Slots` / `Full`).
- **Context Banner (Only Shown When Action Needed):**
  - **Cut Required:** Compact rose strip with `Apply Round X Cut-Off →` button.
  - **Day Locked:** Compact amber strip (`Day 1 is locked — pairings are read-only`) + `Unlock Day` (Super Admin).
  - *(Eliminate redundant "X players need to be assigned" banner since the `Unassigned (6)` pill with amber badge already communicates it clearly!)*

---

## 3. Redesigned Flight Card (Airy, Scannable, Zero Visual Fatigue)

Replace the heavy full-green header with a **light emerald-tinted card header** (`bg-[#F5FAF6] border-b border-[#E1EFE5]`):
- **Header Row:**
  - Left: Crisp **Tee Time Pill** (`bg-[#0F172A] text-white text-[13px] font-semibold px-2.5 py-1 rounded-lg tabular-nums`, e.g., `08:10 AM`) + editable **Flight Title** (`Flight 2` — click to rename inline) + optional `Hole 1` / `Hole 10` tag.
  - Right: Capacity pill (`3 / 4` in `#E8F5ED text-[#009A60]`, or `4 / 4 FULL` in slate) + `⋯` card menu (`Edit Tee Time`, `Rename Flight`, `Clear Flight`).
- **Player Rows (Clean 4-Slot List, `divide-y divide-[#E1EFE5]/60`):**
  - **Filled Slot:** `32px` circular avatar + **Player Name** (`15px font-medium text-[#0F172A]`) + subtle `HCP 12 · Cat 1` sub-tag + quick hover actions (`Move ↔` dropdown, `Remove ×`).
  - **Open Slot (Dashed Interactive Row):** `+ Assign player to slot` (`border border-dashed border-[#E1EFE5] hover:border-[#009A60] hover:bg-[#F5FAF6]`) — clicking opens a fast inline searchable player picker right in place, so organizers don't have to jump back and forth between `Assigned` and `Unassigned` tabs!

---

## 4. Unassigned Players View (One-Click Fast Assignment)

- Clean compact table/grid of unassigned players showing: **Avatar + Name**, **Division / Category**, **HCP**, **Gender**, and a direct **`Assign to Flight ▾`** dropdown right on each row (plus multi-select checkboxes → **`Group Selected into New Flight`** floating bar at the bottom!).

---

## 5. UX Pilot Prompt Summary (Ready to Paste)

> Redesign the **Flights & Tee Times** management tab for **Openclub Golf** web-admin (`1440×900` desktop, light mode `#F4F7F5` canvas, white `rounded-3xl` cards, `#E1EFE5` borders, `#009A60` emerald primary, `#0F172A` ink, `DM Sans`):
> 1. **Single Unified Top Bar:** Segmented Day switcher pills (`Day 1 · May 14`, `Day 2 · May 15`) with lock icon for locked days + inline editable start-time chip (`🕒 08:00 AM · 10m ✎`) on the left; primary `✦ Auto-Assign Flights`, secondary `+ Add Flight`, `Publish & TV ▾` dropdown (Email, WhatsApp, TV Display, Export PDF), and `⋯` overflow menu (`Reset All Flights`) on the right.
> 2. **Slim Filter & Progress Strip:** Segmented pills `Flights (12)` and `Unassigned (6)` with amber count dot, inline `42/48 players assigned` progress meter, search input, and `All / Open Slots / Full` filter.
> 3. **3-Column Airy Flight Cards:** Soft tinted `#F5FAF6` card header with dark `#0F172A` tee-time pill (`08:10 AM`), flight name, `3/4` capacity badge, and `⋯` menu. Inside: 4 clean player rows showing avatar, name, `HCP · Cat` tag, and move/remove icons, plus an interactive dashed `+ Assign player` button on open slots for instant 1-click assignment without leaving the view.

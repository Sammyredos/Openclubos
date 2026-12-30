# UX Pilot Mobile UI Spec — Coach "Add / Edit Coaching Service" Bottom Sheet

> **App**: OpenClubOS Mobile App (Verified Club Pro — Coaching Studio)  
> **Target Surface**: Native Mobile Bottom Sheet (`390px` viewport, max-width `560px`, `rounded-t-[28px]`)  
> **Theme**: Editorial Golf Club Palette (`#f5f1e6` cream canvas, `#fffdf7` / `#ffffff` cards, `#0f3d2e` deep forest ink & primary CTA, `#1f6b4f` moss accent, `#c9f26b` lemon-lime highlights)  
> **Typography**: `Fraunces` (editorial serif) for sheet title & currency amounts; `Inter` (clean sans-serif) for labels, inputs, helper text, and buttons.

---

## 1. Visual Design System & Layout Rules

- **Backdrop**: Full-screen dimmed forest overlay (`#0f3d2e` at 55% opacity with subtle `2px` blur) behind the Pro Coaching Studio screen.
- **Bottom Sheet Container**:
  - Anchored flush to the bottom (`rounded-t-[28px]`), warm cream background (`#f5f1e6`), subtle top border (`1px solid rgba(15, 61, 46, 0.15)`), max height `88%` of viewport with smooth internal scroll.
  - **Drag Handle**: Centered pill (`40px × 4px`, `rounded-full`, `#0f3d2e` at 20% opacity) at the top.
  - **Sticky Sheet Header**:
    - Left: Editorial serif title (`Fraunces`, `20px`, bold, `#0f3d2e`) — **"New Coaching Service"** (or **"Edit Service"** when editing) + subtle subtitle (`12px`, `#0f3d2e/60`): *"Published immediately to your club's Book a Pro directory"*.
    - Right: Circular close button (`34px × 34px`, `#ffffff` background, `border-[#0f3d2e]/12`, `#0f3d2e` `X` icon).
- **Card Grouping**: Group inputs into clean white editorial sections (`bg-white`, `rounded-[20px]`, `border-[#0f3d2e]/10`, `p-4`) instead of a flat stack of loose inputs, so the form feels calm, structured, and effortless on mobile.
- **Sticky Bottom CTA Bar**: Fixed at the bottom of the sheet (`bg-[#f5f1e6]`, `border-t border-[#0f3d2e]/10`, `px-5 py-4`) with a live summary micro-line above the full-width primary pill button.

---

## 2. Section-by-Section Structure

### Section A — Service Basics (White Card, `rounded-[20px]`)
1. **Service Title** *(required)*
   - Uppercase micro-label (`10.5px`, `font-semibold`, `tracking-[0.12em]`, `#1f6b4f`): `SERVICE TITLE`
   - Input (`44px` height, `rounded-xl`, `bg-[#f5f1e6]/55`, `border-[#0f3d2e]/12`): Placeholder *"e.g. 1-on-1 Swing Assessment"*
2. **Coaching Category** *(dropdown / chip picker, 12 golf categories)*
   - Label: `COACHING CATEGORY`
   - Clean selectable field showing the selected category with a subtle lime icon badge + chevron.
   - Tapping opens a clean scrollable list (or horizontal chip selector) with all **12** official categories:
     - `Full Swing` · `Short Game` · `Putting` · `Bunker Play` · `Playing Lesson` · `Course Management` · `Swing Analysis` · `Beginners` · `Juniors` · `Mental Game` · `Golf Fitness` · `Club Fitting`
3. **Service Description** *(optional, 2–3 lines)*
   - Label: `WHAT PLAYERS WILL LEARN`
   - Textarea (`rounded-xl`, 3 rows): Placeholder *"Short description of drills, focus areas, or equipment needed..."*

---

### Section B — Pricing & Duration (White Card, `rounded-[20px]`)
Two-column grid (`gap-3`):
1. **Lesson Fee** *(required)*
   - Label: `LESSON FEE (₦)` *(adapts to selected currency)*
   - Large tabular numeric input (`Fraunces` or bold `Inter`, `48px` height): Placeholder `45,000`
   - **0% Commission Badge** directly underneath: compact pill `bg-[#c9f26b]/35 text-[#0f3d2e]` — *"You keep 100% · 0% commission"*
2. **Lesson Length** *(required)*
   - Label: `DURATION (MINS)`
   - Quick-select preset chips above/below (`30m`, `45m`, `60m`, `90m`, `120m`) + numeric input (`15–360 mins`).
   - Live human-readable helper underneath in `#1f6b4f`: e.g. *"≈ 1 hr"* or *"≈ 1 hr 30 min"*.

---

### Section C — Session Format & Scheduling Rules (White Card, `rounded-[20px]`)
Clean 3-column compact stepper / numeric row (`gap-2.5`):
1. **Players Allowed** (`1–20`)
   - Default `1` · Helper: *"1 = Private · 2+ = Group"*
2. **Total Lessons** (`1–20`)
   - Default `1` · Helper: *"1 = Single · 2+ = Pack"*
3. **Rest Gap (Mins)** (`0–60`)
   - Default `0` · Helper: *"Buffer after lesson"*

*(Tip for UX Pilot: Render each with clean `-` / `+` mini steppers or crisp centered numbers inside `#f5f1e6` rounded tiles so coaches can adjust with one thumb tap instead of typing!)*

---

### Section D — Payment Collection Mode (White Card, `rounded-[20px]`)
- Label: `HOW SHOULD PLAYERS PAY?`
- 2-column rich selectable cards (`gap-2.5`, `rounded-[16px]`):
  1. **Pay in Advance** *(Selected state: `#0f3d2e` dark forest card, white title, `#c9f26b` subtitle & check circle)*
     - Leading icon tile (`32px × 32px`, `rounded-[10px]`, `#c9f26b` bg, `#0f3d2e` credit card icon)
     - Title: **Pay in Advance**
     - Subtitle: *Online before lesson*
  2. **Pay Onsite** *(Unselected state: `#fffdf7` surface, `border-[#0f3d2e]/12`, `#0f3d2e` title, `#0f3d2e/60` subtitle)*
     - Leading icon tile (`32px × 32px`, `rounded-[10px]`, `#c9f26b` bg, `#0f3d2e` wallet/club icon)
     - Title: **Pay Onsite**
     - Subtitle: *Cash / POS at club*

---

### Section E — Sticky Bottom Action Footer
- **Live Preview Strip** (above the CTA button):
  - Compact muted single line showing the real-time summary:  
    `1-on-1 Swing Assessment · 60 min · ₦45,000`
- **Primary CTA Button**:
  - Full-width pill (`h-12`, `rounded-full`, `bg-[#0f3d2e]`, white `14px` semibold text, trailing `#c9f26b` arrow):
  - **"Publish Service →"** (or **"Save Changes →"** when editing)

---

## 3. UX Pilot Prompt (Copy & Paste Directly into UX Pilot)

```text
Design a sleek mobile bottom sheet (390px viewport, rounded top corners 28px, dimmed dark-green backdrop) for a golf club coaching app called OpenClubOS where a Verified Club Pro creates a "New Coaching Service".

Visual style: Editorial luxury golf aesthetic. Warm cream sheet background (#f5f1e6), crisp white grouped section cards (#ffffff, 20px radius, subtle 1px border #0f3d2e at 10% opacity), deep forest green primary ink and active buttons (#0f3d2e), moss green accents (#1f6b4f), and bright lemon-lime highlights & icon tiles (#c9f26b with #0f3d2e icons). Use Fraunces serif for the sheet title and price figure, and Inter sans-serif for labels, inputs, and buttons.

Layout from top to bottom:
1. Top drag handle pill + sticky header with Fraunces title "New Coaching Service", subtitle "Published to your club's Book a Pro directory", and circular white close (X) button.
2. Card 1 — Service Basics: "SERVICE TITLE" text input ("1-on-1 Swing Assessment"), "COACHING CATEGORY" dropdown showing "Full Swing" with chevron (supporting 12 golf categories: Full Swing, Short Game, Putting, Bunker Play, Playing Lesson, Course Management, Swing Analysis, Beginners, Juniors, Mental Game, Golf Fitness, Club Fitting), and "WHAT PLAYERS WILL LEARN" 2-row textarea.
3. Card 2 — Pricing & Duration: 2-column grid with "LESSON FEE (₦)" input ("45,000") + tiny lemon-lime badge "You keep 100% · 0% commission", and "DURATION (MINS)" input ("60") with quick-select chips (30m, 45m, 60m, 90m) and helper "≈ 1 hr".
4. Card 3 — Session Format: 3-column compact tiles on #f5f1e6 background with clean +/- steppers for "PLAYERS" (1 · Private), "LESSONS" (1 · Single), and "REST GAP" (10m · Buffer).
5. Card 4 — Payment Collection: "HOW SHOULD PLAYERS PAY?" with 2 side-by-side selectable cards: "Pay in Advance" (selected: #0f3d2e dark forest card, #c9f26b lime icon tile & subtitle "Online before lesson", lime check badge) and "Pay Onsite" (unselected: #fffdf7 card, #c9f26b lime icon tile, subtitle "Cash / POS at club").
6. Sticky bottom footer: subtle live summary line "1-on-1 Swing Assessment · 60 min · ₦45,000" above a full-width dark forest pill button "Publish Service →" with a lemon-lime arrow.

Keep spacing airy, zero clutter, and ensure all buttons and badges have generous horizontal padding so text never clips in longer languages (French, Spanish, Portuguese, Arabic).
```

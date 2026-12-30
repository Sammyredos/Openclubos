# UX Pilot Mobile UI Spec — Entire "My Coaching" Page (Pro Coaching Studio)

> **App**: OpenClubOS Mobile App (Verified Club Pro — Coaching Studio)  
> **Target Viewport**: Mobile (`390px` width, responsive up to `560px`)  
> **Theme**: Editorial Golf Club Palette  
> - Canvas background: Warm Cream `#f5f1e6`  
> - Cards & surfaces: Warm Paper `#fffdf7` / `#ffffff` with hairline `border-[#0f3d2e]/10`  
> - Primary ink, dark hero card & active tabs: Deep Forest `#0f3d2e`  
> - Secondary accents & micro-labels: Moss `#1f6b4f`  
> - Highlights, primary chips, active toggles & icon tiles: Lemon-Lime `#c9f26b` (with `#0f3d2e` icons/text)  
> **Typography**: `Fraunces` (editorial serif) for page title, hero balance, service titles, and currency figures; `Inter` (clean sans-serif) for labels, tabs, pills, metadata, and buttons.

---

## 1. Static Sticky Top Navigation Bar
Pinned at the top (`bg-[#f5f1e6]`, `border-b border-[#0f3d2e]/8`, `px-4 py-3.5`, `shrink-0`):
- **Left**: Circular Back button (`40px × 40px`, `bg-[#fffdf7]`, `border-[#0f3d2e]/12`, `#0f3d2e` `ArrowLeft` icon).
- **Center**: Editorial serif title **`My Coaching`** (`Fraunces`, `19px`, bold, `#0f3d2e`).
- **Right**: Compact lemon-lime action pill (`h-9 px-3 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[12px] font-semibold`): **`+ Add Service`** (opens the full-screen *New Coaching Service* page).

---

## 2. Unified Dark Forest Hero Card (`Available Earnings` + `Active Plan`)
A single flagship `#0f3d2e` card (`rounded-[24px]`, `p-5`, subtle green elevation shadow) split into two clear zones by a crisp horizontal divider (`border-t border-white/15`):

### Top Zone — Available Earnings
- Micro-label (`10px`, bold uppercase, `tracking-[0.16em]`, `#c9f26b`): **`AVAILABLE EARNINGS`**
- Main row (`flex items-center justify-between`):
  - Left: Hero balance in `Fraunces` (`28px`, bold, `#ffffff`, tabular numerals) — e.g. **`₦350,000`**
  - Right: Lemon-lime pill button (`bg-[#c9f26b] text-[#0f3d2e] px-4 py-2 rounded-full text-[12px] font-semibold`): **`Withdraw →`** *(disabled muted white/15 state when balance < ₦10,000)*
- Sub-caption (`11.5px`, `text-white/65`): **`14 completed lessons · 0% commission (keep 100%)`**

### Bottom Zone — Active Plan (below horizontal `border-white/15` divider)
- Left column:
  - Top line: **`ACTIVE PLAN`** (`10px`, bold uppercase, `#c9f26b`) + live countdown pill (`bg-white/12 text-[#c9f26b] px-2 py-0.5 rounded-full text-[10px] font-bold`): **`30 days left`** *(turns warm amber when ≤ 7 days left)*
  - Second line (`12px`, `text-white/85`): **`Monthly · Valid through Jan 28, 2027`** *(or `Yearly · Valid through ...`)*
- Right action:
  - Frosted pill button (`h-8 px-3.5 rounded-full bg-white/12 border border-white/20 text-white text-[11.5px] font-semibold`): **`Upgrade`** *(shows **`Renew`** when Yearly has ≤ 30 days left, or a lime **`TOP PLAN`** badge when Yearly has > 30 days left)*.

---

## 3. Coaching Bio Card
Compact warm-paper card (`rounded-[20px]`, `bg-[#fffdf7]`, `border-[#0f3d2e]/10`, `px-4 py-3`, `flex items-center justify-between gap-3`):
- **Left**:
  - Micro-label (`10px`, bold uppercase, `#1f6b4f`): **`COACHING BIO`**
  - 2-line bio preview (`12px`, `#0f3d2e/75`): e.g. *"PGA-certified instructor specializing in swing mechanics, short game precision, and tournament preparation."* (or prompt *"Add a short bio so golfers know your coaching style."*)
- **Right**:
  - Dark forest pill button (`h-9 px-3 rounded-full bg-[#0f3d2e] text-white text-[11.5px] font-semibold inline-flex items-center gap-1.5`): pencil icon (`#c9f26b`) + **`Edit Bio`**.

---

## 4. Primary 3-Way Segmented Control
Full-width pill-track switcher (`rounded-xl bg-[#f5f1e6] border border-[#0f3d2e]/12 p-1`):
- **`Services`** | **`Availability`** | **`Payouts`**
- Active tab: solid `#0f3d2e` fill, white semibold `12.5px` text, `rounded-lg`, subtle shadow.
- Inactive tabs: `#0f3d2e/65` medium text.
*(Note: Lesson bookings are managed centrally in the unified "My Lessons" hub.)*

---

## 5. Tab Content Specifications

### Tab 1 — `Services`
Vertical list of coaching service cards (`rounded-[22px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 space-y-3`):
- **Top row**:
  - Left: Service title in `Fraunces` (`16.5px`, bold, `#0f3d2e`, e.g. *1-on-1 Swing Assessment*) + subtitle (`12px`, `#0f3d2e/55`, e.g. `Full Swing · 60 min`).
  - Right: **`Active`** / **`Paused`** status label + editorial toggle switch (`w-10 h-6 rounded-full`; active = `#c9f26b` track with `#0f3d2e` thumb on right; paused = `#e3ded2` track with white thumb on left).
- **Bottom row**:
  - Left: Service fee in `Fraunces` (`19px`, bold, `#0f3d2e`, e.g. **`₦45,000`**).
  - Right: Circular Edit button (`36px × 36px`, `bg-[#f5f1e6]`, `#0f3d2e` pencil icon — opens full-screen *Edit Service* page).
- **Empty State**: Dashed `#fffdf7` card prompting *"Tap + Add Service above to publish your first coaching package."*

---

### Tab 2 — `Availability`
Includes a **2-way sub-segmented control**: **`Weekly Availability`** | **`Days Off [count badge]`**

#### Sub-Tab 2A — `Weekly Availability`
- 7 day cards (`Sun` through `Sat`, `rounded-2xl bg-[#fffdf7] border border-[#0f3d2e]/10 px-3.5 py-3`):
  - Top row: Toggle switch (`#c9f26b` active / `#e3ded2` off) + bold day name (`Mon`, `Tue`, ...) on left; open-hours pill (`9h open` in `#1f6b4f` on `#f5f1e6`) or muted `Unavailable` on right.
  - Bottom row: 2-column time pickers (`08:00` `–` `17:00`) in `#f5f1e6` rounded-xl inputs (dimmed at 40% opacity when day is toggled off).
- Bottom CTA: Full-width dark forest pill (`h-11 rounded-full bg-[#0f3d2e] text-white text-[13.5px] font-semibold`): **`Save Weekly Availability`**.

#### Sub-Tab 2B — `Days Off`
- Header copy: `DAYS OFF / UNAVAILABLE DATES` + *"Block specific dates when you're away or playing tournaments."*
- Full-width lemon-lime CTA (`h-11 rounded-full bg-[#c9f26b] text-[#0f3d2e] text-[13px] font-semibold`): **`+ Block Date`**.
- Blocked date cards (`rounded-2xl bg-[#fffdf7] border border-[#0f3d2e]/10 px-3.5 py-3`):
  - Left: Bold date or range (`Jan 12 – Jan 15, 2027`) + reason subtitle (`Club Championship`).
  - Right: Circular lime **Edit** button (`32px`, `#c9f26b` bg, `#0f3d2e` pencil) + circular soft-rose **Delete** button (`32px`, `bg-rose-50`, `text-rose-600` trash icon).

---

### Tab 3 — `Payouts`
Includes a **2-way sub-segmented control**: **`Payout Requests [count]`** | **`Transactions [count]`**

#### Sub-Tab 3A — `Payout Requests`
- Payout cards (`rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-3.5`):
  - Left: Bold bank & account (`GTBank · 0123456789`) + reference & date (`PRO-PAY-311198 · Dec 29`).
  - Right: `Fraunces` amount (`₦150,000`) + status badge pill:
    - `PAID` (`bg-[#c9f26b] text-[#0f3d2e]`)
    - `APPROVED` (`bg-[#e8f5ed] text-[#1f6b4f]`)
    - `PENDING` (`bg-[#f5f1e6] text-[#0f3d2e] border`)
    - `REJECTED` (`bg-rose-50 text-rose-600`)

#### Sub-Tab 3B — `Transactions`
- Lesson earnings rows (`rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-3.5`):
  - Left: Bold service title (`Swing Analysis`) + player name & booking code (`Samuel Obadina · OC-PRO-1395`).
  - Right: Moss green `Fraunces` net credit (`+₦45,000`) + subtle `Net · COMPLETED` caption.

---

## 6. Connected Flows (For Multi-Screen Context)
- **`+ Add Service` / Edit pencil** → Full-screen *New / Edit Coaching Service* page.
- **`Withdraw →`** → *Request Payout* bottom sheet (multi-country bank selector, amount, account lookup).
- **`Upgrade` / `Renew`** → *Coaching Plan* upgrade bottom sheet + Paystack checkout sheet.
- **`Edit Bio`** → *Edit Coaching Bio & 12 Specialties* bottom sheet.
- **`+ Block Date`** → *Block Dates* calendar bottom sheet.

---

## 7. UX Pilot Prompt (Copy & Paste Directly into UX Pilot)

```text
Design a luxury editorial mobile screen (390px viewport) for "My Coaching" (Pro Coaching Studio) in a golf club app called OpenClubOS.

Visual style: Warm cream canvas (#f5f1e6), warm paper cards (#fffdf7 and #ffffff with subtle 1px border #0f3d2e at 10% opacity), deep forest green (#0f3d2e) for the hero earnings card, active tabs, and primary buttons, moss green (#1f6b4f) for micro-labels and accents, and bright lemon-lime (#c9f26b with #0f3d2e text/icons) for highlights, toggles, and action pills. Use Fraunces editorial serif for headings, hero earnings, service titles, and prices, and Inter sans-serif for labels, tabs, and body text.

Layout from top to bottom:
1. Sticky top header bar on #f5f1e6: circular white Back button (left), Fraunces title "My Coaching" (center), and compact lemon-lime pill button "+ Add Service" (right).
2. Unified Dark Forest Hero Card (#0f3d2e, 24px radius, 20px padding):
   - Top section: tiny uppercase lime label "AVAILABLE EARNINGS", large Fraunces white balance "₦350,000" on the left with a lemon-lime pill button "Withdraw →" on the right, and muted white caption "14 completed lessons · 0% commission (keep 100%)".
   - Subtle horizontal divider (white at 15% opacity).
   - Bottom section: uppercase lime label "ACTIVE PLAN" paired with a compact pill "30 days left", subtitle "Monthly · Valid through Jan 28, 2027" on the left, and a frosted white/12 pill button "Upgrade" on the right.
3. Coaching Bio Card (#fffdf7, 20px radius): uppercase moss label "COACHING BIO" with a 2-line coach bio preview on the left, and a compact dark forest pill button with a lime pencil icon "Edit Bio" on the right.
4. 3-Way Segmented Control on #f5f1e6 track with subtle border: "Services" (active: solid #0f3d2e fill, white text), "Availability", and "Payouts".
5. Services List (active tab content): 3 editorial service cards (#fffdf7, 22px radius). Each card shows the Fraunces service title ("1-on-1 Swing Assessment", "Short Game Clinic", "9-Hole Playing Lesson"), category & duration subtitle ("Full Swing · 60 min"), an "Active" label with a lemon-lime toggle switch (top right), Fraunces price ("₦45,000", bottom left), and a circular cream Edit pencil button (bottom right).
6. Keep clean spacing, generous horizontal padding on all pills so longer translated labels (French, Spanish, Portuguese, Arabic) never clip, and a calm, refined golf-club aesthetic.
```

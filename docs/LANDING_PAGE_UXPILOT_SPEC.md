# OpenClubOS — Complete Landing Page & Public Website UX Pilot Specification

> **Purpose:** Ready-to-use product, UX, and visual design brief for **UX Pilot** covering every public page required to sell **OpenClubOS**, showcase **Live Public Leaderboards**, and clearly differentiate **Official Club Events** vs. **Mini Tours (Play Golf)**.

---

## 1. Brand Identity & Design System (Mandatory Across All Pages)

### Brand Positioning
- **Name:** OpenClubOS *(with "OS" styled in Emerald `#009A60`)*
- **Tagline:** *The Modern Operating System for Golf Clubs, Official Tournaments & Everyday Golfers.*
- **Target Audience:**
  1. **Golfers (B2C):** Join official club tournaments, host free Mini Tours with friends via QR/code, track WHS Handicap Index, follow friends live "On the Course", and book verified Club Pros.
  2. **Golf Clubs, Captains & Organizers (B2B):** Run paid/free multi-day tournaments, automated flights & tee times, Paystack collections, WHS scoring integrity, Clubhouse TV leaderboards, and Pro Studio management.

### Color Tokens (Web Landing & Public Pages)
- **Primary Brand / CTA:** Emerald `#009A60` (Hover: `#008754`)
- **Primary Soft Fill / Active Badges:** `#E8F5ED`
- **Tinted Section Surface:** `#F5FAF6`
- **Page Canvas:** `#F4F7F5` / White `#FFFFFF`
- **Card & Table Borders:** `#E1EFE5`
- **Primary Ink / Dark Broadcast Hero & TV Mode:** Deep Slate `#0F172A`
- **Secondary Body Ink:** `#64748B`
- **Muted Captions / Table Headers:** `#94A3B8`
- **Status Pills:**
  - `LIVE NOW`: `bg-[#E8F5ED] text-[#009A60]` + pulsing green dot
  - `UPCOMING`: `bg-sky-50 text-sky-700`
  - `COMPLETED`: `bg-slate-100 text-[#64748B]`
  - `NR` / `DQ`: `bg-rose-50 text-rose-600`

### Mobile App Showcase Accent Palette (Inside Phone Mockups Only)
- Warm Cream `#F5F1E6`, Warm Paper `#FFFDF7`, Deep Forest `#0F3D2E`, Moss `#1F6B4F`, Lime Highlight `#C9F26B`

### Typography
- **Web Landing & Leaderboards:** `DM Sans` (Weights `400` Regular, `500` Medium, `600` Semibold)
- **Mobile Mockup Previews:** `Fraunces` (editorial serif for hero headings, scores & prices) + `Plus Jakarta Sans` (body & UI controls)
- **Layout Geometry:** `rounded-3xl` (24px) major cards, `rounded-xl` (12px) buttons/inputs, subtle `1px solid #E1EFE5` borders, generous whitespace (`max-w-7xl mx-auto px-6`).

---

## 2. Full Public Website Sitemap (All 8 Pages Needed)

| # | Page Name | Route | Primary Goal |
|---|---|---|---|
| **1** | **Home / Main Landing Page** | `/` | Sell OpenClubOS to golfers & clubs, show live leaderboards preview, and explain Official Club Events vs. Mini Tours |
| **2** | **All Live Leaderboards Directory** | `/leaderboards` | Central public hub to browse, search, and filter every Live, Upcoming, and Completed tournament |
| **3** | **Public Tournament & Live Leaderboard** | `/tournaments/[id]` | Full hole-by-hole live leaderboard, divisions, flights/tee times, `NR`/`WD`/`DQ` standings, and instant registration |
| **4** | **Clubhouse TV Broadcast Leaderboard** | `/tv/leaderboard/[id]` | Full-screen 16:9 dark-mode auto-paginating leaderboard for clubhouse TVs & spectator screens |
| **5** | **Official Club Event vs. Mini Tour** | `/play-modes` | Dedicated visual breakdown showing every difference between Club-governed Official Events and Player-hosted Mini Tours |
| **6** | **Pro Coaching & Verified Clubs Directory** | `/coaching` | Browse golf clubs & verified teaching Pros, compare services/packs, read reviews, and book lessons via Paystack |
| **7** | **For Clubs & Organizers (B2B + Pricing)** | `/for-clubs` → `/signup-organisation` | Convert golf clubs & tour organizers with ROI stats, admin tools preview, pricing tiers, and club signup |
| **8** | **Player Mobile App Showcase** | `/app` → `/mobile-preview` | Drive mobile app adoption (Android / iOS / Web) with interactive phone preview, QR download, and feature walkthrough |

---

## 3. Detailed Page-by-Page Breakdown & Wireframe Spec

---

### PAGE 1: Home / Main Landing Page (`/`)

#### 1.1 Sticky Navigation Bar
- **Left:** OpenClubOS Logo (`BrandLogo`)
- **Center Links:**
  - `Live Leaderboards` *(with pulsing emerald dot)* → `#leaderboards` / `/leaderboards`
  - `Club Event vs Mini Tour` → `#play-modes` / `/play-modes`
  - `Pro Coaching` → `/coaching`
  - `For Clubs` → `/for-clubs`
  - `Pricing` → `#pricing`
- **Right CTAs:**
  - `Player App` (outline/emerald link) → `/mobile-preview`
  - `Sign In` → `/login`
  - `Get Started Free` (solid `#009A60` button) → `/signup-organisation`

#### 1.2 Hero Section (Dual-Audience Conversion)
- **Eyebrow Badge:** `LIVE ACROSS AFRICAN GOLF CLUBS · WHS READY`
- **Headline:** *Run Official Club Tournaments. Host Weekend Mini Tours. Follow Every Shot Live.*
- **Subheadline:** *One platform for golf clubs and players — real-time leaderboards, automated flights, Paystack entry fees, verified WHS handicaps, and Pro coaching bookings.*
- **Primary CTAs:**
  - `Explore Live Leaderboards` (`#009A60` solid) → `#leaderboards`
  - `Launch Player App` (dark `#0F172A` solid) → `/mobile-preview`
  - `Host a Club Event` (secondary bordered) → `/signup-organisation`
- **Hero Visual:** Split composition showing:
  - Desktop Clubhouse Live Leaderboard card (`#0F172A` header, live `Thru` & `To Par` rows)
  - Overlapping iPhone mockup in the OpenClubOS editorial cream/forest/lime theme showing **Play Golf** + **Friends On the Course**.

#### 1.3 Live Public Leaderboards Hub (`#leaderboards`)
- **Purpose:** Immediately prove the platform is alive with real data (`GET /api/tournaments/public` + `GET /api/scores/tournament/:id/leaderboard-data`).
- **Controls:**
  - Segmented filter tabs: `All Events` · `Live Now` · `Upcoming` · `Completed`
  - Search input: *"Search tournament, club, or course..."*
- **2-Column Interactive Layout:**
  - **Left Column (40%):** Scrollable list of public tournaments showing Status Pill (`LIVE NOW` / `UPCOMING` / `COMPLETED`), Entry Fee (`₦55,000` or `Free`), Tournament Name, Club/Course, Dates, and Registered Player Count.
  - **Right Column (60%):** Live Standings Panel for the selected tournament:
    - Dark `#0F172A` header with tournament name, venue, dates, and `Refresh` button.
    - Clean table: `POS` | `PLAYER (+ HCP)` | `THRU` | `GROSS` | `NET` *(supports `NR` & `DQ` rose badges cleanly)*.
    - Footer action bar: **`Full Leaderboard`** (`/tournaments/[id]`), **`Clubhouse TV Mode`** (`/tv/[id]`), and **`Register / Score in Player App →`** (`/mobile-preview?tournamentId=[id]`).

#### 1.4 Official Club Event vs. Mini Tour (`#play-modes`)
- **Purpose:** Make the distinction between both tournament modes unmistakable in 5 seconds.
- **Two Side-by-Side Hero Cards:**
  - **Card A — Official Club Event (`#0F172A` Dark Card, `#009A60` accents):**
    - Tag: `WHS OFFICIAL · CLUB GOVERNED`
    - Highlights: Club Admins/Organizers host, Paid Paystack or Free entry, Multi-day (1–4 rounds), Gross/Net divisions, Official flights & tee times, 1-hour No-Return (`NR`) rule & Day Lock, SHA-256 scorecard integrity, Official WHS Handicap Index updates, Public & TV Leaderboards.
    - CTAs: `Host a Club Event` (`/signup-organisation`) + `Browse Official Events` (`/mobile-preview?screen=tournaments`).
  - **Card B — Mini Tour / Play Golf (`#F5FAF6` Soft Emerald Card):**
    - Tag: `PLAYER HOSTED · ALWAYS FREE`
    - Highlights: Any golfer creates in 30 seconds, Always Free, 2–65 friends via Join Code / QR / WhatsApp link, Single round (Full 18, Front 9, or Back 9), Stroke Play or Stableford, Host taps Start when ready (no strict tee-time penalty), Non-handicap social fun, Automatic Schedule Clash Guard against Official Events & Pro lessons, Live group leaderboard & shareable PNG/PDF scorecards.
    - CTAs: `Launch a Mini Tour` (`/mobile-preview?screen=play-golf`) + `See Live Boards` (`#leaderboards`).
- **Full 8-Row Comparison Table:** Capability-by-capability comparison (`Who creates`, `How players join`, `Entry fees`, `Field size & rounds`, `WHS Handicap impact`, `Tee times & NR rules`, `Schedule clash guard`, `Live leaderboards`).

#### 1.5 Pro Coaching & Lessons Spotlight
- **Headline:** *Book Verified Club Professionals — Without Phone Tag.*
- **3 Feature Cards:**
  1. **Browse by Golf Club & Specialty** (Full Swing, Short Game, Putting, Playing Lessons, Group Clinics)
  2. **Smart Schedule Clash Guard** (Automatically prevents double-booking a Pro lesson on the same day as an Official Tournament)
  3. **Seamless Paystack Checkout, Lesson Packs & Two-Way Rescheduling** (Plus `.ics` calendar export, post-lesson coach drills & verified student reviews)
- **CTA:** `Browse Verified Club Pros →` (`/coaching` / `/mobile-preview?screen=pro-coaching`)

#### 1.6 Golfer Social & WHS Handicap Showcase
- **Visual Grid (Bento Cards):**
  - **Friends "On the Course" Live Strip:** Follow friends in real time across Official Tournaments, Mini Tours, and Normal Rounds.
  - **WHS Handicap Tracker:** Automatic 20-round differential calculation, 3M/6M/1Y trend chart, Current Form 5-bar chart, and verified HCP badge.
  - **Rich Share Cards:** Export PNG/PDF tournament receipts, scorecards, and handicap certificates directly to WhatsApp.

#### 1.7 4-Phase Club Tournament Lifecycle (`#how-it-works`)
- Interactive 4-step switcher:
  1. `Plan & Configure` (Course pars/slope, divisions, Paystack fees, eligibility rules)
  2. `Auto-Flight & Tee Off` (Handicap-based flight pairings, tee times, starter dashboard)
  3. `Score & Verify` (Live hole-by-hole scoring, marker attestation, 1-hour NR cutoff, Day Lock)
  4. `Broadcast & Payout` (Clubhouse TV leaderboard, public web standings, organizer payout ledger)

#### 1.8 Pricing & Plans (`#pricing`)
- **For Golfers:** **Free Forever** (Join tournaments, host Mini Tours, track WHS Handicap, live scoring, friends chat).
- **For Golf Clubs & Organizers:** Transparent club plans (Starter Club, Championship Club, Tour Enterprise) + Paystack transaction fee model.

#### 1.9 Final Conversion Banner & Footer
- Strong emerald `#009A60` banner: *"Ready to modernize your golf club or tee off with friends?"*
- Footer with organized columns: Product (`Live Leaderboards`, `Club Event vs Mini Tour`, `Pro Coaching`, `Player App`), For Clubs (`Organizer Signup`, `TV Mode`, `Pricing`), Legal (`Privacy`, `Terms`), and Contact.

---

### PAGE 2: All Live Leaderboards Directory (`/leaderboards`)
- **Header:** Live stats strip (`X Active Tournaments`, `Y Golfers Scoring Today`, `Z Clubs Live`).
- **Filter Bar:** Status (`Live Now`, `Upcoming`, `Completed`), Club / State dropdown, Format (`Stroke Play`, `Stableford`), Search box.
- **Featured Live Card:** Full-width dark hero card for the top currently `ONGOING` tournament with top-3 leaders and direct `Watch Live` + `TV Mode` buttons.
- **Tournament Grid:** 3-column card grid showing banner/club crest, status pill, dates, venue, entry fee, field size, and quick links (`Leaderboard`, `TV Mode`, `Register`).

---

### PAGE 3: Public Tournament Detail & Live Leaderboard (`/tournaments/[id]`)
- **Top Hero:** Tournament banner, club logo, dates, venue, format, entry fee, live status badge, and primary **`Register Now`** CTA (opens mobile/web registration with Paystack & Schedule Clash guard).
- **Tabs:**
  1. `Live Leaderboard` — Filter by Division / Gender / Gross vs. Net, expandable 18-hole OUT/IN scorecard per player, clean `NR` / `WD` / `DQ` rows at the bottom.
  2. `Flights & Tee Times` — Day 1 / Day 2 / Day 3 / Day 4 flight cards showing tee time, starting hole, and group players.
  3. `Tournament Info & Rules` — Eligibility requirements, course par/yardage, local rules, and prize structure.
- **Quick Actions:** `Share Leaderboard`, `Clubhouse TV Mode`, `Open in Player App`.

---

### PAGE 4: Clubhouse TV Broadcast Leaderboard (`/tv/[id]`)
- **Layout:** Full-viewport `16:9` dark-mode broadcast layout (`#0F172A` background, `#009A60` & `#C9F26B` high-contrast accents) designed for 55"–85" clubhouse TVs.
- **Top Bar:** Club logo, Tournament Name, Round Number, `LIVE` indicator, and scannable **QR Code** (*"Scan to follow live on your phone"*).
- **Main Board:** Large high-legibility rows (`POS`, `PLAYER`, `CLUB`, `THRU`, `TODAY`, `TOTAL / NET`, `GROSS`) with automatic smooth page rotation every 15 seconds and real-time Socket.IO score flashes (birdie/eagle highlights).
- **Bottom Ticker:** Live hole-by-hole updates + club/sponsor strip.

---

### PAGE 5: Official Club Event vs. Mini Tour (`/play-modes`)
- **Hero:** *"Two Ways to Play. Built for Every Kind of Round."*
- **Interactive Mode Selector:** *"What are you planning?"* toggle (`Club Championship` vs `Weekend Fourball` vs `Solo Practice`) that highlights the right mode.
- **Deep Visual Walkthrough:**
  - Left track: **Official Club Event** (Admin creates → Players register & pay → Auto flights → 1-hour Start Window & `NR` rules → Attestation → WHS Handicap & TV Leaderboard).
  - Right track: **Mini Tour** (Golfer creates in 30s → Share QR/Join Code → Friends join free lobby → Host taps Start → Live group leaderboard → Share PNG/PDF scorecard).
- **Full Comparison Table + FAQ** explaining why Mini Tours don't affect WHS Handicap and why Official Club Events enforce Schedule Clash & `NR` rules.

---

### PAGE 6: Pro Coaching & Club Directory (`/coaching`)
- **Hero:** *"Train with Verified Club Professionals."*
- **Search & Filters:** Search by Golf Club or Pro Name, filter by Specialty (`All`, `Full Swing`, `Short Game`, `Putting`, `Course Strategy`, `Junior Coaching`).
- **Club & Pro Cards:** Verified Pro badge, Club crest, star rating & verified review count, starting lesson fee, available Lesson Packs, and **`View Profile & Book →`** CTA (`/mobile-preview?screen=pro-coaching`).
- **For Pros Banner:** *"Are you a PGA or Club Teaching Pro? Apply in the app to launch your Pro Studio (Services, Availability & Paystack Payouts)."*

---

### PAGE 7: For Clubs & Organizers (`/for-clubs` & `/signup-organisation`)
- **Hero:** *"Replace Spreadsheets, WhatsApp Pairings & Manual Scorecards."*
- **Impact Stat Strip:** `90% Faster Flight Pairings` | `100% Automated Paystack Reconciliation` | `Real-Time Clubhouse TV` | `WHS Compliant`.
- **Admin Console Preview:** Screenshots/mockups of Registration Management, Auto-Flighting, Live Scoring & Day Lock, Financial Ledger & Payouts.
- **Pricing Cards + Onboarding Form CTA:** Direct link to `/signup-organisation`.

---

### PAGE 8: Player Mobile App Showcase (`/app` & `/mobile-preview`)
- **Hero:** Editorial warm-cream/forest preview of the mobile app with **Android APK / Play Store**, **iOS App Store**, and **Try Interactive Web App Now** (`/mobile-preview`).
- **5-Screen Feature Carousel:**
  1. Home Hub & Friends On the Course
  2. Discover Official Tournaments & Instant Paystack Registration
  3. Play Golf (Normal Round & Mini Tour Creator)
  4. Live Hole-by-Hole Scorecard & WHS Handicap Tracker
  5. Unified **My Lessons** & Pro Coaching Booking

---

## 4. Ready-to-Paste UX Pilot Prompt (Copy & Paste Directly into UX Pilot)

```text
Design a modern, high-conversion SaaS + Sports Tech landing page for "OpenClubOS" — the operating system for golf clubs, official tournaments, and everyday golfers in Africa and globally.

VISUAL SYSTEM:
- Font: DM Sans (Regular 400, Medium 500, Semibold 600). Inside mobile app mockups use Fraunces serif headings + Plus Jakarta Sans body.
- Colors: Primary Emerald #009A60 (hover #008754), Deep Ink #0F172A, Soft Tinted Fill #E8F5ED, Light Surface #F4F7F5, Pure White #FFFFFF, Subtle Borders #E1EFE5, Secondary Ink #64748B.
- Style: Crisp, luxury modern golf-tech aesthetic, 24px rounded cards, 1px subtle emerald-tinted borders, clean generous whitespace, zero clutter.

SECTIONS TO INCLUDE IN ORDER:
1. Sticky Navbar: OpenClubOS logo ("OS" in #009A60), links ("Live Leaderboards" with pulsing green dot, "Club Event vs Mini Tour", "Pro Coaching", "For Clubs", "Pricing"), and right buttons ("Player App", "Sign In", "Get Started Free").
2. Hero Section: Bold headline selling both club tournament management and golfer social play, 3 CTAs ("Explore Live Leaderboards", "Launch Player App", "Host a Club Event"), paired with a desktop live leaderboard card overlapping an editorial mobile app preview.
3. Live Public Leaderboards Hub (Interactive 2-column section): Filter tabs (All Events, Live Now, Upcoming, Completed) + search bar. Left column: selectable list of real golf tournaments with LIVE NOW / UPCOMING / COMPLETED pills, venue, dates, entry fee, player count. Right column: dark #0F172A header live standings table (Pos, Player + HCP, Thru, Gross, Net, plus NR/DQ badges) with footer CTAs ("Full Leaderboard", "Clubhouse TV Mode", "Register / Score in Player App").
4. Official Club Event vs. Mini Tour Comparison Section: Two bold side-by-side highlight cards (Dark #0F172A card for "Official Club Event — WHS Official, Club Governed, Paid Paystack, Multi-Day, Flights, 1-Hour NR Rule, TV Mode" vs Soft Emerald #F5FAF6 card for "Mini Tour — Player Hosted in 30s, Always Free, 2-65 Friends, QR/Join Code, Non-Handicap, Live Group Board"), followed by a clean 8-row comparison table.
5. Pro Coaching & Verified Clubs Section: 3 cards highlighting verified club pros, automatic tournament-vs-lesson Schedule Clash Guard, and Paystack booking/packs/rescheduling.
6. Golfer Social & WHS Handicap Bento Grid: "Friends On the Course" live presence strip, WHS Handicap trend chart, and shareable PNG/PDF scorecards.
7. 4-Phase Club Lifecycle (Plan & Configure, Auto-Flight & Tee Off, Score & Verify, Broadcast & Payout).
8. Pricing (Free Forever for Golfers + Club Plans for Organizers) & Emerald Conversion Footer.
```

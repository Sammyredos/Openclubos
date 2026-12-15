# UX Pilot Design Brief — OpenClubOS Mobile App Home Page (Hub Screen Redesign)

## 1. Objective & Design Direction
Redesign the **OpenClubOS Mobile App Home Page (`HubScreen`)** for iOS & Android (`390 × 844 px` frame, responsive down to `360px` width) in our **Editorial Daylight Golf Club** aesthetic. Every section below maps **1-to-1 to live database records and existing app routes**, so the design can be wired directly into `HubScreen.tsx` with zero mock placeholders or missing actions.

---

## 2. Strict Brand & Visual Design System (Do Not Deviate)
- **Canvas Background:** Warm Cream `#f5f1e6`
- **Card / Surface:** Warm Paper `#fffdf7` (or `#FFFFFF` for elevated player cards) with hairline border `1px solid rgba(15, 61, 46, 0.10)` and soft shadow `0 6px 18px rgba(15, 61, 46, 0.06)`
- **Primary Dark Surface, Text & Active Pill:** Deep Forest `#0f3d2e`
- **Secondary Accent, Eyebrows & Links:** Moss `#1f6b4f`
- **Highlights, Badges, Status Pills & Icon Tiles:** Lime `#c9f26b` with `#0f3d2e` ink/icon
- **Icon Tile Rule:**
  - Squircle icon tiles on cards/empty states use solid **Lime `#c9f26b`** with `#0f3d2e` icon (or **Deep Forest `#0f3d2e`** with white icon for the two primary floating shortcut tiles).
- **Typography:**
  - **Display / Headings / Player Greeting / Hero Numbers / Card Titles:** `Fraunces` (Editorial Serif, 600–700)
  - **Body Copy, Labels, Pills, Buttons, Meta:** `Inter` (Sans-serif, 400 / 500 / 600 / 700)

---

## 3. Section-by-Section Layout & Exact Database Wiring Map

### Section 1 — Full-Bleed Top Hero Image & Static Pinned Action Bar (MUST INCLUDE)
- **Full-Bleed Scenic Golf Hero Banner (`h-[240px]`–`260px`, full width, rounded bottom `28px` or clean edge-to-edge bleed):**
  - **Background Image:** Lush sunlit African championship golf fairway / sunrise clubhouse photograph (real asset: `/images/hero/african-golf-sunrise.jpg`), overlaid with a rich bottom-to-top dark forest gradient (`from-[#0f3d2e]/90 via-[#0f3d2e]/40 to-black/25`) so white text and icons always have high contrast.
  - **Static Pinned Top-Right Action Bar (stays pinned while scrolling; transitions from transparent to a sleek full-width `bg-black/45 backdrop-blur-md` strip on scroll):**
    - 3 circular `44×44` translucent dark-glass buttons (`bg-black/30 border border-white/25 text-white`) aligned top-right:
      1. **Add Friends & Requests (`UserPlus` icon):** Shows a lime `#c9f26b` count badge when `incomingFriendRequests.length > 0`. *(Action: opens `add-friends`)*
      2. **Notifications (`Bell` icon):** Shows a red `#EF4444` badge when `unreadNotificationsCount > 0`. *(Action: opens `notifications`)*
      3. **Messages / Chat (`MessageCircle` icon):** Shows an emerald/lime unread badge when `unreadMessagesCount > 0`. *(Action: opens `chat` / `my-friends`)*
  - **Hero Player Identity Block (bottom-left of the hero image, above the floating cards):**
    - Left: `52×52` rounded-2xl Player Avatar (`user.profilePhoto`, or `#c9f26b` initials fallback) with a subtle white/lime ring and verified check badge (ONLY if `user.isVerifiedPro` or verified).
    - Right of avatar:
      - Eyebrow (`11px` `Inter` uppercase `tracking-[0.16em]` `text-[#c9f26b]`): Dynamic time greeting (`GOOD MORNING` / `GOOD AFTERNOON` / `GOOD EVENING`) + optional `· VERIFIED PRO` pill for Pros.
      - Player Name (`24px` `Fraunces` bold white): e.g. `Samuel Okafor` (`authenticatedPlayer.name`).
      - Home Club line (`12.5px` `Inter` `text-white/80` with subtle `MapPin` icon): e.g. `Ikeja Golf Club · Lagos` (`authenticatedPlayer.clubName`).

---

### Section 2 — Dual Floating Quick-Access Cards (Overlapping Hero Bottom `-mt-6`, `px-4`, `grid-cols-2 gap-3`)
1. **Left Card — `Friends`:**
   - Surface: `bg-[#fffdf7] rounded-[20px] p-3.5 border border-[#0f3d2e]/10 shadow-md`
   - Left icon tile: `40×40` `rounded-xl bg-[#0f3d2e] text-white` (`Users` solid icon).
   - Text stack: `Friends` (`16px` `Fraunces` bold `#0f3d2e`) over `Golf companions` (`11.5px` `Inter` `#0f3d2e/55`) + optional subtle count pill (`12`).
   - *(Action: opens `my-friends` directly)*
2. **Right Card — `Handicap Index`:**
   - Surface: `bg-[#fffdf7] rounded-[20px] p-3.5 border border-[#0f3d2e]/10 shadow-md`
   - Left icon tile: `40×40` `rounded-xl bg-[#0f3d2e] text-white` (`Trophy` solid icon).
   - Text stack: `{currentHandicap} HCP` (e.g., `8.4 HCP`, `16px` `Fraunces` bold `#0f3d2e`) over `Handicap index` (`11.5px` `Inter` `#0f3d2e/55`).
   - *(Action: opens `handicap-tracker`)*

---

### Section 3 — "Playing Now" Live Friends Strip (`px-4 mt-6`)
- **Section Header:**
  - Left: Pulsing `#1f6b4f` live dot + `PLAYING NOW` (`11px` uppercase `tracking-[0.16em]` `#1f6b4f` bold) + `On the Course` (`20px` `Fraunces` bold `#0f3d2e`).
  - Right: `See all →` link (`12.5px` `#1f6b4f` semibold → opens `my-friends`).
- **Active State (Horizontal Scroll Carousel of Live Friend Cards, `w-[220px]`):**
  - Each card (`rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-3.5`):
    - Top row: `38×38` avatar + Player Name (`14px` semibold `#0f3d2e`) + live pill (`Hole 11` in `bg-[#c9f26b] text-[#0f3d2e]`).
    - Middle: Course / Tournament name (`12px` `#0f3d2e/60`, e.g., `Calabar Golf Club`).
    - Bottom row: Live score (`-2` in `Fraunces` bold `#1f6b4f`) + `View live card →` (`11.5px` `#0f3d2e/70`).
    - *(Action: tapping card opens `player-scorecard` for that friend)*
- **Empty State (when 0 friends are currently playing):**
  - Compact single horizontal warm-paper card (`rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-4 flex items-center gap-3.5`):
    - `44×44` lime `#c9f26b` squircle icon tile + `"No friends on the course right now"` + small dark pill CTA **`+ Add Friends`** (`add-friends`).

---

### Section 4 — Active / Upcoming Round Banner (Conditional — Only Shown When Player Has an Active or Scheduled Round/Mini-Tour)
- **Dark Forest Feature Card (`mx-4 mt-5 rounded-[24px] bg-[#0f3d2e] text-white p-4.5 relative overflow-hidden`):**
  - Top row: Lime pill `● IN PROGRESS · HOLE 7` (or `UPCOMING · TOMORROW 8:00 AM`) + Format badge (`STROKE PLAY` / `MINI TOUR`).
  - Title (`19px` `Fraunces` bold white): e.g. `Saturday Club Medal` or `Ikoyi Golf Club — 18 Holes`.
  - Bottom row: Course & Tee info (`12px` `text-white/70`) + solid Lime pill CTA **`Resume Scoring →`** (or **`Open Lobby →`**).
  - *(Action: opens active scorecard or `play-golf` lobby / `my-rounds`)*

---

### Section 5 — Spotlight Promo / Club Ad Banner (Conditional — Driven by `GET /spotlight-ads/active`)
- Clean horizontal editorial card (`mx-4 mt-5 rounded-[22px] overflow-hidden border border-[#0f3d2e]/10 shadow-xs`) with subtle `SPONSORED` / `SPOTLIGHT` pill, cover image, headline, short CTA button, and dot indicators when multiple active ads exist.

---

### Section 6 — Upcoming & Featured Tournaments (`px-4 mt-6`)
- **Section Header:**
  - Left: Eyebrow `FEATURED EVENTS` (`10.5px` uppercase `tracking-[0.16em]` `#1f6b4f` bold) + `Tournaments` (`21px` `Fraunces` bold `#0f3d2e`).
  - Right: `Explore all →` (`12.5px` `#1f6b4f` semibold → opens `tournaments`).
- **Tournament Cards (Vertical stack of 2–3 cards or horizontal swipeable cards, `rounded-[24px] bg-[#fffdf7] border border-[#0f3d2e]/10 overflow-hidden`):**
  - Top cover image (`h-[148px]`) with dark bottom gradient:
    - Top-left: Status pill (`REGISTRATION OPEN` in `#c9f26b` / `ONGOING` in `#0f3d2e` with pulsing dot).
    - Top-right: Circular bookmark button (`Bookmark` icon, toggles `Saved Tournaments`).
    - Bottom-left over image: Tournament Name (`19px` `Fraunces` bold white) + Club/Venue (`12px` `white/80`).
  - Bottom metadata bar (`p-4 flex items-center justify-between`):
    - Left: Date badge (`Dec 1–4, 2027`) + Division pills (`PRO · AMATEUR`) + Spots (`72/96`).
    - Right: Entry Fee (`₦50k` in `Fraunces` bold `#0f3d2e` or `Free`) + Dark Forest action pill (`Register` / `Registered ✓` / `Leaderboard`).
  - *(Action: tapping card opens `tournament-details`; tapping `Leaderboard` opens `leaderboard`)*

---

### Section 7 — Quick Action Strip (Play Golf & Book a Pro — `px-4 mt-6 pb-24`)
- 2 compact side-by-side editorial cards (`grid-cols-2 gap-3`):
  1. **Play a Round** (`bg-[#fffdf7] rounded-[20px] p-4 border border-[#0f3d2e]/10`): Lime `#c9f26b` `40×40` flag icon tile + `Play Golf` (`Fraunces` bold) + `Normal or Mini Tour` (`11.5px` muted). *(Opens `play-golf`)*
  2. **Book a Pro** (`bg-[#fffdf7] rounded-[20px] p-4 border border-[#0f3d2e]/10`): Lime `#c9f26b` `40×40` coaching icon tile + `Book a Pro` (`Fraunces` bold) + `Lessons & Clinics` (`11.5px` muted). *(Opens `pro-coaching`)*

---

### Section 8 — Fixed Bottom Navigation Bar (4–5 Tabs, Always Pinned)
- Warm paper `bg-[#fffdf7]/95 backdrop-blur-md border-t border-[#0f3d2e]/10 h-[72px]`:
  - **`Home`** (Active: `#0f3d2e` solid icon + bold label + subtle lime indicator dot)
  - **`Discover`** (Tournaments)
  - **`Play Golf`** (Center highlighted dark-forest or lime-accented button)
  - **`Book a Pro`** (Pro Coaching)
  - **`Profile`** (Profile Hub)

---

## 4. Wiring Checklist (So Engineering Can Plug It Straight Into `HubScreen.tsx`)
Every element maps directly to existing `HubScreen` props:
- `authenticatedPlayer` → Hero avatar, greeting, name, home club, verified Pro badge
- `currentHandicap` → HCP card
- `incomingFriendRequests.length`, `unreadNotificationsCount`, `unreadMessagesCount` → Top-right 3 pinned icon badges
- `friendsOnCourse` → Playing Now live carousel
- `playGolfSessions` (`rounds` & `minis`) → Active / Upcoming Round dark forest banner
- `activeSpotlightAds` → Spotlight Ad card
- `liveTournaments` + `bookmarkedTournaments` → Featured Tournaments cards & bookmark toggle
- `switchScreen(...)`, `openTournamentDetails(...)`, `setSelectedPlayerForScorecard(...)` → All tap targets

# UX Pilot Design Brief — OpenClubOS Mobile App Home Page (Refined Hub Screen Redesign)

## 1. Objective & Design Direction
**Refine and elevate** the existing **OpenClubOS Mobile App Home Page (`HubScreen`)** for iOS & Android (`390 × 844 px` frame, responsive down to `360px` width).

> **CRITICAL DESIGN INSTRUCTION FOR UX PILOT:**
> **Preserve our current Home Page layout, section hierarchy, QR Code button, and the signature Royal Navy (`#132247`) + Gold (`#E5C158`) `My Rounds` card color UI.** Do NOT reinvent the architecture from scratch — instead, make the existing layout **noticeably cleaner, sharper, more balanced, and more luxurious** with refined spacing, visual hierarchy, typography, and alignment so every element wires straight back into `HubScreen.tsx`.

---

## 2. Strict Brand & Visual Design System
- **Canvas Background:** Warm Cream `#f5f1e6`
- **Standard Card / Surface:** Warm Paper `#fffdf7` with hairline border `1px solid rgba(15, 61, 46, 0.10)` and soft shadow `0 6px 18px rgba(15, 61, 46, 0.06)`
- **Primary Dark Forest Ink & Icon Tiles:** Deep Forest `#0f3d2e`
- **Secondary Accent, Eyebrows & Links:** Moss `#1f6b4f`
- **Highlights, Badges & Empty-State Icon Tiles:** Lime `#c9f26b` with `#0f3d2e` ink/icon
- **PRESERVED `My Rounds` Signature Card Palette (Do NOT change these colors):**
  - Card Surface: **Royal Navy `#132247`** (hover `#1A2E5F`, border `#1E3365`, rounded `28px`)
  - Primary Text: **Warm Ivory `#F9F6F0`**
  - Action Button (`44×44` circular CTA): **Warm Gold `#E5C158`** (hover `#ECCE74`) with `#132247` dark navy icon
- **Typography:**
  - **Display / Headings / Player Name / Hero Numbers / Card Titles:** `Fraunces` (Editorial Serif, 600–700)
  - **Body Copy, Labels, Pills, Buttons, Meta:** `Inter` (Sans-serif, 400 / 500 / 600 / 700)

---

## 3. Exact Section Order & Database Wiring Map (Preserve Current Structure)

### Section 1 — Full-Bleed Top Hero Image, Static Pinned Action Bar & QR Code Button (MUST INCLUDE ALL)
- **Full-Bleed Scenic Golf Hero Image (`h-[245px]`–`265px`, edge-to-edge width):**
  - Background photograph: Sunlit African championship golf course / sunrise fairway (`/images/hero/african-golf-sunrise.jpg`) with a smooth bottom-to-top dark forest gradient (`from-[#0f3d2e]/90 via-[#0f3d2e]/35 to-black/25`) so white text and glass buttons always pop cleanly.
- **Static Pinned Top-Right 3 Action Icons (stays pinned on scroll inside a full-width `bg-black/45 backdrop-blur-md` transparent black bar when scrolled):**
  - 3 circular `44×44` frosted dark buttons (`bg-black/30 border border-white/25 text-white`) aligned right:
    1. **Add Friends & Pending Requests (`UserPlus`):** Lime `#c9f26b` count badge when `incomingFriendRequests.length > 0`. *(Opens `add-friends`)*
    2. **Notifications (`Bell`):** Red `#EF4444` badge when `unreadNotificationsCount > 0`. *(Opens `notifications`)*
    3. **Direct Messages (`MessageCircle`):** Unread count badge when `unreadMessagesCount > 0`. *(Opens `chat` / `my-friends`)*
- **Hero Player Identity Row (bottom of hero image, cleanly spaced above the overlapping cards):**
  - **Left:** `54×54` rounded-2xl Player Avatar (`authenticatedPlayer.profilePhoto`, or `#c9f26b` initials fallback) with crisp white/lime border and verified badge (only when verified).
  - **Center:**
    - Time-of-day eyebrow (`10.5px` uppercase `tracking-[0.16em]` `text-[#c9f26b]`): e.g. `GOOD MORNING` (with optional `PRO` badge if Pro).
    - Player Name (`24px` `Fraunces` bold white): e.g. `Samuel Okafor`.
    - Home Club (`12.5px` `Inter` `text-white/80`): e.g. `Ikeja Golf Club · Lagos`.
  - **Right — Compact Faded-White Glass QR Code Button (MUST INCLUDE):**
    - `44×44` `rounded-2xl` translucent frosted-white glass button (`bg-white/18 hover:bg-white/28 border border-white/30 backdrop-blur-md`) displaying a crisp white **QR Code icon (`SolidQrCode`)**.
    - *(Action: opens the **My QR Code & Scanner** modal — `setQrModalTab("display"); setShowQrCodeModal(true)`)*

---

### Section 2 — Dual Floating Quick-Access Cards (Overlapping Hero Bottom `-mt-5`, `px-4`, `grid-cols-2 gap-3`)
1. **Left Card — `Friends`:**
   - Warm Paper `bg-[#fffdf7] rounded-[20px] p-3.5 border border-[#0f3d2e]/10 shadow-md flex items-center gap-3`
   - Left icon tile: `38×38` `rounded-xl bg-[#0f3d2e] text-white` (`Users` solid icon).
   - Text: `Friends` (`16px` `Fraunces` bold `#0f3d2e`) over `Golf companions` (`11.5px` `Inter` `#0f3d2e/55`).
   - *(Action: opens `my-friends` directly)*
2. **Right Card — `Handicap Index`:**
   - Warm Paper `bg-[#fffdf7] rounded-[20px] p-3.5 border border-[#0f3d2e]/10 shadow-md flex items-center gap-3`
   - Left icon tile: `38×38` `rounded-xl bg-[#0f3d2e] text-white` (`Trophy` solid icon).
   - Text: `{currentHandicap} HCP` (`16px` `Fraunces` bold `#0f3d2e`) over `Handicap index` (`11.5px` `Inter` `#0f3d2e/55`).
   - *(Action: opens `handicap-tracker`)*

---

### Section 3 — "Playing Now" Live Friends Section (`px-4 pt-6`)
- **Section Header:** Pulsing emerald dot + `PLAYING NOW` eyebrow + `On the Course` (`Fraunces` bold) + `See all →` link (`my-friends`).
- **When Friends Are Playing:** Horizontal swipeable cards (`w-[220px] rounded-[20px] bg-[#fffdf7] border border-[#0f3d2e]/10 p-3.5`) with avatar + green online dot (`#00E676`), player name, lime `Hole 11` pill, course/tournament name, live to-par score, and tap-to-open `player-scorecard`.
- **Empty State (0 Friends Playing):** Clean warm-paper dashed card (`rounded-2xl border-2 border-dashed border-[#0f3d2e]/20 bg-[#fffdf7] p-4`) with `44×44` lime `#c9f26b` squircle icon tile, `"No friends on the course right now"`, and full-width dark forest `#0f3d2e` **`+ Add Friends`** CTA button.

---

### Section 4 — "My Rounds" Signature Card (PRESERVE EXACT ROYAL NAVY & GOLD COLOR UI — `px-4 mt-6`)
- **Section Header:** `My Rounds ({totalUpcomingRoundsCount})` (`Fraunces` bold `#0f3d2e`) + `View all →` (`my-rounds`).
- **Signature Card (`bg-[#132247] hover:bg-[#1A2E5F] text-[#F9F6F0] rounded-[28px] p-5 border border-[#1E3365] shadow-md relative overflow-hidden`):**
  - Preserves the exact **Royal Navy `#132247`** background, **Warm Ivory `#F9F6F0`** typography, and **Gold `#E5C158`** circular action button (`w-11 h-11 rounded-full bg-[#E5C158] text-[#132247]`).
  - Left Content:
    - Eyebrow pill (`text-[#E5C158]` uppercase `10.5px` bold): e.g. `UPCOMING ROUND · TOMORROW 8:00 AM` or `IN PROGRESS · HOLE 7`.
    - Event / Course Title (`20px` `Fraunces` bold `#F9F6F0`): e.g. `Open Masters Invitational 2027` or `Ikoyi Golf Club — 18 Holes`.
    - Meta line (`12.5px` `text-[#F9F6F0]/70`): Course name, format (`Stroke Play`), holes (`18 Holes`), and tee time / players count.
  - Right Action: Signature **`44×44` Gold `#E5C158` circle button** with `#132247` right-arrow / play icon.
  - *(Action: opens `my-rounds` or jumps directly into active scorecard / lobby)*

---

### Section 5 — Spotlight Ad Banner (Conditional — `GET /spotlight-ads/active`, `px-4 mt-6`)
- Editorial card (`rounded-[22px] bg-[#fffdf7] border border-[#0f3d2e]/10 overflow-hidden shadow-xs`) with subtle `SPOTLIGHT` badge, cover image, headline, CTA pill, and carousel dots when multiple ads are active.

---

### Section 6 — Featured & Upcoming Tournaments (`px-4 mt-6 pb-24`)
- **Section Header:** Eyebrow `UPCOMING EVENTS` + `Tournaments` (`Fraunces` bold `#0f3d2e`) + `Explore all →` (`tournaments`).
- **Tournament Cards (`rounded-[24px] bg-[#fffdf7] border border-[#0f3d2e]/10 overflow-hidden shadow-xs`):**
  - Top cover image (`h-[148px]`) with dark bottom gradient, status pill (`REGISTRATION OPEN` / `ONGOING`), top-right circular Bookmark button (`Saved Tournaments`), and overlaid `Fraunces` tournament title + club name.
  - Footer bar: Date range, divisions (`PRO · AMATEUR`), entry fee (`Fraunces` bold `#0f3d2e`), and dark forest `#0f3d2e` action button (`Register` / `Registered ✓` / `Leaderboard`).

---

### Section 7 — Fixed Bottom Navigation Bar
- Pinned warm paper bar (`bg-[#fffdf7]/95 backdrop-blur-md border-t border-[#0f3d2e]/10 h-[72px]`) with:
  - **`Home`** (Active `#0f3d2e` + lime dot) · **`Discover`** · **`Play Golf`** (highlighted center tab) · **`Book a Pro`** · **`Profile`**.

---

## 4. Direct `HubScreen.tsx` Wiring Reference
- Hero Avatar, Greeting, Name, Club → `authenticatedPlayer`
- Hero QR Code Button → `setQrModalTab("display"); setShowQrCodeModal(true)`
- Top-Right 3 Pinned Buttons → `incomingFriendRequests.length`, `unreadNotificationsCount`, `unreadMessagesCount`
- Floating Cards → `my-friends` & `handicap-tracker` (`currentHandicap`)
- Playing Now → `friendsOnCourse` → `setSelectedPlayerForScorecard(...)`
- My Rounds (Navy `#132247` + Gold `#E5C158`) → `totalUpcomingRoundsCount`, `playGolfSessions`, `myRegistrations` → `my-rounds`
- Spotlight Ads → `activeSpotlightAds`
- Tournaments → `liveTournaments`, `bookmarkedTournaments`, `openTournamentDetails(...)`

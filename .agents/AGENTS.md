# OpenClubOS Development & Agent Rules

## 1. Typography & Formatting Standards
- **Font Family**: `DM Sans` (self-hosted offline via `@fontsource-variable/dm-sans` at weights **400, 500, 600, and 700**, with `@fontsource-variable/inter` as fallback: `font-family: 'DM Sans Variable', 'DM Sans', var(--font-dm-sans), 'Inter Variable', 'Inter', sans-serif`) across the entire web app from beginning to end. Body must use `antialiased`.
- **Font Weights**:
  - `400` (`font-normal`, Regular): Body text, descriptions, inactive sidebar links, emails, table sub-lines, inputs.
  - `500` (`font-medium`, Medium): Buttons, active sidebar link, small uppercase labels, player names in tables, tab counts.
  - `600` (`font-semibold`, Semibold): Page and card titles, modal and panel headings, numbers and amounts, status labels, active tab and active page number, and the "OC" initials tile in the Notifications panel.
- **Text Styles**:
  - **Page title**: `20px` (`text-[20px]` / `text-xl`), `600` (`font-semibold`), Ink `#0F172A` (e.g., "Registrations", tournament name).
  - **Modal title**: `18px` (`text-[18px]` / `text-lg`), `600` (`font-semibold`), Ink `#0F172A` (e.g., "Group Remaining Players").
  - **Section heading**: `16px` (`text-[16px]` / `text-base`), `600` (`font-semibold`), Ink `#0F172A` (e.g., "Tournament completed", "Notifications", "Pending payouts").
  - **Large number**: `18px` (`text-[18px]` / `text-lg`), `600` (`font-semibold`), Ink `#0F172A` or green `#009A60` (e.g., modal summary numbers `6 / 16 / +4`).
  - **Table name**: `16px` (`text-[16px]` / `text-base`), `500` (`font-medium`), Ink `#0F172A` (e.g., "Emma Moore").
  - **Modal body text**: `15px` (`text-[15px]`), `400` (`font-normal`), Slate-500 (`text-[#64748B]`), relaxed line spacing (`leading-relaxed` / `1.625`).
  - **Sidebar links, filters & search boxes**: `15px` (`text-[15px]`), `400` (`font-normal`, `500` `font-medium` when active), Slate-600 (`text-[#475569]`, e.g., "Overview", "All Payments", header search and filter search both unified at `15px`).
  - **Body / description**: `14px` (`text-[14px]` / `text-sm`), `400` (`font-normal`), Slate-500 (`#64748B`) or Slate-400 (`#94A3B8`) (banner descriptions, subtitles).
  - **Button**: `14px` (`text-[14px]` / `text-sm`), `500` (`font-medium`), White or Slate-700 (`#334155`) (e.g., "Copy Tournament Link", "Cancel").
  - **Tab**: `14px` (`text-[14px]` / `text-sm`), `500` (`font-medium`, `600` `font-semibold` when active), Slate-600 (`#475569`), green `#009A60` when active (e.g., "All Players").
  - **Secondary line**: `12px` (`text-[12px]` / `text-xs`), `400` (`font-normal`), Slate-400 (`#94A3B8`) (emails, "38 years", "HCP", "2h ago").
  - **Table headings & Small uppercase label**:
    - Table headings: `12px` (`text-[12px]`, tidied up from 11px for legibility), `500` (`font-medium`), Slate-400 (`#94A3B8`), wide letter spacing (`tracking-[0.14em]`).
    - Small uppercase label: `11px` (`text-[11px]`), `500` (`font-medium`), Slate-400 (`#94A3B8`), wide letter spacing (`tracking-[0.14em]`, e.g., Breadcrumb, "PLATFORM").
  - **Status label**: `12px` (`text-[12px]`, tidied up from 11px for legibility), `600` (`font-semibold`), Green, blue or amber (e.g., "APPROVED", "PENDING", "1 action").
  - **Small tag**: `10px` (`text-[10px]`), `600` (`font-semibold`), Purple or Slate-400 (e.g., "STAFF", "ADMIN CONSOLE").
- **Spacing Rules**:
  - **Letter spacing**: Wide spacing (`0.12–0.18em`, e.g., `tracking-[0.14em]`) is used **only** on small uppercase labels and table headers. Normal text is left as is (default tracking).
  - **Line height**: Default everywhere, except the modal's body text, which uses relaxed spacing (`leading-relaxed` / `1.625`) to make paragraphs easier to read.
- **Number Formatting**: Always use `formatNumber` or `formatCurrency` from `lib/utils.ts`. Use lowercase suffixes: `m` (millions, e.g. 1.5m), `b` (billions), `k` (thousands). Applies to all stat cards.
- **Button Links**: Next.js `<NextLink>` styled as a button must include `no-underline`.

## 2. Color Tokens & Theme Architecture
- **Tailwind Tokens**:
  - `emerald`: `#009A60` (Primary: buttons, active text, chart stroke, brand).
  - `emerald-dark`: `#008754` (Hover on primary buttons).
  - `emerald-soft`: `#F5FAF6` (Defined, soft tinted areas).
  - `emerald-border`: `#E1EFE5` (All card, input, and divider borders).
  - `emerald-fill`: `#E8F5ED` (Active nav, icon tiles, soft badges).
  - `ink`: `#0F172A` (Primary text, dark live strip, user card, toast, modal backdrop `/50`).
  - `ink-muted`: `#64748B` (Secondary text).
  - `ink-faint`: `#94A3B8` (Captions, placeholders, table headers).
- **Raw Values**:
  - Page background: `#F4F7F5` (`bg-[#F4F7F5]`).
  - Table header and footer background: `#FAFCFB` (`bg-[#FAFCFB]`).
  - Row hover: `#F8FBF9` (`hover:bg-[#F8FBF9]`).
  - Negative delta badges: `bg-rose-50 / text-rose-500`.
- **Status Pills**:
  - Upcoming: `bg-sky-50 text-sky-700`
  - Ongoing: `bg-[#E8F5ED] text-[#009A60]`
  - Completed: `bg-gray-100 text-[#64748B]`
  - Cancelled: `bg-rose-50 text-rose-600`
- **Organizer Avatars**: Cycle through emerald (`bg-[#009A60] text-white`), sky (`bg-sky-50 text-sky-600`), and amber (`bg-amber-50 text-amber-600`).

## 3. Layouts & Viewport Structure
- **Shell**: Flex row, `min-h-screen`, page background `#F4F7F5`.
- **Sidebar**: `w-64` (256px), `bg-white`, `border-r border-[#E1EFE5]`, `sticky top-0 h-screen`, hidden below `lg`.
  - *Logo Block*: `px-6 py-6`. Icon tile 40×40, `rounded-xl bg-[#009A60]`, shadow-lg shadow-[#009A60]/25, white golf icon.
  - *Brand*: `text-[15px] font-extrabold tracking-tight`, with "OS" in `#009A60`.
  - *Subtitle*: `text-[10px] font-semibold uppercase tracking-widest text-[#94A3B8]`.
  - *Nav*: `px-4 space-y-1`. Links are `px-3 py-2.5 rounded-xl text-sm font-normal text-[#64748B]`, with icons w-5 text-center. Active state: `bg-[#E8F5ED] text-[#009A60] font-medium` with a pulsing 6px nav-dot.
  - *Section Label*: `pt-4 pb-1 px-3 text-[10px] font-bold uppercase tracking-widest text-[#94A3B8]`.
  - *User Card*: `rounded-2xl bg-[#0F172A] p-4 mx-4 mb-4`, avatar 40px `rounded-xl`, name `text-xs font-bold text-white`, role `text-[10px] text-white/50`.
- **Live Strip**: `h-10 bg-[#0F172A] text-white px-6 lg:px-10 text-[11px] font-semibold flex items-center justify-between shrink-0`.
  - "LIVE NOW" is emerald with a pulsing 6px dot. Numbers are `font-extrabold`, labels `text-white/60`.
- **Top Bar (TopNav)**: `sticky top-0 z-30 bg-white/85 backdrop-blur-xl border-b border-[#E1EFE5] h-20 px-6 lg:px-10 flex items-center justify-between shrink-0`.
  - *Breadcrumb*: `text-[10px] font-bold uppercase tracking-widest text-[#94A3B8]`.
  - *Title*: `text-xl font-extrabold text-[#0F172A] tracking-tight`.
  - *Search*: `bg-[#F4F7F5] border border-[#E1EFE5] rounded-xl px-4 py-2.5 w-72 text-sm text-[#0F172A] placeholder:text-[#94A3B8] hidden md:flex items-center gap-2`.
  - *Bell*: 44px (`h-11 w-11`) `rounded-xl border border-[#E1EFE5] bg-white flex items-center justify-center relative shadow-xs`, with an emerald count badge (18px min, `rounded-full bg-[#009A60] text-white text-[10px] font-bold border-2 border-white absolute -top-1.5 -right-1.5 flex items-center justify-center px-1`).
- **Main Content**: `px-6 lg:px-10 py-8 space-y-8` (32px separation between major sections).

## 4. Components & UI Specifications
- **Cards**: `bg-white border border-[#E1EFE5] shadow-xs rounded-3xl` (24px) for major sections. The KPI strip uses `rounded-2xl`.
- **Vertical Divider & Stat Strip**:
  - Container: `w-full bg-white rounded-3xl border border-[#E1EFE5] shadow-xs p-6 sm:p-8 md:p-10 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-6 md:gap-0 overflow-x-auto font-sans`.
  - Divider: Centered vertical line `<div className="hidden md:block w-px h-16 bg-[#E1EFE5] shrink-0 self-center" />` between each stat metric cell.
  - Cell items: `flex flex-col justify-start items-start gap-2.5 flex-1 min-w-[160px] md:px-6`.
  - Metric Label: `text-[#64748B] text-[13px] sm:text-[14px] font-semibold whitespace-nowrap` (or `uppercase tracking-wider`).
  - Metric Value: `text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#009A60]`.
  - Metric Caption: `text-xs sm:text-sm font-normal text-[#94A3B8]`.
  - Reusable component: `components/ui/stat-strip.tsx` (`StatStrip`, `StatItem`, `VerticalDivider`).
- **KPI Strip**: `grid grid-cols-2 xl:grid-cols-5`. Each cell is `p-5` with vertical dividers in `#E1EFE5/70`.
  - Label: `text-[11px] font-semibold text-[#64748B]`.
  - Delta badge: `text-[10px] font-bold rounded-md px-1.5 py-0.5` in rose (`bg-rose-50 text-rose-500`).
  - Value: `text-3xl font-extrabold tracking-tight mt-3 text-[#009A60]`.
  - Caption: `text-[11px] text-[#94A3B8] mt-1 font-normal`.
- **Tournament Action Button Group**:
  - Create / New Tournament: Navigates directly to `/{prefix}/tournaments/create` (`px-5 py-2.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-xs font-bold shadow-lg shadow-[#009A60]/25`).
  - Split Manage Tournament Button:
    - Primary button (`Settings` + "Manage Tournament"): Navigates directly to `/{prefix}/tournaments/{id}`.
    - Chevron trigger (`ChevronDown` separated by `w-px h-4 bg-white/30`): Opens management dropdown (`Players & Registrations`, `Leaderboard & Scoring`, `Flights & Tee Times`, `Edit Tournament`, `Cancel Tournament`).
  - More Button (`...` / `MoreHorizontal`): Secondary actions menu (`Edit Tournament`, `Copy Public Link`, `View Public Page`, `TV Leaderboard`, `Export Data (CSV)`, `Cancel Tournament`).
- **Segmented Control**: Container `p-1 bg-[#F4F7F5] rounded-xl border border-[#E1EFE5]`. Buttons are `px-3.5 py-2 rounded-lg text-xs font-bold text-[#64748B]`. Active state: `bg-white text-[#009A60] shadow-xs`.
- **Primary Button**: `px-5 py-2.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-xs font-bold shadow-lg shadow-[#009A60]/25 transition-colors`.
- **Secondary Button**: `border border-[#E1EFE5] bg-white rounded-xl text-xs font-bold text-[#009A60] hover:bg-[#E8F5ED]`.
- **Table**:
  - Header: `text-[10px] font-bold uppercase tracking-widest bg-[#FAFCFB] text-[#94A3B8]`, cells `px-6 py-4`.
  - Row dividers: `divide-[#E1EFE5]/60`, hover `hover:bg-[#F8FBF9]`.
  - Name: `font-bold text-[#0F172A]`, venue: `text-[11px] text-[#94A3B8]`.
  - Org avatar: 32px `rounded-lg bg-[#E8F5ED] text-[#009A60] text-[10px] font-extrabold`.
  - Visibility label: `text-[10px] font-bold text-[#009A60] uppercase tracking-wide`.
  - Dates: `text-[13px] font-semibold text-[#64748B] whitespace-nowrap`.
  - Status pill: `px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide` with a 6px dot.
  - Manage button: `px-3.5 py-2 rounded-lg bg-[#009A60] text-white text-[11px] font-bold`.
  - Dropdown: `w-52 rounded-2xl border border-[#E1EFE5] shadow-2xl p-1.5`, items `px-3 py-2 rounded-lg text-xs font-semibold text-[#0F172A] hover:bg-slate-50`.
- **Charts**: SVG revenue area with `#009A60` gradient from 25% to 0% opacity, stroke-width 3, stroke-linecap round. Axis labels: `text-[10px] font-bold uppercase text-[#94A3B8]`.
- **Organizer List**: Avatars 36px `rounded-xl`, name `text-sm font-bold text-[#0F172A]`, meta `text-[11px] text-[#94A3B8]`, amount `text-sm font-extrabold text-[#0F172A]`.
- **Health Badge**: `px-2.5 py-1 rounded-full bg-[#E8F5ED] text-[#009A60] text-[10px] font-bold uppercase tracking-wide`. Metric tiles: `rounded-2xl border border-[#E1EFE5] p-4 bg-slate-50/70`.

## 5. Modal & Toast Standards
- **Confirmation & Action Modal (`components/ui/action-modal.tsx` - `ActionModal`)**:
  - Always use `<ActionModal />` for confirmation, destructive, status-change, or grouping dialogs (e.g., Group Remaining Players, Delete/Remove Player, Reset All Flights, Disqualify Player, Forfeit Player, Stroke Penalty, Cancel/Delete Tournament, Waitlist Approval/Removal, Day Lock).
  - *Panel*: `max-w-[460px] rounded-3xl bg-white border border-[#E1EFE5] shadow-2xl overflow-hidden`.
  - *Header*: `px-6 py-4 border-b border-[#E1EFE5] flex items-center justify-between gap-3`. Left side displays a 40×40 (`w-10 h-10`) `rounded-xl` tinted icon tile (`bg-[#E8F5ED] text-[#009A60]`, `bg-rose-50 text-rose-600`, or `bg-amber-50 text-amber-600`), bold title (`text-[15px] font-extrabold text-[#0F172A]`), and context subtitle (`text-xs font-medium text-[#94A3B8]`, e.g., `Flights & Tee Times · {Tournament Name}`). Right side has a 36×36 (`w-9 h-9`) `rounded-xl border border-[#E1EFE5]` close button.
  - *Hero Badge & Copy*: Centered 64×64 (`w-16 h-16`) outer `rounded-3xl` container with a 48×48 (`w-12 h-12`) inner `rounded-2xl` solid icon badge, followed by a bold heading (`text-[17px] font-extrabold text-[#0F172A]`) and descriptive body (`text-[13px] text-[#64748B] leading-relaxed`, with key counts/names bolded in `text-[#0F172A]`).
  - *Metrics Strip (Optional)*: Rounded 2- or 3-column summary card (`rounded-2xl border border-[#E1EFE5] bg-white grid divide-x divide-[#E1EFE5]`) showing key numbers (`text-xl font-extrabold`, highlighted middle value in `#009A60`) and captions (`text-[11px] font-medium text-[#94A3B8]`).
  - *Context Pill Bar (Optional)*: `rounded-xl bg-[#F4F7F5] border border-[#E1EFE5]/80 px-3.5 py-2.5 flex items-center justify-between` with a solid info icon + rule summary on the left and a lock icon + uppercase status guarantee (e.g., `KEEPS CURRENT FLIGHTS`) on the right.
  - *Footer*: `px-6 py-4 border-t border-[#E1EFE5] bg-white grid grid-cols-2 gap-3` with a full-width bordered `Cancel` button (`h-11 rounded-xl border border-[#E1EFE5] text-xs font-bold`) and a full-width primary/destructive action button (`h-11 rounded-xl text-xs font-bold text-white`, with optional right arrow `→`).
- **Modal (Create Tournament)**:
  - Overlay: `fixed inset-0 z-50 backdrop bg-[#0F172A]/50 backdrop-blur-sm`.
  - Panel: `max-w-2xl rounded-3xl shadow-2xl border border-[#E1EFE5] max-h-[90vh] modal-enter`.
  - Header & Footer: `px-6 py-5` and `px-6 py-4`, footer background `#FAFCFB`.
  - Labels: `text-[11px] font-bold uppercase tracking-wide text-[#64748B] mb-2`.
  - Inputs: `rounded-xl border border-[#E1EFE5] px-4 py-3 text-sm focus:border-[#009A60] focus:ring-4 focus:ring-[#009A60]/10`.
  - Errors: `text-[11px] font-semibold text-rose-500 mt-1.5`.
  - Visibility cards: `rounded-xl border border-[#E1EFE5] p-4`, checked state `border-[#009A60] bg-[#E8F5ED]`.
- **Toast**: `fixed bottom-6 right-6 z-[60] bg-[#0F172A] text-white rounded-2xl px-5 py-3.5 shadow-2xl text-sm font-semibold`, with a 28px emerald icon tile. Hides with `translate-y-4 opacity-0` and transitions over 300ms (`toast-show`).
- **Icons**: Always use bundled React SVG icon components (`@heroicons/react/24/solid` for solid UI/navigation/modal icons and `lucide-react` for table actions, form inputs, and stroke utility icons). Do not use raw `<i className="fa-solid ...">` tags that depend on external CDN stylesheets.

## 6. SEO & Page Metadata Standards
- **Mandatory Page Metadata**: Every route under `apps/web-admin/app/` (both existing and any new page created in the future) **MUST** define a Next.js `Metadata` export (`export const metadata: Metadata = { title: "...", description: "..." }` or `generateMetadata`) with both a clear, page-specific `title` and a concise `description`.
- For `"use client"` `page.tsx` files, place `export const metadata: Metadata = { title, description }` in a colocated server `layout.tsx` in the same route folder.

## 7. Mobile App Editorial Theme & Icon Tile Standards
- **Palette (Mobile App Only — `apps/web-admin/app/mobile-preview/` & `apps/mobile-app/lib/`)**:
  - Canvas background: warm cream `#f5f1e6`
  - Card & sheet surfaces: warm paper `#fffdf7` (or `#FFFFFF` for player cards) with `border-[#0f3d2e]/10`
  - Primary ink, dark cards & active tabs: deep forest `#0f3d2e`
  - Secondary accents, labels & fees: moss `#1f6b4f`
  - Highlights, status pills, primary CTAs & icon tiles: lime `#c9f26b`
- **Typography**: `Fraunces` editorial serif for headings (`h1`–`h4`), hero numbers, date days, and entry fees; `Inter` sans-serif for body copy, labels, and buttons.
- **Icon Tile Standard (Now & Future)**:
  - **Every squircle/rounded icon tile** inside cards, modals, bottom sheets, and empty states across the mobile app **MUST** use the lime empty-state background **`#c9f26b`** (`Color(0xFFC9F26B)`) with a subtle `border-[#0f3d2e]/10` and a deep forest **`#0f3d2e`** (`Color(0xFF0F3D2E)`) icon.
  - **Nested / double-halo hero icon badges** (e.g., confirmation modals, status screens) **MUST** use a soft lime outer halo (`bg-[#c9f26b]/35`) wrapping a solid lime `#c9f26b` inner tile with a `#0f3d2e` icon.
  - **Empty-state icon boxes** use uniform square dimensions **`76px × 76px`** (`rounded-[24px]`).
  - Do not use faint cream (`#f5f1e6` / `#F0FAF4`) for icon tiles on white or paper cards.
- **Header & Action Pill Button Standard (`My Lessons` Reference)**:
  - All dark-forest header/action pill buttons with a leading lime icon badge MUST use `inline-flex items-center gap-1.5 h-10 pl-2.5 pr-3.5 rounded-full bg-[#0f3d2e] hover:bg-[#1f6b4f] text-white text-[12px] font-medium shrink-0 whitespace-nowrap`.
  - Inner lime icon circle: `w-[18px] h-[18px] rounded-full bg-[#c9f26b] grid place-items-center shrink-0` with a `w-3 h-3 text-[#0f3d2e]` icon inside.

## 8. Production Network, Polling & Image Optimization Rules
- **No Unauthenticated Polling or Sockets**: Never call auth-protected API routes (`/auth/me`, `/friends/*`, `/notifications`, `/registrations/my`, etc.) or open authenticated WebSockets without verifying a valid JWT token first.
- **Prefer WebSocket Push Over `setInterval` Polling**: Use Socket.io events for real-time updates (scores, chat, presence, notifications). Any fallback `setInterval` poller must pause when the tab/app is backgrounded (`document.hidden`) and clean up on unmount.
- **Cancel Stale Search Requests**: Every server-side debounced search page must use `AbortController` + a monotonic request sequence ref so earlier partial responses never overwrite newer results.
- **Compress Images Before DB Save**: All raster uploads (`Course.coverImage`, `Club.logo`, `User.profilePhoto`, `Tournament.bannerUrl`) must pass through `optimizeImageDataUri` (`sharp` → WebP) before persisting to PostgreSQL.

## 9. PostgreSQL & Prisma Indexing Standards (Mandatory for Every New Model/Feature)
Whenever adding a new Prisma model, foreign key, or query filter in `database/prisma/schema.prisma`, ALWAYS enforce these indexing rules before pushing to PostgreSQL:
- **Index Every Foreign Key Used in `WHERE` / `JOIN`**: PostgreSQL does **NOT** auto-index foreign keys. Every `clubId`, `courseId`, `tournamentId`, `userId`, `proId`, `serviceId`, `walletId`, `groupId`, or parent relation column queried by the backend MUST have an index (or lead a composite index).
- **Use Composite Indexes Matching Exact Query Patterns (Equality → Sort/Range)**:
  - Feed / discovery queries: `(visibility, status, startDate)` or `(status, isFeatured, name)`.
  - Per-user active/history lists: `(userId, status, createdAt)` or `(userId, withdrawnAt, joinedAt)`.
  - Financial / wallet ledgers: `(proId, status, paymentStatus)` and `(proId, status, createdAt)`.
  - Bidirectional social/chat lookups: index BOTH `(senderId, receiverId, createdAt)` AND `(receiverId, senderId, createdAt)` (and `(senderId, status)` + `(receiverId, status)`).
  - Multi-day tournament flights: `(tournamentId, day)`.
- **Index All External Lookup Keys & Auth Tokens**: Always index `paymentReference`, `phone`, `passwordResetToken`, `emailVerificationToken`, `inviteToken`, and hold-expiry columns (`paymentStatus, holdExpiresAt`).
- **Avoid Redundant Duplicate Indexes**: Never add `@@index([col])` when `col` is already `@unique` or is the leading column of an existing `@@unique([col, ...])` or `@@index([col, ...])` — duplicates waste disk space and slow down `INSERT`/`UPDATE` writes.
- **Sync Immediately**: After any index change, run `pnpm --dir database exec prisma db push` and `pnpm --dir database exec prisma generate`.

## 10. Frontend Performance, Caching, Self-Hosted Fonts, Lazy Images & Dependency Hygiene Standards
Whenever creating or modifying any web-admin or mobile-preview screen, ALWAYS enforce these standards:
- **Zero-Wait Shared SWR Caching & In-Flight Deduplication**:
  - Never initialize high-traffic screens (`HubScreen`, `MyRoundsScreen`, `PlayGolfScreen`, `SpotlightAds`) with empty `[]` when a shared SWR cache (`getCachedPlayGolfSessions`, `getCachedActiveSpotlightAds`) already exists. Hydrate synchronously on first render, subscribe to optimistic updates, and refresh via deduplicated in-flight promises (`inflightPromise`) so React Strict Mode or concurrent mounts never fire duplicate API calls.
- **Lazy-Load Below-the-Fold Images**:
  - Every `<img>` and `<SmartImage>` below the fold MUST use `loading="lazy"` and `decoding="async"` (only above-the-fold hero images should use `priority` / `loading="eager"`).
- **100% Self-Hosted Fonts (Zero External Font Requests)**:
  - All typography (`@fontsource-variable/dm-sans`, `@fontsource-variable/inter`, `@fontsource-variable/fraunces`) MUST be self-hosted via `@fontsource-variable/*` imported in `apps/web-admin/app/layout.tsx`. Never add external Google Fonts `<link>` tags.
- **No Unused Packages**:
  - Before adding any npm dependency, confirm it is actively used; remove unused packages immediately so `node_modules`, build times, and OWASP audit surface stay minimal.
- **Cut Unnecessary Re-Renders**:
  - Memoize derived lists/callbacks and avoid recreating heavy context values or firing `useEffect` network calls on unrelated screen transitions.
- **Real User Speed Monitoring (Web Vitals)**:
  - Keep `<WebVitalsReporter />` mounted in `app/layout.tsx` to measure LCP, INP, CLS, FCP, and TTFB in production.
- **Eliminate Unused JavaScript (Code Splitting & Tree Shaking)**:
  - Keep `experimental.optimizePackageImports` enabled in `apps/web-admin/next.config.ts` for icon, chart, date, and animation libraries (`lucide-react`, `@heroicons/react`, `recharts`, `date-fns`, `framer-motion`).
  - Use `next/dynamic` to code-split secondary/on-demand screens, modals, and heavy utilities (`jspdf`, `jsqr`, `qrcode`) so they are only downloaded when opened rather than bloating the initial JS bundle.
  - Only import icons and modules that are actively referenced in the file; never paste large unused icon import blocks.

## 11. Capacitor Single-Source Native Mobile Standards (Android & iOS)
The native Android & iOS mobile app (`apps/mobile-capacitor/`) wraps `apps/web-admin/app/mobile-preview/` as a single-source offline static bundle (`CAPACITOR_EXPORT=true`). Whenever editing `mobile-preview` or adding mobile features:
- **Zero Drift (Single Source)**: All mobile UI, screens, modals, toasters, editorial tokens, and APIs live in `apps/web-admin/app/mobile-preview/` and are exported directly into `apps/mobile-capacitor/www` by `apps/mobile-capacitor/scripts/build-web-bundle.mjs`.
- **Resolve Relative Backend Media URLs**: Always render club logos, avatars, and uploaded media through `<SmartImage>` (which prefixes relative `/api/...` and `/uploads/...` paths with the backend origin from `NEXT_PUBLIC_API_URL`) so images load identically on Capacitor (`https://localhost`) and web.
- **CORS & Native Auth**: Any custom header sent by `mobile-preview` (e.g. `Authorization`, `x-user-id`, `x-client-platform`) MUST be listed in `apps/backend/src/main.ts` CORS `allowedHeaders`, and Capacitor native origins (`https://localhost`, `capacitor://localhost`, `http://localhost`) MUST stay allowlisted.
- **Native Device Permissions**: Hardware features (Camera/QR scanner, Push Notifications, Share, Haptics) MUST request runtime permissions via Capacitor plugins and declare matching Android/iOS manifest entries in `.github/workflows/capacitor-android-apk.yml` / `capacitor.config.ts`.
- **Responsive Narrow-Phone Layouts**: Every mobile card and form row MUST fit cleanly at `360px` width without horizontal overflow (`min-w-0`, `overflow-hidden`, stacked rows for dual time pickers).
- **Keep Native Secrets Out of Git**: Keep `google-services.json`, `GoogleService-Info.plist`, `key.properties`, `*.jks`, `*.keystore`, and generated `apps/mobile-capacitor/{www,android,ios,node_modules}/` strictly ignored in `.gitignore`.

## 12. Multi-Language (i18n) & Live Currency Conversion Standards (Now & Future)
Whenever creating or editing ANY screen, card, modal, button, placeholder, or price inside `apps/web-admin/app/mobile-preview/`:
- **5 Supported Languages (`en`, `fr`, `es`, `pt`, `ar`) + RTL**:
  - Every new user-facing UI label, heading, subtitle, tab, button, filter chip, placeholder, status pill, empty state, and modal copy MUST be registered in `apps/web-admin/app/mobile-preview/_components/MobileAutoTranslator.tsx` (`RAW_PHRASES`) and/or `apps/web-admin/app/mobile-preview/_lib/i18n.ts` (`DICTIONARY`) across all 5 languages (`en`, `fr`, `es`, `pt`, `ar`).
  - Never leave untranslated English-only UI copy in new mobile screens. Dynamic user data (player names, golf club names, tournament titles, chat messages) must remain untouched.
  - Keep `<MobileAutoTranslator>` wrapped around `{renderScreenContent(...)}` in `apps/web-admin/app/mobile-preview/page.tsx` so switching language in **Profile → Language & Currency** updates all mounted screens instantaneously and flips `dir="rtl"` for Arabic (`ar`).
  - Keep the 5 bottom navigation labels concise and exact: `Home` · `Discover` · `Play Golf` · `Booking` · `Profile` (and their short equivalents in `fr`, `es`, `pt`, `ar`).
- **Reactive Multi-Currency Conversion**:
  - Never hardcode `₦` or raw `entryFee` strings in mobile UI components. Always subscribe to `usePreferredCurrency()` from `apps/web-admin/app/mobile-preview/_lib/currency.ts` and format every entry fee, purse, lesson price, plan price, wallet balance, and filter range through `formatMoney(...)`, `formatFeeText(...)`, or `formatCompactFee(...)`.
  - Checkout screens MUST always show the exact organizer billing currency alongside any converted estimate (e.g., `~\$32 (Billed as ₦50,000)`), and Paystack/Flutterwave charges MUST always submit the exact organizer base currency amount.
  - Both `preferredLanguage` and `preferredCurrency` are persisted on `User` in PostgreSQL (`PATCH /members/me`, hydrated via `/auth/me`) so they survive device loss and restore automatically on sign-in.






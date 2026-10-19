# OpenClubOS Development & Agent Rules

## 1. Typography & Formatting Limits
- **Font Weight Ceiling**: Never exceed weight 700 (`font-bold`, `FontWeight.w700`, `FontWeight.bold`) anywhere in web admin or mobile. Forbidden: `font-extrabold` (800), `font-black` (900), `w800`, `w900`. Use 700 (`font-bold`) or 600 (`font-semibold`).
- **Number Formatting**: Always use `formatNumber` or `formatCurrency` from `lib/utils.ts`. Use lowercase suffixes: `m` (millions, e.g. 1.5m), `b` (billions), `k` (thousands). Applies to all stat cards.
- **Button Links**: Next.js `<NextLink>` styled as a button must include `no-underline`.

## 2. Layouts & Viewport Structure
- **Screen Background Color**: `#F4F6F3` (`bg-[#f4f6f3]` / `Color(0xFFF4F6F3)`) on all screens/scaffolds. Top navigation header retains crisp white `bg-white` (`Colors.white`) with bottom border `border-b border-slate-100` / `border-slate-200/60` / `Color(0xFFF1F5F9)`. Never use pure white or blue-gray `bg-[#F8FAFC]` for screen backgrounds.
- **Form Screen Width Constraints**: Authentication & form screens (Login, Register 1-4, Forgot/Reset Password, Verify OTP, Sync Contacts) must strictly use `w-full max-w-sm mx-auto` (384px) in Web Preview and `BoxConstraints(maxWidth: 440)` + `Center()` in Flutter. Headers, progress bars, and scrollable body (`flex-1 space-y-3.5` or `space-y-4`) must stay within this container.
- **Bottom Sheets & Tablets**: Bottom sheets and selector modals must render full-width on tablets (`${isTablet ? "" : "max-w-sm mx-auto"}` in Web Preview; full width in Flutter). Filter pills must center horizontally while keeping overflow scrolling.
- **Horizontal Gutters & Spacing**:
  - Content card columns, feeds, scorecards, metric displays, and listings: exactly 16px (`px-4` / `horizontal: 16`) inside `max-w-sm mx-auto`.
  - Top navigation bars & authentication credential forms: 24px (`px-6` / `horizontal: 24`).
  - Major section groups: 28px-32px (`space-y-7` or `space-y-8`). Never cramped 16px.
- **Page Titles (Metadata)**:
  - Root `layout.tsx`: `title: { template: "%s | Openclub Admin", default: "Openclub Admin" }`.
  - Server components (`page.tsx`): `export const metadata = { title: "..." };`.
  - Client components (`"use client"`): Place metadata in a sibling `layout.tsx` in the same directory.
- **Modals**: Max width `max-w-md` or `max-w-sm`. Titles: `text-lg` (bold/semibold). Subtitles: `text-base`. Descriptions: `text-sm`.

## 3. Design System & Component Specifications
- **Navigation Bar & Back Button**:
  - *Entry Screens*: Login and Register Step 1 must **never** show a back button. Steps 2–4 must show it.
  - *Geometry & Style*: 40×40px circular white pill (`h-10 w-10 rounded-full` / `BoxShape.circle`), border `border border-slate-200` (`Color(0xFFE2E8F0)`), shadow `shadow-2xs` (`blurRadius: 2, offset: Offset(0, 1)`), icon `ChevronLeft` (`h-5 w-5 text-[#0F172A] stroke-[2.2]` / `Icons.arrow_back_rounded, size: 20, color: Color(0xFF0F172A)`), `hover:bg-slate-50 active:scale-95`.
  - *Positioning*: Exactly 24px horizontal gutter (`px-6`), 16px top offset (`pt-4`), 44-48px row height, 16-24px separation to content below.
- **Hero Icon Badges**: 76×76px squircle (`w-[76px] h-[76px] rounded-[24px]` / `BorderRadius.circular(24)`). Soft-mint background `bg-[#EAF7EE]` (`#EAF7EE`), border `#C6F0DB`, shadow `shadow-xs`. Centered 32×32px icon `#009A60`. Check status indicator: 24×24px circle `#009A60`, 2px white border, 14px white `Check`. Never use circular `rounded-full` for hero badges. Spacing: 16-20px top gap, 24px bottom margin (`mb-6`). Title: 26px font-bold, mb 8-10px. Description: 13-13.5px font-normal, 1.45 line-height, max-w 285-300px, mb 24-28px.
- **Form Inputs**: Soft-mint `bg-[#f5faf6]` (`Color(0xFFF5FAF6)`), border `border-[#e1efe5]` (`Color(0xFFE1EFE5)`), dark slate text `text-[#0F172A]`, placeholder `placeholder:text-[#8CA0BA]`. Focus: `focus:border-[#009A60] focus:ring-2 focus:ring-[#009A60]/20 focus:outline-hidden`. Height: 48px, radius: `rounded-xl` (12px). Never use gray `bg-slate-50`/`border-slate-200`.
- **Cards & Enclosures**: Radius `rounded-2xl` (16px / `BorderRadius.circular(16)`), elevation `shadow-2xs` (`0 1px 2px rgba(0,0,0,0.05)`), border `border border-slate-200/90 hover:border-slate-300` (or `border-[#e1efe5]`), padding `p-3.5`. Never use `rounded-3xl` or heavy floating shadows (`shadow-md`).
- **Segmented Controls & Filter Pills**: Container `bg-[#f5faf6] border border-[#e1efe5]`. Active tab: elevated white card `bg-white shadow-xs` with `border border-[#e1efe5]`, font `font-semibold` / `font-medium`, text `text-slate-900` or `text-openclub-700`. Inactive tab: `border border-transparent text-slate-500 hover:text-slate-900 font-medium`.
- **Button Capitalization & Actions**: All interactive mobile buttons and CTAs must use Title Case (`capitalize`, e.g., `Join Tournament`, `Sign In`). Never all-caps (`JOIN TOURNAMENT`) or all-lowercase. Font: `font-semibold` or `font-bold`, normal tracking.
- **Cancel Buttons**: Subtle red tint `bg-red-50 hover:bg-red-100 border border-red-200/70 text-red-600 active:scale-[0.98]` (`Color(0xFFFEF2F2)` bg, `Color(0xFFFECACA)` border, `Color(0xFFDC2626)` text). Capitalized (e.g. `Cancel`, `Cancel, Stay in Play`). Never gray or white borders.
- **Section Eyebrows**: `text-[11px] font-bold tracking-[0.14em] text-[#64748B] uppercase block` (`Color(0xFF64748B)`), margin bottom `mb-3` or `mb-3.5` (12-14px).
- **Metric & Spec Displays**: Container `bg-[#f5faf6] border border-[#e1efe5] shadow-none` (`Color(0xFFF5FAF6)`, `Color(0xFFE1EFE5)`), dividers `divide-[#e1efe5]`.
- **Tournament Players Tab Cards**: `bg-[#f5faf6] rounded-2xl border border-[#e1efe5] p-3.5 shadow-2xs`. Avatar check: `w-4 h-4 rounded-full bg-[#009A60] border-2 border-white`. Verified badge: `px-2.5 py-0.5 rounded-full bg-[#EAF7EE] border border-[#C6F0DB]/80 text-[10.5px] font-bold text-[#009A60] capitalize`. Title `text-[14.5px] font-bold text-[#0F172A]`. Subtitle: `{club} | {hcp} HCP` with club truncated, pipe `mx-1.5 text-slate-300 font-normal shrink-0`, HCP `shrink-0 font-medium text-[#64748B] text-[12px]`.
- **Tournament Rules Tab**: Eyebrow `COMPETITION RULES` (`mb-4`), clean list `space-y-5` directly on daylight body. Badges: `w-7 h-7 rounded-full bg-[#EAF7EE] text-[#009A60] font-bold text-[12px] flex items-center justify-center shrink-0 mt-0.5` with padded numbers (`01`, `02`). Text `text-[14.5px] font-bold text-[#0F172A] leading-snug gap-3.5`.

## 4. Copy, Titles & Real Data Standards
- **Tournament Title Adaptive Sizing**: Never use `truncate` on tournament titles.
  - `<= 20 chars`: `text-[14.5px] font-bold text-[#0F172A] tracking-tight leading-snug`
  - `21–28 chars`: `text-[13.5px] font-bold text-[#0F172A] tracking-tight leading-snug`
  - `29–36 chars`: `text-[12.5px] font-bold text-[#0F172A] tracking-tight leading-snug`
  - `> 36 chars`: `text-[12px] font-bold text-[#0F172A] tracking-tight leading-snug`
  - *Orphan Prevention*: Replace space before the final word/number with `\u00A0` so single words/numbers never wrap alone.
- **Dynamic Origin Resolution**: Zero hardcoded domains (`openclub.app`, `openclubos.com`).
  - Next.js: `typeof window !== "undefined" && window.location.origin ? window.location.origin : (process.env.NEXT_PUBLIC_APP_URL || "")`.
  - Flutter: `kIsWeb ? Uri.base.origin : (String.fromEnvironment('APP_URL', defaultValue: ApiClient.resolveBaseUrl().replaceAll('/api', '')))`.
- **Authentic Social Profiles**: Never synthesize fake names (`Golfer <hex>`) or placeholder stats. Hydrate from `GET /friends`, cache in `openclub_db_friends_records_<userId>`, merge into `golfCompetitors`. Update immediately on accept.
- **Production QR Copy**: Never say "test scan" or "demo scan". Header: "Point camera at golfer's QR code on course". Frame: "Align golfer's QR code inside frame".
- **Mobile Text Capitalization**: Apply Title Case / `capitalize` to all mobile headings, cards, and buttons. Exempt: `<input>`, `<textarea>`, authentication inputs, code blocks, and uppercase section eyebrows.

## 5. Skeleton Loaders & Transitions
- **Zero Spinners**: Never use full-screen spinners (`CircularProgressIndicator`, `animate-spin`) or text redirects. Immediately render exact destination skeleton layout.
- **Skeleton Tokens**: Background `#F4F6F3` (`Color(0xFFF4F6F3)`), cards `rounded-2xl shadow-2xs border border-slate-200/80` (or `border-[#e1efe5]`), padding `p-3.5`/`p-4`. Bones: soft slate/mint shimmer `bg-slate-200/80` or `bg-[#e2ede5]` with `animate-pulse`.
- **Radii Hierarchy**: Avatars/pills `rounded-full`, text bones `rounded-md`/`rounded-lg`, inputs/buttons `rounded-xl`, cards `rounded-2xl`, hero badges 76×76 `rounded-[24px]`. Gutters: `px-4` for listings, `px-6` for auth.
- **Synchronous Platform Parity**: Implement synchronously in Web Admin Mobile Preview (`apps/web-admin/app/mobile-preview/page.tsx`) and Flutter (`apps/mobile-app`).

## 6. Notifications & Toasters
- **Floating Toaster Only**: Never render inline banner cards for access denial, role restrictions, server connection failures, or auth errors.
  - Web Admin: `toast.error(message, { description: ... })` (Sonner).
  - Mobile Preview: `showToast(message, "error", "ACCESS DENIED (ROLE RESTRICTED)")`.
  - Content: Bold uppercase heading, clear description, `ShieldAlert` or error icon, auto/manual dismiss.
- **Routine Login Silence**: Never trigger toasts on routine sign-in; navigate directly to Dashboard or Hub.

## 7. Architecture, Testing & Code Review Workflow
- **Admin UI Synchronization**: Changes to features, modals, or UI in `organizer-admin` must be checked and synchronously applied to `super-admin`.
- **Code Review Rule**: Always run a syntax/type check and senior stability review after coding. Explain corrections conceptually without code.
- **Workspace Cleanup**: Delete temporary files (`x.py`, `test.tsc`, `fix.tsc`, `x.tsc`, `x.script`, etc.).
- **Automated Testing & Mock Isolation**:
  - Mandatory unit tests (`*.spec.ts`) for security guards (`RolesGuard`, `ClubGuard`, `JwtStrategy`), financial handlers (`WithdrawalsService`), scoring engines (`ScoresService`), and formatters (`utils.ts`, `string.util.ts`).
  - Mocks must **strictly** reside in test files (`*.spec.ts`). Zero mocks or test fallbacks in production services, controllers, or database schemas. Always scope and reset mock states cleanly.
  - Monorepo integrity: `pnpm -r test` must pass with zero failing suites. Suppressing failures (`|| echo "..."`) is forbidden.
- **Atomic Commits & Test-Backed Tasks (High Payout Impact)**:
  - Ship every feature and bug fix bundled directly with the automated tests pinning its behavior in the same commit or small PR. Test-less commits are strictly prohibited.
  - Each commit must represent a single, self-contained, provable task so history can be mined cleanly for full value.
  - Zero bulk mixed commits: Never combine formatting, refactors, chores, and functional features. Non-functional chores and formatting must live in separate, dedicated commits.

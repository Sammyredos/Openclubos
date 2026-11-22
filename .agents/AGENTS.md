# OpenClubOS Development & Agent Rules

## 1. Typography & Formatting Standards
- **Font Family**: Plus Jakarta Sans for everything (`font-family: 'Plus Jakarta Sans', sans-serif`), loaded at weights 400, 500, 600, 700, 800. Body must use `antialiased`.
- **Weights Used**:
  - `font-extrabold` (800): Brand name ("OS"), section titles, KPI values, organizer totals, modal titles, dashboard title.
  - `font-bold` (700): Table names, buttons, badges, status labels, breadcrumbs, toggle buttons.
  - `font-semibold` (600): Nav links, labels, subtitles, live strip, table dates.
  - `font-medium` (500): Rarely used.
- **Sizes & Tracking**:
  - Page title: `text-xl` (20px) `tracking-tight`.
  - Section title: `text-lg` (18px) `tracking-tight`.
  - KPI value: `text-3xl` (30px) `tracking-tight`.
  - Body: `text-sm` (14px); table cells: `text-[13px]`.
  - Labels: `text-[11px]`; micro labels: `text-[10px]`.
  - Uppercase labels: use `tracking-widest` (breadcrumbs, nav sections, table headers) or `tracking-wide` (status pills, form labels).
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
  - *Nav*: `px-4 space-y-1`. Links are `px-3 py-2.5 rounded-xl text-sm font-semibold text-[#64748B]`, with icons w-5 text-center. Active state: `bg-[#E8F5ED] text-[#009A60]` with a pulsing 6px nav-dot.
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
  - Create / Add Tournament: Navigates directly to `/{prefix}/tournaments/create` (`px-5 py-2.5 rounded-xl bg-[#009A60] hover:bg-[#008754] text-white text-xs font-bold shadow-lg shadow-[#009A60]/25`).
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
- **Modal (Create Tournament)**:
  - Overlay: `fixed inset-0 z-50 backdrop bg-[#0F172A]/50 backdrop-blur-sm`.
  - Panel: `max-w-2xl rounded-3xl shadow-2xl border border-[#E1EFE5] max-h-[90vh] modal-enter`.
  - Header & Footer: `px-6 py-5` and `px-6 py-4`, footer background `#FAFCFB`.
  - Labels: `text-[11px] font-bold uppercase tracking-wide text-[#64748B] mb-2`.
  - Inputs: `rounded-xl border border-[#E1EFE5] px-4 py-3 text-sm focus:border-[#009A60] focus:ring-4 focus:ring-[#009A60]/10`.
  - Errors: `text-[11px] font-semibold text-rose-500 mt-1.5`.
  - Visibility cards: `rounded-xl border border-[#E1EFE5] p-4`, checked state `border-[#009A60] bg-[#E8F5ED]`.
- **Toast**: `fixed bottom-6 right-6 z-[60] bg-[#0F172A] text-white rounded-2xl px-5 py-3.5 shadow-2xl text-sm font-semibold`, with a 28px emerald icon tile. Hides with `translate-y-4 opacity-0` and transitions over 300ms (`toast-show`).
- **Icons**: Font Awesome 6.6.0 Solid or modern Lucide icons sized `text-xs` to `text-xl`.



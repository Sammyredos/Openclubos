# OpenclubOS Web Admin

Next.js 16 / React 19 web administration portal and interactive mobile application simulator for golf clubs, organizers, and platform administrators.

---

## Technical Stack

- **Framework**: Next.js 16 (App Router)
- **UI Library**: React 19 with Tailwind CSS 4
- **State & Server Cache**: TanStack React Query (`@tanstack/react-query`)
- **Icons**: Lucide React & Heroicons
- **Notifications**: Sonner floating toasts
- **Real-Time Client**: Socket.IO Client (`socket.io-client`)
- **QR Engine**: `qrcode` & `jsqr` (authentic ISO/IEC 18004 generation and decode)
- **Testing**: Jest with Node test environment

---

## Routing & Directory Layout

```text
app/
├── (auth)/                 # Login, registration wizard, forgot-password, reset-password
├── super-admin/            # Platform-wide moderation, all organizers, all clubs, and financial ledger
├── organizer-admin/        # Club-specific tournament manager, scoring flights, members, and payouts
├── mobile-preview/         # Interactive mobile phone simulator with dynamic model frames & Dart viewer
│   ├── _lib/               # Extracted simulator helpers, types, constants, and Flutter code maps
│   └── _components/        # Specialized avatar and crest SVG rendering components
├── api/                    # Next.js API routes & server proxies
└── layout.tsx              # Root HTML layout with browser tab title template
```

---

## Design System & Production Standards

All UI development in this application must strictly adhere to the guidelines codified in [.agents/AGENTS.md](file:///c:/Users/samue/Desktop/Openclubos/.agents/AGENTS.md):

1. **Font Weight Ceiling Rule**:
   - Never use font weights exceeding 700 (`font-bold`).
   - `font-extrabold` (800) and `font-black` (900) are strictly prohibited. Use `font-bold` (700) or `font-semibold` (600).
2. **Number & Currency Formatting**:
   - Always use `formatNumber` and `formatCurrency` from `lib/utils.ts`.
   - Figures in millions use lowercase `m` (e.g. `₦15.5m`), billions use `b` (e.g. `₦1.2b`), and thousands use `k`.
   - Never display `.00` on whole numbers.
3. **Modal Geometry**:
   - Modals use compact maximum widths (`max-w-md` or `max-w-sm`).
   - Action buttons and headers in modals emphasize semibold/bold typography.
4. **Error & Notification Handling**:
   - Role restrictions, server errors, and security denials must always be dispatched as floating toasts via Sonner (`toast.error(...)`). Static inline error banners are prohibited.
5. **Synchronous Admin Views**:
   - Any modifications made to `organizer-admin` features or modals must be synchronized with `super-admin` to prevent divergent UX.

---

## Running Locally

```bash
# Start Next.js development server
pnpm dev

# Run unit tests
pnpm test

# Run TypeScript type check
npx tsc --noEmit
```
Open [http://localhost:3000](http://localhost:3000) for the admin portal or [http://localhost:3000/mobile-preview](http://localhost:3000/mobile-preview) for the mobile app simulator.

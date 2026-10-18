# OpenclubOS

> **Enterprise-Grade Golf Tournament Management, Real-Time Scoring & Purse Escrow Platform**

OpenclubOS is a high-performance, multi-tenant golf tournament operating system. It provides comprehensive administrative controls for golf clubs, organizers, and super administrators, paired with a native mobile client for competitors, markers, and spectators.

---

## Architecture Overview

```
                               ┌────────────────────────────────────────────────┐
                               │                 OpenclubOS                     │
                               │              pnpm Monorepo                     │
                               └──────────────────────┬─────────────────────────┘
                                                      │
         ┌────────────────────────────────────────────┼────────────────────────────────────────────┐
         │                                            │                                            │
         ▼                                            ▼                                            ▼
┌──────────────────┐                       ┌──────────────────┐                         ┌──────────────────┐
│  apps/web-admin  │                       │   apps/backend   │                         │ apps/mobile-app  │
│  (Next.js 16)    │                       │  (NestJS 11 REST │                         │  (Flutter 3.x)   │
│                  │                       │   & gRPC Engine) │                         │                  │
│ • Super Admin    │◄─── REST & Sockets ──►│                  │◄─── REST & Sockets ────►│ • Competitors    │
│ • Club Admin     │                       │ • PostgreSQL 16  │                         │ • Live Scoring   │
│ • Mobile Preview │                       │ • Redis Leaderbd │                         │ • Attestation    │
└──────────────────┘                       │ • BullMQ Worker  │                         │ • QR Check-in    │
                                           └──────────────────┘                         └──────────────────┘
```

---

## Monorepo Layout

```text
├── apps/
│   ├── backend/         # NestJS 11 REST API, gRPC microservice, Redis Socket.IO, BullMQ
│   ├── web-admin/       # Next.js 16 React 19 web dashboard (Super Admin, Organizer Admin, Simulator)
│   └── mobile-app/      # Flutter 3.x native mobile client (iOS, Android, Web)
├── packages/
│   ├── types/           # Shared TypeScript interfaces, enums, and API contracts
│   └── proto/           # gRPC Protobuf definitions (leaderboard.proto)
├── database/            # Prisma schema, PostgreSQL migrations, and database seeders
├── infrastructure/      # Dockerfiles, docker-compose orchestration, Nginx configs
├── docs/                # Architecture specifications, API standards, and database models
└── .agents/             # Coding standards, UI rules, and design guidelines
```

---

## Quickstart & Setup

### Prerequisites
- **Node.js**: `v20.x` or later
- **pnpm**: `v9.0.0` or later (`npm install -g pnpm`)
- **Docker & Docker Compose**: For PostgreSQL, Redis, and MinIO storage
- **Flutter SDK**: (Optional, for mobile app development) `v3.24.x` or later

### 1. Automated Monorepo Setup
Run the automated initialization script from the root workspace:
```bash
node scripts/setup.js
```
*(On Windows PowerShell, you can also run: `powershell -ExecutionPolicy Bypass -File ./scripts/setup.ps1`)*

### 2. Environment Configuration
Copy the environment template if not already generated:
```bash
cp .env.example .env
```
Key configuration parameters:
- `DATABASE_URL`: PostgreSQL connection string (defaults to `postgresql://openclub:openclub@localhost:5432/openclub?schema=public`)
- `REDIS_URL`: Redis cache & real-time leaderboard URL (`redis://localhost:6379`)
- `JWT_SECRET`: Base signing secret for authentication tokens
- `JWT_KEYS`: JSON key map for zero-downtime key rotation (`{"v1":"secret-1","v2":"secret-2"}`)
- `PORT`: Backend HTTP port (default `3001`)
- `FRONTEND_URL`: Web admin URL (default `http://localhost:3000`)

### 3. Start Infrastructure Services
Launch local database and caching infrastructure via Docker:
```bash
docker compose up -d
```

### 4. Database Setup & Seeding
Generate the Prisma client, apply schema migrations, and seed initial test clubs, courses, and accounts:
```bash
pnpm --filter database run prisma:generate
pnpm --filter database run prisma:migrate:dev
pnpm seed
```

### 5. Launch Development Servers
Start all applications concurrently:
```bash
pnpm dev
```
- **Web Admin Dashboard**: [http://localhost:3000](http://localhost:3000)
- **Mobile Simulator**: [http://localhost:3000/mobile-preview](http://localhost:3000/mobile-preview)
- **Backend API**: [http://localhost:3001/api](http://localhost:3001/api)
- **Swagger Documentation**: [http://localhost:3001/api/docs](http://localhost:3001/api/docs)

---

## Testing & Quality Gates

The monorepo enforces automated unit tests and strict TypeScript typechecking:

```bash
# Run tests across all workspace packages
pnpm -r test

# Run typecheck across all workspace packages
pnpm -r exec tsc --noEmit

# Run ESLint across all projects
pnpm lint
```

Continuous integration (`.github/workflows/ci.yml`) validates lint, unit tests, and builds as blocking checks on every pull request and push to `main`.

---

## Core Technical Features

1. **Cryptographic Scorecard Verification**:
   - Every hole score is linked to prior holes via SHA-256 blockchain hashing.
   - Any client-side or database-level score tampering is automatically flagged.
2. **Escrow Wallet & Payout Engine**:
   - Entry fees are held in real-time wallet escrow.
   - Payout requests are atomically locked to prevent overdrafts.
3. **Multi-Tenant Club Isolation**:
   - All organizer modifications are strictly scoped to the authenticated user's club via `ClubGuard`.
4. **Real-Time Live Leaderboard**:
   - Reconciles PostgreSQL data into Redis snapshots with atomic version pointer swapping.
   - Broadcasts instant WebSocket updates to active spectators and mobile players.

---

## Documentation Links

- [System Architecture Blueprint](file:///c:/Users/samue/Desktop/Openclubos/docs/architecture.md)
- [Backend Services & Swagger Guide](file:///c:/Users/samue/Desktop/Openclubos/apps/backend/README.md)
- [Web Admin Portal Guide](file:///c:/Users/samue/Desktop/Openclubos/apps/web-admin/README.md)
- [Mobile Client Guide](file:///c:/Users/samue/Desktop/Openclubos/apps/mobile-app/README.md)
- [Coding Guidelines & Design Tokens](file:///c:/Users/samue/Desktop/Openclubos/.agents/AGENTS.md)

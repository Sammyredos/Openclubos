# OpenclubOS Architecture & Engineering Blueprint

This document defines the architectural patterns, security model, data integrity protocols, and real-time infrastructure of the OpenclubOS platform.

---

## 1. System Topology

OpenclubOS is structured as a high-throughput, multi-tenant monorepo managing competitive golf events:

```
┌────────────────────────────────────────────────────────────────────────┐
│                          Clients Layer                                 │
│  ┌───────────────────────────────┐   ┌──────────────────────────────┐  │
│  │   Next.js 16 Web Admin        │   │   Flutter 3.x Mobile App     │  │
│  │   (Super Admin / Organizers)  │   │   (Competitors / Spectators) │  │
│  └───────────────┬───────────────┘   └──────────────┬───────────────┘  │
└──────────────────┼──────────────────────────────────┼──────────────────┘
                   │ HTTPS (REST) / WSS (WebSockets)  │
┌──────────────────▼──────────────────────────────────▼──────────────────┐
│                      NestJS Application Core                           │
│  ┌────────────────┐ ┌────────────────┐ ┌─────────────────────────────┐ │
│  │ Authentication │ │  Tournaments   │ │   Cryptographic Scoring     │ │
│  │ (kid Rotation) │ │  & Reg Flights │ │      Attestation Engine     │ │
│  └────────────────┘ └────────────────┘ └─────────────────────────────┘ │
│  ┌────────────────┐ ┌────────────────┐ ┌─────────────────────────────┐ │
│  │ Multi-Tenant   │ │ Wallet Escrow  │ │ Real-Time Redis Leaderboard │ │
│  │ ClubGuard      │ │ & Payout Ledger│ │     Reconciliation Engine   │ │
│  └────────────────┘ └────────────────┘ └─────────────────────────────┘ │
└──────────────────┬──────────────────┬─────────────────┬────────────────┘
                   │                  │                 │
┌──────────────────▼──────┐   ┌───────▼─────────┐   ┌───▼────────────────┐
│   PgBouncer Pooler      │   │    Redis 7.x    │   │  BullMQ Workers /  │
│ (:6432, Tx Pool Mode)   │   │(Live Leaderbd / │   │    gRPC Server     │
└──────────┬──────────────┘   │ Cache / PubSub) │   │ (50051 Microserv)  │
           │                  └─────────────────┘   └────────────────────┘
┌──────────▼──────────────┐
│      PostgreSQL 16      │
│ (Prisma Immutable Truth)│
│ [FORCE RLS Isolation]   │
└─────────────────────────┘
```

---

## 2. Authentication, Roles & Security Hygiene

### Cryptographic Key ID (`kid`) Key Rotation
JWT authentication utilizes asymmetric key ID indexing:
- Tokens are signed with a specific key identifier in the JWT header (`kid: "v1"`).
- [JwtStrategy](file:///c:/Users/samue/Desktop/Openclubos/apps/backend/src/common/guards/jwt.strategy.ts) decodes the unverified header and resolves the corresponding secret from the `JWT_KEYS` JSON map.
- Keys can be rotated with zero user downtime by introducing `"v2"` into `JWT_KEYS`, signing new sessions with `"v2"`, and keeping `"v1"` active until old tokens expire.

### Multi-Tenant Club Data Isolation (`ClubGuard`)
Multi-tenant security is strictly guaranteed by [ClubGuard](file:///c:/Users/samue/Desktop/Openclubos/apps/backend/src/common/guards/club.guard.ts):
- Intercepts mutating requests to `/tournaments`, `/courses`, `/registrations`, `/members`, and `/clubs`.
- For `CLUB_ADMIN` roles, requests to create records have the organizer's authenticated `clubId` injected into the payload; attempts to supply another club's ID are rejected with `403 Forbidden`.
- For requests targeting specific entity IDs (`:id`), `ClubGuard` queries the parent database record to ensure `clubId` matches the authenticated session before the controller executes.

### Immediate Session Revocation & Blacklisting
- **Logout Blacklist**: Access tokens are hashed using SHA-256 and added to Redis with a TTL matching the token's remaining lifespan (`auth:blacklist:<hash>`).
- **Timestamp Revocation (`uat`)**: When a user changes their password or privileges, the user's `updatedAt` (`uat`) in PostgreSQL advances. Any presented token with a `uat` claim older than the database record is instantly rejected with `TOKEN_REVOKED`.

---

## 3. Cryptographic Scorecard Integrity & Tamper Detection

OpenclubOS secures tournament scorecards using a cryptographic hash chain modeled on blockchain immutability:

### Score Integrity Hash Algorithm
For each entered hole score, [ScoresService](file:///c:/Users/samue/Desktop/Openclubos/apps/backend/src/modules/scores/scores.service.ts) computes a SHA-256 digest:

$$\text{Hash}_N = \text{SHA256}(\text{TournamentID} : \text{UserID} : \text{HoleNumber} : \text{Strokes} : \text{Putts} : \text{Points} : \text{MarkerID} : \text{RecordedAt} : \text{Hash}_{N-1})$$

- Hole 1 uses `GENESIS` as its `Hash_0`.
- Each subsequent hole cryptographically binds to the exact hash generated for the preceding hole.
- If an attacker tampers with stroke numbers directly in PostgreSQL or intercepts the payload, the verification sweep (`verifyScorecard`) detects the broken cryptographic chain link and immediately flags the compromised hole.

---

## 4. Real-Time Live Leaderboard Engine

To deliver instantaneous standings updates to thousands of concurrent spectators without placing load on the relational database:

1. **PostgreSQL Immutable Source of Truth**:
   All hole scores and official registration states are committed to PostgreSQL.
2. **Reconciliation & Atomic Redis Version Swaps**:
   When a hole score is recorded or a player is forfeited, `reconcileLeaderboard(tournamentId)` computes gross scores, handicap-adjusted net scores, and cut positions.
3. **Atomic Pointer Swapping**:
   - The computed standings array is written to a versioned key: `lb:{tournamentId}:v{timestamp}` (TTL: 1 hour).
   - The active version pointer `lb:{tournamentId}:active_ver` is atomically updated to `{timestamp}`.
   - The previous version key is cleanly pruned.
4. **Instant WebSocket Broadcast**:
   `LeaderboardGateway` dispatches the snapshot across active Socket.IO rooms (`tournament_{id}`).

---

## 5. Organizer Purse Escrow & Payout Ledger

Tournament entry fees and organizer earnings are governed by strict double-entry escrow principles in [WithdrawalsService](file:///c:/Users/samue/Desktop/Openclubos/apps/backend/src/modules/withdrawals/withdrawals.service.ts):

- **Available Balance**: Computed from paid tournament entry fees minus completed payouts minus pending payout requests currently locked in escrow.
- **Atomic Escrow Lock**: When an organizer requests a withdrawal, an atomic database transaction decrements `balance` and increments `lockedBalance`. A `WITHDRAWAL_LOCK` ledger record is created.
- **Overdraft Prevention**: Super Admin approval verifies that `lockedBalance >= request.amount`. If the balance is insufficient, approval is rejected to prevent platform overdrafts.
- **Refund on Rejection**: If a payout is declined, funds are automatically returned from `lockedBalance` back to `balance` and recorded as a `WITHDRAWAL_REFUND`.

---

## 6. Database Connection Pooling & Multi-Tenant Safety (PgBouncer)

During peak live tournaments, hundreds of simultaneous mobile competitors, scorers, and spectators submit hole updates and read leaderboards. Because PostgreSQL allocates a dedicated backend operating system process (~5–10 MB RAM) for each direct client connection, opening hundreds of unpooled connections risks memory exhaustion and `FATAL: remaining connection slots are reserved for non-replication superuser connections`.

OpenclubOS resolves this by placing **PgBouncer** in front of PostgreSQL:

- **Transaction Pooling (`POOL_MODE=transaction`)**:
  - PgBouncer runs on port `6432` (`openclub-pgbouncer` container).
  - Physical database connections are assigned to client queries only for the lifespan of an active SQL transaction or query, and are immediately returned to the pool once finished.
  - This allows hundreds of concurrent application requests to be served smoothly by a fixed, compact pool of 20 physical PostgreSQL connections.
- **Tenant Context Leak Prevention (`$tenantTransaction`)**:
  - Because physical connections in transaction mode are rotated across different HTTP requests, session-level variables (e.g. `SET app.current_tenant = ...`) could accidentally leak club tenancy across requests.
  - OpenclubOS prevents this in [PrismaService](file:///c:/Users/samue/Desktop/Openclubos/apps/backend/src/common/prisma.service.ts) using `$tenantTransaction`:
    It executes `SELECT set_config('app.current_tenant', $1, true)` where `is_local = true` ensures PostgreSQL discards the tenant variable the instant the transaction completes.
- **Connection Routing Protocol**:
  - **Application Runtime (`DATABASE_URL`)**: Connects to `pgbouncer:6432` with `&pgbouncer=true` for pooled high-throughput mutations and queries.
  - **Schema Migrations & CLI (`DIRECT_DATABASE_URL`)**: Connects directly to PostgreSQL primary on port `5433` (bypassing PgBouncer) for DDL migrations (`prisma migrate`), schema push, and operations requiring session-level locks.

---

## 7. Continuous Integration & Quality Enforcement (Blocking Pipeline)

The repository enforces a strict, multi-job blocking quality gate via GitHub Actions ([.github/workflows/ci.yml](file:///c:/Users/samue/Desktop/Openclubos/.github/workflows/ci.yml)) with **zero error suppression** (no `|| echo` or `continue-on-error` bypasses):

### 1. Web Admin & Backend Validation (`web-and-backend`)
- **Type Checking (`pnpm typecheck`)**: Executes `tsc --noEmit` synchronously across all TypeScript workspaces (`@openclubos/backend`, `@openclubos/web-admin`), catching interface mismatches and compile errors.
- **Linting (`pnpm lint`)**: Enforces ESLint 9 flat configurations across backend and frontend, validating import ordering, duplicate import prevention, and React 19 / Next.js 16 conventions.
- **Automated Testing (`pnpm test`)**: Executes 92+ unit and integration tests (80 backend tests covering cryptographic score validation, RBAC, double-entry escrow, and unauthenticated reporting; 12 frontend format utility tests).
- **Production Compilation (`pnpm build`)**: Compiles Prisma Client, builds the NestJS API distribution (`dist/main.js`), and compiles the Next.js 16 production bundle (42 static/dynamic routes).

### 2. Flutter Mobile Validation (`flutter`)
- **Flutter SDK Setup**: Runs using `subosito/flutter-action@v2` targeting Flutter stable (3.24.x) with dependency caching.
- **Static Analysis (`flutter analyze --no-fatal-infos`)**: Runs static analysis in `apps/mobile-app` according to `analysis_options.yaml`.
- **Unit Test Suite (`flutter test`)**: Executes automated Dart unit tests validating mobile formatters, currency symbols, and tournament fee calculations.

### 3. Containerized Release Gating (`docker`)
- The container build and registry publication stage requires **both** `web-and-backend` and `flutter` jobs to pass successfully (`needs: [web-and-backend, flutter]`).
- Container images (`backend` and `web-admin`) are built and pushed to GitHub Container Registry (`ghcr.io`) only when both pipeline jobs succeed on `main`.


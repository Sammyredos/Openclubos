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
│      PostgreSQL 16      │   │    Redis 7.x    │   │  BullMQ Workers /  │
│ (Prisma Immutable Truth)│   │(Live Leaderbd / │   │    gRPC Server     │
│                         │   │ Cache / PubSub) │   │ (50051 Microserv)  │
└─────────────────────────┘   └─────────────────┘   └────────────────────┘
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

## 6. Continuous Integration & Quality Enforcement

The monorepo pipeline (`.github/workflows/ci.yml`) enforces blocking gates:
- **Linting**: `pnpm lint`
- **Automated Testing**: `pnpm -r test` (executes 85+ unit tests across backend security, wallet integrity, scoring, and UI formatters)
- **Compilation**: `pnpm build` across all packages

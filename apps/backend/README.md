# OpenclubOS Backend API

NestJS 11 enterprise backend powering tournament management, cryptographic scoring attestation, purse payouts, and real-time leaderboard calculations.

---

## Technical Stack

- **Framework**: NestJS 11 (Express platform)
- **Database ORM**: Prisma 7.x with PostgreSQL 16
- **Caching & Real-Time**: Redis 7.x (IoRedis, `@socket.io/redis-adapter`)
- **Microservices**: gRPC (`@grpc/grpc-js`, `@grpc/proto-loader`)
- **Queue Worker**: BullMQ with Redis storage
- **API Documentation**: OpenAPI / Swagger (`@nestjs/swagger`)
- **Authentication**: Passport JWT with cryptographic key ID (`kid`) rotation

---

## API Documentation (Swagger)

Interactive Swagger API documentation is served automatically in development or when `ENABLE_SWAGGER=true`:

- **Swagger UI**: [http://localhost:3001/api/docs](http://localhost:3001/api/docs)
- **OpenAPI JSON Spec**: `http://localhost:3001/api/docs-json`

### Authenticating in Swagger
1. Submit credentials to `POST /api/auth/login`.
2. Copy the returned `accessToken`.
3. In Swagger UI, click the **Authorize 🔓** button at the top right.
4. Paste the token into the `JWT-auth` input field and click **Authorize**.

---

## Architectural Modules

```text
src/
├── common/
│   ├── guards/
│   │   ├── jwt.strategy.ts      # Validates JWT with 'kid' rotation, token blacklists, and uat/iat revocation
│   │   ├── jwt-auth.guard.ts    # Enforces mandatory bearer session
│   │   ├── club.guard.ts        # Enforces multi-tenant club resource ownership
│   │   └── roles.guard.ts       # Enforces RBAC permissions (SUPER_ADMIN, CLUB_ADMIN, PLAYER)
│   ├── filters/                 # Global exception formatting
│   ├── interceptors/            # Logging, auditing, and microscopic caching
│   └── utils/                   # String normalizers (toTitleCase, acronym preservation)
└── modules/
    ├── auth/                    # Registration, OTP verification, credential verification, and lockout
    ├── tournaments/             # Tournament configuration, scheduling, flights, and handicap limits
    ├── scores/                  # Hole scores, cryptographic hash verification, leaderboard reconciliation
    ├── withdrawals/             # Organizer purse escrow, wallet reconciliation, and bank payouts
    ├── clubs/                   # Golf club entity management and crests
    ├── courses/                 # 18-hole geometries, par indices, yardages, and handicap ratings
    ├── members/                 # Golfer profiles, handicaps, and classifications
    ├── notifications/           # In-app notification dispatcher
    ├── reports/                 # Moderation disputes and attestation audit logs
    └── jobs/                    # BullMQ email and background job processors
```

---

## Security Architecture

1. **Cryptographic Key ID (`kid`) Rotation**:
   Tokens contain a `kid` header matching keys in `JWT_KEYS`. Rotating keys requires zero downtime—old tokens validate against previous keys while new tokens use the current key.
2. **Multi-Tenant Club Isolation (`ClubGuard`)**:
   Automatically intercepts routes under `/tournaments`, `/courses`, `/registrations`, and `/members`. When a `CLUB_ADMIN` executes actions, `ClubGuard` verifies the resource belongs to their club and injects their authentic `clubId` into creation payloads.
3. **Session Revocation & Blacklisting**:
   - Upon logout, the access token's SHA-256 hash is blacklisted in Redis for its remaining TTL.
   - When a user changes their password or privileges, the user's `updatedAt` (`uat`) timestamp advances, instantly invalidating all existing tokens issued prior to the change.
4. **Rate-Limited Brute Force Lockout**:
   Five consecutive failed login attempts automatically trigger a 15-minute account lockout in Redis (`ACCOUNT_LOCKED_15_MIN`).

---

## Running Locally

```bash
# Generate Prisma client
pnpm run prisma:generate

# Start in watch mode
pnpm run start:dev

# Run unit tests
pnpm test

# Run type check
npx tsc --noEmit
```

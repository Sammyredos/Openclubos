# OpenclubOS API Specification

The OpenclubOS backend provides a RESTful API and real-time WebSocket service built on NestJS 11.

---

## Interactive Swagger Documentation

Interactive OpenAPI documentation with Bearer Authentication support is served automatically in development or when `ENABLE_SWAGGER=true`:

- **Swagger UI**: [http://localhost:3001/api/docs](http://localhost:3001/api/docs)
- **OpenAPI JSON Spec**: `http://localhost:3001/api/docs-json`
- **Base API Endpoint**: `http://localhost:3001/api`

---

## Primary API Tag Categories

| Tag | Controller | Description |
|---|---|---|
| **Auth** | `AuthController` | Registration, credential login, email verification OTP, token refresh, and logout |
| **Tournaments** | `TournamentsController` | Tournament creation, updates, schedules, divisions, handicap limits, and registration flights |
| **Scores & Leaderboard** | `ScoresController` | Hole-by-hole score entries, cryptographic attestation, scorecard verification, and forfeits |
| **Withdrawals & Wallets** | `WithdrawalsController` | Organizer purse escrow, wallet reconciliation, bank account registration, and payout requests |
| **Clubs & Courses** | `ClubsController`, `CoursesController` | Golf club directories, 18-hole courses, hole yards, pars, and handicap indexes |
| **Members & Golfers** | `MembersController` | Golfer classifications, handicaps, affiliations, and profiles |
| **Reports** | `ReportsController` | Player moderation reports, dispute resolution, and audit logs |

---

## Authentication Flow

1. Authenticate via `POST /api/auth/login` with your email and password.
2. The response returns an `accessToken` and an HTTP-only refresh cookie.
3. Attach the token as a Bearer header in all authenticated requests:
   ```http
   Authorization: Bearer <your_access_token>
   ```
4. In Swagger UI, use the top-right **Authorize 🔓** modal to authenticate your interactive requests.

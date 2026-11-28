import http from 'k6/http';
import { check, sleep } from 'k6';

/**
 * OpenClubOS Live Tournament Load Test (k6)
 * Simulates 200 concurrent golfers + clubhouse TV displays polling cached leaderboard & tee times.
 *
 * Run:
 *   k6 run -e BASE_URL=http://localhost:4000 -e TOURNAMENT_ID=<id> infrastructure/load-tests/tournament-live-scoring.k6.js
 */
export const options = {
  stages: [
    { duration: '20s', target: 50 },
    { duration: '60s', target: 200 },
    { duration: '20s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.005'], // < 0.5% error rate
    http_req_duration: ['p(95)<150', 'p(99)<300'], // p95 < 150ms from Redis cache
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:4000';
const TOURNAMENT_ID = __ENV.TOURNAMENT_ID || '01a21d8d-5600-73f8-a963-d962d1f26544';

export default function () {
  const lbRes = http.get(
    `${BASE_URL}/api/scores/tournament/${TOURNAMENT_ID}/cached-leaderboard`,
  );
  check(lbRes, {
    'cached leaderboard status is 200': (r) => r.status === 200,
    'cached leaderboard has entries array': (r) => {
      try {
        return Array.isArray(r.json('entries'));
      } catch {
        return false;
      }
    },
  });

  const healthRes = http.get(`${BASE_URL}/api/health`);
  check(healthRes, {
    'health endpoint is 200': (r) => r.status === 200,
  });

  sleep(1);
}

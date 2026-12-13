#!/usr/bin/env node
/**
 * Automated CI Endpoint & Capacitor CORS Smoke Test.
 * - In CI (default): boots the compiled NestJS backend on PORT (default 3001),
 *   verifies critical public endpoints return 200 OK, and asserts Capacitor native
 *   CORS preflight headers succeed in production mode.
 * - Locally: set SMOKE_URL=http://127.0.0.1:3001 to probe an already-running server.
 */
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const PORT = process.env.SMOKE_PORT || '3001';
const BASE = (process.env.SMOKE_URL || `http://127.0.0.1:${PORT}`).replace(/\/+$/, '');
const shouldSpawn = !process.env.SMOKE_URL;

let backend = null;
if (shouldSpawn) {
  backend = spawn(process.execPath, [path.join(repoRoot, 'apps/backend/dist/main.js')], {
    cwd: repoRoot,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT,
      GRPC_URL: process.env.SMOKE_GRPC_URL || '127.0.0.1:50099',
      FRONTEND_URL: process.env.FRONTEND_URL || 'https://app.openclubos.com',
    },
  });
  backend.stdout.on('data', (d) => process.stdout.write(`[backend] ${d}`));
  backend.stderr.on('data', (d) => process.stderr.write(`[backend:err] ${d}`));
}

async function waitForHealth(timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE}/api/health/ping`);
      if (res.ok) return true;
    } catch {
      // still booting
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Backend failed to respond to /api/health/ping within ${timeoutMs}ms`);
}

async function assertGet200(endpoint) {
  const res = await fetch(`${BASE}${endpoint}`);
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Smoke check FAILED: GET ${endpoint} -> ${res.status} ${body.slice(0, 200)}`);
  }
  console.log(`✓ GET ${endpoint} -> ${res.status}`);
}

async function assertCapacitorCorsPreflight(endpoint) {
  const res = await fetch(`${BASE}${endpoint}`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://localhost',
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Headers': 'authorization, x-user-id, x-player-id, x-platform, x-client-platform',
    },
  });
  const allowOrigin = res.headers.get('access-control-allow-origin');
  const allowHeaders = (res.headers.get('access-control-allow-headers') || '').toLowerCase();
  if ((res.status !== 204 && res.status !== 200) || allowOrigin !== 'https://localhost') {
    throw new Error(
      `Capacitor CORS preflight FAILED on ${endpoint}: status=${res.status}, allow-origin=${allowOrigin}`,
    );
  }
  for (const h of ['authorization', 'x-user-id', 'x-player-id', 'x-platform', 'x-client-platform']) {
    if (!allowHeaders.includes(h)) {
      throw new Error(`Capacitor CORS preflight missing header "${h}" in "${allowHeaders}"`);
    }
  }
  console.log(`✓ OPTIONS ${endpoint} (Capacitor CORS https://localhost + custom headers) -> ${res.status}`);
}

try {
  await waitForHealth();
  await assertGet200('/api/health/ping');
  await assertGet200('/api/courses/public');
  await assertGet200('/api/tournaments/public');
  await assertGet200('/api/spotlight-ads/active');
  await assertGet200('/api/coaching/clubs');
  await assertCapacitorCorsPreflight('/api/friends');
  await assertCapacitorCorsPreflight('/api/members');
  console.log('\n✅ All CI API & Capacitor CORS smoke checks passed!');
} finally {
  if (backend) backend.kill('SIGTERM');
}

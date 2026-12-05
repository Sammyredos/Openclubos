import path from 'path';
import fs from 'fs';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '../../..');

const envPath = path.resolve(repoRoot, '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
}

const backendRequire = createRequire(path.resolve(repoRoot, 'apps/backend/package.json'));
const pg = backendRequire('pg');
const { PrismaPg } = backendRequire('@prisma/adapter-pg');
const { PrismaClient } = backendRequire('@prisma/client');
const jwt = backendRequire('jsonwebtoken');

const API_BASE = process.env.REALITY_CHECK_API_URL || 'http://localhost:3001/api';
const currentKeyId = process.env.JWT_CURRENT_KEY_ID || 'v1';
const jwtKeys = process.env.JWT_KEYS
  ? JSON.parse(process.env.JWT_KEYS)
  : { [currentKeyId]: process.env.JWT_SECRET };
const JWT_SECRET = jwtKeys[currentKeyId];

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

function signToken(user) {
  return jwt.sign(
    {
      email: user.email,
      sub: user.id,
      role: user.role,
      clubId: user.clubId || null,
      uat: user.updatedAt ? new Date(user.updatedAt).getTime() : undefined,
    },
    JWT_SECRET,
    { expiresIn: '15m', header: { kid: currentKeyId, alg: 'HS256' } },
  );
}

async function req(method, endpoint, token, body) {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, ok: res.ok, data };
}

(async () => {
  const results = [];
  const check = (name, pass, detail) => {
    results.push({ name, pass, detail });
    console.log(`[${pass ? 'PASS' : 'FAIL'}] ${name} — ${detail}`);
  };

  // 1. Health
  const health = await req('GET', '/health');
  check('Backend Health', health.status === 200 && health.data?.status === 'ok', `HTTP ${health.status}`);

  // Fetch read-only test actors from DB
  const [superAdmin, clubAdmin, player, activeTourn] = await Promise.all([
    prisma.user.findFirst({ where: { role: 'SUPER_ADMIN', deletedAt: null } }),
    prisma.user.findFirst({ where: { role: 'CLUB_ADMIN', clubId: { not: null }, deletedAt: null } }),
    prisma.user.findFirst({ where: { role: 'PLAYER', status: 'ACTIVE', deletedAt: null } }),
    prisma.tournament.findFirst({
      where: { deletedAt: null, hasHandicapRestriction: true, maxHandicap: { not: null } },
      orderBy: { createdAt: 'desc' },
    }),
  ]);
  const otherClub = clubAdmin
    ? await prisma.club.findFirst({ where: { id: { not: clubAdmin.clubId }, deletedAt: null } })
    : null;

  const saToken = superAdmin ? signToken(superAdmin) : null;
  const orgToken = clubAdmin ? signToken(clubAdmin) : null;
  const playerToken = player ? signToken(player) : null;

  // 2. Super Admin Analytics
  if (saToken) {
    const saAnalytics = await req('GET', '/super-admin/dashboard/analytics-overview?dateRange=Last%2030%20Days', saToken);
    check('Super Admin Analytics', saAnalytics.status === 200 && !!saAnalytics.data?.kpis, `HTTP ${saAnalytics.status}`);
  }

  // 3. RBAC: Organizer blocked from Super Admin Analytics
  if (orgToken) {
    const orgHitsSa = await req('GET', '/super-admin/dashboard/analytics-overview', orgToken);
    check('RBAC: Organizer blocked from Super Admin Analytics', orgHitsSa.status === 403, `HTTP ${orgHitsSa.status}`);

    // 4. Tenant Isolation: Organizer Analytics ignores spoofed ?clubId=otherClub
    const orgAnalytics = await req(
      'GET',
      `/organizer/analytics/overview?dateRange=Last%2030%20Days&clubId=${otherClub?.id || 'spoofed-id'}`,
      orgToken,
    );
    const returnedClubId = orgAnalytics.data?.club?.id;
    check(
      'Organizer Analytics Tenant Isolation',
      orgAnalytics.status === 200 && returnedClubId === clubAdmin.clubId,
      `HTTP ${orgAnalytics.status}, expected=${clubAdmin.clubId}, got=${returnedClubId}`,
    );
  }

  // 5. RBAC: Player blocked from Organizer Analytics
  if (playerToken) {
    const playerHitsOrg = await req('GET', '/organizer/analytics/overview', playerToken);
    check('RBAC: Player blocked from Organizer Analytics', playerHitsOrg.status === 403, `HTTP ${playerHitsOrg.status}`);

    // 6. Mobile /members — PLAYER only & zero PENDING tournament-only leaks
    const mobileMembers = await req('GET', '/members?take=50', playerToken);
    const memberItems = mobileMembers.data?.items || [];
    const hasNonPlayer = memberItems.some((m) => m.role !== 'PLAYER');
    const hasPending = memberItems.some((m) => m.status === 'PENDING');
    check(
      'Mobile /members Player-Only & No PENDING Leak',
      mobileMembers.status === 200 && !hasNonPlayer && !hasPending,
      `HTTP ${mobileMembers.status}, items=${memberItems.length}, nonPlayer=${hasNonPlayer}, pending=${hasPending}`,
    );
  }

  // 7. Super Admin Users -> Players (/members/all) — zero PENDING tournament-only leaks
  if (saToken) {
    const saPlayers = await req('GET', '/members/all?role=PLAYER&take=50', saToken);
    const saPlayerItems = saPlayers.data?.items || [];
    const saHasPending = saPlayerItems.some((m) => m.status === 'PENDING');
    check(
      'Super Admin Users->Players Excludes PENDING Tournament-Only Entrants',
      saPlayers.status === 200 && !saHasPending,
      `HTTP ${saPlayers.status}, items=${saPlayerItems.length}, pendingLeaked=${saHasPending}`,
    );

    // 8. Deleted Tournaments Query
    const deletedTourns = await req('GET', '/tournaments?includeDeleted=only', saToken);
    const delArr = Array.isArray(deletedTourns.data) ? deletedTourns.data : [];
    const allActuallyDeleted = delArr.every((t) => Boolean(t.deletedAt));
    check(
      'Super Admin Deleted Tournaments Query',
      deletedTourns.status === 200 && allActuallyDeleted,
      `HTTP ${deletedTourns.status}, count=${delArr.length}, allDeleted=${allActuallyDeleted}`,
    );
  }

  // 9. Public Tournament, Cached Leaderboard & Public Entry Handicap Boundary
  if (activeTourn) {
    const pubTourn = await req('GET', `/tournaments/${activeTourn.id}`);
    check(
      'Public Tournament Endpoint',
      pubTourn.status === 200 && pubTourn.data?.id === activeTourn.id,
      `HTTP ${pubTourn.status}, name=${pubTourn.data?.name}`,
    );

    const lb = await req('GET', `/scores/tournament/${activeTourn.id}/cached-leaderboard`);
    check(
      'Public Cached Leaderboard Endpoint',
      lb.status === 200 && Array.isArray(lb.data?.entries),
      `HTTP ${lb.status}, entries=${lb.data?.entries?.length ?? 0}`,
    );

    const badHcpValue = Number(activeTourn.maxHandicap) + 5;
    const badHcp = await req('POST', '/registrations/public-entry', null, {
      tournamentId: activeTourn.id,
      firstName: 'QA',
      lastName: 'Boundary',
      email: 'qa.boundary@test.local',
      gender: 'MALE',
      handicap: badHcpValue,
      classification: 'AMATEUR',
      playerType: 'Amateur',
    });
    check(
      `Public Entry Enforces maxHandicap (${badHcpValue} > ${activeTourn.maxHandicap} rejected)`,
      badHcp.status === 400,
      `HTTP ${badHcp.status}, msg=${badHcp.data?.message}`,
    );
  }

  // 12. Course Directory Data Integrity (state, city, holes & unique stroke indexes)
  const activeCourses = await prisma.course.findMany({
    where: { status: 'ACTIVE' },
    include: { holes: { orderBy: { number: 'asc' } }, teeBoxes: true },
  });
  const invalidCourses = activeCourses.filter((c) => {
    if (!c.state || !c.city) return true;
    if (c.holes.length !== c.holesCount) return true;
    const idxs = new Set(c.holes.map((h) => h.index).filter((n) => Number.isInteger(n) && n >= 1 && n <= c.holesCount));
    return idxs.size !== c.holesCount;
  });
  check(
    'Course Directory Data Integrity (state, city, holes & unique stroke indexes)',
    activeCourses.length > 0 && invalidCourses.length === 0,
    `courses=${activeCourses.length}, invalid=${invalidCourses.length}`,
  );

  // 13. Course 5-Step CRUD with same-color Men/Women tees & optional fields omitted
  if (saToken) {
    const createCourse = await req('POST', '/courses', saToken, {
      name: `Reality Check Course ${Date.now()}`,
      type: 'Public',
      country: 'NG',
      latitude: '6.4549',
      longitude: '3.4346',
      holes: 18,
      par: 72,
      amenities: ['Driving range', 'Putting green'],
      teeBoxes: [
        { name: 'Yellow Tee', color: 'Yellow', gender: 'Men', yardage: 6400, rating: 70.6, slope: 123 },
        { name: 'Yellow Tee Female', color: 'Yellow', gender: 'Women', yardage: 5800, rating: 73.2, slope: 128 },
      ],
      holeDetails: Array.from({ length: 18 }, (_, i) => ({
        number: i + 1,
        par: 4,
        index: i + 1,
        distance: 380,
      })),
    });
    const createdId = createCourse.data?.id;
    let patchOk = false;
    let deleteOk = false;
    if (createCourse.status === 201 && createdId) {
      const patchCourse = await req('PATCH', `/courses/${createdId}`, saToken, {
        name: createCourse.data.name,
        country: 'NG',
        teeBoxes: [
          { name: 'Yellow Tee', color: 'Yellow', gender: 'Men', yardage: 6450, rating: 70.8, slope: 124 },
          { name: 'Yellow Tee Female', color: 'Yellow', gender: 'Women', yardage: 5850, rating: 73.4, slope: 129 },
        ],
      });
      patchOk = patchCourse.status === 200 && (patchCourse.data?.teeBoxes || []).length === 2;
      const delCourse = await req('DELETE', `/courses/${createdId}`, saToken);
      deleteOk = delCourse.status === 200;
    }
    check(
      'Course 5-Step CRUD (same-color Men/Women tees + optional fields)',
      createCourse.status === 201 && patchOk && deleteOk,
      `create=${createCourse.status}, patch=${patchOk}, delete=${deleteOk}`,
    );
  }

  const failed = results.filter((r) => !r.pass);
  console.log(`\nREALITY CHECK SUMMARY: ${results.length - failed.length}/${results.length} passed.`);
  await prisma.$disconnect();
  await pool.end();
  if (failed.length > 0) {
    process.exit(1);
  }
})().catch(async (e) => {
  console.error('REALITY CHECK ERROR:', e);
  await prisma.$disconnect();
  await pool.end();
  process.exit(1);
});

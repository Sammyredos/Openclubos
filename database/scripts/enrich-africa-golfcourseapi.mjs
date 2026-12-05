import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const requireBackend = createRequire(path.resolve(process.cwd(), 'apps/backend/package.json'));
const requireWeb = createRequire(path.resolve(process.cwd(), 'apps/web-admin/package.json'));

requireBackend('dotenv').config({ path: ['.env', 'database/.env', 'apps/backend/.env'] });
const { PrismaClient } = requireBackend('@prisma/client');
const { PrismaPg } = requireBackend('@prisma/adapter-pg');
const { Country } = requireWeb('country-state-city');

const API_KEY = process.env.GOLF_COURSE_API_KEY;
if (!API_KEY) {
  console.error('Missing GOLF_COURSE_API_KEY in .env');
  process.exit(1);
}

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const PROGRESS_PATH = path.resolve('database/scripts/.golfcourseapi-progress.json');
const progress = fs.existsSync(PROGRESS_PATH)
  ? JSON.parse(fs.readFileSync(PROGRESS_PATH, 'utf8'))
  : { checkedCourseIds: {}, matchedCount: 0, notFoundCount: 0 };

function saveProgress() {
  fs.writeFileSync(PROGRESS_PATH, JSON.stringify(progress, null, 2));
}

// Country priority: Nigeria first, then top African golf markets
const PRIORITY_ORDER = ['NG', 'ZA', 'KE', 'MA', 'GH', 'EG', 'MU', 'ZW', 'ZM', 'NA', 'TZ', 'UG', 'TN', 'BW', 'MW', 'MZ', 'SN', 'CI', 'CM', 'RW', 'ET'];

function inferTeeColor(teeName, fallbackIdx) {
  const n = (teeName || '').toLowerCase();
  if (n.includes('black') || n.includes('champ')) return 'Black';
  if (n.includes('blue')) return 'Blue';
  if (n.includes('white')) return 'White';
  if (n.includes('gold')) return 'Gold';
  if (n.includes('yellow')) return 'Yellow';
  if (n.includes('red') || n.includes('lad') || n.includes('fem')) return 'Red';
  if (n.includes('green')) return 'Green';
  if (n.includes('silver')) return 'Silver';
  const palette = ['Black', 'Blue', 'White', 'Yellow', 'Gold', 'Red', 'Green', 'Silver'];
  return palette[fallbackIdx % palette.length];
}

function normalizeName(s) {
  return (s || '')
    .toLowerCase()
    .replace(/\b(golf|club|course|country|resort|estate|international|section|1938|the|and|&)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function buildSearchTerm(name) {
  // Strip generic words if the remaining distinctive name is >= 4 chars
  const stripped = name
    .replace(/\b(Golf\s*(&|and)?\s*Country\s*Club|Golf\s*Course|Golf\s*Club|Golf\s*Estate|Golf\s*Resort|Country\s*Club)\b/gi, '')
    .replace(/[(),]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return stripped.length >= 4 ? stripped : name.trim();
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function pickBestCandidate(course, candidates) {
  if (!candidates || candidates.length === 0) return null;
  const countryFull = (Country.getCountryByCode(course.country)?.name || '').toLowerCase();
  const targetNorm = normalizeName(course.name);
  const targetTokens = new Set(targetNorm.split(' ').filter((t) => t.length >= 3));

  let best = null;
  let bestScore = -1;

  for (const cand of candidates) {
    const candCountry = (cand.location?.country || '').toLowerCase();
    // Reject explicit non-matching country (e.g. United States, United Kingdom, Canada, Australia)
    if (candCountry && candCountry !== 'unknown' && countryFull && !candCountry.includes(countryFull) && !countryFull.includes(candCountry)) {
      continue;
    }

    // If both have coordinates, reject if > 150km apart
    if (
      course.latitude != null &&
      course.longitude != null &&
      typeof cand.location?.latitude === 'number' &&
      typeof cand.location?.longitude === 'number'
    ) {
      const dist = haversineKm(course.latitude, course.longitude, cand.location.latitude, cand.location.longitude);
      if (dist > 150) continue;
    }

    const candNorm = normalizeName(`${cand.club_name || ''} ${cand.course_name || ''}`);
    const candTokens = new Set(candNorm.split(' ').filter((t) => t.length >= 3));
    let overlap = 0;
    for (const t of targetTokens) {
      if (candTokens.has(t)) overlap++;
    }
    if (overlap === 0 && !candNorm.includes(targetNorm) && !targetNorm.includes(candNorm)) {
      continue;
    }

    const teeTotal =
      (typeof cand.tees?.male === 'number' ? cand.tees.male : (cand.tees?.male || []).length) +
      (typeof cand.tees?.female === 'number' ? cand.tees.female : (cand.tees?.female || []).length);

    let score = overlap * 10 + (teeTotal > 0 ? 5 : 0);
    if (candCountry && countryFull && candCountry.includes(countryFull)) score += 20;

    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }

  return best;
}

async function apiFetch(endpoint) {
  const res = await fetch(`https://api.golfcourseapi.com${endpoint}`, {
    headers: { Authorization: `Key ${API_KEY}` },
    signal: AbortSignal.timeout(20000),
  });
  if (res.status === 429) {
    return { rateLimited: true, status: 429 };
  }
  if (!res.ok) {
    return { error: `HTTP ${res.status}`, status: res.status };
  }
  return { data: await res.json(), status: res.status };
}

// Fetch all courses without ratings/teeBoxes yet, sorted by priority country
const dbCourses = await prisma.course.findMany({
  include: {
    holes: { orderBy: { number: 'asc' } },
    _count: { select: { teeBoxes: true } },
  },
});

const pending = dbCourses
  .filter((c) => !progress.checkedCourseIds[c.id] && (c.courseRating == null || c._count.teeBoxes === 0))
  .sort((a, b) => {
    const pa = PRIORITY_ORDER.indexOf(a.country);
    const pb = PRIORITY_ORDER.indexOf(b.country);
    const ra = pa === -1 ? 999 : pa;
    const rb = pb === -1 ? 999 : pb;
    if (ra !== rb) return ra - rb;
    return a.name.localeCompare(b.name);
  });

console.log(`Pending courses to check: ${pending.length} (already checked: ${Object.keys(progress.checkedCourseIds).length})`);

let apiCalls = 0;
let enrichedThisRun = 0;
let notFoundThisRun = 0;
let hitRateLimit = false;

for (const course of pending) {
  const query = buildSearchTerm(course.name);
  const searchRes = await apiFetch(`/v1/search?search_query=${encodeURIComponent(query)}`);
  apiCalls++;

  if (searchRes.rateLimited) {
    console.log(`\nHit GolfCourseAPI rate limit (HTTP 429) after ${apiCalls} calls today. Stopping cleanly & saving progress.`);
    hitRateLimit = true;
    break;
  }
  if (searchRes.error) {
    console.warn(`  [WARN] Search "${query}" failed: ${searchRes.error}`);
    continue;
  }

  const best = pickBestCandidate(course, searchRes.data?.courses || []);
  if (!best) {
    progress.checkedCourseIds[course.id] = { status: 'not_found', query };
    progress.notFoundCount++;
    notFoundThisRun++;
    saveProgress();
    continue;
  }

  // Fetch full course detail with tees & holes
  const detailRes = await apiFetch(`/v1/courses/${best.id}`);
  apiCalls++;

  if (detailRes.rateLimited) {
    console.log(`\nHit GolfCourseAPI rate limit (HTTP 429) after ${apiCalls} calls today. Stopping cleanly & saving progress.`);
    hitRateLimit = true;
    break;
  }
  if (detailRes.error || !detailRes.data?.course) {
    console.warn(`  [WARN] Detail ${best.id} failed: ${detailRes.error || 'empty'}`);
    continue;
  }

  const detail = detailRes.data.course;
  const maleTees = Array.isArray(detail.tees?.male) ? detail.tees.male : [];
  const femaleTees = Array.isArray(detail.tees?.female) ? detail.tees.female : [];
  const allTees = [
    ...maleTees.map((t) => ({ ...t, _gender: 'Male' })),
    ...femaleTees.map((t) => ({ ...t, _gender: 'Female' })),
  ];

  // Primary tee for course-level rating/slope/par/holes (prefer male Championship/longest, else first tee)
  const sortedMale = [...maleTees].sort((a, b) => (b.total_yards || 0) - (a.total_yards || 0));
  const primaryTee = sortedMale[0] || femaleTees[0] || null;

  const updateData = {};
  if (primaryTee?.course_rating != null) updateData.courseRating = Number(primaryTee.course_rating);
  if (primaryTee?.slope_rating != null) updateData.slopeRating = Math.round(Number(primaryTee.slope_rating));
  if (primaryTee?.par_total != null) updateData.par = Math.round(Number(primaryTee.par_total));
  if (primaryTee?.number_of_holes != null && [9, 18, 27, 36].includes(primaryTee.number_of_holes)) {
    updateData.holesCount = primaryTee.number_of_holes;
  }
  if (!course.address && detail.location?.address) updateData.address = detail.location.address;
  if (!course.city && detail.location?.city && detail.location.city !== 'Unknown') updateData.city = detail.location.city;

  // Build deduplicated teeBoxes
  const teeBoxesToCreate = [];
  const seenTeeNames = new Set();
  allTees.forEach((t, idx) => {
    const rawName = (t.tee_name || `${t._gender} Tee ${idx + 1}`).trim();
    const label = seenTeeNames.has(rawName.toLowerCase()) ? `${rawName} (${t._gender})` : rawName;
    if (seenTeeNames.has(label.toLowerCase())) return;
    seenTeeNames.add(label.toLowerCase());
    teeBoxesToCreate.push({
      name: label,
      color: inferTeeColor(label, idx),
      yardage: Math.round(Number(t.total_yards || 0)),
      rating: t.course_rating != null ? Number(t.course_rating) : null,
      slope: t.slope_rating != null ? Math.round(Number(t.slope_rating)) : null,
    });
  });

  // Update course + replace teeBoxes (safe, no FK references on TeeBox)
  await prisma.$transaction(async (tx) => {
    if (Object.keys(updateData).length > 0) {
      await tx.course.update({
        where: { id: course.id },
        data: updateData,
      });
    }

    if (teeBoxesToCreate.length > 0) {
      await tx.teeBox.deleteMany({ where: { courseId: course.id } });
      await tx.teeBox.createMany({
        data: teeBoxesToCreate.map((tb) => ({ ...tb, courseId: course.id })),
      });
    }

    // Update existing Hole records IN-PLACE by hole number (preserves Score.holeId foreign keys!)
    if (Array.isArray(primaryTee?.holes) && primaryTee.holes.length > 0) {
      const existingByNum = new Map(course.holes.map((h) => [h.number, h]));
      for (let i = 0; i < primaryTee.holes.length; i++) {
        const h = primaryTee.holes[i];
        const holeNum = i + 1;
        const parVal = Math.round(Number(h.par || 4));
        const distVal = h.yardage != null ? Math.round(Number(h.yardage)) : null;
        const idxVal = h.handicap != null ? Math.round(Number(h.handicap)) : null;
        const existing = existingByNum.get(holeNum);
        if (existing) {
          await tx.hole.update({
            where: { id: existing.id },
            data: {
              par: parVal,
              ...(distVal != null ? { distance: distVal } : {}),
              ...(idxVal != null ? { index: idxVal } : {}),
            },
          });
        } else {
          await tx.hole.create({
            data: {
              courseId: course.id,
              number: holeNum,
              par: parVal,
              distance: distVal,
              index: idxVal,
            },
          });
        }
      }
    }
  });

  enrichedThisRun++;
  progress.checkedCourseIds[course.id] = {
    status: 'enriched',
    golfCourseApiId: best.id,
    matchedName: detail.club_name || detail.course_name,
    teeBoxes: teeBoxesToCreate.length,
    courseRating: updateData.courseRating ?? null,
    slopeRating: updateData.slopeRating ?? null,
  };
  progress.matchedCount++;
  saveProgress();

  console.log(
    `  [OK] ${course.name} (${course.country}) <- "${detail.club_name}" | Rating: ${updateData.courseRating ?? '—'}, Slope: ${updateData.slopeRating ?? '—'}, Tees: ${teeBoxesToCreate.length}, Holes: ${primaryTee?.holes?.length ?? 0}`
  );

  // Polite 150ms pacing
  await new Promise((r) => setTimeout(r, 150));
}

const totalEnriched = await prisma.course.count({ where: { courseRating: { not: null } } });
const totalTees = await prisma.teeBox.count();

console.log('\n=== ENRICHMENT RUN SUMMARY ===');
console.log(`API Calls Used This Run: ${apiCalls}`);
console.log(`Enriched This Run: ${enrichedThisRun}`);
console.log(`Not Found This Run: ${notFoundThisRun}`);
console.log(`Rate Limit Reached: ${hitRateLimit}`);
console.log(`Total Courses With Real Ratings in DB: ${totalEnriched}`);
console.log(`Total Real Tee Boxes in DB: ${totalTees}`);

await prisma.$disconnect();

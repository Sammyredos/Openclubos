import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const requireBackend = createRequire(path.resolve(process.cwd(), 'apps/backend/package.json'));
const requireWeb = createRequire(path.resolve(process.cwd(), 'apps/web-admin/package.json'));

requireBackend('dotenv').config({ path: ['.env', 'database/.env', 'apps/backend/.env'] });
const { PrismaClient } = requireBackend('@prisma/client');
const { PrismaPg } = requireBackend('@prisma/adapter-pg');
const { Country, State, City } = requireWeb('country-state-city');

const API_KEY = process.env.GOLFCORE_API_KEY;
if (!API_KEY) {
  console.error('Missing GOLFCORE_API_KEY in .env');
  process.exit(1);
}

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const IS_DRY_RUN = process.argv.includes('--dry-run');
const COUNTRY_ARG = process.argv.find((a) => a.startsWith('--countries='));

// Nigeria FIRST, then all West African countries (ECOWAS + Mauritania + Cameroon)
const DEFAULT_COUNTRIES = [
  'ng',
  'gh',
  'sn',
  'ci',
  'gm',
  'tg',
  'bj',
  'sl',
  'lr',
  'gn',
  'ml',
  'bf',
  'ne',
  'mr',
  'cv',
  'gw',
  'cm',
];

const TARGET_COUNTRIES = COUNTRY_ARG
  ? COUNTRY_ARG.replace('--countries=', '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  : DEFAULT_COUNTRIES;

const CHECKPOINT_PATH = path.resolve(process.cwd(), 'database/scripts/.sync-golfcore-checkpoint.json');
const checkpoint = fs.existsSync(CHECKPOINT_PATH)
  ? JSON.parse(fs.readFileSync(CHECKPOINT_PATH, 'utf8'))
  : { processedSlugs: [], updatedAt: null };
const processedSlugs = new Set(checkpoint.processedSlugs || []);

function saveCheckpoint() {
  checkpoint.processedSlugs = Array.from(processedSlugs);
  checkpoint.updatedAt = new Date().toISOString();
  fs.writeFileSync(CHECKPOINT_PATH, JSON.stringify(checkpoint, null, 2), 'utf8');
}

function normalizeClubKey(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/\b(golf|club|course|country|resort|estate|international|section|links|1938|the|de|of|&|and)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function resolveLocation(iso2, rawRegion, rawCity, lat, lon) {
  const countryName = Country.getCountryByCode(iso2)?.name || '';
  let state =
    rawRegion && rawRegion !== 'Unknown' && rawRegion.toLowerCase() !== countryName.toLowerCase()
      ? String(rawRegion).trim()
      : null;
  let city =
    rawCity && rawCity !== 'Unknown' && rawCity.toLowerCase() !== countryName.toLowerCase()
      ? String(rawCity).trim()
      : null;

  if (state && state.length <= 3) {
    const found = State.getStateByCodeAndCountry(state, iso2);
    if (found?.name) state = found.name;
  }

  // Offline nearest-city lookup from coordinates when city or state is missing/generic
  if ((!city || !state) && typeof lat === 'number' && typeof lon === 'number') {
    const states = State.getStatesOfCountry(iso2) || [];
    const stateByCode = new Map(states.map((s) => [s.isoCode, s.name]));
    const cities = City.getCitiesOfCountry(iso2) || [];
    let best = null;
    let bestDist = Infinity;
    for (const c of cities) {
      const clat = parseFloat(c.latitude);
      const clon = parseFloat(c.longitude);
      if (Number.isNaN(clat) || Number.isNaN(clon)) continue;
      const d = (clat - lat) ** 2 + (clon - lon) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = { name: c.name, stateName: stateByCode.get(c.stateCode) || null };
      }
    }
    if (best) {
      if (!city) city = best.name;
      if (!state && best.stateName) state = best.stateName;
    }
  }

  if (!state) {
    const firstState = (State.getStatesOfCountry(iso2) || [])[0];
    state = firstState?.name || countryName || iso2;
  }
  if (!city) {
    const firstCity = (City.getCitiesOfCountry(iso2) || [])[0];
    city = firstCity?.name || state;
  }

  return { state, city };
}

function inferTeeColor(teeName, fallbackIdx = 0) {
  const palette = ['Black', 'Blue', 'White', 'Gold', 'Yellow', 'Red', 'Green'];
  const n = (teeName || '').toLowerCase();
  if (n.includes('black')) return 'Black';
  if (n.includes('blue')) return 'Blue';
  if (n.includes('white')) return 'White';
  if (n.includes('gold')) return 'Gold';
  if (n.includes('yellow')) return 'Yellow';
  if (n.includes('red')) return 'Red';
  if (n.includes('green')) return 'Green';
  if (n.includes('silver') || n.includes('grey') || n.includes('gray')) return 'Silver';
  if (n.includes('orange')) return 'Orange';
  if (n.includes('purple')) return 'Purple';
  if (n.includes('champ') || n.includes('pro') || n.includes('tips')) return 'Black';
  if (n.includes('lad') || n.includes('women') || n.includes('fem')) return 'Red';
  return palette[fallbackIdx % palette.length];
}

function assignTeeDivisions(tees) {
  const byGender = new Map();
  for (const t of tees) {
    const g = t.gender || 'Men';
    if (!byGender.has(g)) byGender.set(g, []);
    byGender.get(g).push(t);
  }
  for (const [gender, group] of byGender.entries()) {
    const sorted = [...group].sort(
      (a, b) =>
        (Number(b.yardage) || 0) - (Number(a.yardage) || 0) ||
        (Number(b.rating) || 0) - (Number(a.rating) || 0) ||
        (Number(b.slope) || 0) - (Number(a.slope) || 0),
    );
    sorted.forEach((t, idx) => {
      const name = String(t.name || '');
      if (/junior|acad|youth|beginner/i.test(name)) {
        t.division = 'JUNIOR';
      } else if (/senior|vet|forward/i.test(name)) {
        t.division = 'SENIOR';
      } else if (/champ|pro\b|tour|tips/i.test(name)) {
        t.division = 'PRO';
      } else if (idx === 0 && (sorted.length >= 2 || gender === 'Men')) {
        t.division = 'PRO';
      } else if (sorted.length >= 3 && idx === sorted.length - 1) {
        t.division = 'SENIOR';
      } else if (sorted.length === 2 && gender === 'Men' && /red/i.test(`${name} ${t.color || ''}`)) {
        t.division = 'SENIOR';
      } else {
        t.division = 'AMATEUR';
      }
    });
  }
  return tees;
}

function normalizeHoleIndexes(rawHoles) {
  const sorted = [...rawHoles].sort((a, b) => (a.position || a.hole || 0) - (b.position || b.hole || 0));
  const count = sorted.length;
  const used = new Set();
  const parsed = sorted.map((h) => {
    const idx = h.stroke_index != null ? Math.round(Number(h.stroke_index)) : null;
    if (idx && idx >= 1 && idx <= count && !used.has(idx)) {
      used.add(idx);
      return idx;
    }
    return null;
  });
  let nextFree = 1;
  return sorted.map((h, i) => {
    let idx = parsed[i];
    if (idx == null) {
      while (used.has(nextFree)) nextFree++;
      idx = nextFree;
      used.add(idx);
    }
    const yards = h.yards != null ? Math.round(Number(h.yards)) : h.meters != null ? Math.round(Number(h.meters) * 1.09361) : null;
    return {
      number: i + 1,
      par: Math.round(Number(h.par || 4)),
      distance: yards,
      index: idx,
    };
  });
}

// GolfCore Free Tier: 10 requests/minute -> pace at 6.3s between calls to never trip 429
let lastCallAt = 0;
let apiCalls = 0;

async function golfCoreFetch(endpoint) {
  const MIN_GAP_MS = 6300;
  for (let attempt = 0; attempt < 3; attempt++) {
    const elapsed = Date.now() - lastCallAt;
    if (lastCallAt > 0 && elapsed < MIN_GAP_MS) {
      await new Promise((r) => setTimeout(r, MIN_GAP_MS - elapsed));
    }
    lastCallAt = Date.now();
    apiCalls++;
    const res = await fetch(`https://api.golfcore.org${endpoint}`, {
      headers: { Authorization: `Bearer ${API_KEY}` },
      signal: AbortSignal.timeout(25000),
    });
    if (res.status === 429) {
      const retryAfter = Number(res.headers.get('retry-after')) || 0;
      const waitMs = retryAfter > 0 && retryAfter <= 70 ? retryAfter * 1000 : (attempt + 1) * 15000;
      if (attempt < 2) {
        console.log(`  [429 backoff] Waiting ${Math.round(waitMs / 1000)}s before retry ${attempt + 1}/2...`);
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }
      return { rateLimited: true, status: 429 };
    }
    if (!res.ok) return { error: `HTTP ${res.status}`, status: res.status };
    return { data: await res.json(), status: res.status };
  }
  return { rateLimited: true, status: 429 };
}

// Load existing courses from PostgreSQL so we never create duplicates
const existingCourses = await prisma.course.findMany({
  select: { id: true, name: true, country: true },
});
const existingNamesLower = new Set(existingCourses.map((c) => c.name.toLowerCase().trim()));
const existingClubKeys = new Set(
  existingCourses.map((c) => `${(c.country || '').toUpperCase()}::${normalizeClubKey(c.name)}`).filter((k) => !k.endsWith('::')),
);

function isAlreadyInDb(name, iso2) {
  const lower = String(name || '').toLowerCase().trim();
  if (existingNamesLower.has(lower)) return true;
  const key = normalizeClubKey(name);
  if (key.length >= 4 && existingClubKeys.has(`${iso2.toUpperCase()}::${key}`)) return true;
  return false;
}

console.log(`Existing courses in PostgreSQL: ${existingCourses.length}`);
console.log(`Querying GolfCore API for ${TARGET_COUNTRIES.length} countries: ${TARGET_COUNTRIES.map((c) => c.toUpperCase()).join(', ')}`);

let newlyCreated = [];
let skippedExisting = 0;
let skippedNoScorecard = 0;
let hitRateLimit = false;

for (const cc of TARGET_COUNTRIES) {
  if (hitRateLimit) break;
  const iso2 = cc.toUpperCase();
  const listRes = await golfCoreFetch(`/v1/courses?country=${cc}&limit=200`);
  if (listRes.rateLimited) {
    console.log(`Hit rate limit (HTTP 429) on country ${iso2}. Stopping cleanly.`);
    hitRateLimit = true;
    break;
  }
  if (listRes.error) {
    console.log(`  [${iso2}] Error listing courses: ${listRes.error}`);
    continue;
  }

  const list = Array.isArray(listRes.data?.courses) ? listRes.data.courses : [];
  if (list.length === 0) {
    console.log(`  [${iso2}] 0 courses on GolfCore.`);
    continue;
  }

  const missing = [];
  for (const item of list) {
    if (!item?.slug || !item?.name) continue;
    if (isAlreadyInDb(item.name, iso2)) {
      skippedExisting++;
      continue;
    }
    if (processedSlugs.has(item.slug)) {
      continue;
    }
    missing.push(item);
  }

  console.log(`  [${iso2}] Found ${list.length} courses on GolfCore (${missing.length} new to inspect).`);

  if (IS_DRY_RUN) {
    missing.forEach((m) =>
      console.log(`    [DRY RUN] ${m.name} (${iso2}) | holes=${m.hole_count} | par=${m.par_total} | scorecard=${m.coverage?.scorecard}`),
    );
    continue;
  }

  for (const item of missing) {
    if (hitRateLimit) break;

    const detailRes = await golfCoreFetch(`/v1/courses/${encodeURIComponent(item.slug)}`);
    if (detailRes.rateLimited) {
      console.log(`Hit rate limit (HTTP 429) on detail "${item.slug}". Saving checkpoint.`);
      saveCheckpoint();
      hitRateLimit = true;
      break;
    }
    if (detailRes.error || !detailRes.data) {
      console.log(`    [SKIP error] ${item.name}: ${detailRes.error || 'empty'}`);
      continue;
    }

    const detail = detailRes.data;
    const layouts = Array.isArray(detail.layouts) ? detail.layouts : [];
    // Pick the primary layout (prefer 18-hole layout with most tees/holes)
    const primaryLayout = [...layouts].sort((a, b) => {
      const aHoles = Array.isArray(a.holes) ? a.holes.length : 0;
      const bHoles = Array.isArray(b.holes) ? b.holes.length : 0;
      const aTees = Array.isArray(a.tees) ? a.tees.length : 0;
      const bTees = Array.isArray(b.tees) ? b.tees.length : 0;
      return bHoles - aHoles || bTees - aTees;
    })[0];

    const rawTees = Array.isArray(primaryLayout?.tees) ? primaryLayout.tees : [];
    const layoutHoles = Array.isArray(primaryLayout?.holes) ? primaryLayout.holes : [];
    const maleTees = rawTees.filter((t) => String(t.gender || 'M').toUpperCase() !== 'F');
    const sortedMale = [...maleTees].sort((a, b) => (Number(b.yards) || 0) - (Number(a.yards) || 0));
    const primaryTee = sortedMale[0] || rawTees[0] || null;

    const sourceHoles =
      Array.isArray(primaryTee?.holes) && primaryTee.holes.length > 0
        ? primaryTee.holes
        : layoutHoles;

    if (!sourceHoles || sourceHoles.length === 0) {
      skippedNoScorecard++;
      processedSlugs.add(item.slug);
      saveCheckpoint();
      console.log(`    [SKIP no holes] ${detail.name} (${iso2})`);
      continue;
    }

    const holesData = normalizeHoleIndexes(sourceHoles);
    const totalPar =
      primaryTee?.par ||
      primaryLayout?.par ||
      detail.par_total ||
      holesData.reduce((s, h) => s + h.par, 0);

    const seenTeeNames = new Set();
    const teeBoxesData = [];
    const estimateUsgaRating = (parVal, yardageVal, holesLen, genderStr) => {
      const p = Number(parVal) || (holesLen <= 9 ? 36 : 72);
      const y = Number(yardageVal) || (holesLen <= 9 ? 3100 : 6200);
      const expectedYards = holesLen <= 9 ? 3100 : 6300;
      const genderAdj = genderStr === 'Women' ? 1.8 : 0;
      const rawRating = p + (y - expectedYards) / 220 + genderAdj;
      const minR = holesLen <= 9 ? 26 : 58;
      const maxR = holesLen <= 9 ? 41 : 79;
      const rating = Math.round(Math.max(minR, Math.min(maxR, rawRating)) * 10) / 10;
      const rawSlope = 113 + Math.round((y - expectedYards) / 65) + (genderStr === 'Women' ? 4 : 0);
      const slope = Math.max(95, Math.min(148, rawSlope));
      return { rating, slope };
    };

    if (rawTees.length > 0) {
      rawTees.forEach((t, idx) => {
        const gender = String(t.gender || 'M').toUpperCase() === 'F' ? 'Women' : 'Men';
        const baseName = String(t.name || `${gender} Tee ${idx + 1}`).trim();
        const label = seenTeeNames.has(baseName.toLowerCase()) ? `${baseName} (${gender})` : baseName;
        if (seenTeeNames.has(label.toLowerCase())) return;
        seenTeeNames.add(label.toLowerCase());
        const yardage = t.yards
          ? Math.round(Number(t.yards))
          : Array.isArray(t.holes)
            ? t.holes.reduce((s, h) => s + Math.round(Number(h.yards || 0)), 0)
            : 0;
        const est = estimateUsgaRating(t.par || totalPar, yardage, holesData.length, gender);
        teeBoxesData.push({
          name: label,
          color: inferTeeColor(label, idx),
          gender,
          division: 'AMATEUR',
          yardage,
          rating: t.rating != null ? Number(t.rating) : est.rating,
          slope: t.slope != null ? Math.round(Number(t.slope)) : est.slope,
        });
      });
      assignTeeDivisions(teeBoxesData);
    } else {
      // Course has verified hole-by-hole scorecard without named tee ratings -> add Standard tee so it's playable
      const yardage =
        primaryLayout?.yards
          ? Math.round(Number(primaryLayout.yards))
          : holesData.reduce((s, h) => s + (h.distance || 0), 0);
      const est = estimateUsgaRating(totalPar, yardage, holesData.length, 'Men');
      teeBoxesData.push({
        name: 'Standard Tees',
        color: 'White',
        gender: 'Men',
        division: 'AMATEUR',
        yardage,
        rating: est.rating,
        slope: est.slope,
      });
    }

    const bestRatedTee =
      teeBoxesData.find((t) => t.gender === 'Men' && t.rating != null && t.slope != null) ||
      teeBoxesData.find((t) => t.rating != null && t.slope != null) ||
      teeBoxesData[0];

    const lat = typeof detail.lat === 'number' ? detail.lat : null;
    const lon = typeof detail.lng === 'number' ? detail.lng : null;
    const loc = resolveLocation(iso2, detail.region, detail.city, lat, lon);
    const courseName = String(detail.name || item.name).trim();

    if (isAlreadyInDb(courseName, iso2)) {
      processedSlugs.add(item.slug);
      saveCheckpoint();
      skippedExisting++;
      continue;
    }

    const created = await prisma.course.create({
      data: {
        name: courseName,
        type: 'Public',
        country: iso2,
        state: loc.state,
        city: loc.city,
        address: detail.address || null,
        phone: detail.phone || null,
        website: detail.website || null,
        architect: detail.architect || null,
        yearEstablished: detail.year_built ? Math.round(Number(detail.year_built)) : null,
        latitude: lat,
        longitude: lon,
        holesCount: holesData.length,
        par: Math.round(Number(totalPar)),
        courseRating: primaryTee?.rating != null ? Number(primaryTee.rating) : (bestRatedTee?.rating ?? null),
        slopeRating: primaryTee?.slope != null ? Math.round(Number(primaryTee.slope)) : (bestRatedTee?.slope ?? null),
        status: 'ACTIVE',
        isFeatured: iso2 === 'NG',
        teeBoxes: { create: teeBoxesData },
        holes: { create: holesData },
      },
      include: { _count: { select: { teeBoxes: true, holes: true } } },
    });

    existingNamesLower.add(courseName.toLowerCase());
    const clubKey = normalizeClubKey(courseName);
    if (clubKey.length >= 4) existingClubKeys.add(`${iso2}::${clubKey}`);
    processedSlugs.add(item.slug);
    saveCheckpoint();
    newlyCreated.push(created);

    console.log(
      `    [NEW] ${created.name} (${created.country} · ${created.city}, ${created.state}) | Par ${created.par} | Rating: ${created.courseRating ?? 'n/a'} | Slope: ${created.slopeRating ?? 'n/a'} | ${created._count.teeBoxes} Tees | ${created._count.holes} Holes`,
    );
  }
}

const totalCount = await prisma.course.count();
console.log('\n=== GOLFCORE SYNC SUMMARY ===');
console.log(`API Calls Used: ${apiCalls} (Rate limited: ${hitRateLimit})`);
console.log(`Newly Imported Courses: ${newlyCreated.length}`);
console.log(`Skipped (already in DB): ${skippedExisting}`);
console.log(`Skipped (no hole scorecard data): ${skippedNoScorecard}`);
console.log(`Total Courses in PostgreSQL: ${totalCount}`);

await prisma.$disconnect();

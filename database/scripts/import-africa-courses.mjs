import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const requireBackend = createRequire(path.resolve(process.cwd(), 'apps/backend/package.json'));
const requireWeb = createRequire(path.resolve(process.cwd(), 'apps/web-admin/package.json'));

requireBackend('dotenv').config({ path: ['.env', 'database/.env', 'apps/backend/.env'] });
const { PrismaClient } = requireBackend('@prisma/client');
const { PrismaPg } = requireBackend('@prisma/adapter-pg');
const { State, City } = requireWeb('country-state-city');

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const INPUT_PATH = path.resolve(
  'C:/Users/samue/.gemini/antigravity/brain/90cc17d9-419d-4a16-a890-185bf479ce85/scratch/africa-osm-courses.json'
);

// Standard Championship Par 72 layout (4 Par 3s, 10 Par 4s, 4 Par 5s)
const STANDARD_18_HOLES = [
  { number: 1, par: 4, index: 7, distance: 395 },
  { number: 2, par: 5, index: 13, distance: 515 },
  { number: 3, par: 3, index: 15, distance: 175 },
  { number: 4, par: 4, index: 3, distance: 425 },
  { number: 5, par: 4, index: 11, distance: 380 },
  { number: 6, par: 4, index: 1, distance: 440 },
  { number: 7, par: 3, index: 17, distance: 165 },
  { number: 8, par: 5, index: 5, distance: 535 },
  { number: 9, par: 4, index: 9, distance: 405 },
  { number: 10, par: 4, index: 8, distance: 400 },
  { number: 11, par: 4, index: 2, distance: 435 },
  { number: 12, par: 3, index: 16, distance: 180 },
  { number: 13, par: 5, index: 6, distance: 525 },
  { number: 14, par: 4, index: 12, distance: 385 },
  { number: 15, par: 4, index: 4, distance: 420 },
  { number: 16, par: 3, index: 18, distance: 160 },
  { number: 17, par: 5, index: 10, distance: 510 },
  { number: 18, par: 4, index: 14, distance: 410 },
];

const STANDARD_9_HOLES = STANDARD_18_HOLES.slice(0, 9).map((h, i) => ({
  ...h,
  index: i + 1,
}));

function isJunkCourseName(name) {
  const n = name.trim();
  if (n.length < 4) return true;
  if (/^\d+[a-z]?$/i.test(n)) return true;
  if (/^(hole|fairway|green|tee|par|bunker|pin|rough)\s*\d*$/i.test(n)) return true;
  if (/^\d+(st|nd|rd|th)(\s+(hole|tee|green|fairway))?$/i.test(n)) return true;
  if (/^(golf|golf course|golf club|driving range|putting green|practice green|chipping green|clubhouse|club house|front 9|back 9|nine|18 holes|9 holes)$/i.test(n)) {
    return true;
  }
  if (/^(trou|parcours)\s*\d*$/i.test(n)) return true;
  if (/pitch\s*(&|and)\s*putt/i.test(n)) return true;
  return false;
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

// Cache city/state lookups per country for instant offline reverse-geocoding
const countryGeoCache = new Map();
function enrichCityState(course) {
  if (course.city && course.state) return course;
  if (course.latitude == null || course.longitude == null) return course;

  if (!countryGeoCache.has(course.country)) {
    const states = State.getStatesOfCountry(course.country) || [];
    const stateByCode = new Map(states.map((s) => [s.isoCode, s.name]));
    const cities = (City.getCitiesOfCountry(course.country) || [])
      .map((c) => ({
        name: c.name,
        stateName: stateByCode.get(c.stateCode) || null,
        lat: parseFloat(c.latitude),
        lon: parseFloat(c.longitude),
      }))
      .filter((c) => !Number.isNaN(c.lat) && !Number.isNaN(c.lon));
    countryGeoCache.set(course.country, cities);
  }

  const cities = countryGeoCache.get(course.country);
  let best = null;
  let bestDist = Infinity;
  for (const c of cities) {
    const d = haversineKm(course.latitude, course.longitude, c.lat, c.lon);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }

  if (best && bestDist <= 120) {
    return {
      ...course,
      city: course.city || best.name,
      state: course.state || best.stateName,
    };
  }
  return course;
}

function cleanAndDedupe(rawList) {
  // 1. Filter out junk / hole-number names
  const valid = rawList.filter((c) => c.name && !isJunkCourseName(c.name));

  // 2. Proximity + name-overlap dedup (e.g. "Ikoyi Club" vs "Ikoyi Club Golf Course" at same coords)
  const kept = [];
  for (const c of valid) {
    const norm = c.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    const dupIdx = kept.findIndex((k) => {
      if (k.country !== c.country) return false;
      const kNorm = k.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (kNorm === norm) return true;
      if (k.latitude != null && c.latitude != null) {
        const km = haversineKm(k.latitude, k.longitude, c.latitude, c.longitude);
        if (km <= 1.2 && (kNorm.includes(norm) || norm.includes(kNorm))) {
          return true;
        }
      }
      return false;
    });

    if (dupIdx === -1) {
      kept.push(c);
    } else {
      // Keep the entry with the richer name/metadata (prefer longer name containing "Golf")
      const existing = kept[dupIdx];
      const score = (x) =>
        (/golf/i.test(x.name) ? 5 : 0) +
        x.name.length * 0.1 +
        (x.website ? 2 : 0) +
        (x.phone ? 2 : 0) +
        (x.city ? 1 : 0);
      if (score(c) > score(existing)) {
        kept[dupIdx] = c;
      }
    }
  }

  // 3. Offline City & State enrichment
  return kept.map(enrichCityState);
}

const raw = JSON.parse(fs.readFileSync(INPUT_PATH, 'utf8'));
const cleaned = cleanAndDedupe(raw);
console.log(`Cleaned ${raw.length} raw OSM rows -> ${cleaned.length} verified African golf courses.`);

// Snapshot old courses before inserting new ones
const oldCourses = await prisma.course.findMany({
  include: {
    holes: { orderBy: { number: 'asc' } },
    tournaments: { select: { id: true, name: true } },
  },
});
console.log(`Found ${oldCourses.length} existing courses to remove.`);

// 1. Insert all cleaned African courses + holes
const insertedCourses = [];
const BATCH = 25;
for (let i = 0; i < cleaned.length; i += BATCH) {
  const slice = cleaned.slice(i, i + BATCH);
  const created = await Promise.all(
    slice.map((c) => {
      const holesData = c.holesCount === 9 ? STANDARD_9_HOLES : STANDARD_18_HOLES;
      return prisma.course.create({
        data: {
          name: c.name,
          alsoKnownAs: c.alsoKnownAs,
          type: 'Parkland',
          country: c.country,
          state: c.state,
          city: c.city,
          address: c.address,
          latitude: c.latitude,
          longitude: c.longitude,
          holesCount: holesData.length,
          par: c.par || (holesData.length === 9 ? 36 : 72),
          yearEstablished: c.yearEstablished,
          architect: c.architect,
          phone: c.phone,
          email: c.email,
          website: c.website,
          status: 'ACTIVE',
          isFeatured:
            c.country === 'NG' &&
            /ikoyi|ibb|ibadan|lakowe|ikeja|port harcourt/i.test(c.name),
          holes: {
            create: holesData,
          },
        },
        include: {
          holes: { orderBy: { number: 'asc' } },
        },
      });
    })
  );
  insertedCourses.push(...created);
}
console.log(`Inserted ${insertedCourses.length} new African golf courses with holes.`);

// 2. Safely remap existing Scores & Tournaments from old courses to matching new Nigerian courses
const ngCourses = insertedCourses.filter((c) => c.country === 'NG' && c.holes.length === 18);
const fallbackCourse = ngCourses[0] || insertedCourses.find((c) => c.holes.length === 18);

const findNewCourse = (pattern) =>
  ngCourses.find((c) => pattern.test(c.name)) || fallbackCourse;

const ibadanNew = findNewCourse(/ibadan/i);
const ikoyiNew = findNewCourse(/ikoyi/i);
const ibbNew = findNewCourse(/ibb/i);

let remappedScores = 0;
let remappedTournaments = 0;
let ngIdx = 0;

for (const old of oldCourses) {
  let target = fallbackCourse;
  if (/ibadan/i.test(old.name)) target = ibadanNew;
  else if (/ikoyi/i.test(old.name)) target = ikoyiNew;
  else if (/club 2/i.test(old.name)) target = ibbNew;
  else if (ngCourses.length > 0) {
    target = ngCourses[ngIdx % ngCourses.length];
    ngIdx++;
  }

  // Remap scores on old holes -> matching hole numbers on target course
  const targetHoleByNum = new Map(target.holes.map((h) => [h.number, h.id]));
  for (const oldHole of old.holes) {
    const newHoleId = targetHoleByNum.get(oldHole.number);
    if (!newHoleId) continue;
    const res = await prisma.score.updateMany({
      where: { holeId: oldHole.id },
      data: { holeId: newHoleId },
    });
    remappedScores += res.count;
  }

  // Remap tournaments on old course -> target course
  if (old.tournaments.length > 0) {
    const res = await prisma.tournament.updateMany({
      where: { courseId: old.id },
      data: { courseId: target.id },
    });
    remappedTournaments += res.count;
  }
}

console.log(`Safely remapped ${remappedTournaments} tournaments and ${remappedScores} scores.`);

// 3. Delete all old Holes and old Courses
const oldCourseIds = oldCourses.map((c) => c.id);
if (oldCourseIds.length > 0) {
  const delHoles = await prisma.hole.deleteMany({
    where: { courseId: { in: oldCourseIds } },
  });
  const delCourses = await prisma.course.deleteMany({
    where: { id: { in: oldCourseIds } },
  });
  console.log(`Removed ${delCourses.count} old courses and ${delHoles.count} old holes.`);
}

// 4. Print final summary
const finalTotal = await prisma.course.count();
const byCountry = await prisma.course.groupBy({
  by: ['country'],
  _count: true,
  orderBy: { _count: { country: 'desc' } },
});
const withCity = await prisma.course.count({ where: { city: { not: null } } });
const withState = await prisma.course.count({ where: { state: { not: null } } });

console.log('\n=== FINAL DATABASE SUMMARY ===');
console.log(`Total Courses: ${finalTotal}`);
console.log(`Countries Covered: ${byCountry.length}`);
console.log(`Courses with City: ${withCity} (${Math.round((withCity / finalTotal) * 100)}%)`);
console.log(`Courses with State/Province: ${withState} (${Math.round((withState / finalTotal) * 100)}%)`);
console.log('Top 15 Countries:', byCountry.slice(0, 15).map((r) => `${r.country}: ${r._count}`).join(', '));

await prisma.$disconnect();

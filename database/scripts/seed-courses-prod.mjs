import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const requireBackend = createRequire(path.resolve(process.cwd(), 'apps/backend/package.json'));
requireBackend('dotenv').config({ path: ['.env', 'database/.env', 'apps/backend/.env'] });

const { PrismaClient } = requireBackend('@prisma/client');
const { PrismaPg } = requireBackend('@prisma/adapter-pg');

if (!process.env.DATABASE_URL) {
  console.error('Missing DATABASE_URL environment variable.');
  process.exit(1);
}

const SNAPSHOT_PATH = path.resolve(process.cwd(), 'database/data/courses.json');
if (!fs.existsSync(SNAPSHOT_PATH)) {
  console.error(`Snapshot file not found: ${SNAPSHOT_PATH}`);
  console.error('Run `node database/scripts/export-courses-snapshot.mjs` first.');
  process.exit(1);
}

const snapshot = JSON.parse(fs.readFileSync(SNAPSHOT_PATH, 'utf8'));
const courses = Array.isArray(snapshot.courses) ? snapshot.courses : [];

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

let inserted = 0;
let skipped = 0;

for (const c of courses) {
  const existing = await prisma.course.findFirst({
    where: {
      name: { equals: c.name, mode: 'insensitive' },
      country: c.country,
    },
    select: { id: true },
  });

  if (existing) {
    skipped++;
    continue;
  }

  await prisma.course.create({
    data: {
      name: c.name,
      alsoKnownAs: c.alsoKnownAs ?? null,
      type: c.type || 'Public',
      country: c.country || 'NG',
      state: c.state ?? null,
      city: c.city ?? null,
      latitude: c.latitude ?? null,
      longitude: c.longitude ?? null,
      holesCount: c.holesCount || (c.holes?.length ?? 18),
      par: c.par || 72,
      yearEstablished: c.yearEstablished ?? null,
      architect: c.architect ?? null,
      courseRating: c.courseRating ?? null,
      slopeRating: c.slopeRating ?? null,
      website: c.website ?? null,
      bookingUrl: c.bookingUrl ?? null,
      amenities: Array.isArray(c.amenities) ? c.amenities : [],
      coverImage: c.coverImage ?? null,
      status: c.status || 'ACTIVE',
      isFeatured: Boolean(c.isFeatured),
      teeBoxes: {
        create: (c.teeBoxes || []).map((tb) => ({
          name: tb.name,
          color: tb.color,
          gender: tb.gender || 'Mixed',
          yardage: tb.yardage ?? 0,
          rating: tb.rating ?? null,
          slope: tb.slope ?? null,
        })),
      },
      holes: {
        create: (c.holes || []).map((h) => ({
          number: h.number,
          par: h.par,
          index: h.index ?? null,
          distance: h.distance ?? null,
        })),
      },
    },
  });

  inserted++;
  console.log(`  [+] Seeded ${c.name} (${c.country}) — ${c.teeBoxes?.length ?? 0} tees, ${c.holes?.length ?? 0} holes`);
}

const totalInDb = await prisma.course.count();
console.log(`\nProd Course Seed Complete: inserted=${inserted}, skipped=${skipped}, totalInDb=${totalInDb}`);

await prisma.$disconnect();

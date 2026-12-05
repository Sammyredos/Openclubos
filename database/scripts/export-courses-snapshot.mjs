import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const requireBackend = createRequire(path.resolve(process.cwd(), 'apps/backend/package.json'));
requireBackend('dotenv').config({ path: ['.env', 'database/.env', 'apps/backend/.env'] });

const { PrismaClient } = requireBackend('@prisma/client');
const { PrismaPg } = requireBackend('@prisma/adapter-pg');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const OUT_PATH = path.resolve(process.cwd(), 'database/data/courses.json');

const courses = await prisma.course.findMany({
  where: { status: 'ACTIVE' },
  include: {
    teeBoxes: { orderBy: [{ gender: 'asc' }, { yardage: 'desc' }] },
    holes: { orderBy: { number: 'asc' } },
  },
  orderBy: [{ country: 'asc' }, { name: 'asc' }],
});

const snapshot = {
  exportedAt: new Date().toISOString(),
  count: courses.length,
  courses: courses.map((c) => ({
    name: c.name,
    alsoKnownAs: c.alsoKnownAs,
    type: c.type,
    country: c.country,
    state: c.state,
    city: c.city,
    latitude: c.latitude,
    longitude: c.longitude,
    holesCount: c.holesCount,
    par: c.par,
    yearEstablished: c.yearEstablished,
    architect: c.architect,
    courseRating: c.courseRating,
    slopeRating: c.slopeRating,
    website: c.website,
    bookingUrl: c.bookingUrl,
    amenities: c.amenities,
    coverImage: c.coverImage,
    status: c.status,
    isFeatured: c.isFeatured,
    teeBoxes: c.teeBoxes.map((tb) => ({
      name: tb.name,
      color: tb.color,
      gender: tb.gender || 'Mixed',
      division: tb.division || 'AMATEUR',
      yardage: tb.yardage,
      rating: tb.rating,
      slope: tb.slope,
    })),
    holes: c.holes.map((h) => ({
      number: h.number,
      par: h.par,
      index: h.index,
      distance: h.distance,
    })),
  })),
};

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, JSON.stringify(snapshot, null, 2), 'utf8');

const totalTees = snapshot.courses.reduce((s, c) => s + c.teeBoxes.length, 0);
const totalHoles = snapshot.courses.reduce((s, c) => s + c.holes.length, 0);
console.log(`Exported ${snapshot.count} courses (${totalTees} tee boxes, ${totalHoles} holes) -> ${OUT_PATH}`);

await prisma.$disconnect();

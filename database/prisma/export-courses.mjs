import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '../..');

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envPath = path.join(repoRoot, '.env');
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf8');
    const match = content.match(/^DATABASE_URL\s*=\s*"?([^"\r\n]+)"?/m);
    if (match) return match[1].trim();
  }
  throw new Error('DATABASE_URL not found in environment or .env');
}

function slugify(str) {
  return String(str || 'club')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72) || 'club';
}

function extractDataUriLogo(dataUri, courseName, clubsDir) {
  const m = String(dataUri || '').match(/^data:image\/([a-zA-Z0-9+.-]+);base64,([\s\S]+)$/);
  if (!m) return dataUri;
  const rawType = m[1].toLowerCase();
  const ext =
    rawType === 'jpeg' || rawType === 'jpg'
      ? 'jpg'
      : rawType === 'svg+xml'
        ? 'svg'
        : rawType === 'webp'
          ? 'webp'
          : rawType === 'png'
            ? 'png'
            : 'webp';
  const fileName = `${slugify(courseName)}.${ext}`;
  const outPath = path.join(clubsDir, fileName);
  if (!fs.existsSync(outPath)) {
    fs.writeFileSync(outPath, Buffer.from(m[2], 'base64'));
  }
  return `/images/clubs/${fileName}`;
}

async function main() {
  const connectionString = loadDatabaseUrl();
  const client = new pg.Client({ connectionString });
  await client.connect();

  try {
    const clubsDir = path.join(repoRoot, 'apps/web-admin/public/images/clubs');
    fs.mkdirSync(clubsDir, { recursive: true });

    const dataDir = path.join(__dirname, 'data');
    fs.mkdirSync(dataDir, { recursive: true });

    const { rows: courses } = await client.query(`
      SELECT
        id, name, "alsoKnownAs", type, country, state, city, address,
        latitude, longitude, "holesCount", par, "yearEstablished", architect,
        "courseRating", "slopeRating", phone, email, website, "bookingUrl",
        amenities, "coverImage", status, "isFeatured"
      FROM "Course"
      ORDER BY LOWER(name) ASC
    `);

    const { rows: holes } = await client.query(`
      SELECT "courseId", number, par, index, distance
      FROM "Hole"
      ORDER BY "courseId" ASC, number ASC
    `);

    const { rows: teeBoxes } = await client.query(`
      SELECT "courseId", name, color, gender, division, yardage, rating, slope
      FROM "TeeBox"
      ORDER BY "courseId" ASC, yardage DESC
    `);

    const holesByCourse = new Map();
    for (const h of holes) {
      if (!holesByCourse.has(h.courseId)) holesByCourse.set(h.courseId, []);
      holesByCourse.get(h.courseId).push({
        number: h.number,
        par: h.par,
        index: h.index,
        distance: h.distance,
      });
    }

    const teesByCourse = new Map();
    for (const t of teeBoxes) {
      if (!teesByCourse.has(t.courseId)) teesByCourse.set(t.courseId, []);
      teesByCourse.get(t.courseId).push({
        name: t.name,
        color: t.color,
        gender: t.gender,
        division: t.division,
        yardage: t.yardage,
        rating: t.rating,
        slope: t.slope,
      });
    }

    let extractedLogos = 0;
    const catalog = courses.map((c) => {
      let coverImage = c.coverImage || null;
      if (coverImage && coverImage.startsWith('data:image/')) {
        coverImage = extractDataUriLogo(coverImage, c.name, clubsDir);
        extractedLogos++;
      }
      return {
        name: c.name,
        alsoKnownAs: c.alsoKnownAs,
        type: c.type,
        country: c.country,
        state: c.state,
        city: c.city,
        address: c.address,
        latitude: c.latitude,
        longitude: c.longitude,
        holesCount: c.holesCount,
        par: c.par,
        yearEstablished: c.yearEstablished,
        architect: c.architect,
        courseRating: c.courseRating,
        slopeRating: c.slopeRating,
        phone: c.phone,
        email: c.email,
        website: c.website,
        bookingUrl: c.bookingUrl,
        amenities: Array.isArray(c.amenities) ? c.amenities : [],
        coverImage,
        status: c.status || 'ACTIVE',
        isFeatured: Boolean(c.isFeatured),
        holes: holesByCourse.get(c.id) || [],
        teeBoxes: teesByCourse.get(c.id) || [],
      };
    });

    const outFile = path.join(dataDir, 'courses-catalog.json');
    fs.writeFileSync(outFile, JSON.stringify(catalog, null, 2), 'utf8');
    console.log(
      `[export-courses] Exported ${catalog.length} courses (${holes.length} holes, ${teeBoxes.length} tee boxes, ${extractedLogos} logos saved to public/images/clubs/) -> ${path.relative(repoRoot, outFile)}`,
    );
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('[export-courses] Failed:', err);
  process.exit(1);
});

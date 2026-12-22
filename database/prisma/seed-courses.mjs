import crypto from 'crypto';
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

async function main() {
  if (process.env.AUTO_SYNC_COURSES === 'false') {
    console.log('[seed-courses] AUTO_SYNC_COURSES=false, skipping course catalog sync.');
    return;
  }

  const catalogPath = path.join(__dirname, 'data/courses-catalog.json');
  if (!fs.existsSync(catalogPath)) {
    console.log(`[seed-courses] Catalog file not found at ${catalogPath}, skipping.`);
    return;
  }

  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  if (!Array.isArray(catalog) || catalog.length === 0) {
    console.log('[seed-courses] Catalog is empty, skipping.');
    return;
  }

  const connectionString = loadDatabaseUrl();
  const client = new pg.Client({ connectionString });
  await client.connect();

  let insertedCourses = 0;
  let backfilledCourses = 0;
  let skippedCourses = 0;

  try {
    const { rows: existingRows } = await client.query(`
      SELECT
        c.id,
        LOWER(TRIM(c.name)) AS name_key,
        c."coverImage",
        (SELECT COUNT(*)::int FROM "Hole" h WHERE h."courseId" = c.id) AS holes_cnt,
        (SELECT COUNT(*)::int FROM "TeeBox" t WHERE t."courseId" = c.id) AS tees_cnt
      FROM "Course" c
    `);

    const existingMap = new Map();
    for (const r of existingRows) {
      existingMap.set(r.name_key, r);
    }

    for (const course of catalog) {
      const key = String(course.name || '').trim().toLowerCase();
      if (!key) continue;

      const existing = existingMap.get(key);
      if (!existing) {
        const courseId = crypto.randomUUID();
        const now = new Date();
        await client.query('BEGIN');
        try {
          await client.query(
            `INSERT INTO "Course" (
              id, name, "alsoKnownAs", type, country, state, city, address,
              latitude, longitude, "holesCount", par, "yearEstablished", architect,
              "courseRating", "slopeRating", phone, email, website, "bookingUrl",
              amenities, "coverImage", "galleryImages", status, "isFeatured",
              "createdAt", "updatedAt"
            ) VALUES (
              $1, $2, $3, $4, $5, $6, $7, $8,
              $9, $10, $11, $12, $13, $14,
              $15, $16, $17, $18, $19, $20,
              $21, $22, $23, $24::"CourseStatus", $25,
              $26, $27
            )`,
            [
              courseId,
              course.name,
              course.alsoKnownAs ?? null,
              course.type || 'Parkland',
              course.country || 'NG',
              course.state ?? null,
              course.city ?? null,
              course.address ?? null,
              course.latitude ?? null,
              course.longitude ?? null,
              course.holesCount ?? 18,
              course.par ?? 72,
              course.yearEstablished ?? null,
              course.architect ?? null,
              course.courseRating ?? null,
              course.slopeRating ?? null,
              course.phone ?? null,
              course.email ?? null,
              course.website ?? null,
              course.bookingUrl ?? null,
              Array.isArray(course.amenities) ? course.amenities : [],
              course.coverImage ?? null,
              [],
              course.status || 'ACTIVE',
              Boolean(course.isFeatured),
              now,
              now,
            ],
          );

          if (Array.isArray(course.holes)) {
            for (const h of course.holes) {
              await client.query(
                `INSERT INTO "Hole" (id, number, par, index, distance, "courseId", "createdAt", "updatedAt")
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                [
                  crypto.randomUUID(),
                  h.number,
                  h.par,
                  h.index ?? null,
                  h.distance ?? null,
                  courseId,
                  now,
                  now,
                ],
              );
            }
          }

          if (Array.isArray(course.teeBoxes)) {
            for (const t of course.teeBoxes) {
              await client.query(
                `INSERT INTO "TeeBox" (id, name, color, gender, division, yardage, rating, slope, "courseId")
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
                [
                  crypto.randomUUID(),
                  t.name,
                  t.color,
                  t.gender || 'Mixed',
                  t.division || 'AMATEUR',
                  t.yardage,
                  t.rating ?? null,
                  t.slope ?? null,
                  courseId,
                ],
              );
            }
          }

          await client.query('COMMIT');
          insertedCourses++;
        } catch (err) {
          await client.query('ROLLBACK');
          throw err;
        }
      } else {
        // Never overwrite live production edits — only backfill missing logo / empty holes / empty teeBoxes
        let touched = false;
        const now = new Date();
        if (!existing.coverImage && course.coverImage) {
          await client.query(
            `UPDATE "Course" SET "coverImage" = $1, "updatedAt" = $2 WHERE id = $3`,
            [course.coverImage, now, existing.id],
          );
          touched = true;
        }
        if (existing.holes_cnt === 0 && Array.isArray(course.holes) && course.holes.length > 0) {
          for (const h of course.holes) {
            await client.query(
              `INSERT INTO "Hole" (id, number, par, index, distance, "courseId", "createdAt", "updatedAt")
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
              [
                crypto.randomUUID(),
                h.number,
                h.par,
                h.index ?? null,
                h.distance ?? null,
                existing.id,
                now,
                now,
              ],
            );
          }
          touched = true;
        }
        if (existing.tees_cnt === 0 && Array.isArray(course.teeBoxes) && course.teeBoxes.length > 0) {
          for (const t of course.teeBoxes) {
            await client.query(
              `INSERT INTO "TeeBox" (id, name, color, gender, division, yardage, rating, slope, "courseId")
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
              [
                crypto.randomUUID(),
                t.name,
                t.color,
                t.gender || 'Mixed',
                t.division || 'AMATEUR',
                t.yardage,
                t.rating ?? null,
                t.slope ?? null,
                existing.id,
              ],
            );
          }
          touched = true;
        }
        if (touched) backfilledCourses++;
        else skippedCourses++;
      }
    }

    console.log(
      `[seed-courses] Sync complete: inserted=${insertedCourses}, backfilled=${backfilledCourses}, skipped=${skippedCourses} (catalog total=${catalog.length})`,
    );
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('[seed-courses] Failed:', err);
  process.exit(1);
});

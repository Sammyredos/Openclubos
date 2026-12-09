import path from 'path';
import { createRequire } from 'module';

const requireBackend = createRequire(path.resolve(process.cwd(), 'apps/backend/package.json'));
requireBackend('dotenv').config({ path: ['.env', 'database/.env', 'apps/backend/.env'] });

const { PrismaClient } = requireBackend('@prisma/client');
const { PrismaPg } = requireBackend('@prisma/adapter-pg');

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const STATEMENTS = [
  `CREATE EXTENSION IF NOT EXISTS pg_trgm;`,

  // User (Players, Organizers, Find Friends)
  `CREATE INDEX IF NOT EXISTS "idx_user_firstname_trgm" ON "User" USING gin ("firstName" gin_trgm_ops);`,
  `CREATE INDEX IF NOT EXISTS "idx_user_lastname_trgm"  ON "User" USING gin ("lastName" gin_trgm_ops);`,
  `CREATE INDEX IF NOT EXISTS "idx_user_email_trgm"     ON "User" USING gin ("email" gin_trgm_ops);`,
  `CREATE INDEX IF NOT EXISTS "idx_user_phone_trgm"     ON "User" USING gin ("phone" gin_trgm_ops);`,

  // Course (Golf Courses catalog & search)
  `CREATE INDEX IF NOT EXISTS "idx_course_name_trgm"        ON "Course" USING gin ("name" gin_trgm_ops);`,
  `CREATE INDEX IF NOT EXISTS "idx_course_alsoknownas_trgm" ON "Course" USING gin ("alsoKnownAs" gin_trgm_ops);`,
  `CREATE INDEX IF NOT EXISTS "idx_course_city_trgm"        ON "Course" USING gin ("city" gin_trgm_ops);`,
  `CREATE INDEX IF NOT EXISTS "idx_course_state_trgm"       ON "Course" USING gin ("state" gin_trgm_ops);`,

  // Tournament (Discover & Admin Tournaments)
  `CREATE INDEX IF NOT EXISTS "idx_tournament_name_trgm"     ON "Tournament" USING gin ("name" gin_trgm_ops);`,
  `CREATE INDEX IF NOT EXISTS "idx_tournament_venue_trgm"    ON "Tournament" USING gin ("venue" gin_trgm_ops);`,
  `CREATE INDEX IF NOT EXISTS "idx_tournament_location_trgm" ON "Tournament" USING gin ("location" gin_trgm_ops);`,

  // Club (Organizers & Clubs directory)
  `CREATE INDEX IF NOT EXISTS "idx_club_name_trgm"  ON "Club" USING gin ("name" gin_trgm_ops);`,
  `CREATE INDEX IF NOT EXISTS "idx_club_city_trgm"  ON "Club" USING gin ("city" gin_trgm_ops);`,
  `CREATE INDEX IF NOT EXISTS "idx_club_state_trgm" ON "Club" USING gin ("state" gin_trgm_ops);`,
];

async function main() {
  console.log('Applying PostgreSQL pg_trgm extension and GIN trigram indexes...');
  for (const sql of STATEMENTS) {
    await prisma.$executeRawUnsafe(sql);
  }

  const ext = await prisma.$queryRawUnsafe(
    `SELECT extname, extversion FROM pg_extension WHERE extname = 'pg_trgm';`
  );
  const indexes = await prisma.$queryRawUnsafe(
    `SELECT tablename, indexname FROM pg_indexes WHERE indexname LIKE '%_trgm' ORDER BY tablename, indexname;`
  );

  console.log('Extension enabled:', ext);
  console.log(`Active GIN trigram indexes (${indexes.length}):`);
  for (const idx of indexes) {
    console.log(`  - ${idx.tablename}: ${idx.indexname}`);
  }

  // Quick live similarity test against real courses (typo tolerance check)
  const typoTest = await prisma.$queryRawUnsafe(
    `SELECT name, ROUND(word_similarity('lakow', name)::numeric, 2) AS sim
     FROM "Course"
     WHERE word_similarity('lakow', name) > 0.3
     ORDER BY sim DESC
     LIMIT 3;`
  );
  console.log('Live typo-tolerance test ("lakow"):', typoTest);

  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});

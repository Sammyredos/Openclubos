import path from 'path';
import { createRequire } from 'module';

const requireBackend = createRequire(path.resolve(process.cwd(), 'apps/backend/package.json'));
requireBackend('dotenv').config({ path: ['.env', 'database/.env', 'apps/backend/.env'] });

const { PrismaClient } = requireBackend('@prisma/client');
const { PrismaPg } = requireBackend('@prisma/adapter-pg');
const sharp = createRequire(path.resolve(process.cwd(), 'package.json'))('sharp');

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function compressDataUri(raw, { width, height, quality, maxBytes, fit }) {
  if (!raw || typeof raw !== 'string' || !raw.startsWith('data:image/')) return null;
  if (/^data:image\/svg\+xml/i.test(raw)) return null; // Keep vector SVGs untouched
  const match = raw.match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i);
  if (!match) return null;

  const inputBuf = Buffer.from(match[2], 'base64');
  let outBuf = await sharp(inputBuf)
    .rotate()
    .resize(width, height, { fit, withoutEnlargement: true })
    .webp({ quality, effort: 6 })
    .toBuffer();

  if (outBuf.length > maxBytes) {
    outBuf = await sharp(inputBuf)
      .rotate()
      .resize(Math.round(width * 0.8), Math.round(height * 0.8), {
        fit,
        withoutEnlargement: true,
      })
      .webp({ quality: Math.max(45, quality - 20), effort: 6 })
      .toBuffer();
  }

  const nextUri = `data:image/webp;base64,${outBuf.toString('base64')}`;
  return nextUri.length < raw.length ? nextUri : null;
}

async function run() {
  // 1. Optimize Course coverImage logos
  const courses = await prisma.course.findMany({
    where: { coverImage: { startsWith: 'data:image/' } },
    select: { id: true, name: true, coverImage: true },
  });

  let beforeCourseBytes = 0;
  let afterCourseBytes = 0;
  let updatedCourses = 0;

  for (const c of courses) {
    const oldBytes = Buffer.byteLength(c.coverImage || '', 'utf8');
    beforeCourseBytes += oldBytes;
    try {
      const optimized = await compressDataUri(c.coverImage, {
        width: 128,
        height: 128,
        quality: 68,
        maxBytes: 6 * 1024,
        fit: 'inside',
      });
      if (optimized) {
        await prisma.course.update({ where: { id: c.id }, data: { coverImage: optimized } });
        afterCourseBytes += Buffer.byteLength(optimized, 'utf8');
        updatedCourses++;
      } else {
        afterCourseBytes += oldBytes;
      }
    } catch (err) {
      afterCourseBytes += oldBytes;
      console.warn(`  [SKIP] ${c.name}: ${err.message}`);
    }
  }

  // 2. Optimize User profilePhoto avatars
  const users = await prisma.user.findMany({
    where: { profilePhoto: { startsWith: 'data:image/' } },
    select: { id: true, profilePhoto: true },
  });

  let beforeUserBytes = 0;
  let afterUserBytes = 0;
  let updatedUsers = 0;

  for (const u of users) {
    const oldBytes = Buffer.byteLength(u.profilePhoto || '', 'utf8');
    beforeUserBytes += oldBytes;
    try {
      const optimized = await compressDataUri(u.profilePhoto, {
        width: 180,
        height: 180,
        quality: 70,
        maxBytes: 10 * 1024,
        fit: 'cover',
      });
      if (optimized) {
        await prisma.user.update({ where: { id: u.id }, data: { profilePhoto: optimized } });
        afterUserBytes += Buffer.byteLength(optimized, 'utf8');
        updatedUsers++;
      } else {
        afterUserBytes += oldBytes;
      }
    } catch {
      afterUserBytes += oldBytes;
    }
  }

  // 3. Optimize Tournament banners
  const tournaments = await prisma.tournament.findMany({
    where: { bannerUrl: { startsWith: 'data:image/' } },
    select: { id: true, bannerUrl: true },
  });

  let beforeBannerBytes = 0;
  let afterBannerBytes = 0;
  let updatedBanners = 0;

  for (const t of tournaments) {
    const oldBytes = Buffer.byteLength(t.bannerUrl || '', 'utf8');
    beforeBannerBytes += oldBytes;
    try {
      const optimized = await compressDataUri(t.bannerUrl, {
        width: 900,
        height: 480,
        quality: 74,
        maxBytes: 38 * 1024,
        fit: 'inside',
      });
      if (optimized) {
        await prisma.tournament.update({ where: { id: t.id }, data: { bannerUrl: optimized } });
        afterBannerBytes += Buffer.byteLength(optimized, 'utf8');
        updatedBanners++;
      } else {
        afterBannerBytes += oldBytes;
      }
    } catch {
      afterBannerBytes += oldBytes;
    }
  }

  // 4. Optimize Club logos
  const clubs = await prisma.club.findMany({
    where: { logo: { startsWith: 'data:image/' } },
    select: { id: true, logo: true },
  });

  let beforeClubBytes = 0;
  let afterClubBytes = 0;
  let updatedClubs = 0;

  for (const club of clubs) {
    const oldBytes = Buffer.byteLength(club.logo || '', 'utf8');
    beforeClubBytes += oldBytes;
    try {
      const optimized = await compressDataUri(club.logo, {
        width: 128,
        height: 128,
        quality: 68,
        maxBytes: 6 * 1024,
        fit: 'inside',
      });
      if (optimized) {
        await prisma.club.update({ where: { id: club.id }, data: { logo: optimized } });
        afterClubBytes += Buffer.byteLength(optimized, 'utf8');
        updatedClubs++;
      } else {
        afterClubBytes += oldBytes;
      }
    } catch {
      afterClubBytes += oldBytes;
    }
  }

  console.log('\n=== DB IMAGE OPTIMIZATION SUMMARY ===');
  console.log(
    `Courses (${updatedCourses}/${courses.length} compressed): ${(beforeCourseBytes / 1024 / 1024).toFixed(2)} MB -> ${(afterCourseBytes / 1024).toFixed(1)} KB (avg ${(afterCourseBytes / Math.max(1, courses.length) / 1024).toFixed(2)} KB)`,
  );
  console.log(
    `Club Logos (${updatedClubs}/${clubs.length} compressed): ${(beforeClubBytes / 1024).toFixed(1)} KB -> ${(afterClubBytes / 1024).toFixed(1)} KB`,
  );
  console.log(
    `User Avatars (${updatedUsers}/${users.length} compressed): ${(beforeUserBytes / 1024).toFixed(1)} KB -> ${(afterUserBytes / 1024).toFixed(1)} KB`,
  );
  console.log(
    `Tournament Banners (${updatedBanners}/${tournaments.length} compressed): ${(beforeBannerBytes / 1024).toFixed(1)} KB -> ${(afterBannerBytes / 1024).toFixed(1)} KB`,
  );

  await prisma.$disconnect();
}

run().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});

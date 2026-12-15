import path from 'path';
import crypto from 'crypto';
import { createRequire } from 'module';

const requireBackend = createRequire(path.resolve(process.cwd(), 'apps/backend/package.json'));
requireBackend('dotenv').config({ path: ['.env', 'database/.env', 'apps/backend/.env'] });

const { PrismaClient } = requireBackend('@prisma/client');
const { PrismaPg } = requireBackend('@prisma/adapter-pg');
const { S3Client, PutObjectCommand } = requireBackend('@aws-sdk/client-s3');
const sharp = createRequire(path.resolve(process.cwd(), 'package.json'))('sharp');

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

function isPlaceholder(v) {
  const s = String(v || '').trim();
  if (!s) return true;
  const lower = s.toLowerCase();
  return lower.includes('<accountid>') || lower.startsWith('your-') || lower === 'changeme';
}

function buildS3Config() {
  const cdnBase = (process.env.CDN_BASE_URL || '').trim();
  const hzEndpoint = (process.env.HETZNER_S3_ENDPOINT || '').trim();
  const hzKey = (process.env.HETZNER_S3_ACCESS_KEY || '').trim();
  const hzSecret = (process.env.HETZNER_S3_SECRET_KEY || '').trim();
  const hzBucket = (process.env.HETZNER_S3_BUCKET || 'openclub-assets').trim();
  const hzRegion = (process.env.HETZNER_S3_REGION || 'fsn1').trim();

  const r2Endpoint = (process.env.R2_ENDPOINT || '').trim();
  const r2Key = (process.env.R2_ACCESS_KEY || '').trim();
  const r2Secret = (process.env.R2_SECRET_KEY || '').trim();
  const r2Bucket = (process.env.R2_BUCKET || 'openclub-assets').trim();

  const awsBucket = (process.env.AWS_S3_BUCKET || '').trim();
  const awsKey = (process.env.AWS_ACCESS_KEY || '').trim();
  const awsSecret = (process.env.AWS_SECRET_KEY || '').trim();
  const awsRegion = (process.env.AWS_REGION || 'eu-central-1').trim();

  if (!isPlaceholder(hzEndpoint) && !isPlaceholder(hzKey) && !isPlaceholder(hzSecret)) {
    return {
      provider: 'HETZNER_S3',
      bucket: hzBucket,
      endpoint: hzEndpoint.replace(/\/$/, ''),
      cdnBase: !isPlaceholder(cdnBase) ? cdnBase.replace(/\/$/, '') : null,
      client: new S3Client({
        region: hzRegion,
        endpoint: hzEndpoint.replace(/\/$/, ''),
        forcePathStyle: true,
        credentials: { accessKeyId: hzKey, secretAccessKey: hzSecret },
      }),
    };
  }
  if (!isPlaceholder(r2Endpoint) && !isPlaceholder(r2Key) && !isPlaceholder(r2Secret)) {
    return {
      provider: 'CLOUDFLARE_R2',
      bucket: r2Bucket,
      endpoint: r2Endpoint.replace(/\/$/, ''),
      cdnBase: !isPlaceholder(cdnBase) ? cdnBase.replace(/\/$/, '') : null,
      client: new S3Client({
        region: 'auto',
        endpoint: r2Endpoint.replace(/\/$/, ''),
        credentials: { accessKeyId: r2Key, secretAccessKey: r2Secret },
      }),
    };
  }
  if (!isPlaceholder(awsBucket) && !isPlaceholder(awsKey) && !isPlaceholder(awsSecret)) {
    return {
      provider: 'AWS_S3',
      bucket: awsBucket,
      endpoint: `https://${awsBucket}.s3.${awsRegion}.amazonaws.com`,
      cdnBase: !isPlaceholder(cdnBase) ? cdnBase.replace(/\/$/, '') : null,
      client: new S3Client({
        region: awsRegion,
        credentials: { accessKeyId: awsKey, secretAccessKey: awsSecret },
      }),
    };
  }
  return null;
}

const s3 = buildS3Config();
if (!s3) {
  console.error('❌ External Object Storage (HETZNER_S3_*, R2_*, or AWS_*) is not configured in .env.');
  process.exit(1);
}

console.log(`Using External Object Storage: ${s3.provider} (bucket=${s3.bucket})`);

async function uploadDataUri(dataUri, folder, stem) {
  if (!dataUri || typeof dataUri !== 'string') return null;
  if (dataUri.startsWith('http://') || dataUri.startsWith('https://')) return null;

  const uniqueId = crypto.randomBytes(12).toString('hex');
  if (dataUri.startsWith('data:image/')) {
    const b64 = dataUri.slice(dataUri.indexOf(',') + 1);
    const rawBuf = Buffer.from(b64, 'base64');
    const webpBuf = await sharp(rawBuf).rotate().webp({ quality: 82 }).toBuffer();
    const key = `uploads/${folder}/${uniqueId}-${stem}.webp`;
    await s3.client.send(
      new PutObjectCommand({
        Bucket: s3.bucket,
        Key: key,
        Body: webpBuf,
        ContentType: 'image/webp',
        ContentDisposition: 'inline',
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
    return s3.cdnBase ? `${s3.cdnBase}/${key}` : `${s3.endpoint}/${s3.bucket}/${key}`;
  }

  if (dataUri.startsWith('data:application/pdf;base64,')) {
    const buf = Buffer.from(dataUri.slice('data:application/pdf;base64,'.length), 'base64');
    const key = `uploads/${folder}/${uniqueId}-${stem}.pdf`;
    await s3.client.send(
      new PutObjectCommand({
        Bucket: s3.bucket,
        Key: key,
        Body: buf,
        ContentType: 'application/pdf',
        ContentDisposition: 'inline',
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
    return s3.cdnBase ? `${s3.cdnBase}/${key}` : `${s3.endpoint}/${s3.bucket}/${key}`;
  }
  return null;
}

let migrated = 0;

// 1. Golfers' profile photos
const users = await prisma.user.findMany({
  where: { profilePhoto: { startsWith: 'data:' } },
  select: { id: true, profilePhoto: true },
});
for (const u of users) {
  const url = await uploadDataUri(u.profilePhoto, 'avatars', `user_${u.id}`);
  if (url) {
    await prisma.user.update({ where: { id: u.id }, data: { profilePhoto: url } });
    migrated++;
  }
}

// 2. Club logos & CAC certificates
const clubs = await prisma.club.findMany({
  where: {
    OR: [
      { logo: { startsWith: 'data:' } },
      { cacCertificateUrl: { startsWith: 'data:' } },
    ],
  },
  select: { id: true, logo: true, cacCertificateUrl: true },
});
for (const c of clubs) {
  const patch = {};
  if (c.logo?.startsWith('data:')) {
    const url = await uploadDataUri(c.logo, 'logos', `club_${c.id}`);
    if (url) patch.logo = url;
  }
  if (c.cacCertificateUrl?.startsWith('data:')) {
    const url = await uploadDataUri(c.cacCertificateUrl, 'documents', `cac_${c.id}`);
    if (url) patch.cacCertificateUrl = url;
  }
  if (Object.keys(patch).length > 0) {
    await prisma.club.update({ where: { id: c.id }, data: patch });
    migrated += Object.keys(patch).length;
  }
}

// 3. Tournament banners
const tournaments = await prisma.tournament.findMany({
  where: { bannerUrl: { startsWith: 'data:' } },
  select: { id: true, bannerUrl: true },
});
for (const t of tournaments) {
  const url = await uploadDataUri(t.bannerUrl, 'banners', `tour_${t.id}`);
  if (url) {
    await prisma.tournament.update({ where: { id: t.id }, data: { bannerUrl: url } });
    migrated++;
  }
}

// 4. Pro Coaching Documents (ID + Golf Certificates)
const apps = await prisma.proCoachingApplication.findMany({
  where: {
    OR: [
      { idDocumentUrl: { startsWith: 'data:' } },
      { proCertificateUrl: { startsWith: 'data:' } },
    ],
  },
  select: { id: true, idDocumentUrl: true, proCertificateUrl: true },
});
for (const a of apps) {
  const patch = {};
  if (a.idDocumentUrl?.startsWith('data:')) {
    const url = await uploadDataUri(a.idDocumentUrl, 'documents', `pro_id_${a.id}`);
    if (url) patch.idDocumentUrl = url;
  }
  if (a.proCertificateUrl?.startsWith('data:')) {
    const url = await uploadDataUri(a.proCertificateUrl, 'documents', `pro_cert_${a.id}`);
    if (url) patch.proCertificateUrl = url;
  }
  if (Object.keys(patch).length > 0) {
    await prisma.proCoachingApplication.update({ where: { id: a.id }, data: patch });
    migrated += Object.keys(patch).length;
  }
}

// 5. Chat message images
const msgs = await prisma.directMessage.findMany({
  where: { imageUrl: { startsWith: 'data:' } },
  select: { id: true, imageUrl: true },
});
for (const m of msgs) {
  const url = await uploadDataUri(m.imageUrl, 'chat', `msg_${m.id}`);
  if (url) {
    await prisma.directMessage.update({ where: { id: m.id }, data: { imageUrl: url } });
    migrated++;
  }
}

console.log(`✅ Migrated ${migrated} legacy base64 asset(s) from PostgreSQL to ${s3.provider}.`);
await prisma.$disconnect();

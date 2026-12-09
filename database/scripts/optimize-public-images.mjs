import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const sharp = createRequire(path.resolve(process.cwd(), 'package.json'))('sharp');
const PUBLIC_DIR = path.resolve(process.cwd(), 'apps/web-admin/public');

const AVATAR_HINT = /avatar|chen|portrait|headshot|player_photo|user_/i;
const ICON_SKIP = /favicon|icon\.png|apple-touch-icon|logo/i;

function walkImages(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkImages(full, out);
    } else if (/\.(jpe?g|png|webp)$/i.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

async function run() {
  const files = walkImages(PUBLIC_DIR);
  let totalBefore = 0;
  let totalAfter = 0;
  let optimizedCount = 0;

  for (const filePath of files) {
    const name = path.basename(filePath);
    const stat = fs.statSync(filePath);
    const before = stat.size;
    totalBefore += before;

    // Skip tiny icons/favicons (< 12 KB)
    if (before < 12 * 1024 || ICON_SKIP.test(name)) {
      totalAfter += before;
      continue;
    }

    const ext = path.extname(name).toLowerCase();
    const isAvatar = AVATAR_HINT.test(name);
    const width = isAvatar ? 180 : 800;
    const height = isAvatar ? 180 : 450;
    const fit = isAvatar ? 'cover' : 'inside';

    try {
      const inputBuf = fs.readFileSync(filePath);
      let pipeline = sharp(inputBuf)
        .rotate()
        .resize(width, height, { fit, withoutEnlargement: true });

      if (ext === '.jpg' || ext === '.jpeg') {
        pipeline = pipeline.jpeg({ quality: 72, mozjpeg: true, progressive: true });
      } else if (ext === '.png') {
        pipeline = pipeline.png({ compressionLevel: 9, palette: true, quality: 78 });
      } else if (ext === '.webp') {
        pipeline = pipeline.webp({ quality: 74, effort: 5 });
      }

      const outBuf = await pipeline.toBuffer();
      if (outBuf.length < before) {
        fs.writeFileSync(filePath, outBuf);
        totalAfter += outBuf.length;
        optimizedCount++;
      } else {
        totalAfter += before;
      }
    } catch (err) {
      totalAfter += before;
      console.warn(`  [SKIP] ${name}: ${err.message}`);
    }
  }

  console.log('\n=== PUBLIC STATIC IMAGES OPTIMIZATION ===');
  console.log(
    `Optimized ${optimizedCount}/${files.length} images: ${(totalBefore / 1024 / 1024).toFixed(2)} MB -> ${(totalAfter / 1024 / 1024).toFixed(2)} MB (saved ${((totalBefore - totalAfter) / 1024 / 1024).toFixed(2)} MB, ${Math.round(((totalBefore - totalAfter) / Math.max(1, totalBefore)) * 100)}% reduction)`
  );
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});

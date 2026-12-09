export type ImageOptimizePreset = 'logo' | 'avatar' | 'banner';

const PRESET_CONFIG: Record<
  ImageOptimizePreset,
  { width: number; height: number; quality: number; maxBytes: number; fit: 'inside' | 'cover' }
> = {
  logo: { width: 144, height: 144, quality: 72, maxBytes: 8 * 1024, fit: 'inside' },
  avatar: { width: 180, height: 180, quality: 72, maxBytes: 10 * 1024, fit: 'cover' },
  banner: { width: 900, height: 480, quality: 74, maxBytes: 40 * 1024, fit: 'inside' },
};

let sharpLoader: any = null;
function getSharp() {
  if (sharpLoader !== null) return sharpLoader;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    sharpLoader = require('sharp');
  } catch {
    sharpLoader = false;
  }
  return sharpLoader;
}

/**
 * Compresses base64 data:image/* URIs to crisp, lightweight WebP before saving to PostgreSQL.
 * Preserves clean SVGs and external URLs untouched. Gracefully returns original on any error.
 */
export async function optimizeImageDataUri(
  raw: string | null | undefined,
  preset: ImageOptimizePreset = 'logo',
): Promise<string | null | undefined> {
  if (!raw || typeof raw !== 'string') return raw;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('data:image/')) return trimmed;

  // Keep vector SVGs as-is (already tiny & crisp at any resolution)
  if (/^data:image\/svg\+xml/i.test(trimmed)) return trimmed;

  const match = trimmed.match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i);
  if (!match) return trimmed;

  const sharp = getSharp();
  if (!sharp) return trimmed;

  const cfg = PRESET_CONFIG[preset];
  try {
    const inputBuf = Buffer.from(match[2], 'base64');
    if (inputBuf.length <= 2048) return trimmed;

    let outputBuf: Buffer = await sharp(inputBuf)
      .rotate()
      .resize(cfg.width, cfg.height, { fit: cfg.fit, withoutEnlargement: true })
      .webp({ quality: cfg.quality, effort: 5 })
      .toBuffer();

    // Second pass if still above target byte budget
    if (outputBuf.length > cfg.maxBytes) {
      outputBuf = await sharp(inputBuf)
        .rotate()
        .resize(Math.round(cfg.width * 0.8), Math.round(cfg.height * 0.8), {
          fit: cfg.fit,
          withoutEnlargement: true,
        })
        .webp({ quality: Math.max(48, cfg.quality - 18), effort: 6 })
        .toBuffer();
    }

    const optimized = `data:image/webp;base64,${outputBuf.toString('base64')}`;
    return optimized.length < trimmed.length ? optimized : trimmed;
  } catch {
    return trimmed;
  }
}

import { BadRequestException, Injectable } from '@nestjs/common';
import sharp from 'sharp';

export type SafeImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

export interface SanitizedImageResult {
  buffer: Buffer;
  mimeType: SafeImageMime;
  ext: '.jpg' | '.png' | '.webp';
  width: number;
  height: number;
  dataUrl: string;
}

export interface SanitizeImageOptions {
  maxBytes?: number;
  maxDimension?: number;
  maxInputPixels?: number;
  quality?: number;
}

const DEFAULT_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const DEFAULT_MAX_DIMENSION = 2048;
const DEFAULT_MAX_INPUT_PIXELS = 25_000_000; // 25 megapixels (blocks decompression bombs)
const DEFAULT_QUALITY = 85;

const ALLOWED_DATA_URL_PREFIX =
  /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\r\n]+)$/i;

const SAFE_URL_PROTOCOLS = new Set(['http:', 'https:']);

@Injectable()
export class ImageSecurityService {
  /**
   * Inspects the actual leading binary signature ("magic bytes") of a buffer.
   * Never trusts filename extensions or HTTP Content-Type headers.
   */
  detectMimeFromMagicBytes(buffer: Buffer): SafeImageMime | null {
    if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
      return null;
    }

    // JPEG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return 'image/jpeg';
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    ) {
      return 'image/png';
    }

    // WebP: RIFF....WEBP
    if (
      buffer[0] === 0x52 &&
      buffer[1] === 0x49 &&
      buffer[2] === 0x46 &&
      buffer[3] === 0x46 &&
      buffer[8] === 0x57 &&
      buffer[9] === 0x45 &&
      buffer[10] === 0x42 &&
      buffer[11] === 0x50
    ) {
      return 'image/webp';
    }

    return null;
  }

  /**
   * Gold-standard image validation & sanitization:
   * 1. Enforces raw byte-size limit before decoding.
   * 2. Verifies real binary magic bytes (blocks renamed .exe, .apk, .sh, .html, .svg, .pdf, etc.).
   * 3. Decodes actual raster pixels with sharp (failOn: 'error' + decompression bomb guard).
   * 4. Re-encodes pixels into a brand-new clean image buffer, stripping all EXIF/XMP/IPTC
   *    metadata and any trailing polyglot payloads appended after EOF.
   */
  async sanitizeImageBuffer(
    rawBuffer: Buffer,
    options: SanitizeImageOptions = {},
  ): Promise<SanitizedImageResult> {
    const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
    const maxDimension = options.maxDimension ?? DEFAULT_MAX_DIMENSION;
    const maxInputPixels = options.maxInputPixels ?? DEFAULT_MAX_INPUT_PIXELS;
    const quality = options.quality ?? DEFAULT_QUALITY;

    if (!Buffer.isBuffer(rawBuffer) || rawBuffer.length === 0) {
      throw new BadRequestException('Image file is empty or invalid.');
    }

    if (rawBuffer.length > maxBytes) {
      const maxMb = (maxBytes / (1024 * 1024)).toFixed(1);
      throw new BadRequestException(
        `Image exceeds maximum allowed size of ${maxMb} MB.`,
      );
    }

    const detectedMime = this.detectMimeFromMagicBytes(rawBuffer);
    if (!detectedMime) {
      throw new BadRequestException(
        'Invalid or unsupported image file. Only genuine JPEG, PNG, and WebP images are permitted.',
      );
    }

    try {
      const pipeline = sharp(rawBuffer, {
        failOn: 'error',
        limitInputPixels: maxInputPixels,
        animated: false,
      });

      const meta = await pipeline.metadata();
      const allowedSharpFormats = new Set(['jpeg', 'png', 'webp']);
      if (
        !meta.format ||
        !allowedSharpFormats.has(meta.format) ||
        !meta.width ||
        !meta.height
      ) {
        throw new BadRequestException(
          'Uploaded file is not a valid raster image.',
        );
      }

      // Auto-orient based on EXIF then drop all metadata (sharp strips metadata by default).
      const resized = pipeline.rotate().resize({
        width: maxDimension,
        height: maxDimension,
        fit: 'inside',
        withoutEnlargement: true,
      });

      let outputBuffer: Buffer;
      let outputInfo: sharp.OutputInfo;
      let finalMime: SafeImageMime;
      let finalExt: '.jpg' | '.png' | '.webp';

      if (detectedMime === 'image/png') {
        const res = await resized
          .png({ compressionLevel: 9, adaptiveFiltering: true })
          .toBuffer({ resolveWithObject: true });
        outputBuffer = res.data;
        outputInfo = res.info;
        finalMime = 'image/png';
        finalExt = '.png';
      } else if (detectedMime === 'image/webp') {
        const res = await resized
          .webp({ quality })
          .toBuffer({ resolveWithObject: true });
        outputBuffer = res.data;
        outputInfo = res.info;
        finalMime = 'image/webp';
        finalExt = '.webp';
      } else {
        const res = await resized
          .jpeg({ quality, mozjpeg: true })
          .toBuffer({ resolveWithObject: true });
        outputBuffer = res.data;
        outputInfo = res.info;
        finalMime = 'image/jpeg';
        finalExt = '.jpg';
      }

      return {
        buffer: outputBuffer,
        mimeType: finalMime,
        ext: finalExt,
        width: outputInfo.width,
        height: outputInfo.height,
        dataUrl: `data:${finalMime};base64,${outputBuffer.toString('base64')}`,
      };
    } catch (err) {
      if (err instanceof BadRequestException) {
        throw err;
      }
      throw new BadRequestException(
        'Uploaded file failed image verification. Only valid JPEG, PNG, and WebP images are allowed.',
      );
    }
  }

  /**
   * Validates and re-encodes a base64 data URL (e.g. "data:image/png;base64,...").
   * Rejects SVG, HTML, or any non-raster data URI.
   */
  async sanitizeDataUrl(
    value: string,
    options: SanitizeImageOptions = {},
  ): Promise<string> {
    const trimmed = value.trim();
    const match = ALLOWED_DATA_URL_PREFIX.exec(trimmed);
    if (!match) {
      throw new BadRequestException(
        'Invalid image data format. Only JPEG, PNG, and WebP images are permitted.',
      );
    }

    const base64Payload = match[2].replace(/\s+/g, '');
    const rawBuffer = Buffer.from(base64Payload, 'base64');
    const sanitized = await this.sanitizeImageBuffer(rawBuffer, options);
    return sanitized.dataUrl;
  }

  /**
   * Validates an image field that may be either:
   * - a base64 data URL (verified via magic bytes + sharp re-encode)
   * - a safe relative asset path (e.g. "/images/tournaments/course_banner_01.jpg")
   * - an http(s) URL (blocks javascript:, vbscript:, data:text/html, etc.)
   */
  async sanitizeImageField(
    value: string,
    options: SanitizeImageOptions = {},
  ): Promise<string> {
    const trimmed = value.trim();
    if (!trimmed) return '';

    if (/^data:/i.test(trimmed)) {
      return this.sanitizeDataUrl(trimmed, options);
    }

    // Allow clean app-relative image paths without traversal
    if (trimmed.startsWith('/')) {
      if (
        trimmed.startsWith('//') ||
        trimmed.includes('..') ||
        trimmed.includes('\0') ||
        /\.svg(\?|#|$)/i.test(trimmed)
      ) {
        throw new BadRequestException('Invalid image path.');
      }
      return trimmed;
    }

    // Validate external URL protocol (blocks javascript:, file:, vbscript:, etc.)
    try {
      const parsed = new URL(trimmed);
      if (!SAFE_URL_PROTOCOLS.has(parsed.protocol)) {
        throw new BadRequestException('Invalid image URL protocol.');
      }
      return trimmed;
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      throw new BadRequestException('Invalid image URL.');
    }
  }
}

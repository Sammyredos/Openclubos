export type AllowedImageMime = "image/jpeg" | "image/png" | "image/webp";

export interface ValidateImageOptions {
  maxBytes?: number;
  maxDimension?: number;
  targetKB?: number;
}

const DEFAULT_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const DEFAULT_MAX_DIMENSION = 1200;

/**
 * Reads the first 12 bytes of a File and verifies genuine JPEG/PNG/WebP magic bytes.
 * Blocks malware/executables/scripts/SVGs that were simply renamed to .png or .jpg.
 */
export async function detectImageMimeFromBytes(
  file: File,
): Promise<AllowedImageMime | null> {
  if (!file || file.size < 12) return null;
  const headerBuffer = await file.slice(0, 12).arrayBuffer();
  const bytes = new Uint8Array(headerBuffer);

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

/**
 * Client-side defense-in-depth image validator & sanitizer:
 * 1. Enforces max file size.
 * 2. Verifies real magic bytes (JPEG/PNG/WebP).
 * 3. Decodes pixels via HTMLImageElement and re-encodes through <canvas>, stripping
 *    EXIF metadata and trailing polyglot data before sending to the backend (where the
 *    server performs authoritative magic-byte + sharp re-encoding).
 */
export async function validateAndSanitizeImageFile(
  file: File,
  options: ValidateImageOptions = {},
): Promise<string> {
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const maxDimension = options.maxDimension ?? DEFAULT_MAX_DIMENSION;
  const targetKB = options.targetKB;

  if (file.size > maxBytes) {
    const maxMb = (maxBytes / (1024 * 1024)).toFixed(0);
    throw new Error(`Image size must be less than ${maxMb}MB.`);
  }

  const detectedMime = await detectImageMimeFromBytes(file);
  if (!detectedMime) {
    throw new Error(
      "Invalid image file. Only genuine JPEG, PNG, and WebP images are allowed.",
    );
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      if (!img.naturalWidth || !img.naturalHeight) {
        reject(new Error("Invalid or corrupted image file."));
        return;
      }

      let { width, height } = img;
      if (width > maxDimension || height > maxDimension) {
        const ratio = Math.min(maxDimension / width, maxDimension / height);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Failed to initialize image processor."));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);

      if (targetKB) {
        let lo = 0.1;
        let hi = 0.9;
        let best = "";
        const target = targetKB * 1024;
        for (let i = 0; i < 8; i++) {
          const mid = (lo + hi) / 2;
          const data = canvas.toDataURL("image/jpeg", mid);
          const bytes = Math.round((data.length * 3) / 4);
          if (bytes <= target) {
            best = data;
            lo = mid;
          } else {
            hi = mid;
          }
        }
        resolve(best || canvas.toDataURL("image/jpeg", 0.1));
        return;
      }

      const outMime = detectedMime === "image/png" ? "image/png" : "image/jpeg";
      resolve(canvas.toDataURL(outMime, 0.88));
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(
        new Error(
          "Invalid or corrupted image file. Only genuine JPEG, PNG, and WebP images are allowed.",
        ),
      );
    };

    img.src = objectUrl;
  });
}

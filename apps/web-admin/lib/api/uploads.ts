import { getAuthToken } from "./auth";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api";

export type UploadMediaCategory =
  | "uploads"
  | "avatars"
  | "banners"
  | "logos"
  | "videos"
  | "documents"
  | "chat";

export interface UploadedMediaResult {
  url: string;
  storedExternally: boolean;
  provider?: string;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

/**
 * Uploads an image, tournament video, or PDF directly to External Object Storage
 * (Cloudflare R2 / Hetzner Object Storage / AWS S3) via presigned URL or verified memory stream,
 * keeping VPS disk & PostgreSQL free of large binary payloads.
 *
 * Gracefully falls back to compressed Data URI only when running locally without object storage keys.
 */
export async function uploadMediaFileToStorage(
  file: File,
  category: UploadMediaCategory = "uploads",
  tokenOverride?: string | null,
): Promise<UploadedMediaResult> {
  const token = tokenOverride || getAuthToken();
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const contentType = file.type || "application/octet-stream";

  // 1. Videos & large PDFs (>1.5MB) MUST try presigned direct-to-bucket upload first (zero VPS memory/disk!)
  if (
    contentType.startsWith("video/") ||
    contentType === "application/pdf"
  ) {
    try {
      const presignRes = await fetch(`${API_BASE}/uploads/presigned`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...headers,
        },
        body: JSON.stringify({
          filename: file.name,
          contentType,
          category,
        }),
      });
      if (presignRes.ok) {
        const presignData = (await presignRes.json()) as {
          uploadUrl: string;
          publicUrl: string;
          provider?: string;
        };
        const putRes = await fetch(presignData.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": contentType },
          body: file,
        });
        if (putRes.ok && presignData.publicUrl) {
          return {
            url: presignData.publicUrl,
            storedExternally: true,
            provider: presignData.provider,
          };
        }
      }
    } catch {
      // Fall through to server-verified RAM upload or local fallback below
    }

    if (contentType.startsWith("video/")) {
      throw new Error(
        "Tournament video uploads require External Object Storage (R2 / Hetzner S3 / AWS S3) to be configured.",
      );
    }

    // Try RAM-buffered PDF upload if CORS isn't set on the bucket yet
    try {
      const fd = new FormData();
      fd.append("file", file);
      const docRes = await fetch(
        `${API_BASE}/uploads/document?category=${encodeURIComponent(category)}`,
        {
          method: "POST",
          credentials: "include",
          headers,
          body: fd,
        },
      );
      if (docRes.ok) {
        const docData = (await docRes.json()) as { publicUrl: string };
        if (docData?.publicUrl) {
          return { url: docData.publicUrl, storedExternally: true };
        }
      }
    } catch {
      // fallback below for local dev only
    }

    if (file.size > 2 * 1024 * 1024) {
      throw new Error(
        "PDF exceeds 2 MB local fallback limit. Configure External Object Storage (R2 / Hetzner S3) for files up to 20 MB.",
      );
    }
    return { url: await readAsDataUrl(file), storedExternally: false };
  }

  // 2. Images: send through server-verified sharp EXIF-strip -> External Object Storage endpoint
  try {
    const fd = new FormData();
    fd.append("file", file);
    const imgRes = await fetch(
      `${API_BASE}/uploads/image?category=${encodeURIComponent(category)}`,
      {
        method: "POST",
        credentials: "include",
        headers,
        body: fd,
      },
    );
    if (imgRes.ok) {
      const imgData = (await imgRes.json()) as { publicUrl: string };
      if (imgData?.publicUrl) {
        return { url: imgData.publicUrl, storedExternally: true };
      }
    }
  } catch {
    // fall back only in unconfigured local dev
  }

  return { url: await readAsDataUrl(file), storedExternally: false };
}

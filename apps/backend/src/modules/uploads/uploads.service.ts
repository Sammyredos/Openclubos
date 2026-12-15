import * as crypto from 'crypto';
import * as path from 'path';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  Injectable,
  BadRequestException,
  Logger,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ImageSecurityService } from '../../common/services/image-security.service';
import { optimizeImageDataUri } from '../../common/utils/image-optimizer.util';

const MIME_EXTENSIONS: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'application/pdf': ['.pdf'],
  'video/mp4': ['.mp4'],
  'video/webm': ['.webm'],
  'video/quicktime': ['.mov'],
};

const FOLDER_BY_CATEGORY: Record<string, string> = {
  uploads: 'uploads',
  avatars: 'uploads/avatars',
  banners: 'uploads/banners',
  logos: 'uploads/logos',
  videos: 'uploads/videos',
  documents: 'uploads/documents',
  chat: 'uploads/chat',
};

function isPlaceholderCredential(val?: string | null): boolean {
  const s = String(val || '').trim();
  if (!s) return true;
  const lower = s.toLowerCase();
  return (
    lower.includes('<accountid>') ||
    lower.startsWith('your-') ||
    lower.includes('your-r2-') ||
    lower.includes('your-hetzner-') ||
    lower === 'changeme'
  );
}

function isHttpEndpoint(val?: string | null): boolean {
  if (isPlaceholderCredential(val)) return false;
  return /^https?:\/\/[a-z0-9.-]+/i.test(String(val || '').trim());
}

export type ObjectStorageProvider =
  | 'HETZNER_S3'
  | 'CLOUDFLARE_R2'
  | 'AWS_S3'
  | 'UNCONFIGURED';

@Injectable()
export class UploadsService {
  private readonly logger = new Logger(UploadsService.name);
  private s3Client: S3Client | null = null;
  private bucket: string;
  private endpoint: string;
  private region: string;
  private cdnBaseUrl: string;
  private provider: ObjectStorageProvider = 'UNCONFIGURED';
  private forcePathStyle = false;

  private readonly imageSecurity: ImageSecurityService;

  constructor(
    private configService: ConfigService,
    @Optional() imageSecurity?: ImageSecurityService,
  ) {
    this.imageSecurity = imageSecurity ?? new ImageSecurityService();
    this.cdnBaseUrl = (this.configService.get<string>('CDN_BASE_URL') || '').trim();

    const hetznerEndpoint = (this.configService.get<string>('HETZNER_S3_ENDPOINT') || '').trim();
    const hetznerKey = (this.configService.get<string>('HETZNER_S3_ACCESS_KEY') || '').trim();
    const hetznerSecret = (this.configService.get<string>('HETZNER_S3_SECRET_KEY') || '').trim();
    const hetznerBucket = (this.configService.get<string>('HETZNER_S3_BUCKET') || '').trim();
    const hetznerRegion = (this.configService.get<string>('HETZNER_S3_REGION') || 'fsn1').trim();

    const r2Endpoint = (this.configService.get<string>('R2_ENDPOINT') || '').trim();
    const r2Key = (this.configService.get<string>('R2_ACCESS_KEY') || '').trim();
    const r2Secret = (this.configService.get<string>('R2_SECRET_KEY') || '').trim();
    const r2Bucket = (this.configService.get<string>('R2_BUCKET') || '').trim();

    const awsBucket = (this.configService.get<string>('AWS_S3_BUCKET') || '').trim();
    const awsKey = (this.configService.get<string>('AWS_ACCESS_KEY') || '').trim();
    const awsSecret = (this.configService.get<string>('AWS_SECRET_KEY') || '').trim();
    const awsRegion = (this.configService.get<string>('AWS_REGION') || 'eu-central-1').trim();

    if (
      isHttpEndpoint(hetznerEndpoint) &&
      !isPlaceholderCredential(hetznerKey) &&
      !isPlaceholderCredential(hetznerSecret)
    ) {
      this.provider = 'HETZNER_S3';
      this.endpoint = hetznerEndpoint.replace(/\/$/, '');
      this.bucket = hetznerBucket || 'openclub-assets';
      this.region = hetznerRegion;
      this.forcePathStyle = true;
      this.s3Client = new S3Client({
        region: this.region,
        endpoint: this.endpoint,
        forcePathStyle: true,
        credentials: { accessKeyId: hetznerKey, secretAccessKey: hetznerSecret },
      });
    } else if (
      isHttpEndpoint(r2Endpoint) &&
      !isPlaceholderCredential(r2Key) &&
      !isPlaceholderCredential(r2Secret)
    ) {
      this.provider = 'CLOUDFLARE_R2';
      this.endpoint = r2Endpoint.replace(/\/$/, '');
      this.bucket = r2Bucket || 'openclub-assets';
      this.region = 'auto';
      this.s3Client = new S3Client({
        region: 'auto',
        endpoint: this.endpoint,
        credentials: { accessKeyId: r2Key, secretAccessKey: r2Secret },
      });
    } else if (
      !isPlaceholderCredential(awsBucket) &&
      !isPlaceholderCredential(awsKey) &&
      !isPlaceholderCredential(awsSecret)
    ) {
      this.provider = 'AWS_S3';
      this.bucket = awsBucket;
      this.region = awsRegion;
      this.endpoint = `https://${awsBucket}.s3.${awsRegion}.amazonaws.com`;
      this.s3Client = new S3Client({
        region: awsRegion,
        credentials: { accessKeyId: awsKey, secretAccessKey: awsSecret },
      });
    } else {
      this.provider = 'UNCONFIGURED';
      this.bucket = r2Bucket || hetznerBucket || awsBucket || 'openclub-assets';
      this.endpoint = r2Endpoint || '';
      this.region = 'auto';
      this.logger.warn(
        'External Object Storage (Hetzner S3 / Cloudflare R2 / AWS S3) is not configured. Uploads will use local fallback until credentials are set.',
      );
    }
  }

  isConfigured(): boolean {
    return this.provider !== 'UNCONFIGURED' && this.s3Client !== null;
  }

  getStorageStatus() {
    return {
      configured: this.isConfigured(),
      provider: this.provider,
      bucket: this.bucket,
      cdnBaseUrl: this.cdnBaseUrl && !isPlaceholderCredential(this.cdnBaseUrl) ? this.cdnBaseUrl : null,
      endpoint: this.isConfigured() ? this.endpoint : null,
    };
  }

  private buildPublicUrl(key: string): string {
    if (this.cdnBaseUrl && !isPlaceholderCredential(this.cdnBaseUrl)) {
      return `${this.cdnBaseUrl.replace(/\/$/, '')}/${key}`;
    }
    if (this.provider === 'AWS_S3') {
      return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}`;
    }
    const base = (this.endpoint || '').replace(/\/$/, '');
    return `${base}/${this.bucket}/${key}`;
  }

  private resolveKeyPrefix(category?: string): string {
    if (!category) return 'uploads';
    return FOLDER_BY_CATEGORY[category] || 'uploads';
  }

  async getPresignedUrl(
    filename: string,
    contentType: string,
    category = 'uploads',
  ) {
    const allowedExtensions = MIME_EXTENSIONS[contentType];
    if (!allowedExtensions) {
      throw new BadRequestException('Invalid file type');
    }

    const safeFilename = this.sanitizeFilename(filename, allowedExtensions);
    const uniqueId = crypto.randomBytes(16).toString('hex');
    const prefix = this.resolveKeyPrefix(category);
    const key = `${prefix}/${uniqueId}-${safeFilename}`;

    if (!this.s3Client || !this.isConfigured()) {
      throw new BadRequestException(
        'External object storage is not configured on this server yet.',
      );
    }

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType,
      CacheControl: 'public, max-age=31536000, immutable',
    });

    const uploadUrl = await getSignedUrl(this.s3Client, command, {
      expiresIn: 3600,
    });

    const publicUrl = this.buildPublicUrl(key);

    return {
      uploadUrl,
      publicUrl,
      key,
      provider: this.provider,
    };
  }

  /**
   * Verifies real binary magic bytes, strips EXIF/polyglot payloads with sharp,
   * and uploads directly to External Object Storage (no VPS disk write).
   */
  async uploadVerifiedImage(
    rawBuffer: Buffer,
    originalFilename = 'image',
    category = 'uploads',
  ): Promise<{
    publicUrl: string;
    key: string;
    mimeType: string;
    size: number;
    width: number;
    height: number;
  }> {
    if (!this.s3Client || !this.isConfigured()) {
      throw new BadRequestException(
        'External object storage is not configured on this server yet.',
      );
    }

    const sanitized = await this.imageSecurity.sanitizeImageBuffer(rawBuffer, {
      maxBytes: 10 * 1024 * 1024,
    });

    const stemRaw =
      path.posix
        .basename(
          originalFilename || 'image',
          path.posix.extname(originalFilename || ''),
        )
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 80) || 'image';

    const uniqueId = crypto.randomBytes(16).toString('hex');
    const prefix = this.resolveKeyPrefix(category);
    const key = `${prefix}/${uniqueId}-${stemRaw}${sanitized.ext}`;

    await this.s3Client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: sanitized.buffer,
        ContentType: sanitized.mimeType,
        ContentDisposition: 'inline',
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );

    const publicUrl = this.buildPublicUrl(key);

    return {
      publicUrl,
      key,
      mimeType: sanitized.mimeType,
      size: sanitized.buffer.length,
      width: sanitized.width,
      height: sanitized.height,
    };
  }

  /**
   * Validates PDF or Video magic bytes and streams straight from RAM to External Object Storage
   * without touching the VPS filesystem.
   */
  async uploadDocumentOrVideoBuffer(
    rawBuffer: Buffer,
    originalFilename: string,
    contentType: string,
    category = 'documents',
  ): Promise<{ publicUrl: string; key: string; mimeType: string; size: number }> {
    if (!this.s3Client || !this.isConfigured()) {
      throw new BadRequestException(
        'External object storage is not configured on this server yet.',
      );
    }

    const allowedExtensions = MIME_EXTENSIONS[contentType];
    if (!allowedExtensions) {
      throw new BadRequestException('Unsupported document or video format.');
    }

    if (contentType === 'application/pdf') {
      if (rawBuffer.length > 20 * 1024 * 1024) {
        throw new BadRequestException('PDF document must be 20 MB or smaller.');
      }
      if (rawBuffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
        throw new BadRequestException('Invalid PDF signature.');
      }
    } else if (contentType.startsWith('video/')) {
      if (rawBuffer.length > 100 * 1024 * 1024) {
        throw new BadRequestException('Video must be 100 MB or smaller.');
      }
      const isWebm =
        rawBuffer.length >= 4 &&
        rawBuffer[0] === 0x1a &&
        rawBuffer[1] === 0x45 &&
        rawBuffer[2] === 0xdf &&
        rawBuffer[3] === 0xa3;
      const boxType = rawBuffer.subarray(4, 8).toString('ascii');
      const isIsoBmff = ['ftyp', 'moov', 'mdat', 'wide', 'free'].includes(boxType);
      if (contentType === 'video/webm' ? !isWebm : !isIsoBmff) {
        throw new BadRequestException('Invalid video file header.');
      }
    } else if (contentType.startsWith('image/')) {
      const res = await this.uploadVerifiedImage(rawBuffer, originalFilename, category);
      return {
        publicUrl: res.publicUrl,
        key: res.key,
        mimeType: res.mimeType,
        size: res.size,
      };
    }

    const safeFilename = this.sanitizeFilename(
      originalFilename || 'document',
      allowedExtensions,
    );
    const uniqueId = crypto.randomBytes(16).toString('hex');
    const prefix = this.resolveKeyPrefix(category);
    const key = `${prefix}/${uniqueId}-${safeFilename}`;

    await this.s3Client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: rawBuffer,
        ContentType: contentType,
        ContentDisposition: contentType === 'application/pdf' ? 'inline' : 'inline',
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );

    return {
      publicUrl: this.buildPublicUrl(key),
      key,
      mimeType: contentType,
      size: rawBuffer.length,
    };
  }

  /**
   * Automatically offloads legacy/inline `data:image/...` or `data:application/pdf;base64,...`
   * URIs to External Object Storage when configured, storing ONLY a lightweight CDN/S3 URL in PostgreSQL.
   * Already-hosted URLs (`https://...`, `http://...`, `/uploads/...`) are returned untouched.
   */
  async offloadMediaValue(
    rawValue: string | null | undefined,
    kind: 'avatar' | 'logo' | 'banner' | 'document' | 'chat' = 'avatar',
    filenameStem?: string,
  ): Promise<string | null> {
    if (!rawValue || typeof rawValue !== 'string') return null;
    const trimmed = rawValue.trim();
    if (!trimmed) return null;

    if (
      trimmed.startsWith('https://') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('/')
    ) {
      return trimmed;
    }

    const categoryMap: Record<string, string> = {
      avatar: 'avatars',
      logo: 'logos',
      banner: 'banners',
      document: 'documents',
      chat: 'chat',
    };
    const category = categoryMap[kind] || 'uploads';
    const stem = (filenameStem || kind).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60) || kind;

    if (trimmed.startsWith('data:image/')) {
      // Always optimize & strip metadata via sharp first
      const optKind = kind === 'avatar' ? 'avatar' : kind === 'logo' ? 'logo' : 'banner';
      const optimizedDataUri = (await optimizeImageDataUri(trimmed, optKind)) || trimmed;

      if (this.isConfigured() && this.s3Client) {
        const commaIdx = optimizedDataUri.indexOf(',');
        const header = commaIdx > 0 ? optimizedDataUri.slice(0, commaIdx) : '';
        const b64 = commaIdx > 0 ? optimizedDataUri.slice(commaIdx + 1) : '';
        if (b64) {
          const buf = Buffer.from(b64, 'base64');
          const mimeMatch = header.match(/^data:(image\/[a-z0-9.+-]+);base64/i);
          const mimeType = (mimeMatch?.[1] || 'image/webp').toLowerCase();
          const ext = mimeType === 'image/png' ? '.png' : mimeType === 'image/jpeg' ? '.jpg' : '.webp';
          const uniqueId = crypto.randomBytes(16).toString('hex');
          const key = `${this.resolveKeyPrefix(category)}/${uniqueId}-${stem}${ext}`;
          await this.s3Client.send(
            new PutObjectCommand({
              Bucket: this.bucket,
              Key: key,
              Body: buf,
              ContentType: mimeType,
              ContentDisposition: 'inline',
              CacheControl: 'public, max-age=31536000, immutable',
            }),
          );
          return this.buildPublicUrl(key);
        }
      }
      return optimizedDataUri;
    }

    if (trimmed.startsWith('data:application/pdf;base64,')) {
      const b64 = trimmed.slice('data:application/pdf;base64,'.length);
      const buf = Buffer.from(b64, 'base64');
      if (buf.subarray(0, 5).toString('ascii') !== '%PDF-') {
        throw new BadRequestException('Invalid PDF payload.');
      }
      if (buf.length > 20 * 1024 * 1024) {
        throw new BadRequestException('PDF document exceeds 20 MB limit.');
      }
      if (this.isConfigured() && this.s3Client) {
        const uploaded = await this.uploadDocumentOrVideoBuffer(
          buf,
          `${stem}.pdf`,
          'application/pdf',
          'documents',
        );
        return uploaded.publicUrl;
      }
      return trimmed;
    }

    return trimmed;
  }

  private sanitizeFilename(
    rawFilename: string,
    allowedExtensions: string[],
  ): string {
    if (
      typeof rawFilename !== 'string' ||
      rawFilename.trim().length === 0 ||
      rawFilename.includes('\0') ||
      rawFilename.includes('/') ||
      rawFilename.includes('\\') ||
      rawFilename.includes('..')
    ) {
      throw new BadRequestException('Invalid filename');
    }

    const cleaned = rawFilename.trim().replace(/^\.+/, '');
    const ext = path.posix.extname(cleaned).toLowerCase();
    if (ext && !allowedExtensions.includes(ext)) {
      throw new BadRequestException('File extension does not match contentType');
    }

    const effectiveExt = ext || allowedExtensions[0];
    const stemRaw = ext ? cleaned.slice(0, cleaned.length - ext.length) : cleaned;
    const safeStem =
      stemRaw
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 100) || 'file';

    return `${safeStem}${effectiveExt}`;
  }
}

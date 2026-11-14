import * as crypto from 'crypto';
import * as path from 'path';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const MIME_EXTENSIONS: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'application/pdf': ['.pdf'],
};

@Injectable()
export class UploadsService {
  private s3Client: S3Client;
  private bucket: string;
  private cdnBaseUrl: string;

  constructor(private configService: ConfigService) {
    const endpoint = this.configService.get<string>('R2_ENDPOINT');
    const accessKeyId = this.configService.get<string>('R2_ACCESS_KEY');
    const secretAccessKey = this.configService.get<string>('R2_SECRET_KEY');
    this.bucket =
      this.configService.get<string>('R2_BUCKET') || 'openclub-assets';
    this.cdnBaseUrl = this.configService.get<string>('CDN_BASE_URL') || '';

    this.s3Client = new S3Client({
      region: 'auto',
      endpoint: endpoint,
      credentials: {
        accessKeyId: accessKeyId || '',
        secretAccessKey: secretAccessKey || '',
      },
    });
  }

  async getPresignedUrl(filename: string, contentType: string) {
    const allowedExtensions = MIME_EXTENSIONS[contentType];
    if (!allowedExtensions) {
      throw new BadRequestException('Invalid file type');
    }

    const safeFilename = this.sanitizeFilename(filename, allowedExtensions);
    const uniqueId = crypto.randomBytes(16).toString('hex');
    const key = `uploads/${uniqueId}-${safeFilename}`;
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType,
    });

    const uploadUrl = await getSignedUrl(this.s3Client, command, {
      expiresIn: 3600,
    });

    const publicUrl = this.cdnBaseUrl
      ? `${this.cdnBaseUrl.replace(/\/$/, '')}/${key}`
      : `${this.s3Client.config.endpoint}/${this.bucket}/${key}`;

    return { uploadUrl, publicUrl };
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

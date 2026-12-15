import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export const ALLOWED_PRESIGNED_CONTENT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'video/mp4',
  'video/webm',
  'video/quicktime',
] as const;

export const ALLOWED_UPLOAD_CATEGORIES = [
  'uploads',
  'avatars',
  'banners',
  'logos',
  'videos',
  'documents',
  'chat',
] as const;

export class PresignedUrlDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  filename: string;

  @IsString()
  @IsNotEmpty()
  @IsIn(ALLOWED_PRESIGNED_CONTENT_TYPES)
  contentType: string;

  @IsOptional()
  @IsString()
  @IsIn(ALLOWED_UPLOAD_CATEGORIES)
  category?: string;
}

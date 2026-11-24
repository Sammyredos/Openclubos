import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, from } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { ImageSecurityService } from '../services/image-security.service';

const IMAGE_FIELD_KEYS = new Set([
  'coverImage',
  'galleryImages',
  'profilePhoto',
  'profileImage',
  'bannerUrl',
  'logo',
  'clubLogo',
  'organizationLogo',
  'avatar',
  'avatarUrl',
]);

@Injectable()
export class ImageSanitizationInterceptor implements NestInterceptor {
  constructor(private readonly imageSecurity: ImageSecurityService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const req = context.switchToHttp().getRequest();
    if (!req?.body || typeof req.body !== 'object') {
      return next.handle();
    }

    return from(this.sanitizeNode(req.body, undefined, 0)).pipe(
      switchMap((sanitizedBody) => {
        req.body = sanitizedBody;
        return next.handle();
      }),
    );
  }

  private async sanitizeNode(
    value: unknown,
    key: string | undefined,
    depth: number,
  ): Promise<unknown> {
    if (depth > 8 || value === null || value === undefined) {
      return value;
    }

    if (typeof value === 'string') {
      const isDataUri = /^data:/i.test(value.trim());
      const isImageKey = key !== undefined && IMAGE_FIELD_KEYS.has(key);

      if (isDataUri || (isImageKey && value.trim().length > 0)) {
        return this.imageSecurity.sanitizeImageField(value);
      }
      return value;
    }

    if (Array.isArray(value)) {
      const result: unknown[] = [];
      for (const item of value) {
        result.push(await this.sanitizeNode(item, key, depth + 1));
      }
      return result;
    }

    if (typeof value === 'object' && !(value instanceof Date) && !Buffer.isBuffer(value)) {
      const record = value as Record<string, unknown>;
      for (const k of Object.keys(record)) {
        record[k] = await this.sanitizeNode(record[k], k, depth + 1);
      }
      return record;
    }

    return value;
  }
}

import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

const DATE_ONLY_KEYS = new Set(['dob', 'pendingDob']);

function normalizeValue(value: unknown, key?: string): unknown {
  if (value === null || value === undefined) return value;

  if (Prisma.Decimal.isDecimal(value)) {
    return value.toNumber();
  }

  if (value instanceof Date) {
    if (key && DATE_ONLY_KEYS.has(key)) {
      return Number.isNaN(value.getTime())
        ? null
        : value.toISOString().slice(0, 10);
    }
    return value;
  }

  if (typeof value !== 'object') return value;
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) return value;

  if (Array.isArray(value)) {
    return value.map((item) => normalizeValue(item));
  }

  // Only traverse plain objects (skip Streams, StreamableFile, RegExp, etc.)
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    return value;
  }

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = normalizeValue(v, k);
  }
  return out;
}

/**
 * Keeps REST JSON responses 100% backwards-compatible after migrating:
 *  - PostgreSQL DECIMAL money columns (e.g. Tournament.entryFee) -> plain JSON number
 *  - PostgreSQL DATE calendar columns (User.dob, User.pendingDob) -> "YYYY-MM-DD" string
 */
@Injectable()
export class ResponseNormalizationInterceptor implements NestInterceptor {
  intercept(
    _context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    return next.handle().pipe(map((data) => normalizeValue(data)));
  }
}

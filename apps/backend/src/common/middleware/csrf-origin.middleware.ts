import { ForbiddenException, Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function extractOrigin(urlOrOrigin: string | undefined): string | null {
  if (!urlOrOrigin) return null;
  try {
    return new URL(urlOrOrigin).origin.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Protects cookie-authenticated state-changing requests against cross-site CSRF
 * (especially important when accessToken cookies use SameSite=None).
 *
 * - Safe methods (GET, HEAD, OPTIONS) pass through.
 * - Bearer-token requests (Flutter mobile app, server-to-server) pass through.
 * - Payment webhook routes (/api/webhooks/*) pass through (verified via HMAC).
 * - In production, cookie-authenticated mutations must carry an Origin or Referer
 *   matching the configured FRONTEND_URL allowlist.
 */
@Injectable()
export class CsrfOriginMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction) {
    if (!MUTATING_METHODS.has(req.method.toUpperCase())) {
      return next();
    }

    const reqPath = (req.originalUrl || req.url || '').toLowerCase();
    if (reqPath.includes('/webhooks/')) {
      return next();
    }

    // Bearer-authenticated clients (mobile app, API clients) are not vulnerable to cookie CSRF
    const authHeader = req.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
      return next();
    }

    // Only enforce when an auth cookie is actually present
    const hasAuthCookie = Boolean((req as any).cookies?.accessToken);
    if (!hasAuthCookie) {
      return next();
    }

    if (process.env.NODE_ENV !== 'production') {
      return next();
    }

    const configuredOrigins = (process.env.FRONTEND_URL || '')
      .split(',')
      .map((s) => extractOrigin(s.trim()))
      .filter((s): s is string => Boolean(s));

    const requestOrigin =
      extractOrigin(req.headers.origin as string | undefined) ||
      extractOrigin(req.headers.referer as string | undefined);

    if (!requestOrigin || !configuredOrigins.includes(requestOrigin)) {
      throw new ForbiddenException(
        'Cross-site cookie mutation blocked by CSRF origin policy',
      );
    }

    return next();
  }
}

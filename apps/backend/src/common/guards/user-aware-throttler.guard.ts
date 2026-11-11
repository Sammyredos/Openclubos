import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

@Injectable()
export class UserAwareThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    const ip =
      Array.isArray(req.ips) && req.ips.length > 0
        ? req.ips[0]
        : req.ip || req.socket?.remoteAddress || 'unknown';

    // 1. Authenticated user requests are tracked per user ID
    const userId = req.user?.id || req.user?.sub;
    if (userId && typeof userId === 'string') {
      return `user:${userId}`;
    }

    // 2. Unauthenticated auth requests (login, register, forgot-password, etc.)
    // are scoped to IP + target email so one user's failed attempts never block
    // another user on the same device, browser, or shared clubhouse Wi-Fi.
    const rawEmail =
      req.body?.email ||
      req.body?.adminEmail ||
      req.query?.email;
    if (rawEmail && typeof rawEmail === 'string' && rawEmail.trim().length > 0) {
      return `${ip}:email:${rawEmail.trim().toLowerCase()}`;
    }

    // 3. Fallback to IP for general unauthenticated routes
    return `ip:${ip}`;
  }
}


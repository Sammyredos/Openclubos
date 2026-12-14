import * as crypto from 'crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { MemberStatus, UserRole } from '@prisma/client';
import { Request } from 'express';
import * as jwt from 'jsonwebtoken';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { CacheService } from '../cache/cache.service';
import { PrismaService } from '../prisma.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
    private cacheService: CacheService,
  ) {
    const tokenExtractor = (req: Request) => {
      // Prefer explicit Authorization: Bearer token when present so a stale cookie never shadows a fresh login
      const bearerToken = ExtractJwt.fromAuthHeaderAsBearerToken()(req);
      if (bearerToken) {
        return bearerToken;
      }
      if (req && req.cookies && req.cookies['accessToken']) {
        return req.cookies['accessToken'];
      }
      return null;
    };

    super({
      jwtFromRequest: tokenExtractor,
      ignoreExpiration: false,
      secretOrKeyProvider: (
        request: any,
        rawJwtToken: any,
        done: (err: any, secret: string | undefined) => void,
      ) => {
        try {
          const decoded = jwt.decode(rawJwtToken, { complete: true });
          if (
            !decoded ||
            typeof decoded === 'string' ||
            !decoded.header ||
            !decoded.header.kid
          ) {
            done(new Error('No kid in token header'), undefined);
            return;
          }
          const kid = decoded.header.kid;
          const keysJson = configService.get<string>('JWT_KEYS');
          const keys = keysJson
            ? JSON.parse(keysJson)
            : { v1: configService.get<string>('JWT_SECRET') };
          const secret = keys[kid];
          if (!secret) {
            done(new Error('Invalid kid'), undefined);
            return;
          }
          done(null, secret);
        } catch (e) {
          done(e, undefined);
        }
      },
      passReqToCallback: true as const,
    });
  }

  async validate(req: any, payload: any) {
    // Check if the presented token (Bearer or cookie) is blacklisted in Redis
    const token =
      ExtractJwt.fromAuthHeaderAsBearerToken()(req) ||
      req?.cookies?.['accessToken'];
    if (token) {
      const accessHash = crypto
        .createHash('sha256')
        .update(token)
        .digest('hex');
      const isBlacklisted = await this.cacheService.get(
        `auth:blacklist:${accessHash}`,
      );
      if (isBlacklisted) {
        throw new UnauthorizedException('TOKEN_REVOKED');
      }
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: { club: true },
    });
    if (!user || user.deletedAt != null) throw new UnauthorizedException();
    if (user.status === MemberStatus.SUSPENDED)
      throw new UnauthorizedException('ACCOUNT_SUSPENDED');
    if (user.status === MemberStatus.EXPIRED)
      throw new UnauthorizedException('ACCOUNT_EXPIRED');
    if (user.status !== MemberStatus.ACTIVE) throw new UnauthorizedException();
    if (payload?.uat != null) {
      const tokenUat = Number(payload.uat);
      if (!Number.isFinite(tokenUat)) throw new UnauthorizedException();
      const currentUat = user.updatedAt.getTime();
      if (tokenUat !== currentUat)
        throw new UnauthorizedException('TOKEN_REVOKED');
    } else if (payload?.iat != null) {
      const tokenIatSeconds = Number(payload.iat);
      if (!Number.isFinite(tokenIatSeconds)) throw new UnauthorizedException();
      const tokenIatMs = tokenIatSeconds * 1000;
      const currentUat = user.updatedAt.getTime();
      if (tokenIatMs < currentUat)
        throw new UnauthorizedException('TOKEN_REVOKED');
    }
    if (payload?.sid && (this.prisma as any).userSession?.findUnique) {
      const revokedKey = `auth:session:revoked:${payload.sid}`;
      const cachedRevoked = await this.cacheService.get<string>(revokedKey);
      if (cachedRevoked) {
        throw new UnauthorizedException('TOKEN_REVOKED');
      }
      const session = await (this.prisma as any).userSession
        .findUnique({
          where: { id: payload.sid },
          select: { revokedAt: true },
        })
        .catch(() => null);
      if (session?.revokedAt) {
        await this.cacheService.set(revokedKey, '1', 3600).catch(() => {});
        throw new UnauthorizedException('TOKEN_REVOKED');
      }
    }
    return {
      id: payload.sub,
      email: payload.email,
      role: payload.role === UserRole.STAFF ? UserRole.PLAYER : payload.role,
      sessionId: payload.sid || undefined,
      clubId: user.clubId || payload.clubId,
      club: user.club
        ? {
            id: user.club.id,
            name: user.club.name,
            logo: user.club.logo,
            type: user.club.type,
            city: user.club.city,
            state: user.club.state,
          }
        : undefined,
      name:
        user.firstName || user.lastName
          ? `${user.firstName} ${user.lastName}`.trim()
          : undefined,
      gender: user.gender || undefined,
      handicap: user.handicap ?? undefined,
      managerScope: user.managerScope || undefined,
      aiTournamentDescCount: user.aiTournamentDescCount,
      aiTournamentDescResetAt: user.aiTournamentDescResetAt,
    };
  }
}

import * as crypto from 'crypto';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import { CacheService } from '../cache/cache.service';
import { PrismaService } from '../prisma.service';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  const config: Record<string, string | undefined> = {};
  let prisma: { user: { findUnique: jest.Mock } };
  let cache: { get: jest.Mock };
  let strategy: JwtStrategy;

  const updatedAt = new Date('2026-01-01T10:00:00.000Z');
  const activeUser = {
    id: 'u1',
    status: 'ACTIVE',
    deletedAt: null,
    updatedAt,
    clubId: 'club-A',
    club: {
      id: 'club-A',
      name: 'Ikoyi',
      logo: null,
      type: 'PRIVATE',
      city: 'Lagos',
      state: 'Lagos',
    },
    firstName: 'Ada',
    lastName: 'Obi',
    gender: 'FEMALE',
    handicap: 12,
    managerScope: null,
    aiTournamentDescCount: 0,
    aiTournamentDescResetAt: null,
  };

  const reqWith = (token?: string) => ({
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });

  beforeEach(() => {
    for (const k of Object.keys(config)) delete config[k];
    config.JWT_SECRET = 'test-secret';
    prisma = { user: { findUnique: jest.fn().mockResolvedValue(activeUser) } };
    cache = { get: jest.fn().mockResolvedValue(null) };
    strategy = new JwtStrategy(
      prisma as unknown as PrismaService,
      { get: (k: string) => config[k] } as unknown as ConfigService,
      cache as unknown as CacheService,
    );
  });

  describe('signing key resolution (kid rotation)', () => {
    const resolve = (token: string) =>
      new Promise<{ err: any; secret?: string }>((resolveP) => {
        (strategy as any)._secretOrKeyProvider(
          {},
          token,
          (err: any, secret?: string) => {
            resolveP({ err, secret });
          },
        );
      });

    it('rejects tokens with no kid header', async () => {
      const token = jwt.sign({ sub: 'u1' }, 'test-secret');
      const { err, secret } = await resolve(token);
      expect(err).toBeInstanceOf(Error);
      expect(secret).toBeUndefined();
    });

    it('rejects tokens with an unknown kid', async () => {
      const token = jwt.sign({ sub: 'u1' }, 'x', { keyid: 'v9' });
      const { err } = await resolve(token);
      expect(err?.message).toBe('Invalid kid');
    });

    it('falls back to JWT_SECRET as kid "v1" when JWT_KEYS is not set', async () => {
      const token = jwt.sign({ sub: 'u1' }, 'test-secret', { keyid: 'v1' });
      const { err, secret } = await resolve(token);
      expect(err).toBeNull();
      expect(secret).toBe('test-secret');
    });

    it('resolves rotated keys from JWT_KEYS', async () => {
      config.JWT_KEYS = JSON.stringify({ v1: 'old', v2: 'new' });
      const token = jwt.sign({ sub: 'u1' }, 'new', { keyid: 'v2' });
      const { secret } = await resolve(token);
      expect(secret).toBe('new');
    });
  });

  describe('validate()', () => {
    it('returns the normalized user for an active account', async () => {
      const result = await strategy.validate(reqWith(), {
        sub: 'u1',
        email: 'ada@club.com',
        role: 'CLUB_ADMIN',
        uat: updatedAt.getTime(),
      });
      expect(result).toMatchObject({
        id: 'u1',
        email: 'ada@club.com',
        role: 'CLUB_ADMIN',
        clubId: 'club-A',
        name: 'Ada Obi',
        handicap: 12,
      });
      expect(result.club?.name).toBe('Ikoyi');
    });

    it('maps STAFF role to PLAYER', async () => {
      const result = await strategy.validate(reqWith(), {
        sub: 'u1',
        role: 'STAFF',
      });
      expect(result.role).toBe('PLAYER');
    });

    it('rejects blacklisted (logged-out) tokens', async () => {
      const token = 'revoked.jwt.token';
      const hash = crypto.createHash('sha256').update(token).digest('hex');
      cache.get.mockImplementation(async (key: string) =>
        key === `auth:blacklist:${hash}` ? '1' : null,
      );
      await expect(
        strategy.validate(reqWith(token), { sub: 'u1' }),
      ).rejects.toThrow('TOKEN_REVOKED');
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('rejects users that no longer exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(
        strategy.validate(reqWith(), { sub: 'gone' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rejects soft-deleted users', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...activeUser,
        deletedAt: new Date(),
      });
      await expect(strategy.validate(reqWith(), { sub: 'u1' })).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('rejects suspended accounts with ACCOUNT_SUSPENDED', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...activeUser,
        status: 'SUSPENDED',
      });
      await expect(strategy.validate(reqWith(), { sub: 'u1' })).rejects.toThrow(
        'ACCOUNT_SUSPENDED',
      );
    });

    it('rejects expired accounts with ACCOUNT_EXPIRED', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...activeUser,
        status: 'EXPIRED',
      });
      await expect(strategy.validate(reqWith(), { sub: 'u1' })).rejects.toThrow(
        'ACCOUNT_EXPIRED',
      );
    });

    it('rejects any other non-active status (e.g. PENDING)', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...activeUser,
        status: 'PENDING',
      });
      await expect(strategy.validate(reqWith(), { sub: 'u1' })).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('revokes tokens whose uat no longer matches the user (password/role change)', async () => {
      await expect(
        strategy.validate(reqWith(), {
          sub: 'u1',
          uat: updatedAt.getTime() - 1000,
        }),
      ).rejects.toThrow('TOKEN_REVOKED');
    });

    it('rejects a non-numeric uat claim', async () => {
      await expect(
        strategy.validate(reqWith(), { sub: 'u1', uat: 'abc' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('revokes legacy tokens issued before the user was last updated (iat fallback)', async () => {
      const iatBefore = Math.floor(updatedAt.getTime() / 1000) - 60;
      await expect(
        strategy.validate(reqWith(), { sub: 'u1', iat: iatBefore }),
      ).rejects.toThrow('TOKEN_REVOKED');
    });

    it('accepts legacy tokens issued after the user was last updated', async () => {
      const iatAfter = Math.floor(updatedAt.getTime() / 1000) + 60;
      await expect(
        strategy.validate(reqWith(), { sub: 'u1', iat: iatAfter }),
      ).resolves.toMatchObject({
        id: 'u1',
      });
    });
  });
});

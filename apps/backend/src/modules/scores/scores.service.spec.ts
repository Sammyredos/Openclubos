import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateScoreDto } from './dto/create-score.dto';
import { OverrideScoreDto } from './dto/override-score.dto';
import { ScoresService } from './scores.service';

describe('ScoresService', () => {
  let service: ScoresService;
  let mockPrisma: any;
  let mockJobsService: any;
  let mockLeaderboardGateway: any;
  let mockConfigService: any;

  beforeEach(() => {
    mockPrisma = {
      score: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      hole: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
      },
      group: {
        findUnique: jest.fn(),
      },
      groupPlayer: {
        findFirst: jest.fn(),
      },
      registration: {
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        update: jest.fn(),
      },
      user: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      teeBox: {
        findUnique: jest.fn(),
      },
      course: {
        findUnique: jest.fn(),
      },
      auditLog: {
        create: jest.fn(),
      },
    };

    mockJobsService = {
      queueEmail: jest.fn().mockResolvedValue(undefined),
    };

    mockLeaderboardGateway = {
      broadcastScoreUpdate: jest.fn(),
    };

    mockConfigService = {
      get: jest.fn().mockReturnValue('redis://localhost:6379'),
    };

    service = new ScoresService(
      mockPrisma,
      mockJobsService,
      mockLeaderboardGateway,
      mockConfigService as ConfigService,
    );
  });

  describe('calculateScoreHash', () => {
    it('produces a deterministic SHA-256 hash for identical score payloads', () => {
      const payload = {
        tournamentId: 't-123',
        userId: 'u-456',
        holeNumber: 1,
        strokes: 4,
        putts: 2,
        points: 2,
        markerId: null,
        recordedAt: '2026-05-10T12:00:00.000Z',
        previousHash: 'GENESIS',
      };

      const hash1 = service.calculateScoreHash(payload);
      const hash2 = service.calculateScoreHash(payload);

      expect(hash1).toBeDefined();
      expect(hash1).toHaveLength(64);
      expect(hash1).toBe(hash2);
    });

    it('produces completely different hashes when strokes or putts change (avalanche effect)', () => {
      const base = {
        tournamentId: 't-123',
        userId: 'u-456',
        holeNumber: 1,
        strokes: 4,
        putts: 2,
        points: 2,
        markerId: null,
        recordedAt: '2026-05-10T12:00:00.000Z',
        previousHash: 'GENESIS',
      };

      const hashPar = service.calculateScoreHash(base);
      const hashBogey = service.calculateScoreHash({ ...base, strokes: 5 });

      expect(hashPar).not.toBe(hashBogey);
    });
  });

  describe('verifyScorecard', () => {
    it('returns valid: true when no scores are recorded yet', async () => {
      mockPrisma.score.findMany.mockResolvedValue([]);

      const result = await service.verifyScorecard('t-123', 'u-456');
      expect(result.valid).toBe(true);
      expect(result.totalHolesVerified).toBe(0);
    });

    it('verifies a valid cryptographic blockchain sequence across multiple holes', async () => {
      const recordedAt1 = new Date('2026-05-10T10:00:00.000Z');
      const hash1 = service.calculateScoreHash({
        tournamentId: 't-123',
        userId: 'u-456',
        holeNumber: 1,
        strokes: 4,
        putts: 2,
        points: 2,
        markerId: null,
        recordedAt: recordedAt1,
        previousHash: 'GENESIS',
      });

      const recordedAt2 = new Date('2026-05-10T10:15:00.000Z');
      const hash2 = service.calculateScoreHash({
        tournamentId: 't-123',
        userId: 'u-456',
        holeNumber: 2,
        strokes: 3,
        putts: 1,
        points: 3,
        markerId: null,
        recordedAt: recordedAt2,
        previousHash: hash1,
      });

      mockPrisma.score.findMany.mockResolvedValue([
        {
          hole: { number: 1 },
          strokes: 4,
          putts: 2,
          points: 2,
          markerId: null,
          recordedAt: recordedAt1,
          previousHash: 'GENESIS',
          integrityHash: hash1,
        },
        {
          hole: { number: 2 },
          strokes: 3,
          putts: 1,
          points: 3,
          markerId: null,
          recordedAt: recordedAt2,
          previousHash: hash1,
          integrityHash: hash2,
        },
      ]);

      const result = await service.verifyScorecard('t-123', 'u-456');
      expect(result.valid).toBe(true);
      expect(result.totalHolesVerified).toBe(2);
      expect(result.finalIntegrityHash).toBe(hash2);
    });

    it('detects broken cryptographic chain link if previousHash is altered', async () => {
      const recordedAt1 = new Date('2026-05-10T10:00:00.000Z');
      const hash1 = service.calculateScoreHash({
        tournamentId: 't-123',
        userId: 'u-456',
        holeNumber: 1,
        strokes: 4,
        putts: 2,
        points: 2,
        markerId: null,
        recordedAt: recordedAt1,
        previousHash: 'GENESIS',
      });

      const recordedAt2 = new Date('2026-05-10T10:15:00.000Z');

      mockPrisma.score.findMany.mockResolvedValue([
        {
          hole: { number: 1 },
          strokes: 4,
          putts: 2,
          points: 2,
          markerId: null,
          recordedAt: recordedAt1,
          previousHash: 'GENESIS',
          integrityHash: hash1,
        },
        {
          hole: { number: 2 },
          strokes: 3,
          putts: 1,
          points: 3,
          markerId: null,
          recordedAt: recordedAt2,
          previousHash: 'FORGED_PREVIOUS_HASH',
          integrityHash: 'some_hash',
        },
      ]);

      const result = await service.verifyScorecard('t-123', 'u-456');
      expect(result.valid).toBe(false);
      expect(result.tamperedAtHole).toBe(2);
      expect(result.reason).toContain('Broken cryptographic chain link');
    });

    it('detects payload tampering if strokes were secretly altered in DB', async () => {
      const recordedAt = new Date('2026-05-10T10:00:00.000Z');
      const originalHash = service.calculateScoreHash({
        tournamentId: 't-123',
        userId: 'u-456',
        holeNumber: 1,
        strokes: 5, // Golfer actually shot a 5
        putts: 2,
        points: 1,
        markerId: null,
        recordedAt,
        previousHash: 'GENESIS',
      });

      mockPrisma.score.findMany.mockResolvedValue([
        {
          hole: { number: 1 },
          strokes: 3, // Tampered strokes in DB to appear as Birdie
          putts: 2,
          points: 1,
          markerId: null,
          recordedAt,
          previousHash: 'GENESIS',
          integrityHash: originalHash,
        },
      ]);

      const result = await service.verifyScorecard('t-123', 'u-456');
      expect(result.valid).toBe(false);
      expect(result.tamperedAtHole).toBe(1);
      expect(result.reason).toContain('Data tampering detected');
    });
  });

  describe('computeLeaderboardStandings', () => {
    it('calculates gross score, net score with handicap, positions, and places DQ players at bottom', () => {
      const registrations = [
        {
          id: 'reg-1',
          status: 'APPROVED',
          madeCut: true,
          user: {
            id: 'u-1',
            firstName: 'Tiger',
            lastName: 'Woods',
            handicap: 2,
            profilePhoto: null,
          },
        },
        {
          id: 'reg-2',
          status: 'APPROVED',
          madeCut: true,
          user: {
            id: 'u-2',
            firstName: 'Rory',
            lastName: 'McIlroy',
            handicap: 0,
            profilePhoto: null,
          },
        },
        {
          id: 'reg-3',
          status: 'DISQUALIFIED',
          madeCut: false,
          user: {
            id: 'u-3',
            firstName: 'Disqualified',
            lastName: 'Golfer',
            handicap: 10,
            profilePhoto: null,
          },
        },
      ];

      const scores = [
        // Tiger: hole 1: 4 strokes, hole 2: 4 strokes -> Gross 8, Net = 8 - 2 = 6
        { userId: 'u-1', strokes: 4, points: 2, holeId: 'h-1' },
        { userId: 'u-1', strokes: 4, points: 2, holeId: 'h-2' },
        // Rory: hole 1: 4 strokes, hole 2: 3 strokes -> Gross 7, Net = 7 - 0 = 7
        { userId: 'u-2', strokes: 4, points: 2, holeId: 'h-1' },
        { userId: 'u-2', strokes: 3, points: 3, holeId: 'h-2' },
        // DQ golfer: 1 hole played
        { userId: 'u-3', strokes: 5, points: 1, holeId: 'h-1' },
      ];

      const leaderboard = service.computeLeaderboardStandings('t-100', {
        registrations,
        scores,
      });

      expect(leaderboard.tournamentId).toBe('t-100');
      expect(leaderboard.scores).toHaveLength(3);

      // Tiger has lower net score (6 vs 7) so position 1
      const tiger = leaderboard.scores.find((s) => s.playerId === 'u-1');
      expect(tiger?.position).toBe(1);
      expect(tiger?.grossScore).toBe(8);
      expect(tiger?.netScore).toBe(6);
      expect(tiger?.thru).toBe(2);

      // Rory has net score 7 so position 2
      const rory = leaderboard.scores.find((s) => s.playerId === 'u-2');
      expect(rory?.position).toBe(2);
      expect(rory?.grossScore).toBe(7);
      expect(rory?.netScore).toBe(7);
      expect(rory?.thru).toBe(2);

      // DQ golfer has position null and is listed after active players
      const dq = leaderboard.scores.find((s) => s.playerId === 'u-3');
      expect(dq?.position).toBeNull();
      expect(dq?.status).toBe('DISQUALIFIED');
      expect(dq?.thru).toBe(1);
    });
  });

  describe('upsertScore & confirmScore (idempotency & hash chain integrity)', () => {
    const holesById: Record<string, any> = {
      'hole-1': { id: 'hole-1', number: 1, par: 4, courseId: 'course-1', course: { id: 'course-1' } },
      'hole-2': { id: 'hole-2', number: 2, par: 3, courseId: 'course-1', course: { id: 'course-1' } },
    };

    let storedScores: any[];

    beforeEach(() => {
      storedScores = [];

      mockPrisma.group.findUnique.mockResolvedValue({
        id: 'group-1',
        tournamentId: 't-123',
        tournament: {
          id: 't-123',
          clubId: 'club-1',
          courseId: 'course-1',
        },
      });

      mockPrisma.groupPlayer.findFirst.mockImplementation(
        async ({ where }: any) => {
          const requestedUserId = where?.registration?.userId;
          if (!requestedUserId && where?.registrationId === 'reg-1') {
            return { id: 'gp-player' };
          }
          if (requestedUserId === 'marker-999' || requestedUserId === 'u-456') {
            return { id: 'gp-marker' };
          }
          return null;
        },
      );

      mockPrisma.registration.findUnique.mockResolvedValue({
        id: 'reg-1',
        status: 'APPROVED',
      });

      mockPrisma.hole.findUnique.mockImplementation(async ({ where }: any) => {
        return holesById[where.id] || null;
      });

      mockPrisma.hole.findFirst.mockImplementation(async ({ where }: any) => {
        return (
          Object.values(holesById).find(
            (h) => h.courseId === where.courseId && h.number === where.number,
          ) || null
        );
      });

      mockPrisma.score.findFirst.mockImplementation(async ({ where }: any) => {
        return (
          storedScores.find(
            (s) =>
              s.userId === where.userId &&
              s.holeId === where.holeId &&
              (s.groupId ?? null) === (where.groupId ?? null),
          ) || null
        );
      });

      mockPrisma.score.findUnique.mockImplementation(async ({ where }: any) => {
        const found = storedScores.find((s) => s.id === where.id);
        if (!found) return null;
        return {
          ...found,
          group: found.groupId ? { id: found.groupId, tournamentId: 't-123' } : null,
          hole: holesById[found.holeId],
        };
      });

      mockPrisma.score.findMany.mockImplementation(async ({ where }: any) => {
        if (where?.group?.tournamentId) {
          return storedScores.map((s) => ({
            ...s,
            hole: holesById[s.holeId],
          }));
        }
        return storedScores
          .filter(
            (s) =>
              (!where?.userId || s.userId === where.userId) &&
              (!where?.groupId || s.groupId === where.groupId),
          )
          .map((s) => ({
            ...s,
            hole: holesById[s.holeId],
          }))
          .sort((a, b) => a.hole.number - b.hole.number);
      });

      mockPrisma.score.create.mockImplementation(async ({ data }: any) => {
        const created = {
          id: `score-${storedScores.length + 1}`,
          ...data,
        };
        storedScores.push(created);
        return created;
      });

      mockPrisma.score.update.mockImplementation(async ({ where, data }: any) => {
        const idx = storedScores.findIndex((s) => s.id === where.id);
        if (idx >= 0) {
          storedScores[idx] = { ...storedScores[idx], ...data };
          return storedScores[idx];
        }
        return null;
      });
    });

    it('preserves integrityHash and valid verifyScorecard chain when an earlier hole is retried with identical strokes/putts/points', async () => {
      const currentUser = { userId: 'u-456', role: 'PLAYER' };

      // 1. Enter Hole 1 and Hole 2
      const score1 = await service.upsertScore(
        { holeId: 'hole-1', groupId: 'group-1', strokes: 4, putts: 2, points: 2 },
        currentUser,
      );
      const score2 = await service.upsertScore(
        { holeId: 'hole-2', groupId: 'group-1', strokes: 3, putts: 1, points: 3 },
        currentUser,
      );

      expect(score2.previousHash).toBe(score1.integrityHash);

      // 2. Spotty mobile connection retries Hole 1 with the exact same payload
      const retriedScore1 = await service.upsertScore(
        {
          holeId: 'hole-1',
          groupId: 'group-1',
          strokes: 4,
          putts: 2,
          points: 2,
          idempotencyKey: 'retry-hole-1',
        },
        currentUser,
      );

      // Should NOT call prisma.score.update or mutate recordedAt / integrityHash
      expect(mockPrisma.score.update).not.toHaveBeenCalled();
      expect(retriedScore1.integrityHash).toBe(score1.integrityHash);
      expect(retriedScore1.recordedAt).toEqual(score1.recordedAt);

      // 3. Scorecard cryptographic chain remains 100% valid
      const verification = await service.verifyScorecard('t-123', 'u-456', 'group-1');
      expect(verification.valid).toBe(true);
      expect(verification.totalHolesVerified).toBe(2);
    });

    it('re-chains subsequent holes automatically when an earlier hole is legitimately modified', async () => {
      const currentUser = { userId: 'u-456', role: 'PLAYER' };

      await service.upsertScore(
        { holeId: 'hole-1', groupId: 'group-1', strokes: 4, putts: 2, points: 2 },
        currentUser,
      );
      await service.upsertScore(
        { holeId: 'hole-2', groupId: 'group-1', strokes: 3, putts: 1, points: 3 },
        currentUser,
      );

      // Legitimately correct Hole 1 from 4 strokes to 5 strokes
      const updatedHole1 = await service.upsertScore(
        { holeId: 'hole-1', groupId: 'group-1', strokes: 5, putts: 2, points: 1 },
        currentUser,
      );

      const hole2After = storedScores.find((s) => s.holeId === 'hole-2');
      expect(hole2After.previousHash).toBe(updatedHole1.integrityHash);

      const verification = await service.verifyScorecard('t-123', 'u-456', 'group-1');
      expect(verification.valid).toBe(true);
      expect(verification.totalHolesVerified).toBe(2);
    });

    it('serializes concurrent offline-queue score submissions for the same scorecard', async () => {
      const currentUser = { userId: 'u-456', role: 'PLAYER' };

      const [res1, res2] = await Promise.all([
        service.upsertScore(
          { holeId: 'hole-1', groupId: 'group-1', strokes: 4, putts: 2, points: 2 },
          currentUser,
        ),
        service.upsertScore(
          { holeId: 'hole-2', groupId: 'group-1', strokes: 3, putts: 1, points: 3 },
          currentUser,
        ),
      ]);

      expect(res1.previousHash).toBe('GENESIS');
      expect(res2.previousHash).toBe(res1.integrityHash);

      const verification = await service.verifyScorecard('t-123', 'u-456', 'group-1');
      expect(verification.valid).toBe(true);
      expect(verification.totalHolesVerified).toBe(2);
    });

    it('makes confirmScore idempotent on repeated marker taps and keeps scorecard hash chain valid', async () => {
      const playerUser = { userId: 'u-456', role: 'PLAYER' };
      const markerUser = { userId: 'marker-999', role: 'PLAYER' };

      mockPrisma.user.findUnique.mockResolvedValue({
        email: 'player@openclub.test',
        firstName: 'Tiger',
      });

      const score1 = await service.upsertScore(
        { holeId: 'hole-1', groupId: 'group-1', strokes: 4, putts: 2, points: 2 },
        playerUser,
      );
      await service.upsertScore(
        { holeId: 'hole-2', groupId: 'group-1', strokes: 3, putts: 1, points: 3 },
        playerUser,
      );

      // Marker confirms Hole 1 twice (double-tap)
      const confirmed1 = await service.confirmScore(score1.id, markerUser);
      const confirmed2 = await service.confirmScore(score1.id, markerUser);

      expect(confirmed1.status).toBe('CONFIRMED');
      expect(confirmed2.status).toBe('CONFIRMED');
      // Only 1 email queued despite 2 confirmScore calls
      expect(mockJobsService.queueEmail).toHaveBeenCalledTimes(1);

      // Scorecard remains valid after marker confirmation on Hole 1
      const verification = await service.verifyScorecard('t-123', 'u-456', 'group-1');
      expect(verification.valid).toBe(true);
      expect(verification.totalHolesVerified).toBe(2);
    });
  });

  describe('Security: Bounds, Self-Confirmation & Cross-Club Override', () => {
    const holesById: Record<string, any> = {
      'hole-1': {
        id: 'hole-1',
        number: 1,
        par: 4,
        courseId: 'course-1',
        course: { id: 'course-1' },
      },
      'hole-other-course': {
        id: 'hole-other-course',
        number: 1,
        par: 4,
        courseId: 'course-999',
        course: { id: 'course-999' },
      },
    };

    let storedScores: any[];

    beforeEach(() => {
      storedScores = [];

      mockPrisma.group.findUnique.mockResolvedValue({
        id: 'group-1',
        tournamentId: 't-123',
        tournament: {
          id: 't-123',
          clubId: 'club-1',
          courseId: 'course-1',
        },
      });

      mockPrisma.registration.findUnique.mockResolvedValue({
        id: 'reg-1',
        status: 'APPROVED',
      });

      mockPrisma.groupPlayer.findFirst.mockImplementation(
        async ({ where }: any) => {
          const reqUserId = where?.registration?.userId;
          if (!reqUserId && where?.registrationId === 'reg-1') {
            return { id: 'gp-player' };
          }
          if (reqUserId === 'marker-partner') {
            return { id: 'gp-marker' };
          }
          return null;
        },
      );

      mockPrisma.hole.findUnique.mockImplementation(async ({ where }: any) => {
        return holesById[where.id] || null;
      });

      mockPrisma.score.findFirst.mockImplementation(async ({ where }: any) => {
        return (
          storedScores.find(
            (s) =>
              s.userId === where.userId &&
              s.holeId === where.holeId &&
              (s.groupId ?? null) === (where.groupId ?? null),
          ) || null
        );
      });

      mockPrisma.score.findUnique.mockImplementation(async ({ where }: any) => {
        const found = storedScores.find((s) => s.id === where.id);
        if (!found) return null;
        return {
          ...found,
          user: { clubId: 'club-1' },
          group: found.groupId
            ? {
                id: found.groupId,
                tournamentId: 't-123',
                tournament: { id: 't-123', clubId: 'club-1' },
              }
            : null,
          hole: holesById[found.holeId],
        };
      });

      mockPrisma.score.create.mockImplementation(async ({ data }: any) => {
        const created = { id: `score-${storedScores.length + 1}`, ...data };
        storedScores.push(created);
        return created;
      });

      mockPrisma.score.update.mockImplementation(async ({ where, data }: any) => {
        const idx = storedScores.findIndex((s) => s.id === where.id);
        if (idx >= 0) {
          storedScores[idx] = { ...storedScores[idx], ...data };
          return storedScores[idx];
        }
        return null;
      });

      mockPrisma.score.findMany.mockResolvedValue([]);
    });

    it('DTOs reject negative or out-of-range strokes, putts, and points', async () => {
      const invalidCreate = plainToInstance(CreateScoreDto, {
        strokes: -3,
        putts: 25,
        points: 15,
        holeId: '550e8400-e29b-41d4-a716-446655440000',
      });
      const createErrors = await validate(invalidCreate);
      const createProps = createErrors.map((e) => e.property);
      expect(createProps).toEqual(
        expect.arrayContaining(['strokes', 'putts', 'points']),
      );

      const invalidOverride = plainToInstance(OverrideScoreDto, {
        strokes: 0,
        putts: -1,
        points: 99,
      });
      const overrideErrors = await validate(invalidOverride);
      const overrideProps = overrideErrors.map((e) => e.property);
      expect(overrideProps).toEqual(
        expect.arrayContaining(['strokes', 'putts', 'points']),
      );
    });

    it('rejects missing authentication, out-of-bounds strokes, putts > strokes, and wrong-course holes', async () => {
      await expect(
        service.upsertScore({ holeId: 'hole-1', strokes: 4 }, {}),
      ).rejects.toThrow(UnauthorizedException);

      const jwtPlayer = { id: 'u-player', role: 'PLAYER', clubId: 'club-1' };

      await expect(
        service.upsertScore(
          { holeId: 'hole-1', groupId: 'group-1', strokes: 0 },
          jwtPlayer,
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.upsertScore(
          { holeId: 'hole-1', groupId: 'group-1', strokes: 3, putts: 4 },
          jwtPlayer,
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.upsertScore(
          { holeId: 'hole-other-course', groupId: 'group-1', strokes: 4 },
          jwtPlayer,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('resolves JwtStrategy req.user.id and blocks unregistered, non-group, or cross-club score writes', async () => {
      const jwtPlayer = { id: 'u-player', role: 'PLAYER', clubId: 'club-1' };
      const score = await service.upsertScore(
        { holeId: 'hole-1', groupId: 'group-1', strokes: 4, putts: 2 },
        jwtPlayer,
      );
      expect(score.userId).toBe('u-player');

      await expect(
        service.upsertScore(
          { holeId: 'hole-1', groupId: 'group-1', userId: 'victim-1', strokes: 4 },
          jwtPlayer,
        ),
      ).rejects.toThrow(ForbiddenException);

      mockPrisma.registration.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.upsertScore(
          { holeId: 'hole-1', groupId: 'group-1', strokes: 4 },
          jwtPlayer,
        ),
      ).rejects.toThrow(ForbiddenException);

      mockPrisma.groupPlayer.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.upsertScore(
          { holeId: 'hole-1', groupId: 'group-1', strokes: 4 },
          jwtPlayer,
        ),
      ).rejects.toThrow(ForbiddenException);

      const foreignClubAdmin = {
        id: 'admin-club-2',
        role: 'CLUB_ADMIN',
        clubId: 'club-2',
      };
      await expect(
        service.upsertScore(
          { holeId: 'hole-1', groupId: 'group-1', userId: 'u-player', strokes: 3 },
          foreignClubAdmin,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks self-confirmation via req.user.id (and even SUPER_ADMIN self-confirm) plus unauthorized outsiders', async () => {
      const jwtPlayer = { id: 'u-player', role: 'PLAYER', clubId: 'club-1' };
      const score = await service.upsertScore(
        { holeId: 'hole-1', groupId: 'group-1', strokes: 4, putts: 2 },
        jwtPlayer,
      );

      // Player using real JwtStrategy shape ({ id } without userId) cannot self-confirm
      await expect(service.confirmScore(score.id, jwtPlayer)).rejects.toThrow(
        BadRequestException,
      );

      // Even SUPER_ADMIN owning the score cannot self-confirm
      await expect(
        service.confirmScore(score.id, { id: 'u-player', role: 'SUPER_ADMIN' }),
      ).rejects.toThrow(BadRequestException);

      // Stranger not in group cannot confirm
      await expect(
        service.confirmScore(score.id, { id: 'outsider-99', role: 'PLAYER' }),
      ).rejects.toThrow(ForbiddenException);

      // Foreign club admin cannot confirm
      await expect(
        service.confirmScore(score.id, {
          id: 'admin-2',
          role: 'CLUB_ADMIN',
          clubId: 'club-2',
        }),
      ).rejects.toThrow(ForbiddenException);

      // Fellow group member using { id } succeeds and writes markerId properly
      mockPrisma.user.findUnique.mockResolvedValue({
        email: 'player@club.test',
        firstName: 'Sam',
      });
      const confirmed = await service.confirmScore(score.id, {
        id: 'marker-partner',
        role: 'PLAYER',
      });
      expect(confirmed.status).toBe('CONFIRMED');
      expect(confirmed.markerId).toBe('marker-partner');
    });

    it('blocks cross-club adminOverride, unknown score IDs, bounds violations, and mass-assignment fields', async () => {
      const jwtPlayer = { id: 'u-player', role: 'PLAYER', clubId: 'club-1' };
      const score = await service.upsertScore(
        { holeId: 'hole-1', groupId: 'group-1', strokes: 5, putts: 2 },
        jwtPlayer,
      );

      await expect(
        service.adminOverride(
          'missing-score',
          { strokes: 4 },
          { id: 'super-1', role: 'SUPER_ADMIN' },
        ),
      ).rejects.toThrow(NotFoundException);

      await expect(
        service.adminOverride(
          score.id,
          { strokes: 3 },
          { id: 'admin-club-2', role: 'CLUB_ADMIN', clubId: 'club-2' },
        ),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.adminOverride(
          score.id,
          { strokes: -2 },
          { id: 'admin-club-1', role: 'CLUB_ADMIN', clubId: 'club-1' },
        ),
      ).rejects.toThrow(BadRequestException);

      const overridden = await service.adminOverride(
        score.id,
        {
          strokes: 4,
          reason: 'Scoring committee ruling',
          userId: 'hijack-user',
          holeId: 'hijack-hole',
          integrityHash: 'forged-hash',
          status: 'ENTERED',
        } as any,
        { id: 'admin-club-1', role: 'CLUB_ADMIN', clubId: 'club-1' },
      );

      expect(overridden.strokes).toBe(4);
      expect(overridden.status).toBe('LOCKED');
      expect(overridden.userId).toBe('u-player');
      expect(overridden.holeId).toBe('hole-1');
      expect(overridden.integrityHash).not.toBe('forged-hash');
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'SCORE_ADMIN_OVERRIDE',
            resource: `Score:${score.id}`,
            userId: 'admin-club-1',
          }),
        }),
      );
    });

    it('strips player email PII from findByTournament and scopes verifyScorecard to tournamentId', async () => {
      await service.findByTournament('t-123');
      const findCall = mockPrisma.score.findMany.mock.calls[0][0];
      expect(findCall.select.user.select.email).toBeUndefined();

      mockPrisma.score.findMany.mockClear();
      await service.verifyScorecard('t-123', 'u-player');
      expect(mockPrisma.score.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            userId: 'u-player',
            group: { tournamentId: 't-123' },
          },
        }),
      );
    });

    it('retrieves golfer handicap profile and formats WHS parameters correctly', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-whs-1',
        firstName: 'Tiger',
        lastName: 'Woods',
        handicap: 4.8,
        gender: 'MALE',
        profilePhoto: null,
        club: { id: 'club-1', name: 'Ikoyi Golf Club' },
      });

      mockPrisma.score.findMany.mockResolvedValue([]);

      const profile = await service.getGolferHandicapProfile('user-whs-1');
      expect(profile.userId).toBe('user-whs-1');
      expect(profile.handicapIndex).toBe(4.8);
      expect(profile.club).toBe('Ikoyi Golf Club');
      expect(profile.strokeAllocation[1]).toBeDefined();
      expect(profile.bestRoundGross).toBeNull();
      expect(profile.averageGross).toBeNull();
      expect(profile.countedRoundsCount).toBe(0);
      expect(profile.indexTrend).toEqual([]);
    });

    it('computes multi-round WHS handicap analytics, indexTrend, best/avg gross, COUNTED/EXCLUDED status, and persists updated index', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-whs-2',
        firstName: 'Sam',
        lastName: 'Player',
        handicap: 14.0,
        gender: 'MALE',
        profilePhoto: null,
        club: { id: 'club-1', name: 'Ikoyi Club 1938' },
      });

      const makeRoundScores = (
        dateIso: string,
        courseId: string,
        courseName: string,
        strokesPerHole: number,
      ) =>
        Array.from({ length: 18 }, (_, idx) => ({
          id: `sc-${dateIso}-${idx + 1}`,
          userId: 'user-whs-2',
          strokes: strokesPerHole,
          status: 'ENTERED',
          recordedAt: new Date(dateIso),
          hole: {
            id: `h-${idx + 1}`,
            number: idx + 1,
            par: 4,
            index: idx + 1,
            course: {
              id: courseId,
              name: courseName,
              par: 72,
              courseRating: 72.0,
              slopeRating: 113,
            },
          },
        }));

      const allRoundScores = [
        ...makeRoundScores('2026-10-12T10:00:00.000Z', 'c-1', 'Pebble Beach Golf Links', 4), // Gross 72, diff 0.0
        ...makeRoundScores('2026-09-28T10:00:00.000Z', 'c-2', 'Augusta National GC', 5), // Gross 90, diff 18.0
        ...makeRoundScores('2026-09-14T10:00:00.000Z', 'c-3', 'St Andrews Links (Old)', 5), // Gross 90, diff 18.0
        ...makeRoundScores('2026-08-30T10:00:00.000Z', 'c-4', 'TPC Sawgrass', 5), // Gross 90, diff 18.0
      ];

      mockPrisma.score.findMany.mockResolvedValue(allRoundScores);

      const profile = await service.getGolferHandicapProfile('user-whs-2');
      expect(profile.roundsCount).toBe(4);
      expect(profile.bestRoundGross).toBe(72);
      expect(profile.averageGross).toBe(85.5);
      expect(profile.countedRoundsCount).toBe(1);
      expect(profile.recentRounds).toHaveLength(4);
      expect(profile.recentRounds[0].status).toBe('COUNTED');
      expect(profile.recentRounds[0].day).toBe('12');
      expect(profile.recentRounds[0].month).toBe('OCT');
      expect(profile.recentRounds[1].status).toBe('EXCLUDED');
      expect(profile.indexTrend).toHaveLength(4);

      const persisted = await service.recalculateAndPersistUserHandicap('user-whs-2');
      expect(persisted).toBe(profile.calculatedIndex);
      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-whs-2' },
        data: { handicap: profile.calculatedIndex },
      });
    });

    it('computes course handicap and hole stroke allocations for a tee box', async () => {
      mockPrisma.teeBox.findUnique.mockResolvedValue({
        id: 'tb-blue',
        name: 'Blue Championship',
        slope: 125,
        rating: 72.4,
        course: { id: 'course-1', name: 'Ikoyi Golf Course', par: 72 },
      });

      const res = await service.computeCourseHandicap({
        handicapIndex: 14.2,
        teeBoxId: 'tb-blue',
        allowancePercent: 95,
      });

      // Course handicap: 14.2 * (125 / 113) + (72.4 - 72) = 15.7 + 0.4 = 16.1 -> 16
      // Playing handicap: 16 * 0.95 = 15.2 -> 15
      expect(res.courseHandicap).toBe(16);
      expect(res.playingHandicap).toBe(15);
      expect(res.holeStrokesMap[1]).toBe(1); // stroke index 1 gets 1 stroke
      expect(res.holeStrokesMap[16]).toBe(0); // stroke index 16 gets 0 strokes
    });
  });
});

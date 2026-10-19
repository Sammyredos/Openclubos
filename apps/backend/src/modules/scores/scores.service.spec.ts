import { ConfigService } from '@nestjs/config';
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
        findFirst: jest.fn(),
        findMany: jest.fn(),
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
      registration: {
        findUnique: jest.fn(),
        update: jest.fn(),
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
});

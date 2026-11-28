import { LeaderboardGateway } from './leaderboard.gateway';
import { ScoresService } from './scores.service';

describe('Cached Leaderboard & Room-Scoped Gateway', () => {
  describe('LeaderboardGateway', () => {
    it('joins and leaves tournament-scoped rooms and broadcasts only to that room', () => {
      const gateway = new LeaderboardGateway();
      const emit = jest.fn();
      const to = jest.fn(() => ({ emit }));
      gateway.server = { to } as any;

      const socket: any = { join: jest.fn(), leave: jest.fn() };
      gateway.handleJoinTournament(socket, 'tour-1');
      expect(socket.join).toHaveBeenCalledWith('tournament:tour-1');

      gateway.broadcastScoreUpdate('tour-1', { entries: [] });
      expect(to).toHaveBeenCalledWith('tournament:tour-1');
      expect(emit).toHaveBeenCalledWith('scores:tour-1', { entries: [] });
      expect(emit).toHaveBeenCalledWith('leaderboard:tour-1', { entries: [] });

      gateway.handleLeaveTournament(socket, 'tour-1');
      expect(socket.leave).toHaveBeenCalledWith('tournament:tour-1');
    });
  });

  describe('ScoresService.getCachedTournamentLeaderboard', () => {
    const prismaMock: any = {
      tournament: { findUnique: jest.fn() },
      registration: { findMany: jest.fn() },
      score: { findMany: jest.fn() },
    };
    const jobsMock: any = {};
    const gatewayMock: any = { broadcastScoreUpdate: jest.fn() };
    const configMock: any = { get: jest.fn() };

    let service: ScoresService;
    let redisMock: any;

    beforeEach(() => {
      jest.clearAllMocks();
      service = new ScoresService(prismaMock, jobsMock, gatewayMock, configMock);
      redisMock = {
        isOpen: true,
        get: jest.fn(),
        set: jest.fn(),
        del: jest.fn(),
      };
      (service as any).redisClient = redisMock;
    });

    it('returns Redis snapshot immediately on cache hit without querying PostgreSQL', async () => {
      const cachedPayload = {
        tournament: { id: 't-1', name: 'Masters 2027' },
        entries: [{ user: { id: 'u-1' }, grossStrokes: 70 }],
        cachedAt: '2026-11-28T00:00:00.000Z',
      };
      redisMock.get.mockResolvedValue(JSON.stringify(cachedPayload));

      const res = await service.getCachedTournamentLeaderboard('t-1');
      expect(res).toEqual(cachedPayload);
      expect(prismaMock.tournament.findUnique).not.toHaveBeenCalled();
      expect(prismaMock.score.findMany).not.toHaveBeenCalled();
    });

    it('computes standings in O(N+M), preserves startingDay & extraStrokes, and caches for 15s', async () => {
      redisMock.get.mockResolvedValue(null);
      prismaMock.tournament.findUnique.mockResolvedValue({
        id: 't-1',
        name: 'Masters 2027',
        status: 'ONGOING',
        scoringType: 'GROSS',
        divisions: ['Amateur', 'Guest'],
      });
      prismaMock.registration.findMany.mockResolvedValue([
        {
          id: 'reg-1',
          status: 'APPROVED',
          madeCut: true,
          extraStrokes: 2,
          playerType: 'Guest',
          startingDay: 3,
          user: {
            id: 'u-1',
            firstName: 'Isabella',
            lastName: 'Moore',
            handicap: 10.4,
            gender: 'FEMALE',
            isPro: false,
          },
        },
      ]);
      prismaMock.score.findMany.mockResolvedValue([
        {
          userId: 'u-1',
          holeId: 'h-1',
          strokes: 4,
          points: 2,
          hole: { par: 4, number: 1 },
          group: { day: 3 },
        },
      ]);

      const res = await service.getCachedTournamentLeaderboard('t-1');
      expect(res.entries).toHaveLength(1);
      expect(res.entries[0].division).toBe('Guest');
      expect(res.entries[0].startingDay).toBe(3);
      expect(res.entries[0].grossStrokes).toBe(6); // 4 strokes + 2 penalty
      expect(res.entries[0].rounds).toEqual({ 3: 4 });
      expect(redisMock.set).toHaveBeenCalledWith(
        'lb_full:t-1',
        expect.any(String),
        { EX: 15 },
      );
    });
  });
});

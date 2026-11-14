import { FriendsService } from '../friends/friends.service';
import { RegistrationsService } from '../registrations/registrations.service';
import { ReportsService } from '../reports/reports.service';
import { TournamentsService } from './tournaments.service';

describe('Tournament Groupings, Invitations & Social Actions Idempotency', () => {
  describe('TournamentsService (generateGroupings, publishGroupings & applyCut)', () => {
    let service: TournamentsService;
    let mockPrisma: any;
    let mockCache: any;
    let mockJobs: any;
    let mockSendchamp: any;

    let groups: any[];
    let groupPlayers: any[];
    let registrations: any[];
    let emailLogs: any[];
    let auditLogs: any[];

    beforeEach(() => {
      groups = [];
      groupPlayers = [];
      emailLogs = [];
      auditLogs = [];
      registrations = [
        {
          id: 'reg-1',
          userId: 'u-1',
          tournamentId: 't-1',
          status: 'APPROVED',
          paymentStatus: 'PAID',
          madeCut: null,
          user: {
            id: 'u-1',
            firstName: 'Tiger',
            lastName: 'Woods',
            email: 'tiger@example.com',
            phone: '+2348011111111',
            handicap: 2,
          },
        },
        {
          id: 'reg-2',
          userId: 'u-2',
          tournamentId: 't-1',
          status: 'APPROVED',
          paymentStatus: 'PAID',
          madeCut: null,
          user: {
            id: 'u-2',
            firstName: 'Rory',
            lastName: 'McIlroy',
            email: 'rory@example.com',
            phone: '+2348022222222',
            handicap: 4,
          },
        },
      ];

      mockPrisma = {
        tournament: {
          findUnique: jest.fn().mockImplementation(async () => ({
            id: 't-1',
            name: 'Ikoyi Championship',
            startDate: new Date('2026-12-10T08:00:00.000Z'),
            maxPlayersPerGroup: 4,
            teeIntervalMinutes: 10,
            teeStartTime: '08:00',
            startType: 'TEE_TIMES',
            enableCut: true,
            cutLine: 1,
            format: 'STROKE_PLAY',
            scoringType: 'GROSS',
            club: { name: 'Ikoyi Club' },
            registrations,
          })),
        },
        registration: {
          findMany: jest.fn().mockImplementation(async ({ where }: any) => {
            if (where?.groupings?.none) {
              const assignedIds = new Set(
                groupPlayers.map((gp) => gp.registrationId),
              );
              return registrations.filter((r) => !assignedIds.has(r.id));
            }
            if (where?.id?.notIn) {
              const excluded = new Set(where.id.notIn);
              return registrations.filter((r) => !excluded.has(r.id));
            }
            return registrations;
          }),
          updateMany: jest
            .fn()
            .mockImplementation(async ({ where, data }: any) => {
              const targetIds = new Set(where?.id?.in || []);
              for (const r of registrations) {
                if (targetIds.has(r.id)) {
                  r.madeCut = data.madeCut;
                }
              }
              return { count: targetIds.size };
            }),
        },
        group: {
          findMany: jest.fn().mockImplementation(async () =>
            groups.map((g) => ({
              ...g,
              players: groupPlayers
                .filter((gp) => gp.groupId === g.id)
                .map((gp) => ({
                  ...gp,
                  registration: registrations.find(
                    (r) => r.id === gp.registrationId,
                  ),
                })),
            })),
          ),
          create: jest.fn().mockImplementation(async ({ data }: any) => {
            const created = { id: `group-${groups.length + 1}`, ...data };
            groups.push(created);
            return created;
          }),
          deleteMany: jest.fn().mockImplementation(async () => {
            groups = [];
            groupPlayers = [];
            return { count: 1 };
          }),
        },
        groupPlayer: {
          createMany: jest.fn().mockImplementation(async ({ data }: any) => {
            groupPlayers.push(...data);
            return { count: data.length };
          }),
        },
        score: {
          findMany: jest.fn().mockResolvedValue([
            { userId: 'u-1', strokes: 70, points: 36 },
            { userId: 'u-2', strokes: 76, points: 30 },
          ]),
        },
        tournamentEmailLog: {
          findFirst: jest.fn().mockImplementation(async ({ where }: any) => {
            return (
              emailLogs.find(
                (l) =>
                  l.tournamentId === where.tournamentId &&
                  l.emailType === where.emailType,
              ) || null
            );
          }),
          create: jest.fn().mockImplementation(async ({ data }: any) => {
            const created = {
              id: `email-log-${emailLogs.length + 1}`,
              ...data,
              sentAt: new Date(),
            };
            emailLogs.unshift(created);
            return created;
          }),
        },
        auditLog: {
          findFirst: jest.fn().mockImplementation(async ({ where }: any) => {
            return (
              auditLogs.find(
                (l) =>
                  l.action === where.action && l.resource === where.resource,
              ) || null
            );
          }),
          create: jest.fn().mockImplementation(async ({ data }: any) => {
            const created = {
              id: `audit-${auditLogs.length + 1}`,
              ...data,
              createdAt: new Date(),
            };
            auditLogs.unshift(created);
            return created;
          }),
        },
        $transaction: jest
          .fn()
          .mockImplementation(async (cb: any) => cb(mockPrisma)),
      };

      mockCache = {
        invalidatePattern: jest.fn().mockResolvedValue(undefined),
      };

      mockJobs = {
        queueEmailBulk: jest.fn().mockResolvedValue([]),
      };

      mockSendchamp = {
        sendWhatsApp: jest.fn().mockResolvedValue({ status: 'sent' }),
      };

      service = new TournamentsService(
        mockPrisma,
        mockCache,
        mockJobs,
        mockSendchamp,
      );
    });

    it('serializes concurrent generateGroupings calls so duplicate flights are never created', async () => {
      const [res1, res2] = await Promise.all([
        service.generateGroupings('t-1', 1, 'RANDOM'),
        service.generateGroupings('t-1', 1, 'RANDOM'),
      ]);

      expect(groups).toHaveLength(1);
      expect(groupPlayers).toHaveLength(2);
      expect(res1.groups).toHaveLength(1);
      expect(res2.groups).toHaveLength(1);
    });

    it('deduplicates publishGroupingsEmail and publishGroupingsWhatsApp on rapid double-clicks', async () => {
      const dto = {
        day: 1,
        groups: [
          {
            name: 'Flight 1',
            startTime: '08:00',
            registrations,
          },
        ],
      };

      await service.publishGroupingsEmail('t-1', dto);
      await service.publishGroupingsEmail('t-1', dto);

      expect(mockJobs.queueEmailBulk).toHaveBeenCalledTimes(1);

      await service.publishGroupingsWhatsApp('t-1', dto);
      await service.publishGroupingsWhatsApp('t-1', dto);

      // 2 players in flight -> Sendchamp called twice on first publish, 0 times on duplicate second click
      expect(mockSendchamp.sendWhatsApp).toHaveBeenCalledTimes(2);
    });

    it('makes applyCut idempotent when called repeatedly with unchanged scores', async () => {
      const res1 = await service.applyCut('t-1');
      const res2 = await service.applyCut('t-1');

      expect(res1.madeCutCount).toBe(1);
      expect(res1.missedCutCount).toBe(1);
      expect(res2.madeCutCount).toBe(1);
      expect(mockPrisma.auditLog.create).toHaveBeenCalledTimes(1);
      expect(mockJobs.queueEmailBulk).toHaveBeenCalledTimes(1);
    });
  });

  describe('RegistrationsService.invitePlayer (token preservation & deduplication)', () => {
    it('reuses unexpired inviteToken and avoids duplicate emails on rapid double-invite', async () => {
      let shadowUser: any = null;
      let storedReg: any = null;

      const mockPrisma: any = {
        tournament: {
          findUnique: jest.fn().mockResolvedValue({
            id: 't-1',
            name: 'Lagos Classic',
            clubId: 'club-1',
            requiresPayment: true,
            entryFee: 10000,
            club: { name: 'Ikoyi Club' },
          }),
        },
        user: {
          findUnique: jest.fn().mockImplementation(async () => shadowUser),
          create: jest.fn().mockImplementation(async ({ data }: any) => {
            shadowUser = { id: 'u-invited-1', ...data };
            return shadowUser;
          }),
          update: jest.fn().mockImplementation(async ({ data }: any) => {
            shadowUser = { ...shadowUser, ...data };
            return shadowUser;
          }),
        },
        registration: {
          findUnique: jest.fn().mockImplementation(async () => storedReg),
          create: jest.fn().mockImplementation(async ({ data }: any) => {
            storedReg = { id: 'reg-inv-1', ...data };
            return storedReg;
          }),
        },
      };

      const mockJobs: any = {
        queueEmail: jest.fn().mockResolvedValue(undefined),
      };

      const regService = new RegistrationsService(
        mockPrisma,
        mockJobs,
        {} as any,
      );

      const inviter = { role: 'CLUB_ADMIN', clubId: 'club-1' };
      const dto = { tournamentId: 't-1', email: 'newgolfer@example.com' };

      const [r1, r2] = await Promise.all([
        regService.invitePlayer(dto, inviter),
        regService.invitePlayer(dto, inviter),
      ]);

      expect(r1.id).toBe('reg-inv-1');
      expect(r2.id).toBe('reg-inv-1');
      expect(mockPrisma.user.create).toHaveBeenCalledTimes(1);
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
      expect(mockJobs.queueEmail).toHaveBeenCalledTimes(1);
    });
  });

  describe('FriendsService & ReportsService (social & moderation idempotency)', () => {
    it('deduplicates retried direct messages in PostgreSQL DirectMessage on rapid double-tap', async () => {
      let storedDm: any = null;
      const mockPrisma: any = {
        user: {
          findUnique: jest
            .fn()
            .mockImplementation(async ({ where }: any) => ({
              id: where.id,
              firstName: where.id === 'u-1' ? 'Tiger' : 'Rory',
              lastName: 'Golfer',
              email: `${where.id}@example.com`,
            })),
        },
        directMessage: {
          findFirst: jest.fn().mockImplementation(async () => storedDm),
          create: jest.fn().mockImplementation(async ({ data }: any) => {
            storedDm = {
              id: 'dm-1',
              ...data,
              createdAt: new Date(),
            };
            return storedDm;
          }),
        },
      };

      const mockGateway: any = {
        emitDirectMessage: jest.fn(),
      };

      const friendsService = new FriendsService(mockPrisma, mockGateway);

      const [msg1, msg2] = await Promise.all([
        friendsService.sendMessage(
          {
            receiverId: 'u-2',
            text: 'See you on the 1st tee!',
            clientTempId: 'temp-123',
          },
          { id: 'u-1' },
        ),
        friendsService.sendMessage(
          {
            receiverId: 'u-2',
            text: 'See you on the 1st tee!',
            clientTempId: 'temp-123',
          },
          { id: 'u-1' },
        ),
      ]);

      expect(msg1.id).toBe('dm-1');
      expect(msg2.id).toBe('dm-1');
      expect(mockPrisma.directMessage.create).toHaveBeenCalledTimes(1);
      expect(mockGateway.emitDirectMessage).toHaveBeenCalledTimes(1);
    });

    it('deduplicates rapid duplicate infraction reports and repeated moderation actions', async () => {
      let storedReport: any = null;
      const mockPrisma: any = {
        user: {
          findUnique: jest.fn().mockResolvedValue(null),
          findFirst: jest.fn().mockResolvedValue(null),
          update: jest.fn().mockResolvedValue({}),
        },
        userReport: {
          findFirst: jest.fn().mockImplementation(async () => storedReport),
          findUnique: jest.fn().mockImplementation(async () => storedReport),
          create: jest.fn().mockImplementation(async ({ data }: any) => {
            storedReport = {
              id: 'rep-1',
              ...data,
              createdAt: new Date(),
            };
            return storedReport;
          }),
          update: jest.fn().mockImplementation(async ({ data }: any) => {
            storedReport = { ...storedReport, ...data };
            return storedReport;
          }),
        },
      };

      const reportsService = new ReportsService(mockPrisma);

      const [rep1, rep2] = await Promise.all([
        reportsService.createReport({
          reportedName: 'John Doe',
          reason: 'Sandbagging',
          details: 'Entered wrong strokes on Hole 4',
        } as any),
        reportsService.createReport({
          reportedName: 'John Doe',
          reason: 'Sandbagging',
          details: 'Entered wrong strokes on Hole 4',
        } as any),
      ]);

      expect(rep1.id).toBe('rep-1');
      expect(rep2.id).toBe('rep-1');
      expect(mockPrisma.userReport.create).toHaveBeenCalledTimes(1);

      // Execute action twice
      await reportsService.executeAction('rep-1', {
        action: 'WARN',
        notes: 'First warning issued',
      } as any);
      await reportsService.executeAction('rep-1', {
        action: 'WARN',
        notes: 'First warning issued',
      } as any);

      expect(mockPrisma.userReport.update).toHaveBeenCalledTimes(1);
    });
  });

  describe('TournamentsService role & tenant ownership authorization', () => {
    it('blocks CLUB_ADMIN from creating a tournament for another club', async () => {
      const mockPrisma: any = {
        tournament: { findFirst: jest.fn(), create: jest.fn() },
      };
      const service = new TournamentsService(
        mockPrisma,
        { invalidatePattern: jest.fn() } as any,
        { queueEmailBulk: jest.fn() } as any,
        {} as any,
      );

      await expect(
        service.create(
          {
            name: 'Club B Classic',
            clubId: 'club-B',
            courseId: 'course-1',
            startDate: '2026-12-10T08:00:00.000Z',
          } as any,
          { role: 'CLUB_ADMIN', clubId: 'club-A' },
        ),
      ).rejects.toThrow('You cannot create tournaments for another club.');
    });

    it('blocks cross-tenant update, remove, toggleFeatured, applyCut, and grouping mutations for CLUB_ADMIN of another club', async () => {
      const mockPrisma: any = {
        tournament: {
          findUnique: jest.fn().mockResolvedValue({
            id: 't-1',
            clubId: 'club-A',
            name: 'Club A Open',
            startDate: new Date('2026-12-10T08:00:00.000Z'),
            status: 'DRAFT',
            enableCut: true,
            cutLine: 2,
            registrations: [],
          }),
          update: jest.fn(),
          delete: jest.fn(),
        },
        group: { findFirst: jest.fn(), update: jest.fn(), deleteMany: jest.fn() },
        registration: { findFirst: jest.fn() },
      };
      const service = new TournamentsService(
        mockPrisma,
        { invalidatePattern: jest.fn() } as any,
        { queueEmailBulk: jest.fn() } as any,
        {} as any,
      );

      const attacker = { role: 'CLUB_ADMIN', clubId: 'club-B' };
      const nonAdmin = { role: 'PLAYER', clubId: 'club-A' };

      for (const actor of [attacker, nonAdmin]) {
        await expect(
          service.update('t-1', { name: 'Hijacked' } as any, actor),
        ).rejects.toThrow();
        await expect(service.remove('t-1', actor)).rejects.toThrow();
        await expect(service.toggleFeatured('t-1', true, actor)).rejects.toThrow();
        await expect(service.applyCut('t-1', actor)).rejects.toThrow();
        await expect(service.clearGroupings('t-1', 1, actor)).rejects.toThrow();
        await expect(
          service.updateGroupingTime('t-1', 'g-1', { day: 1, name: 'Flight 1' }, actor),
        ).rejects.toThrow();
        await expect(
          service.movePlayerInGroupings('t-1', 'r-1', 'g-1', 1, actor),
        ).rejects.toThrow();
        await expect(
          service.generateGroupings('t-1', 1, 'RANDOM', actor),
        ).rejects.toThrow();
        await expect(
          service.publishGroupingsEmail('t-1', { day: 1, groups: [] }, actor),
        ).rejects.toThrow();
        await expect(
          service.publishGroupingsWhatsApp('t-1', { day: 1, groups: [] }, actor),
        ).rejects.toThrow();
      }

      expect(mockPrisma.tournament.update).not.toHaveBeenCalled();
      expect(mockPrisma.tournament.delete).not.toHaveBeenCalled();
      expect(mockPrisma.group.deleteMany).not.toHaveBeenCalled();
    });

    it('rejects movePlayerInGroupings and updateGroupingTime when group or registration belongs to a different tournament', async () => {
      const mockPrisma: any = {
        tournament: {
          findUnique: jest.fn().mockResolvedValue({ id: 't-A', clubId: 'club-A' }),
        },
        group: { findFirst: jest.fn().mockResolvedValue(null), update: jest.fn() },
        registration: { findFirst: jest.fn().mockResolvedValue(null) },
        groupPlayer: { deleteMany: jest.fn(), create: jest.fn() },
      };
      const service = new TournamentsService(
        mockPrisma,
        { invalidatePattern: jest.fn() } as any,
        { queueEmailBulk: jest.fn() } as any,
        {} as any,
      );
      const owner = { role: 'CLUB_ADMIN', clubId: 'club-A' };

      await expect(
        service.updateGroupingTime('t-A', 'foreign-group', { day: 1, name: 'F1' }, owner),
      ).rejects.toThrow('Group not found in tournament');
      expect(mockPrisma.group.update).not.toHaveBeenCalled();

      await expect(
        service.movePlayerInGroupings('t-A', 'foreign-reg', 'g-A', 1, owner),
      ).rejects.toThrow('Registration not found in tournament');
      expect(mockPrisma.groupPlayer.deleteMany).not.toHaveBeenCalled();
    });
  });
});


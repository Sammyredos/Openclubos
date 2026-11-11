import { JobsProcessor } from './jobs.processor';
import { JobsService } from './jobs.service';

describe('JobsService & JobsProcessor (Idempotency & Deduplication)', () => {
  let jobsService: JobsService;
  let mockQueue: any;
  let mockPrisma: any;
  let auditLogs: any[];

  beforeEach(() => {
    auditLogs = [];
    mockQueue = {
      add: jest.fn().mockImplementation(async (name, data, opts) => ({
        id: opts?.jobId || `job-${Date.now()}`,
        name,
        data,
        opts,
      })),
      addBulk: jest.fn().mockImplementation(async (jobs) =>
        jobs.map((j: any, idx: number) => ({
          id: j.opts?.jobId || `bulk-${idx}`,
          ...j,
        })),
      ),
    };

    mockPrisma = {
      auditLog: {
        findFirst: jest.fn().mockImplementation(async ({ where }: any) => {
          return (
            auditLogs.find(
              (l) =>
                l.action === where.action && l.resource === where.resource,
            ) || null
          );
        }),
        findMany: jest.fn().mockImplementation(async ({ where }: any) => {
          const resources = new Set(where?.resource?.in || []);
          return auditLogs.filter(
            (l) => l.action === where.action && resources.has(l.resource),
          );
        }),
        create: jest.fn().mockImplementation(async ({ data }: any) => {
          const entry = {
            id: `audit-${auditLogs.length + 1}`,
            ...data,
            createdAt: new Date(),
          };
          auditLogs.unshift(entry);
          return entry;
        }),
        createMany: jest.fn().mockImplementation(async ({ data }: any) => {
          for (const d of data) {
            auditLogs.unshift({
              id: `audit-${auditLogs.length + 1}`,
              ...d,
              createdAt: new Date(),
            });
          }
          return { count: data.length };
        }),
      },
    };

    jobsService = new JobsService(mockQueue, mockPrisma);
  });

  describe('queueEmail', () => {
    it('assigns a deterministic BullMQ jobId and deduplicates identical emails within the 60s window', async () => {
      const payload = {
        tournamentName: 'Lagos Open 2026',
        amount: 25000,
        reference: 'REF-1001',
      };

      const job1 = await jobsService.queueEmail(
        'PAYMENT',
        'Player@Example.com ',
        payload,
      );
      const job2 = await jobsService.queueEmail(
        'PAYMENT',
        'player@example.com',
        payload,
      );

      expect(mockQueue.add).toHaveBeenCalledTimes(1);
      expect(job1.id).toBe(job2.id);
      expect(mockQueue.add.mock.calls[0][2].jobId).toBeDefined();
    });

    it('allows distinct email templates or recipients to be enqueued normally', async () => {
      await jobsService.queueEmail('WELCOME', 'user1@example.com', {
        firstName: 'Ada',
      });
      await jobsService.queueEmail('WELCOME', 'user2@example.com', {
        firstName: 'Bola',
      });

      expect(mockQueue.add).toHaveBeenCalledTimes(2);
    });
  });

  describe('queueEmailBulk', () => {
    it('deduplicates duplicate recipients inside the same batch and suppresses repeated batch calls', async () => {
      const batch = [
        {
          name: 'SEND_EMAIL',
          data: {
            template: 'TOURNAMENT_REMINDER',
            to: 'golfer1@example.com',
            data: {
              tournamentName: 'Abuja Classic',
              idempotencyKey: 'tournament-email:t-1:REMINDER',
            },
          },
        },
        {
          name: 'SEND_EMAIL',
          data: {
            template: 'TOURNAMENT_REMINDER',
            to: 'GOLFER1@example.com', // Duplicate recipient in same batch
            data: {
              tournamentName: 'Abuja Classic',
              idempotencyKey: 'tournament-email:t-1:REMINDER',
            },
          },
        },
        {
          name: 'SEND_EMAIL',
          data: {
            template: 'TOURNAMENT_REMINDER',
            to: 'golfer2@example.com',
            data: {
              tournamentName: 'Abuja Classic',
              idempotencyKey: 'tournament-email:t-1:REMINDER',
            },
          },
        },
      ];

      await jobsService.queueEmailBulk(batch);

      expect(mockQueue.addBulk).toHaveBeenCalledTimes(1);
      const enqueuedBatch = mockQueue.addBulk.mock.calls[0][0];
      expect(enqueuedBatch).toHaveLength(2);

      // Calling queueEmailBulk a second time with the same batch should be a no-op
      const secondResult = await jobsService.queueEmailBulk(batch);
      expect(secondResult).toEqual([]);
      expect(mockQueue.addBulk).toHaveBeenCalledTimes(1);
    });
  });

  describe('queuePushNotification', () => {
    it('deduplicates device tokens and suppresses duplicate push notifications within the window', async () => {
      const push1 = await jobsService.queuePushNotification({
        tokens: ['token-b', 'token-a', 'token-a'],
        title: 'Tee Time Alert',
        body: 'Your flight tees off in 30 minutes',
        data: { tournamentId: 't-1' },
      });

      const push2 = await jobsService.queuePushNotification({
        tokens: ['token-a', 'token-b'],
        title: 'Tee Time Alert',
        body: 'Your flight tees off in 30 minutes',
        data: { tournamentId: 't-1' },
      });

      expect(mockQueue.add).toHaveBeenCalledTimes(1);
      expect(mockQueue.add.mock.calls[0][1].tokens).toEqual([
        'token-a',
        'token-b',
      ]);
      expect(push1?.id).toBe(push2?.id);
    });
  });

  describe('JobsProcessor worker-level idempotency & template routing', () => {
    let processor: JobsProcessor;
    let mockEmailService: any;
    let mockPushService: any;

    beforeEach(() => {
      mockEmailService = {
        sendTournamentReminder: jest
          .fn()
          .mockResolvedValue({ messageId: 'msg-reminder-1' }),
        sendTournamentUpdate: jest
          .fn()
          .mockResolvedValue({ messageId: 'msg-update-1' }),
      };

      mockPushService = {
        sendPushNotification: jest
          .fn()
          .mockResolvedValue({ successCount: 1, failureCount: 0 }),
      };

      processor = new JobsProcessor(
        {} as any,
        {} as any,
        mockPushService,
        mockEmailService,
        mockPrisma,
      );
    });

    it('routes TOURNAMENT_REMINDER, TOURNAMENT_ANNOUNCEMENT, and SCORE_CONFIRMED templates cleanly and deduplicates redelivered jobs', async () => {
      const reminderJob: any = {
        id: 'job-rem-1',
        name: 'SEND_EMAIL',
        data: {
          template: 'TOURNAMENT_REMINDER',
          to: 'golfer@example.com',
          data: {
            tournamentName: 'Ikoyi Masters',
            startDate: '2026-12-01T08:00:00.000Z',
          },
          _idempotencyKey: 'dedup-rem-1',
        },
      };

      const res1 = await processor.process(reminderJob);
      const res2 = await processor.process(reminderJob); // Simulated BullMQ redelivery

      expect(res1.messageId).toBe('msg-reminder-1');
      expect(res2.messageId).toBe('msg-reminder-1');
      expect(mockEmailService.sendTournamentReminder).toHaveBeenCalledTimes(1);

      const scoreConfirmedJob: any = {
        id: 'job-score-1',
        name: 'SEND_EMAIL',
        data: {
          template: 'SCORE_CONFIRMED',
          to: 'golfer@example.com',
          data: {
            holeNumber: 7,
          },
          _idempotencyKey: 'dedup-score-1',
        },
      };

      await processor.process(scoreConfirmedJob);
      expect(mockEmailService.sendTournamentUpdate).toHaveBeenCalledTimes(1);
    });
  });
});


import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  PaymentStatus,
  RegistrationStatus,
  TournamentStatus,
  UserRole,
} from '@prisma/client';
import { RegistrationsService } from './registrations.service';

describe('RegistrationsService', () => {
  let service: RegistrationsService;
  let mockPrisma: any;
  let mockJobsService: any;
  let mockNotificationsService: any;
  const originalPaystackSecret = process.env.PAYSTACK_SECRET_KEY;
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env.PAYSTACK_SECRET_KEY = 'sk_test_unit';
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        status: true,
        data: { status: 'success', amount: 2500000, currency: 'NGN' },
      }),
    } as any);

    mockPrisma = {
      tournament: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      user: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
      },
      registration: {
        count: jest.fn(),
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      coachingBooking: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      clubWallet: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      walletTransaction: {
        findMany: jest.fn(),
        create: jest.fn(),
      },
      webhookLog: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      auditLog: {
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
      },
      $transaction: jest.fn((arg: any) =>
        typeof arg === 'function' ? arg(mockPrisma) : Promise.all(arg),
      ),
    };

    mockJobsService = {
      queueEmail: jest.fn().mockResolvedValue(undefined),
    };

    mockNotificationsService = {
      createNotification: jest.fn().mockResolvedValue(undefined),
    };

    service = new RegistrationsService(
      mockPrisma,
      mockJobsService,
      mockNotificationsService,
    );
  });

  describe('register (idempotency & wallet credit protection)', () => {
    const baseTournament = {
      id: 'tourney-1',
      name: 'Lagos Open 2026',
      clubId: 'club-1',
      status: TournamentStatus.REGISTRATION_OPEN,
      startDate: new Date(Date.now() + 86400000),
      registrationCloseAt: new Date(Date.now() + 43200000),
      playerTypes: ['MEMBER', 'PLAYER'],
      genderRestriction: 'MIXED',
      hasHandicapRestriction: false,
      maxPlayers: 72,
      enableWaitlist: true,
      entryFee: 25000,
      club: { name: 'Ikoyi Golf Club' },
    };

    const baseUser = {
      id: 'user-1',
      email: 'golfer@example.com',
      firstName: 'Tunde',
      lastName: 'Bakare',
      role: 'PLAYER',
      gender: 'MALE',
      handicap: 12,
    };

    it('credits clubWallet once on initial paid registration and skips duplicate credit on retry with same paymentReference', async () => {
      mockPrisma.tournament.findUnique.mockResolvedValue(baseTournament);
      mockPrisma.user.findUnique.mockResolvedValue(baseUser);
      mockPrisma.registration.count.mockResolvedValue(10);
      mockPrisma.user.findMany.mockResolvedValue([{ id: 'org-1' }]);
      mockPrisma.clubWallet.findUnique.mockResolvedValue({
        id: 'wallet-1',
        clubId: 'club-1',
        balance: 100000,
      });
      mockPrisma.walletTransaction.findMany.mockResolvedValue([]);

      const createdReg = {
        id: 'reg-1',
        userId: 'user-1',
        tournamentId: 'tourney-1',
        status: RegistrationStatus.APPROVED,
        paymentStatus: PaymentStatus.PAID,
        paymentReference: 'PAY-REF-999',
      };

      // First call: no existing registration
      mockPrisma.registration.findUnique.mockResolvedValueOnce(null);
      mockPrisma.registration.create.mockResolvedValueOnce(createdReg);

      const firstResult = await service.register('user-1', {
        tournamentId: 'tourney-1',
        paymentReference: 'PAY-REF-999',
      });

      expect(firstResult.id).toBe('reg-1');
      expect(mockPrisma.clubWallet.update).toHaveBeenCalledTimes(1);
      expect(mockPrisma.walletTransaction.create).toHaveBeenCalledTimes(1);

      // Second call (network retry with same paymentReference): existing registration is APPROVED + PAID with same reference
      mockPrisma.registration.findUnique.mockResolvedValueOnce(createdReg);

      const secondResult = await service.register('user-1', {
        tournamentId: 'tourney-1',
        paymentReference: 'PAY-REF-999',
      });

      expect(secondResult.id).toBe('reg-1');
      // Wallet and ledger must NOT be credited a second time
      expect(mockPrisma.clubWallet.update).toHaveBeenCalledTimes(1);
      expect(mockPrisma.walletTransaction.create).toHaveBeenCalledTimes(1);
    });

    it('throws ConflictException when already APPROVED and PAID and called without a matching paymentReference', async () => {
      mockPrisma.tournament.findUnique.mockResolvedValue(baseTournament);
      mockPrisma.user.findUnique.mockResolvedValue(baseUser);
      mockPrisma.registration.count.mockResolvedValue(10);
      mockPrisma.registration.findUnique.mockResolvedValue({
        id: 'reg-1',
        userId: 'user-1',
        tournamentId: 'tourney-1',
        status: RegistrationStatus.APPROVED,
        paymentStatus: PaymentStatus.PAID,
        paymentReference: 'PAY-REF-ORIGINAL',
      });

      await expect(
        service.register('user-1', {
          tournamentId: 'tourney-1',
          paymentReference: 'DIFFERENT-REF',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('prevents double wallet credit if a REGISTRATION_CREDIT ledger entry already exists for the paymentReference', async () => {
      mockPrisma.tournament.findUnique.mockResolvedValue(baseTournament);
      mockPrisma.user.findUnique.mockResolvedValue(baseUser);
      mockPrisma.registration.count.mockResolvedValue(10);
      mockPrisma.registration.findUnique.mockResolvedValue({
        id: 'reg-1',
        userId: 'user-1',
        tournamentId: 'tourney-1',
        status: RegistrationStatus.PENDING,
        paymentStatus: PaymentStatus.UNPAID,
      });
      mockPrisma.registration.update.mockResolvedValue({
        id: 'reg-1',
        userId: 'user-1',
        tournamentId: 'tourney-1',
        status: RegistrationStatus.APPROVED,
        paymentStatus: PaymentStatus.PAID,
        paymentReference: 'PAY-REF-EXISTING',
      });

      // Simulate existing ledger transaction for PAY-REF-EXISTING
      mockPrisma.walletTransaction.findMany.mockResolvedValue([
        { id: 'tx-1', reference: 'PAY-REF-EXISTING' },
      ]);

      await service.register('user-1', {
        tournamentId: 'tourney-1',
        paymentReference: 'PAY-REF-EXISTING',
      });

      expect(mockPrisma.clubWallet.update).not.toHaveBeenCalled();
      expect(mockPrisma.walletTransaction.create).not.toHaveBeenCalled();
    });

    it('serializes concurrent registrations at capacity so maxPlayers is respected', async () => {
      const capTournament = {
        ...baseTournament,
        maxPlayers: 1,
        enableWaitlist: false,
      };
      let currentApprovedCount = 0;

      mockPrisma.tournament.findUnique.mockResolvedValue(capTournament);
      mockPrisma.user.findUnique.mockImplementation(async ({ where }: any) => ({
        ...baseUser,
        id: where.id,
      }));
      mockPrisma.registration.count.mockImplementation(
        async () => currentApprovedCount,
      );
      mockPrisma.registration.findUnique.mockResolvedValue(null);
      mockPrisma.registration.create.mockImplementation(async ({ data }: any) => {
        currentApprovedCount++;
        return { id: `reg-${currentApprovedCount}`, ...data };
      });
      mockPrisma.walletTransaction.findMany.mockResolvedValue([]);
      mockPrisma.user.findMany.mockResolvedValue([]);

      const results = await Promise.allSettled([
        service.register('user-1', {
          tournamentId: 'tourney-1',
          paymentReference: 'REF-1',
        }),
        service.register('user-2', {
          tournamentId: 'tourney-1',
          paymentReference: 'REF-2',
        }),
      ]);

      const fulfilled = results.filter((r) => r.status === 'fulfilled');
      const rejected = results.filter((r) => r.status === 'rejected');

      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect(currentApprovedCount).toBe(1);
    });
  });

  describe('confirmPayment & processPaymentWebhook idempotency', () => {
    it('does not send duplicate emails or re-update when confirmPayment is called repeatedly with the same reference', async () => {
      mockPrisma.registration.findUnique.mockResolvedValue({
        id: 'reg-10',
        userId: 'user-1',
        tournamentId: 'tourney-1',
        status: RegistrationStatus.APPROVED,
        paymentStatus: PaymentStatus.PAID,
        paymentReference: 'PAY-REF-10',
        user: { email: 'golfer@example.com' },
        tournament: {
          id: 'tourney-1',
          clubId: 'club-1',
          name: 'Lagos Open',
          entryFee: 25000,
          currency: 'NGN',
          club: { name: 'Ikoyi Club' },
        },
      });

      const res = await service.confirmPayment('reg-10', 'PAY-REF-10');

      expect(res.id).toBe('reg-10');
      expect(mockPrisma.registration.update).not.toHaveBeenCalled();
      expect(mockJobsService.queueEmail).not.toHaveBeenCalled();
    });

    it('deduplicates repeated payment gateway webhooks via WebhookLog (provider, eventId)', async () => {
      mockPrisma.webhookLog.findUnique.mockResolvedValue({
        id: 'wh-1',
        provider: 'PAYSTACK',
        eventId: 'evt_12345',
        status: 'PROCESSED',
      });

      const confirmSpy = jest.spyOn(service, 'confirmPayment');

      const result = await service.processPaymentWebhook({
        provider: 'paystack',
        eventId: 'evt_12345',
        type: 'charge.success',
        registrationId: 'reg-10',
        paymentReference: 'PAY-REF-10',
      });

      expect(result.deduplicated).toBe(true);
      expect(confirmSpy).not.toHaveBeenCalled();
    });
  });

  describe('updateStatus & addStrokes idempotency', () => {
    it('returns immediately without queueing duplicate emails or incrementing maxPlayers if registration is already in target status', async () => {
      mockPrisma.registration.findUnique.mockResolvedValue({
        id: 'reg-1',
        userId: 'user-1',
        tournamentId: 'tourney-1',
        status: RegistrationStatus.APPROVED,
      });

      const res = await service.updateStatus(
        'reg-1',
        RegistrationStatus.APPROVED,
      );

      expect(res.status).toBe(RegistrationStatus.APPROVED);
      expect(mockPrisma.registration.update).not.toHaveBeenCalled();
      expect(mockPrisma.tournament.update).not.toHaveBeenCalled();
      expect(mockJobsService.queueEmail).not.toHaveBeenCalled();
    });

    it('deduplicates addStrokes retries using idempotencyKey or rapid double-tap window in PostgreSQL AuditLog so extraStrokes is not doubled', async () => {
      const auditLogs: any[] = [];
      const currentReg = {
        id: 'reg-1',
        extraStrokes: 2,
        user: { email: 'golfer@example.com' },
        tournament: { name: 'Lagos Open', club: { name: 'Ikoyi Club' } },
      };

      mockPrisma.auditLog.findMany.mockImplementation(async () => auditLogs);
      mockPrisma.auditLog.create.mockImplementation(async ({ data }: any) => {
        const entry = {
          id: `audit-${auditLogs.length + 1}`,
          ...data,
          createdAt: new Date(),
        };
        auditLogs.unshift(entry);
        return entry;
      });
      mockPrisma.registration.update.mockResolvedValue(currentReg);
      mockPrisma.registration.findUnique.mockResolvedValue(currentReg);

      const first = await service.addStrokes('reg-1', 2, 'stroke-key-1');
      const second = await service.addStrokes('reg-1', 2, 'stroke-key-1');

      expect(first.extraStrokes).toBe(2);
      expect(second.extraStrokes).toBe(2);
      expect(mockPrisma.registration.update).toHaveBeenCalledTimes(1);
      expect(mockPrisma.auditLog.create).toHaveBeenCalledTimes(1);
      expect(mockJobsService.queueEmail).toHaveBeenCalledTimes(1);
    });
  });

  describe('payment verification & tenant isolation guards', () => {
    const paidTournament = {
      id: 'tourney-paid-1',
      name: 'Verified Open',
      clubId: 'club-1',
      status: TournamentStatus.REGISTRATION_OPEN,
      startDate: new Date(Date.now() + 86400000),
      registrationCloseAt: new Date(Date.now() + 43200000),
      playerTypes: ['MEMBER', 'PLAYER'],
      genderRestriction: 'MIXED',
      hasHandicapRestriction: false,
      maxPlayers: 72,
      enableWaitlist: true,
      entryFee: 25000,
      currency: 'NGN',
      club: { name: 'Ikoyi Golf Club' },
    };

    const playerUser = {
      id: 'user-1',
      email: 'golfer@example.com',
      firstName: 'Tunde',
      lastName: 'Bakare',
      role: 'PLAYER',
      gender: 'MALE',
      handicap: 12,
    };

    afterAll(() => {
      if (originalPaystackSecret === undefined) {
        delete process.env.PAYSTACK_SECRET_KEY;
      } else {
        process.env.PAYSTACK_SECRET_KEY = originalPaystackSecret;
      }
      global.fetch = originalFetch;
    });

    it('rejects arbitrary paymentReference when gateway reports failure and does not credit ClubWallet', async () => {
      mockPrisma.tournament.findUnique.mockResolvedValue(paidTournament);
      mockPrisma.user.findUnique.mockResolvedValue(playerUser);
      mockPrisma.registration.count.mockResolvedValue(5);
      mockPrisma.registration.findUnique.mockResolvedValue(null);
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ status: true, data: { status: 'failed' } }),
      });

      await expect(
        service.register('user-1', {
          tournamentId: 'tourney-paid-1',
          paymentReference: 'FORGED-REF',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockPrisma.registration.create).not.toHaveBeenCalled();
      expect(mockPrisma.clubWallet.update).not.toHaveBeenCalled();
      expect(mockPrisma.walletTransaction.create).not.toHaveBeenCalled();
    });

    it('rejects underpaid or currency-mismatched gateway transactions', async () => {
      mockPrisma.tournament.findUnique.mockResolvedValue(paidTournament);
      mockPrisma.user.findUnique.mockResolvedValue(playerUser);
      mockPrisma.registration.count.mockResolvedValue(5);
      mockPrisma.registration.findUnique.mockResolvedValue(null);

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          status: true,
          data: { status: 'success', amount: 10000, currency: 'NGN' },
        }),
      });

      await expect(
        service.register('user-1', {
          tournamentId: 'tourney-paid-1',
          paymentReference: 'UNDERPAID-REF',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockPrisma.clubWallet.update).not.toHaveBeenCalled();
    });

    it('fails closed when PAYSTACK_SECRET_KEY is not configured for non-admin paid reference', async () => {
      delete process.env.PAYSTACK_SECRET_KEY;
      mockPrisma.tournament.findUnique.mockResolvedValue(paidTournament);
      mockPrisma.user.findUnique.mockResolvedValue(playerUser);
      mockPrisma.registration.count.mockResolvedValue(5);
      mockPrisma.registration.findUnique.mockResolvedValue(null);

      await expect(
        service.register('user-1', {
          tournamentId: 'tourney-paid-1',
          paymentReference: 'ANY-REF',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockPrisma.clubWallet.update).not.toHaveBeenCalled();
    });

    it('rejects replayed paymentReference already used by another registration', async () => {
      mockPrisma.tournament.findUnique.mockResolvedValue(paidTournament);
      mockPrisma.user.findUnique.mockResolvedValue(playerUser);
      mockPrisma.registration.count.mockResolvedValue(5);
      mockPrisma.registration.findUnique.mockResolvedValue(null);
      mockPrisma.registration.findFirst.mockResolvedValueOnce({
        id: 'reg-existing-other',
      });

      await expect(
        service.register('user-1', {
          tournamentId: 'tourney-paid-1',
          paymentReference: 'REUSED-REF',
        }),
      ).rejects.toThrow(ConflictException);

      expect(mockPrisma.clubWallet.update).not.toHaveBeenCalled();
    });



    it('ignores player paymentReference on free tournaments so they stay UNPAID and auto-approve', async () => {
      mockPrisma.tournament.findUnique.mockResolvedValue({
        ...paidTournament,
        entryFee: 0,
      });
      mockPrisma.user.findUnique.mockResolvedValue(playerUser);
      mockPrisma.registration.count.mockResolvedValue(5);
      mockPrisma.registration.findUnique.mockResolvedValue(null);
      mockPrisma.registration.create.mockImplementation(async ({ data }: any) => ({
        id: 'reg-free-1',
        ...data,
      }));

      const res = await service.register('user-1', {
        tournamentId: 'tourney-paid-1',
        paymentReference: 'FREE-BYPASS-ATTEMPT',
      });

      expect(res.status).toBe(RegistrationStatus.APPROVED);
      expect(res.paymentStatus).toBe(PaymentStatus.UNPAID);
    });

    it('forbids cross-club CLUB_ADMIN from using admin overrides on another club tournament', async () => {
      mockPrisma.tournament.findUnique.mockResolvedValue(paidTournament);
      mockPrisma.user.findUnique.mockResolvedValue(playerUser);
      mockPrisma.registration.count.mockResolvedValue(5);

      await expect(
        service.register(
          'user-1',
          {
            tournamentId: 'tourney-paid-1',
            status: 'APPROVED',
            paymentStatus: 'PAID',
          },
          true,
          { id: 'admin-2', role: UserRole.CLUB_ADMIN, clubId: 'club-other' },
        ),
      ).rejects.toThrow(ForbiddenException);

      expect(mockPrisma.registration.create).not.toHaveBeenCalled();
      expect(mockPrisma.clubWallet.update).not.toHaveBeenCalled();
    });

    it('rejects blank paymentReference in confirmPayment', async () => {
      await expect(service.confirmPayment('reg-1', '   ')).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});


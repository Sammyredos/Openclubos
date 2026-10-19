import { BadRequestException, NotFoundException } from '@nestjs/common';
import { WithdrawalStatus } from '@prisma/client';
import { WithdrawalsService } from './withdrawals.service';

describe('WithdrawalsService', () => {
  let service: WithdrawalsService;
  let mockPrisma: any;
  let mockJobsService: any;
  let mockEmailService: any;
  let mockNotificationsService: any;

  beforeEach(() => {
    mockPrisma = {
      registration: {
        findMany: jest.fn(),
      },
      withdrawalRequest: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      walletTransaction: {
        findMany: jest.fn(),
        create: jest.fn(),
      },
      clubWallet: {
        upsert: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      clubBankAccount: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
      },
      club: {
        findUnique: jest.fn(),
      },
      user: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
      },
      $transaction: jest.fn((promises: any[]) => Promise.all(promises)),
    };

    mockJobsService = {
      queueEmail: jest.fn().mockResolvedValue(undefined),
    };

    mockEmailService = {
      sendWithdrawalRequested: jest.fn().mockResolvedValue(undefined),
      sendWithdrawalApproved: jest.fn().mockResolvedValue(undefined),
      sendWithdrawalRejected: jest.fn().mockResolvedValue(undefined),
    };

    mockNotificationsService = {
      createNotification: jest.fn().mockResolvedValue(undefined),
    };

    service = new WithdrawalsService(
      mockPrisma,
      mockJobsService,
      mockEmailService,
      mockNotificationsService,
    );
  });

  describe('getWallet', () => {
    it('accurately reconciles revenue, completed payouts, locked escrow, and available balance', async () => {
      // 1. Paid registrations revenue = 100,000 + 50,000 = 150,000
      mockPrisma.registration.findMany.mockResolvedValue([
        { tournament: { entryFee: 100000 } },
        { tournament: { entryFee: 50000 } },
      ]);

      // 2. Completed withdrawals = 30,000
      mockPrisma.withdrawalRequest.findMany
        .mockResolvedValueOnce([{ amount: 30000 }]) // COMPLETED
        .mockResolvedValueOnce([{ amount: 20000 }]); // PENDING

      // 3. Manual adjustments = 0
      mockPrisma.walletTransaction.findMany.mockResolvedValue([]);

      mockPrisma.clubWallet.upsert.mockImplementation(({ create }: any) => ({
        id: 'wallet-1',
        clubId: 'club-1',
        currency: 'NGN',
        balance: create.balance,
        lockedBalance: create.lockedBalance,
        totalWithdrawn: create.totalWithdrawn,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const wallet = await service.getWallet('club-1');

      // Total revenue = 150,000
      // Completed = 30,000
      // Pending = 20,000
      // Available = 150,000 - 30,000 - 20,000 = 100,000
      expect(wallet.totalRevenue).toBe(150000);
      expect(wallet.totalWithdrawn).toBe(30000);
      expect(wallet.lockedBalance).toBe(20000);
      expect(wallet.availableBalance).toBe(100000);
      expect(mockPrisma.clubWallet.upsert).toHaveBeenCalled();
    });
  });

  describe('requestWithdrawal', () => {
    it('throws BadRequestException if requested amount is <= 0', async () => {
      await expect(
        service.requestWithdrawal('user-1', 'club-1', {
          amount: 0,
          bankName: 'Access Bank',
          accountNumber: '0123456789',
          accountName: 'Ikoyi Club',
        } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException if requested amount exceeds available balance', async () => {
      // Mock wallet with only 50,000 available
      jest.spyOn(service, 'getWallet').mockResolvedValue({
        id: 'w-1',
        clubId: 'club-1',
        currency: 'NGN',
        balance: 50000,
        availableBalance: 50000,
        lockedBalance: 0,
        pendingBalance: 0,
        totalWithdrawn: 0,
        totalRevenue: 50000,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await expect(
        service.requestWithdrawal('user-1', 'club-1', {
          amount: 80000, // exceeds 50,000
          bankName: 'Access Bank',
          accountNumber: '0123456789',
          accountName: 'Ikoyi Club',
        } as any),
      ).rejects.toThrow('Insufficient available balance');
    });

    it('executes atomic lock and creates pending withdrawal when balance is sufficient', async () => {
      jest.spyOn(service, 'getWallet').mockResolvedValue({
        id: 'w-1',
        clubId: 'club-1',
        currency: 'NGN',
        balance: 200000,
        availableBalance: 200000,
        lockedBalance: 0,
        pendingBalance: 0,
        totalWithdrawn: 0,
        totalRevenue: 200000,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      mockPrisma.clubWallet.update.mockResolvedValue({
        id: 'w-1',
        balance: 150000,
        lockedBalance: 50000,
      });

      const fakeRequest = {
        id: 'req-12345678',
        clubId: 'club-1',
        walletId: 'w-1',
        userId: 'user-1',
        amount: 50000,
        currency: 'NGN',
        bankName: 'GTBank',
        accountNumber: '0123456789',
        accountName: 'Ikoyi Golf Club',
        status: WithdrawalStatus.PENDING,
        createdAt: new Date(),
        club: { id: 'club-1', name: 'Ikoyi Club' },
        requestedBy: {
          id: 'user-1',
          firstName: 'Admin',
          lastName: 'User',
          email: 'admin@club.com',
        },
      };

      mockPrisma.withdrawalRequest.create.mockResolvedValue(fakeRequest);
      mockPrisma.club.findUnique.mockResolvedValue({ name: 'Ikoyi Club' });
      mockPrisma.user.findUnique.mockResolvedValue({ email: 'admin@club.com' });
      mockPrisma.user.findMany.mockResolvedValue([{ id: 'super-admin-1' }]);

      const result = await service.requestWithdrawal('user-1', 'club-1', {
        amount: 50000,
        bankName: 'GTBank',
        accountNumber: '0123456789',
        accountName: 'Ikoyi Golf Club',
      });

      expect(mockPrisma.$transaction).toHaveBeenCalled();
      expect(result.amount).toBe(50000);
      expect(result.status).toBe(WithdrawalStatus.PENDING);
      expect(mockPrisma.walletTransaction.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: 'WITHDRAWAL_LOCK',
            amount: 50000,
          }),
        }),
      );
    });
  });

  describe('approveWithdrawal', () => {
    it('throws NotFoundException if request does not exist', async () => {
      mockPrisma.withdrawalRequest.findUnique.mockResolvedValue(null);
      await expect(
        service.approveWithdrawal('admin-1', 'req-nonexistent', {} as any),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException if request is not in PENDING status', async () => {
      mockPrisma.withdrawalRequest.findUnique.mockResolvedValue({
        id: 'req-1',
        status: WithdrawalStatus.COMPLETED,
      });

      await expect(
        service.approveWithdrawal('admin-1', 'req-1', {} as any),
      ).rejects.toThrow('Cannot approve request in COMPLETED status');
    });

    it('rejects payout confirmation if locked balance in escrow is less than requested amount', async () => {
      mockPrisma.withdrawalRequest.findUnique.mockResolvedValue({
        id: 'req-1',
        status: WithdrawalStatus.PENDING,
        amount: 100000,
        walletId: 'w-1',
        wallet: {
          id: 'w-1',
          lockedBalance: 40000, // Only 40,000 locked; requires 100,000
        },
      });

      await expect(
        service.approveWithdrawal('admin-1', 'req-1', {} as any),
      ).rejects.toThrow('Insufficient locked funds in organizer wallet');
    });

    it('processes completed payout, deducts locked funds, increments totalWithdrawn, and records ledger entry', async () => {
      const mockReq = {
        id: 'req-12345678',
        status: WithdrawalStatus.PENDING,
        amount: 50000,
        currency: 'NGN',
        walletId: 'w-1',
        bankName: 'First Bank',
        accountNumber: '1122334455',
        accountName: 'Club Account',
        wallet: {
          id: 'w-1',
          lockedBalance: 50000,
          balance: 100000,
        },
        club: { id: 'club-1', name: 'Ikoyi Club' },
        requestedBy: { id: 'user-1', email: 'organizer@club.com' },
      };

      mockPrisma.withdrawalRequest.findUnique.mockResolvedValue(mockReq);
      mockPrisma.clubWallet.update.mockResolvedValue({
        id: 'w-1',
        balance: 100000,
        lockedBalance: 0,
        totalWithdrawn: 50000,
      });

      mockPrisma.withdrawalRequest.update.mockResolvedValue({
        ...mockReq,
        status: WithdrawalStatus.COMPLETED,
        reference: 'NIP/20260510/TXN-123456',
        createdAt: new Date(),
      });

      const response = await service.approveWithdrawal(
        'superadmin-id',
        'req-12345678',
        {
          reference: 'NIP/20260510/TXN-123456',
          notes: 'Disbursed via bank transfer',
        },
      );

      expect(response.success).toBe(true);
      expect(response.withdrawal.status).toBe(WithdrawalStatus.COMPLETED);
      expect(mockPrisma.walletTransaction.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: 'WITHDRAWAL_PAID',
            amount: 50000,
          }),
        }),
      );
    });
  });

  describe('rejectWithdrawal', () => {
    it('returns locked funds to available balance, sets status to REJECTED with reason, and records refund ledger', async () => {
      const mockReq = {
        id: 'req-87654321',
        status: WithdrawalStatus.PENDING,
        amount: 30000,
        currency: 'NGN',
        walletId: 'w-1',
        userId: 'user-1',
        bankName: 'Zenith Bank',
        accountNumber: '2233445566',
        accountName: 'Organizer Account',
        club: { id: 'club-1', name: 'Lakowe Lakes' },
        requestedBy: { id: 'user-1', email: 'organizer@lakowe.com' },
      };

      mockPrisma.withdrawalRequest.findUnique.mockResolvedValue(mockReq);
      mockPrisma.clubWallet.update.mockResolvedValue({
        id: 'w-1',
        balance: 130000,
        lockedBalance: 0,
      });

      mockPrisma.withdrawalRequest.update.mockResolvedValue({
        ...mockReq,
        status: WithdrawalStatus.REJECTED,
        rejectionReason: 'Invalid beneficiary account name',
        createdAt: new Date(),
      });

      const response = await service.rejectWithdrawal(
        'superadmin-id',
        'req-87654321',
        {
          reason: 'Invalid beneficiary account name',
        },
      );

      expect(response.success).toBe(true);
      expect(response.withdrawal.status).toBe(WithdrawalStatus.REJECTED);
      expect(response.withdrawal.rejectionReason).toBe(
        'Invalid beneficiary account name',
      );
      expect(mockPrisma.walletTransaction.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: 'WITHDRAWAL_REFUND',
            amount: 30000,
          }),
        }),
      );
    });
  });
});

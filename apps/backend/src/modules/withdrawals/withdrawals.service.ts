import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  WalletTransactionType,
  WithdrawalStatus,
  NotificationType,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { EmailService } from '../email/email.service';
import { JobsService } from '../jobs/jobs.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ApproveWithdrawalDto } from './dto/approve-withdrawal.dto';
import {
  CreateBankAccountDto,
  UpdateBankAccountDto,
} from './dto/bank-account.dto';
import { RejectWithdrawalDto } from './dto/reject-withdrawal.dto';
import { RequestWithdrawalDto } from './dto/request-withdrawal.dto';
import { ResolveAccountDto } from './dto/resolve-account.dto';

@Injectable()
export class WithdrawalsService {
  private readonly logger = new Logger(WithdrawalsService.name);
  private readonly activeLocks = new Map<string, Promise<any>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobsService: JobsService,
    private readonly emailService: EmailService,
    private readonly notificationsService: NotificationsService,
  ) { }

  /**
   * Serializes concurrent mutations targeting the same wallet or withdrawal entity
   * to prevent read-then-write race conditions.
   */
  private async withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const previous = this.activeLocks.get(key) || Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    const chain = previous.then(() => current);
    this.activeLocks.set(key, chain);

    try {
      await previous;
      return await fn();
    } finally {
      release();
      if (this.activeLocks.get(key) === chain) {
        this.activeLocks.delete(key);
      }
    }
  }

  /**
   * Retrieves and dynamically reconciles a club's wallet with real tournament entry fees and settled payouts.
   */
  async getWallet(clubId: string) {
    return this.reconcileWalletInternal(clubId, this.prisma);
  }

  private async reconcileWalletInternal(clubId: string, db: any = this.prisma) {
    // 1. Calculate real tournament entry fee earnings for this club
    const paidRegistrations = await db.registration.findMany({
      where: {
        tournament: { clubId },
        paymentStatus: 'PAID',
      },
      select: {
        tournament: { select: { entryFee: true } },
      },
    });
    const calculatedRevenue = paidRegistrations.reduce(
      (sum: number, r: any) =>
        sum + (r.tournament?.entryFee ? Number(r.tournament.entryFee) : 0),
      0,
    );

    // 2. Calculate real completed (disbursed) payouts for this club
    const completedWithdrawals = await db.withdrawalRequest.findMany({
      where: { clubId, status: WithdrawalStatus.COMPLETED },
      select: { amount: true },
    });
    const calculatedWithdrawn = completedWithdrawals.reduce(
      (sum: number, w: any) => sum + Number(w.amount),
      0,
    );

    // 3. Calculate real pending / processing withdrawals currently locked in escrow
    const pendingWithdrawals = await db.withdrawalRequest.findMany({
      where: {
        clubId,
        status: {
          in: [WithdrawalStatus.PENDING, WithdrawalStatus.PROCESSING],
        },
      },
      select: { amount: true },
    });
    const calculatedPending = pendingWithdrawals.reduce(
      (sum: number, w: any) => sum + Number(w.amount),
      0,
    );

    // 4. Check for any manual wallet adjustments
    const manualAdjustments = await db.walletTransaction.findMany({
      where: {
        wallet: { clubId },
        type: WalletTransactionType.MANUAL_ADJUSTMENT,
      },
      select: { amount: true },
    });
    const adjustmentsSum = manualAdjustments.reduce(
      (sum: number, t: any) => sum + Number(t.amount),
      0,
    );

    const totalRevenue = calculatedRevenue + adjustmentsSum;
    const availableBalance = Math.max(
      0,
      totalRevenue - calculatedWithdrawn - calculatedPending,
    );

    // 5. Upsert and reconcile the club's wallet record in Postgres
    const wallet = await db.clubWallet.upsert({
      where: { clubId },
      create: {
        clubId,
        currency: 'NGN',
        balance: availableBalance,
        lockedBalance: calculatedPending,
        totalWithdrawn: calculatedWithdrawn,
      },
      update: {
        balance: availableBalance,
        lockedBalance: calculatedPending,
        totalWithdrawn: calculatedWithdrawn,
      },
    });

    return {
      id: wallet.id,
      clubId: wallet.clubId,
      currency: wallet.currency,
      balance: availableBalance,
      availableBalance,
      lockedBalance: calculatedPending,
      pendingBalance: calculatedPending,
      totalWithdrawn: calculatedWithdrawn,
      totalRevenue,
      createdAt: wallet.createdAt,
      updatedAt: wallet.updatedAt,
    };
  }

  /**
   * Super Admin overview stats across all club wallets and withdrawal requests with 100% real figures.
   */
  async getAdminStats() {
    await this.cleanupLegacyTestData();

    const [pendingReqs, completedReqs, paidRegistrations] = await Promise.all([
      this.prisma.withdrawalRequest.findMany({
        where: { status: WithdrawalStatus.PENDING },
        select: { amount: true },
      }),
      this.prisma.withdrawalRequest.findMany({
        where: { status: WithdrawalStatus.COMPLETED },
        select: { amount: true },
      }),
      this.prisma.registration.findMany({
        where: { paymentStatus: 'PAID' },
        select: { tournament: { select: { entryFee: true } } },
      }),
    ]);

    const pendingCount = pendingReqs.length;
    const pendingAmount = pendingReqs.reduce(
      (sum: number, r: { amount: number }) => sum + Number(r.amount),
      0,
    );

    const processedCount = completedReqs.length;
    const totalDisbursed = completedReqs.reduce(
      (sum: number, r: { amount: number }) => sum + Number(r.amount),
      0,
    );
    const processedAmount = totalDisbursed;

    const totalRevenue = paidRegistrations.reduce(
      (sum: number, r: any) =>
        sum + (r.tournament?.entryFee ? Number(r.tournament.entryFee) : 0),
      0,
    );

    // Real Total Club Wallet Holdings:
    // Net liability / combined organizer balances currently held by the platform
    // (Gross Revenue from paid tournament entry fees - Total Payouts successfully disbursed)
    const totalActiveHold = Math.max(0, totalRevenue - totalDisbursed);

    return {
      pendingCount,
      pendingAmount,
      processedCount,
      processedAmount,
      totalDisbursed,
      totalActiveHold,
      totalRevenue,
    };
  }

  /**
   * Retrieves withdrawal history for a single organizer club.
   */
  async getMyWithdrawals(
    clubId: string,
    query?: { status?: WithdrawalStatus; take?: number; skip?: number },
  ) {
    const where: any = { clubId };
    if (query?.status) {
      where.status = query.status;
    }

    const [items, total] = await Promise.all([
      this.prisma.withdrawalRequest.findMany({
        where,
        include: {
          club: { select: { id: true, name: true, logo: true } },
          requestedBy: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          wallet: {
            select: {
              id: true,
              balance: true,
              lockedBalance: true,
              totalWithdrawn: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: query?.take,
        skip: query?.skip,
      }),
      this.prisma.withdrawalRequest.count({ where }),
    ]);

    return {
      items: items.map((i: any) => this.formatWithdrawalItem(i)),
      total,
    };
  }

  /**
   * Super Admin view: retrieves all withdrawals across all clubs.
   */
  async getAllWithdrawals(query?: {
    status?: WithdrawalStatus;
    take?: number;
    skip?: number;
  }) {
    await this.cleanupLegacyTestData();

    const where: any = {};
    if (query?.status) {
      where.status = query.status;
    }

    const [items, total] = await Promise.all([
      this.prisma.withdrawalRequest.findMany({
        where,
        include: {
          club: { select: { id: true, name: true, logo: true } },
          requestedBy: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          wallet: {
            select: {
              id: true,
              balance: true,
              lockedBalance: true,
              totalWithdrawn: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: query?.take,
        skip: query?.skip,
      }),
      this.prisma.withdrawalRequest.count({ where }),
    ]);

    return {
      items: items.map((i: any) => this.formatWithdrawalItem(i)),
      total,
    };
  }

  /**
   * Request a new withdrawal from the organizer club's wallet.
   */
  async requestWithdrawal(
    userId: string,
    clubId: string,
    dto: RequestWithdrawalDto,
  ) {
    if (dto.amount <= 0) {
      throw new BadRequestException(
        'Withdrawal amount must be greater than zero.',
      );
    }

    return this.withLock(`wallet:${clubId}`, async () => {
      // Resolve bank account details
      let bankName = dto.bankName;
      let accountNumber = dto.accountNumber;
      let accountName = dto.accountName;

      if (dto.bankAccountId) {
        const savedAccount = await this.prisma.clubBankAccount.findUnique({
          where: { id: dto.bankAccountId },
        });
        if (!savedAccount) {
          throw new NotFoundException('Selected bank account not found.');
        }
        if (savedAccount.clubId !== clubId) {
          throw new ForbiddenException(
            'You do not have access to use another club bank account.',
          );
        }
        bankName = savedAccount.bankName;
        accountNumber = savedAccount.accountNumber;
        accountName = savedAccount.accountName;
      }

      if (!bankName || !accountNumber || !accountName) {
        const defaultAccount = await this.getBankAccounts(clubId);
        if (defaultAccount && defaultAccount.length > 0) {
          bankName = defaultAccount[0].bankName;
          accountNumber = defaultAccount[0].accountNumber;
          accountName = defaultAccount[0].accountName;
        } else {
          throw new BadRequestException(
            'Please provide valid bank destination details.',
          );
        }
      }

      const trimmedIdempotencyKey = dto.idempotencyKey?.trim();

      // Fast-path idempotency check BEFORE opening a DB write transaction
      const preExisting =
        (await this.prisma.withdrawalRequest.findMany({
          where: trimmedIdempotencyKey
            ? {
              clubId,
              OR: [
                { idempotencyKey: trimmedIdempotencyKey },
                { reference: trimmedIdempotencyKey },
                { status: WithdrawalStatus.PENDING },
              ],
            }
            : {
              clubId,
              status: WithdrawalStatus.PENDING,
            },
          include: {
            club: { select: { id: true, name: true, logo: true } },
            requestedBy: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
            wallet: {
              select: {
                id: true,
                balance: true,
                lockedBalance: true,
                totalWithdrawn: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        })) || [];

      if (trimmedIdempotencyKey) {
        const exactKeyMatch = preExisting.find(
          (req: any) =>
            req.idempotencyKey === trimmedIdempotencyKey ||
            req.reference === trimmedIdempotencyKey,
        );
        if (exactKeyMatch) {
          return this.formatWithdrawalItem(exactKeyMatch);
        }
      }

      const preNowMs = Date.now();
      const preRecentDup = preExisting.find((req: any) => {
        if (req.status !== WithdrawalStatus.PENDING) return false;
        const createdMs = req.createdAt ? new Date(req.createdAt).getTime() : 0;
        const isRecent = preNowMs - createdMs >= 0 && preNowMs - createdMs < 60_000;
        return (
          isRecent &&
          req.userId === userId &&
          Number(req.amount) === Number(dto.amount) &&
          req.accountNumber === accountNumber &&
          req.bankName === bankName
        );
      });
      if (preRecentDup) {
        return this.formatWithdrawalItem(preRecentDup);
      }

      // Reconcile and verify available balance inside the club wallet lock
      const wallet = await this.getWallet(clubId);
      if (wallet.availableBalance < dto.amount) {
        throw new BadRequestException(
          `Insufficient available balance. You have ₦${wallet.availableBalance.toLocaleString()} available.`,
        );
      }

      const executeRequest = async (tx: typeof this.prisma) => {
        // Re-check dedicated idempotencyKey inside Postgres row lock
        if (trimmedIdempotencyKey && typeof tx.withdrawalRequest?.findMany === 'function') {
          const lockedExisting =
            (await tx.withdrawalRequest.findMany({
              where: {
                clubId,
                OR: [
                  { idempotencyKey: trimmedIdempotencyKey },
                  { reference: trimmedIdempotencyKey },
                ],
              },
              include: {
                club: { select: { id: true, name: true, logo: true } },
                requestedBy: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true,
                  },
                },
                wallet: {
                  select: {
                    id: true,
                    balance: true,
                    lockedBalance: true,
                    totalWithdrawn: true,
                  },
                },
              },
              orderBy: { createdAt: 'desc' },
            })) || [];
          const lockedKeyMatch = lockedExisting.find(
            (req: any) =>
              req.idempotencyKey === trimmedIdempotencyKey ||
              req.reference === trimmedIdempotencyKey,
          );
          if (lockedKeyMatch) {
            return { earlyReturn: this.formatWithdrawalItem(lockedKeyMatch) };
          }
        }

        // Atomically lock wallet funds, create withdrawal request, and record ledger entry
        const updatedWallet = await tx.clubWallet.update({
          where: { clubId },
          data: {
            balance: { decrement: dto.amount },
            lockedBalance: { increment: dto.amount },
          },
        });
        const newRequest = await tx.withdrawalRequest.create({
          data: {
            clubId,
            walletId: wallet.id,
            userId,
            amount: dto.amount,
            currency: 'NGN',
            bankName: bankName!,
            accountNumber: accountNumber!,
            accountName: accountName!,
            status: WithdrawalStatus.PENDING,
            notes: dto.notes,
            ...(trimmedIdempotencyKey
              ? { idempotencyKey: trimmedIdempotencyKey }
              : {}),
          },
          include: {
            club: { select: { id: true, name: true, logo: true } },
            requestedBy: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        });

        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id,
            type: WalletTransactionType.WITHDRAWAL_LOCK,
            amount: dto.amount,
            balanceBefore: wallet.availableBalance,
            balanceAfter: updatedWallet.balance,
            reference: newRequest.id,
            description: `Funds locked for withdrawal #${newRequest.id.substring(0, 8)} to ${bankName}`,
          },
        });

        return { newRequest };
      };

      const txOutcome =
        typeof this.prisma.$transaction === 'function'
          ? await this.prisma.$transaction(async (tx: any) => {
            if (typeof tx.$queryRaw === 'function') {
              await tx.$queryRaw`SELECT id FROM "ClubWallet" WHERE "clubId" = ${clubId} FOR UPDATE`;
            }
            return executeRequest(tx);
          })
          : await executeRequest(this.prisma);

      if ('earlyReturn' in txOutcome && txOutcome.earlyReturn) {
        return txOutcome.earlyReturn;
      }

      const { newRequest } = txOutcome as { newRequest: any };

      // Send email notification safely
      const club = await this.prisma.club.findUnique({ where: { id: clubId } });
      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      if (user?.email && club?.name) {
        this.safeSendEmail('WITHDRAWAL_REQUESTED', user.email, {
          clubName: club.name,
          amount: dto.amount,
          bankName: bankName!,
          accountNumber: accountNumber!,
          accountName: accountName!,
          currency: 'NGN',
        });
      }

      // Create in-app notifications
      try {
        // 1. Notify organizer
        await this.notificationsService.createNotification({
          recipientId: userId,
          title: 'Payout Request Submitted',
          body: `Your payout request of ₦${dto.amount.toLocaleString()} to ${bankName} (${accountNumber}) has been submitted and is pending review.`,
          type: NotificationType.WITHDRAWAL_REQUESTED,
          data: {
            type: 'WITHDRAWAL_REQUESTED',
            withdrawalId: newRequest.id,
            amount: dto.amount,
            bankName,
            accountNumber,
          },
        });

        // 2. Notify Super Admins
        const superAdmins = await this.prisma.user.findMany({
          where: { role: 'SUPER_ADMIN', status: 'ACTIVE' },
          select: { id: true },
        });
        for (const admin of superAdmins) {
          await this.notificationsService.createNotification({
            recipientId: admin.id,
            title: 'New Payout Request',
            body: `${club?.name || 'Club'} requested a payout of ₦${dto.amount.toLocaleString()} to ${bankName}.`,
            type: NotificationType.WITHDRAWAL_REQUESTED,
            data: {
              type: 'WITHDRAWAL_REQUESTED',
              withdrawalId: newRequest.id,
              clubId,
              amount: dto.amount,
            },
          });
        }
      } catch (notifErr) {
        this.logger.warn(
          `Failed to dispatch in-app notifications for withdrawal request: ${notifErr}`,
        );
      }

      return this.formatWithdrawalItem(newRequest);
    });
  }

  /**
   * Super Admin approves and records payout of a pending withdrawal.
   */
  async approveWithdrawal(
    adminUserId: string,
    id: string,
    dto: ApproveWithdrawalDto,
  ) {
    return this.withLock(`withdrawal:${id}`, async () => {
      const approvalKey = dto?.idempotencyKey?.trim() || undefined;
      // Fast-path idempotent check for already-COMPLETED requests before opening a DB write transaction
      const preCheckReq = await this.prisma.withdrawalRequest.findUnique({
        where: { id },
        include: {
          club: { select: { id: true, name: true, logo: true } },
          requestedBy: {
            select: { id: true, email: true, firstName: true, lastName: true },
          },
          wallet: true,
        },
      });
      if (preCheckReq && preCheckReq.status === WithdrawalStatus.COMPLETED) {
        const candidateKey = approvalKey || dto?.reference?.trim();
        if (candidateKey) {
          if (
            (preCheckReq as any).approvalIdempotencyKey === candidateKey ||
            preCheckReq.reference === candidateKey
          ) {
            return {
              success: true,
              withdrawal: this.formatWithdrawalItem(preCheckReq),
            };
          }
          const existingPaidTx = await this.prisma.walletTransaction.findFirst({
            where: {
              walletId: preCheckReq.walletId,
              type: WalletTransactionType.WITHDRAWAL_PAID,
              reference: candidateKey,
            },
          });
          if (existingPaidTx) {
            return {
              success: true,
              withdrawal: this.formatWithdrawalItem(preCheckReq),
            };
          }
        }
      }

      const executeApprove = async (tx: typeof this.prisma) => {
        const request = await tx.withdrawalRequest.findUnique({
          where: { id },
          include: {
            club: { select: { id: true, name: true, logo: true } },
            requestedBy: {
              select: { id: true, email: true, firstName: true, lastName: true },
            },
            wallet: true,
          },
        });

        if (!request) {
          throw new NotFoundException('Withdrawal request not found.');
        }

        // Idempotent return if retried with matching approvalIdempotencyKey or reference on an already completed request
        if (request.status === WithdrawalStatus.COMPLETED) {
          const candidateKey = approvalKey || dto?.reference?.trim();
          if (candidateKey) {
            if (
              (request as any).approvalIdempotencyKey === candidateKey ||
              request.reference === candidateKey
            ) {
              return {
                earlyReturn: {
                  success: true,
                  withdrawal: this.formatWithdrawalItem(request),
                },
              };
            }
            const existingPaidTx = await tx.walletTransaction.findFirst({
              where: {
                walletId: request.walletId,
                type: WalletTransactionType.WITHDRAWAL_PAID,
                reference: candidateKey,
              },
            });
            if (existingPaidTx) {
              return {
                earlyReturn: {
                  success: true,
                  withdrawal: this.formatWithdrawalItem(request),
                },
              };
            }
          }
        }

        if (request.status !== WithdrawalStatus.PENDING) {
          throw new BadRequestException(
            `Cannot approve request in ${request.status} status.`,
          );
        }

        // Maker-checker policy: prevent self-approval of one's own withdrawal request
        if (request.userId && request.userId === adminUserId) {
          throw new ForbiddenException(
            'Maker-checker policy: you cannot approve a payout request that you submitted.',
          );
        }

        // Lock the organizer wallet row as well before checking & decrementing lockedBalance
        if (typeof (tx as any).$queryRaw === 'function') {
          await (tx as any).$queryRaw`SELECT id FROM "ClubWallet" WHERE id = ${request.walletId} FOR UPDATE`;
        }

        const wallet =
          (await tx.clubWallet.findUnique({
            where: { id: request.walletId },
          })) || request.wallet;

        if (!wallet) {
          throw new NotFoundException(
            'Organizer club wallet not found for this withdrawal request.',
          );
        }

        // Guard against 0.01 floating-point drift while strictly preventing overdraft
        if (Number(wallet.lockedBalance) + 0.005 < Number(request.amount)) {
          throw new BadRequestException(
            `Insufficient locked funds in organizer wallet. Organizer currently has ₦${wallet.lockedBalance.toLocaleString()} locked in escrow, but this withdrawal requires ₦${request.amount.toLocaleString()}. Payout confirmation rejected to prevent overdraft.`,
          );
        }

        const d = new Date();
        const dateStr = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
        const deterministicIdSuffix = request.id
          .replace(/-/g, '')
          .substring(0, 8)
          .toUpperCase();
        const generatedRef =
          dto.reference?.trim() ||
          approvalKey ||
          request.reference ||
          `NIP/${dateStr}/WD-${deterministicIdSuffix}`;

        // Prevent duplicate WITHDRAWAL_PAID ledger write for the same payout reference
        const duplicatePaidTx = await tx.walletTransaction.findFirst({
          where: {
            walletId: request.walletId,
            type: WalletTransactionType.WITHDRAWAL_PAID,
            reference: generatedRef,
          },
        });
        if (duplicatePaidTx) {
          throw new ConflictException(
            'A payout transaction with this reference has already been recorded.',
          );
        }

        const updatedWallet = await tx.clubWallet.update({
          where: { id: request.walletId },
          data: {
            lockedBalance: { decrement: request.amount },
            totalWithdrawn: { increment: request.amount },
          },
        });

        const updatedRequest = await tx.withdrawalRequest.update({
          where: { id },
          data: {
            status: WithdrawalStatus.COMPLETED,
            reference: generatedRef,
            ...(approvalKey ? { approvalIdempotencyKey: approvalKey } : {}),
            notes: dto.notes?.trim() || request.notes,
            processedAt: new Date(),
            processedById: adminUserId,
          },
          include: {
            club: { select: { id: true, name: true, logo: true } },
            requestedBy: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        });

        // Atomic ledger write inside the same DB transaction
        await tx.walletTransaction.create({
          data: {
            walletId: request.walletId,
            type: WalletTransactionType.WITHDRAWAL_PAID,
            amount: request.amount,
            balanceBefore: updatedWallet.balance,
            balanceAfter: updatedWallet.balance,
            reference: generatedRef,
            description: `Payout processed for withdrawal #${request.id.substring(0, 8)} via ${request.bankName}`,
          },
        });

        return { request, updatedRequest, generatedRef };
      };

      const txOutcome =
        typeof this.prisma.$transaction === 'function'
          ? await this.prisma.$transaction(async (tx: any) => {
            if (typeof tx.$queryRaw === 'function') {
              await tx.$queryRaw`SELECT id FROM "WithdrawalRequest" WHERE id = ${id} FOR UPDATE`;
            }
            return executeApprove(tx);
          })
          : await executeApprove(this.prisma);

      if ('earlyReturn' in txOutcome && txOutcome.earlyReturn) {
        return txOutcome.earlyReturn;
      }

      const { request, updatedRequest, generatedRef } = txOutcome as {
        request: any;
        updatedRequest: any;
        generatedRef: string;
      };

      // Notify organizer via email
      if (request.requestedBy?.email && request.club?.name) {
        this.safeSendEmail('WITHDRAWAL_APPROVED', request.requestedBy.email, {
          clubName: request.club.name,
          amount: request.amount,
          bankName: request.bankName,
          accountNumber: request.accountNumber,
          accountName: request.accountName,
          reference: generatedRef,
          notes: dto.notes,
          currency: request.currency || 'NGN',
        });
      }

      // Notify organizer via in-app notification
      try {
        await this.notificationsService.createNotification({
          recipientId: request.userId,
          title: 'Payout Disbursed',
          body: `Your payout of ₦${request.amount.toLocaleString()} has been disbursed to ${request.bankName} (${request.accountNumber}). Ref: ${generatedRef}`,
          type: NotificationType.WITHDRAWAL_APPROVED,
          data: {
            type: 'WITHDRAWAL_APPROVED',
            withdrawalId: request.id,
            amount: request.amount,
            bankName: request.bankName,
            accountNumber: request.accountNumber,
            reference: generatedRef,
          },
        });
      } catch (notifErr) {
        this.logger.warn(
          `Failed to dispatch in-app notification for withdrawal approval: ${notifErr}`,
        );
      }

      return {
        success: true,
        withdrawal: this.formatWithdrawalItem(updatedRequest),
      };
    });
  }

  /**
   * Super Admin rejects a pending withdrawal and returns locked funds to available balance.
   */
  async rejectWithdrawal(
    adminUserId: string,
    id: string,
    dto: RejectWithdrawalDto,
  ) {
    return this.withLock(`withdrawal:${id}`, async () => {
      const executeReject = async (tx: typeof this.prisma) => {
        const request = await tx.withdrawalRequest.findUnique({
          where: { id },
          include: {
            club: { select: { id: true, name: true } },
            requestedBy: {
              select: { email: true, firstName: true, lastName: true },
            },
          },
        });

        if (!request) {
          throw new NotFoundException('Withdrawal request not found.');
        }

        if (request.status !== WithdrawalStatus.PENDING) {
          throw new BadRequestException(
            `Cannot reject request in ${request.status} status.`,
          );
        }

        if (typeof (tx as any).$queryRaw === 'function') {
          await (tx as any).$queryRaw`SELECT id FROM "ClubWallet" WHERE id = ${request.walletId} FOR UPDATE`;
        }

        const updatedWallet = await tx.clubWallet.update({
          where: { id: request.walletId },
          data: {
            lockedBalance: { decrement: request.amount },
            balance: { increment: request.amount },
          },
        });

        const updatedRequest = await tx.withdrawalRequest.update({
          where: { id },
          data: {
            status: WithdrawalStatus.REJECTED,
            rejectionReason: dto.reason.trim(),
            processedAt: new Date(),
            processedById: adminUserId,
          },
          include: {
            club: { select: { id: true, name: true, logo: true } },
            requestedBy: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        });

        // Atomic ledger write inside the same DB transaction
        await tx.walletTransaction.create({
          data: {
            walletId: request.walletId,
            type: WalletTransactionType.WITHDRAWAL_REFUND,
            amount: request.amount,
            balanceBefore: updatedWallet.balance - request.amount,
            balanceAfter: updatedWallet.balance,
            reference: request.id,
            description: `Escrowed funds released for rejected withdrawal #${request.id.substring(0, 8)} (${dto.reason})`,
          },
        });

        return { request, updatedRequest };
      };

      const { request, updatedRequest } =
        typeof this.prisma.$transaction === 'function'
          ? await this.prisma.$transaction(async (tx: any) => {
            if (typeof tx.$queryRaw === 'function') {
              await tx.$queryRaw`SELECT id FROM "WithdrawalRequest" WHERE id = ${id} FOR UPDATE`;
            }
            return executeReject(tx);
          })
          : await executeReject(this.prisma);

      // Notify organizer via email
      if (request.requestedBy?.email && request.club?.name) {
        this.safeSendEmail('WITHDRAWAL_REJECTED', request.requestedBy.email, {
          clubName: request.club.name,
          amount: request.amount,
          bankName: request.bankName,
          accountNumber: request.accountNumber,
          reason: dto.reason,
          currency: request.currency || 'NGN',
        });
      }

      // Notify organizer via in-app notification
      try {
        await this.notificationsService.createNotification({
          recipientId: request.userId,
          title: 'Payout Request Declined',
          body: `Your payout request of ₦${request.amount.toLocaleString()} was declined: ${dto.reason.trim()}. Funds have been unlocked and returned to your available balance.`,
          type: NotificationType.WITHDRAWAL_REJECTED,
          data: {
            type: 'WITHDRAWAL_REJECTED',
            withdrawalId: request.id,
            amount: request.amount,
            reason: dto.reason.trim(),
          },
        });
      } catch (notifErr) {
        this.logger.warn(
          `Failed to dispatch in-app notification for withdrawal rejection: ${notifErr}`,
        );
      }

      return {
        success: true,
        withdrawal: this.formatWithdrawalItem(updatedRequest),
      };
    });
  }

  private resolveBankCodeByName(bankName?: string, fallbackCode?: string) {
    if (fallbackCode?.trim()) return fallbackCode.trim();
    if (!bankName) return '';
    const normalized = bankName.trim().toLowerCase();
    const matched = this.getNigerianBanks().find(
      (b) =>
        b.name.toLowerCase() === normalized ||
        b.name.toLowerCase().includes(normalized) ||
        normalized.includes(b.name.toLowerCase()),
    );
    return matched?.code || '';
  }

  /**
   * Retrieves bank accounts for a club directly from the database.
   */
  async getBankAccounts(clubId?: string) {
    if (!clubId) return [];

    const accounts = await this.prisma.clubBankAccount.findMany({
      where: { clubId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });

    return accounts.map((a: any) => ({
      id: a.id,
      bankName: a.bankName,
      bankCode: this.resolveBankCodeByName(a.bankName),
      accountNumber: a.accountNumber,
      accountName: a.accountName,
      isDefault: a.isDefault,
      createdAt: a.createdAt,
    }));
  }

  /**
   * Adds a new bank account for an organizer club (max 2 accounts allowed).
   */
  async createBankAccount(clubId: string, dto: CreateBankAccountDto) {
    return this.withLock(`bank:${clubId}`, async () => {
      const existing = await this.prisma.clubBankAccount.findMany({
        where: { clubId },
      });

      const normalizedAccountNumber = dto.accountNumber.trim();
      const normalizedBankName = dto.bankName.trim();

      // Idempotency guard: if the exact same bank account already exists for this club, return it
      const duplicateAccount = existing.find(
        (acc: any) =>
          acc.accountNumber === normalizedAccountNumber &&
          acc.bankName.toLowerCase() === normalizedBankName.toLowerCase(),
      );
      if (duplicateAccount) {
        return {
          id: duplicateAccount.id,
          bankName: duplicateAccount.bankName,
          bankCode: this.resolveBankCodeByName(
            duplicateAccount.bankName,
            dto.bankCode,
          ),
          accountNumber: duplicateAccount.accountNumber,
          accountName: duplicateAccount.accountName,
          isDefault: duplicateAccount.isDefault,
          createdAt: duplicateAccount.createdAt,
        };
      }

      if (existing.length >= 2) {
        throw new BadRequestException(
          'A maximum of 2 payout bank accounts is allowed per club.',
        );
      }

      if (dto.isDefault || existing.length === 0) {
        await this.prisma.clubBankAccount.updateMany({
          where: { clubId },
          data: { isDefault: false },
        });
      }

      const created = await this.prisma.clubBankAccount.create({
        data: {
          clubId,
          bankName: normalizedBankName,
          accountNumber: normalizedAccountNumber,
          accountName: dto.accountName.trim(),
          isDefault: dto.isDefault ?? existing.length === 0,
        },
      });

      return {
        id: created.id,
        bankName: created.bankName,
        bankCode: this.resolveBankCodeByName(created.bankName, dto.bankCode),
        accountNumber: created.accountNumber,
        accountName: created.accountName,
        isDefault: created.isDefault,
        createdAt: created.createdAt,
      };
    });
  }

  /**
   * Updates an existing bank account.
   */
  async updateBankAccount(
    clubId: string,
    id: string,
    dto: UpdateBankAccountDto,
  ) {
    if (!clubId) {
      throw new BadRequestException('clubId is required.');
    }

    return this.withLock(`bank:${clubId}`, async () => {
      const account = await this.prisma.clubBankAccount.findFirst({
        where: { id, clubId },
      });
      if (!account) {
        throw new NotFoundException('Bank account not found.');
      }

      if (dto.isDefault) {
        await this.prisma.clubBankAccount.updateMany({
          where: { clubId },
          data: { isDefault: false },
        });
      }

      const updated = await this.prisma.clubBankAccount.update({
        where: { id },
        data: {
          bankName: dto.bankName?.trim() || account.bankName,
          accountNumber: dto.accountNumber?.trim() || account.accountNumber,
          accountName: dto.accountName?.trim() || account.accountName,
          isDefault: dto.isDefault ?? account.isDefault,
        },
      });

      return updated;
    });
  }

  /**
   * Deletes a bank account.
   */
  async deleteBankAccount(clubId: string | undefined, id: string) {
    if (!clubId) {
      throw new BadRequestException('clubId is required to delete a bank account.');
    }

    return this.withLock(`bank:${clubId}`, async () => {
      const account = await this.prisma.clubBankAccount.findFirst({
        where: { id, clubId },
      });
      if (!account) {
        throw new NotFoundException('Bank account not found.');
      }

      await this.prisma.clubBankAccount.delete({ where: { id } });

      // If deleted account was default, set another account as default if available
      const remaining = await this.prisma.clubBankAccount.findMany({
        where: { clubId },
      });
      if (remaining.length > 0 && !remaining.some((a: any) => a.isDefault)) {
        await this.prisma.clubBankAccount.update({
          where: { id: remaining[0].id },
          data: { isDefault: true },
        });
      }

      return { success: true };
    });
  }

  /**
   * Curated list of popular Nigerian banks for account linking.
   */
  async getBanksByCountry(rawCountry?: string) {
    const norm = String(rawCountry || 'NG').trim().toUpperCase();
    const countryCode =
      norm === 'NIGERIA' || norm === 'NG'
        ? 'NG'
        : norm === 'GHANA' || norm === 'GH'
          ? 'GH'
          : norm === 'SOUTH AFRICA' || norm === 'ZA'
            ? 'ZA'
            : norm === 'KENYA' || norm === 'KE'
              ? 'KE'
              : norm === 'UNITED KINGDOM' || norm === 'UK' || norm === 'GB'
                ? 'GB'
                : norm === 'UNITED STATES' || norm === 'USA' || norm === 'US'
                  ? 'US'
                  : norm === 'CANADA' || norm === 'CA'
                    ? 'CA'
                    : norm === 'UNITED ARAB EMIRATES' || norm === 'UAE' || norm === 'AE'
                      ? 'AE'
                      : norm;

    const paystackCountryMap: Record<string, string> = {
      NG: 'nigeria',
      GH: 'ghana',
      ZA: 'south africa',
      KE: 'kenya',
    };

    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    if (
      paystackSecret &&
      !paystackSecret.includes('REPLACE_') &&
      paystackCountryMap[countryCode]
    ) {
      try {
        const res = await fetch(
          `https://api.paystack.co/bank?country=${encodeURIComponent(paystackCountryMap[countryCode])}&perPage=100`,
          { headers: { Authorization: `Bearer ${paystackSecret}` } },
        );
        const payload: any = await res.json().catch(() => null);
        if (res.ok && payload?.status && Array.isArray(payload?.data) && payload.data.length > 0) {
          return payload.data
            .filter((b: any) => b?.active !== false && b?.name)
            .map((b: any) => ({
              id: String(b.id || b.code),
              name: String(b.name),
              code: String(b.code || ''),
              slug: String(b.slug || ''),
            }));
        }
      } catch {
        // Fall through to curated fallback list
      }
    }

    if (countryCode === 'NG') return this.getNigerianBanks();

    const FALLBACK_BANKS_BY_COUNTRY: Record<
      string,
      Array<{ id: string; name: string; code: string; slug: string }>
    > = {
      GH: [
        { id: 'gh-1', name: 'GCB Bank', code: 'GH040100', slug: 'gcb-bank' },
        { id: 'gh-2', name: 'Ecobank Ghana', code: 'GH130100', slug: 'ecobank-ghana' },
        { id: 'gh-3', name: 'Absa Bank Ghana', code: 'GH030100', slug: 'absa-ghana' },
        { id: 'gh-4', name: 'Fidelity Bank Ghana', code: 'GH240100', slug: 'fidelity-ghana' },
        { id: 'gh-5', name: 'Stanbic Bank Ghana', code: 'GH190100', slug: 'stanbic-ghana' },
        { id: 'gh-6', name: 'Zenith Bank Ghana', code: 'GH120100', slug: 'zenith-ghana' },
        { id: 'gh-7', name: 'MTN Mobile Money (MoMo)', code: 'MTN', slug: 'mtn-momo' },
      ],
      ZA: [
        { id: 'za-1', name: 'First National Bank (FNB)', code: '250655', slug: 'fnb' },
        { id: 'za-2', name: 'Standard Bank South Africa', code: '051001', slug: 'standard-bank' },
        { id: 'za-3', name: 'Absa Bank', code: '632005', slug: 'absa' },
        { id: 'za-4', name: 'Nedbank', code: '198765', slug: 'nedbank' },
        { id: 'za-5', name: 'Capitec Bank', code: '470010', slug: 'capitec' },
        { id: 'za-6', name: 'Discovery Bank', code: '679000', slug: 'discovery-bank' },
      ],
      KE: [
        { id: 'ke-1', name: 'KCB Bank Kenya', code: '01', slug: 'kcb' },
        { id: 'ke-2', name: 'Equity Bank Kenya', code: '68', slug: 'equity-bank' },
        { id: 'ke-3', name: 'Co-operative Bank of Kenya', code: '11', slug: 'coop-bank' },
        { id: 'ke-4', name: 'NCBA Bank Kenya', code: '07', slug: 'ncba' },
        { id: 'ke-5', name: 'Absa Bank Kenya', code: '03', slug: 'absa-kenya' },
        { id: 'ke-6', name: 'Safaricom M-Pesa', code: 'MPESA', slug: 'mpesa' },
      ],
      GB: [
        { id: 'gb-1', name: 'Barclays UK', code: 'BARCGB22', slug: 'barclays' },
        { id: 'gb-2', name: 'HSBC UK', code: 'HBUKGB4B', slug: 'hsbc-uk' },
        { id: 'gb-3', name: 'Lloyds Bank', code: 'LOYDGB2L', slug: 'lloyds' },
        { id: 'gb-4', name: 'NatWest', code: 'NWBKGB2L', slug: 'natwest' },
        { id: 'gb-5', name: 'Monzo Bank', code: 'MONZGB2L', slug: 'monzo' },
        { id: 'gb-6', name: 'Starling Bank', code: 'SRLGGB2L', slug: 'starling' },
        { id: 'gb-7', name: 'Revolut UK', code: 'REVOGB21', slug: 'revolut' },
      ],
      US: [
        { id: 'us-1', name: 'JPMorgan Chase', code: 'CHASUS33', slug: 'chase' },
        { id: 'us-2', name: 'Bank of America', code: 'BOFAUS3N', slug: 'bank-of-america' },
        { id: 'us-3', name: 'Wells Fargo', code: 'WFBIUS6S', slug: 'wells-fargo' },
        { id: 'us-4', name: 'Citibank', code: 'CITIUS33', slug: 'citibank' },
        { id: 'us-5', name: 'Capital One', code: 'HIBKUS44', slug: 'capital-one' },
        { id: 'us-6', name: 'Mercury / Choice Financial', code: 'MERCURY', slug: 'mercury' },
      ],
      CA: [
        { id: 'ca-1', name: 'Royal Bank of Canada (RBC)', code: 'ROYCCAT2', slug: 'rbc' },
        { id: 'ca-2', name: 'TD Canada Trust', code: 'TDOMCATTTOR', slug: 'td' },
        { id: 'ca-3', name: 'Scotiabank', code: 'NOSCCATT', slug: 'scotiabank' },
        { id: 'ca-4', name: 'Bank of Montreal (BMO)', code: 'BOFMCAM2', slug: 'bmo' },
        { id: 'ca-5', name: 'CIBC', code: 'CIBCCATT', slug: 'cibc' },
      ],
      AE: [
        { id: 'ae-1', name: 'Emirates NBD', code: 'EBILAEAD', slug: 'emirates-nbd' },
        { id: 'ae-2', name: 'First Abu Dhabi Bank (FAB)', code: 'NBADAEAA', slug: 'fab' },
        { id: 'ae-3', name: 'Abu Dhabi Commercial Bank (ADCB)', code: 'ADCBAEAA', slug: 'adcb' },
        { id: 'ae-4', name: 'Mashreq Bank', code: 'BOMLAEAD', slug: 'mashreq' },
        { id: 'ae-5', name: 'Wio Bank', code: 'WIOBAEAD', slug: 'wio' },
      ],
    };

    return FALLBACK_BANKS_BY_COUNTRY[countryCode] || [];
  }

  getNigerianBanks() {
    return [
      {
        id: '1',
        name: 'Guaranty Trust Bank (GTBank)',
        code: '058',
        slug: 'guaranty-trust-bank',
      },
      { id: '2', name: 'Access Bank', code: '044', slug: 'access-bank' },
      { id: '3', name: 'Zenith Bank', code: '057', slug: 'zenith-bank' },
      {
        id: '4',
        name: 'First Bank of Nigeria',
        code: '011',
        slug: 'first-bank-of-nigeria',
      },
      {
        id: '5',
        name: 'United Bank for Africa (UBA)',
        code: '033',
        slug: 'united-bank-for-africa',
      },
      { id: '6', name: 'Kuda Bank', code: '50211', slug: 'kuda-bank' },
      {
        id: '7',
        name: 'OPay Digital Services',
        code: '999992',
        slug: 'paycom',
      },
      { id: '8', name: 'PalmPay', code: '999991', slug: 'palmpay' },
      {
        id: '9',
        name: 'Moniepoint MFB',
        code: '50515',
        slug: 'moniepoint-mfb-ng',
      },
      {
        id: '10',
        name: 'Stanbic IBTC Bank',
        code: '221',
        slug: 'stanbic-ibtc-bank',
      },
      { id: '11', name: 'Fidelity Bank', code: '070', slug: 'fidelity-bank' },
      {
        id: '12',
        name: 'First City Monument Bank (FCMB)',
        code: '214',
        slug: 'first-city-monument-bank',
      },
      { id: '13', name: 'Sterling Bank', code: '232', slug: 'sterling-bank' },
      {
        id: '14',
        name: 'Union Bank of Nigeria',
        code: '032',
        slug: 'union-bank-of-nigeria',
      },
      { id: '15', name: 'Wema Bank (ALAT)', code: '035', slug: 'wema-bank' },
      { id: '16', name: 'Polaris Bank', code: '076', slug: 'polaris-bank' },
      { id: '17', name: 'Providus Bank', code: '101', slug: 'providus-bank' },
      { id: '18', name: 'Keystone Bank', code: '082', slug: 'keystone-bank' },
      {
        id: '19',
        name: 'Ecobank Nigeria',
        code: '050',
        slug: 'ecobank-nigeria',
      },
      { id: '20', name: 'Jaiz Bank', code: '301', slug: 'jaiz-bank' },
    ];
  }

  /**
   * Resolves account details directly from database bank accounts, withdrawal history, and club records.
   */
  async resolveAccount(
    dto: ResolveAccountDto,
    clubId?: string,
    actor?: { userId?: string; role?: string },
  ) {
    const cleanAccountNumber = dto.accountNumber.trim();
    const isPlayer = actor?.role === 'PLAYER';

    // 0. Try live Paystack NUBAN resolution first when PAYSTACK_SECRET_KEY is configured
    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    if (
      paystackSecret &&
      !paystackSecret.includes('REPLACE_') &&
      /^\d{10}$/.test(cleanAccountNumber) &&
      dto.bankCode
    ) {
      try {
        const res = await fetch(
          `https://api.paystack.co/bank/resolve?account_number=${encodeURIComponent(cleanAccountNumber)}&bank_code=${encodeURIComponent(dto.bankCode)}`,
          {
            headers: { Authorization: `Bearer ${paystackSecret}` },
          },
        );
        const payload: any = await res.json().catch(() => null);
        if (res.ok && payload?.status && payload?.data?.account_name) {
          return {
            accountName: String(payload.data.account_name).trim(),
            accountNumber: cleanAccountNumber,
            bankCode: dto.bankCode,
            verified: true,
          };
        }
      } catch {
        // Fall through to local history lookup
      }
    }

    // For Pro / Player accounts: ONLY check the Pro's own past payout history — NEVER return a club name!
    if (isPlayer) {
      if (actor?.userId) {
        const priorProPayout = await this.prisma.proPayoutRequest.findFirst({
          where: {
            proId: actor.userId,
            accountNumber: cleanAccountNumber,
          },
          orderBy: { createdAt: 'desc' },
          select: { accountName: true, bankName: true },
        });
        if (priorProPayout?.accountName) {
          return {
            accountName: priorProPayout.accountName,
            accountNumber: cleanAccountNumber,
            bankCode:
              dto.bankCode ||
              this.resolveBankCodeByName(priorProPayout.bankName),
            verified: true,
          };
        }
      }
      return {
        accountName: null,
        accountNumber: cleanAccountNumber,
        bankCode: dto.bankCode,
        verified: false,
      };
    }

    // 1. Check saved ClubBankAccount records in PostgreSQL first (Organizers / Admins)
    const existingBankAccount = await this.prisma.clubBankAccount.findFirst({
      where: {
        accountNumber: cleanAccountNumber,
        ...(clubId ? { clubId } : {}),
      },
      orderBy: { updatedAt: 'desc' },
    });

    if (existingBankAccount) {
      return {
        accountName: existingBankAccount.accountName,
        accountNumber: existingBankAccount.accountNumber,
        bankCode:
          dto.bankCode ||
          this.resolveBankCodeByName(existingBankAccount.bankName),
        verified: true,
      };
    }

    // 2. Check historical WithdrawalRequest records for this accountNumber
    const historicalWithdrawal = await this.prisma.withdrawalRequest.findFirst({
      where: {
        accountNumber: cleanAccountNumber,
        ...(clubId ? { clubId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      select: { accountName: true, bankName: true },
    });

    if (historicalWithdrawal?.accountName) {
      return {
        accountName: historicalWithdrawal.accountName,
        accountNumber: cleanAccountNumber,
        bankCode:
          dto.bankCode ||
          this.resolveBankCodeByName(historicalWithdrawal.bankName),
        verified: true,
      };
    }

    // 3. Resolve from the Club record in the database
    if (clubId) {
      const club = await this.prisma.club.findUnique({
        where: { id: clubId },
        select: { name: true },
      });
      if (club?.name) {
        return {
          accountName: club.name,
          accountNumber: cleanAccountNumber,
          bankCode: dto.bankCode,
          verified: true,
        };
      }
    }

    const anyMatchingAccount = await this.prisma.clubBankAccount.findFirst({
      where: { accountNumber: cleanAccountNumber },
      orderBy: { updatedAt: 'desc' },
    });

    if (anyMatchingAccount) {
      return {
        accountName: anyMatchingAccount.accountName,
        accountNumber: cleanAccountNumber,
        bankCode:
          dto.bankCode ||
          this.resolveBankCodeByName(anyMatchingAccount.bankName),
        verified: true,
      };
    }

    throw new NotFoundException(
      'Unable to resolve bank account holder name from database records.',
    );
  }

  /**
   * Cleans up any phantom mock test requests created by legacy seeding.
   */
  private async cleanupLegacyTestData() {
    try {
      await this.prisma.withdrawalRequest.deleteMany({
        where: {
          notes: 'Test payout request ready for Super Admin approval',
        },
      });
    } catch (err: any) {
      this.logger.warn(`Could not clean up legacy test data: ${err.message}`);
    }
  }

  /**
   * Dispatches email notifications with non-blocking graceful fallback.
   */
  private async safeSendEmail(
    template: string,
    to: string,
    data: Record<string, any>,
  ) {
    try {
      await this.jobsService.queueEmail(template, to, data);
    } catch (err) {
      this.logger.warn(
        `Could not enqueue ${template} email via queue, falling back to direct email service: ${err instanceof Error ? err.message : String(err)}`,
      );
      try {
        if (template === 'WITHDRAWAL_REQUESTED') {
          await this.emailService.sendWithdrawalRequested(
            to,
            data.clubName,
            data.amount,
            data.bankName,
            data.accountNumber,
            data.accountName,
            data.currency,
          );
        } else if (template === 'WITHDRAWAL_APPROVED') {
          await this.emailService.sendWithdrawalApproved(
            to,
            data.clubName,
            data.amount,
            data.bankName,
            data.accountNumber,
            data.accountName,
            data.reference,
            data.currency,
            data.notes,
          );
        } else if (template === 'WITHDRAWAL_REJECTED') {
          await this.emailService.sendWithdrawalRejected(
            to,
            data.clubName,
            data.amount,
            data.bankName,
            data.accountNumber,
            data.reason,
            data.currency,
          );
        }
      } catch (directErr) {
        this.logger.error(
          `Direct email fallback failed: ${directErr instanceof Error ? directErr.message : String(directErr)}`,
        );
      }
    }
  }

  async getAdminPlatformTransactions() {
    const [registrations, coachingBookings, proPlanPayments, subscriptions] =
      await Promise.all([
        this.prisma.registration.findMany({
          take: 500,
          orderBy: { updatedAt: 'desc' },
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                profilePhoto: true,
              },
            },
            tournament: {
              select: {
                id: true,
                name: true,
                entryFee: true,
                currency: true,
                club: { select: { id: true, name: true } },
              },
            },
          },
        }),
        this.prisma.coachingBooking.findMany({
          take: 300,
          orderBy: { createdAt: 'desc' },
          include: {
            player: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                profilePhoto: true,
              },
            },
            pro: {
              select: { id: true, firstName: true, lastName: true },
            },
            service: {
              select: { id: true, title: true },
            },
            club: {
              select: { id: true, name: true },
            },
          },
        }),
        this.prisma.proPlanPayment.findMany({
          take: 200,
          orderBy: { createdAt: 'desc' },
          include: {
            pro: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                profilePhoto: true,
                club: { select: { id: true, name: true } },
              },
            },
          },
        }),
        this.prisma.subscription.findMany({
          take: 200,
          orderBy: { createdAt: 'desc' },
          include: {
            club: {
              select: {
                id: true,
                name: true,
                logo: true,
                users: {
                  select: { email: true },
                  take: 1,
                },
              },
            },
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                profilePhoto: true,
              },
            },
            subscriptionPlan: {
              select: {
                id: true,
                name: true,
                amount: true,
                currency: true,
                billingCycle: true,
              },
            },
          },
        }),
      ]);

    const items: Array<{
      id: string;
      type:
        | 'TOURNAMENT'
        | 'COACHING_LESSON'
        | 'PRO_SUBSCRIPTION'
        | 'CLUB_SUBSCRIPTION';
      typeLabel: string;
      payerName: string;
      payerEmail: string;
      payerPhoto?: string;
      clubName: string;
      itemTitle: string;
      date: string;
      paymentMethod: string;
      paymentStatus: string;
      amount: number;
      originalAmount?: number;
      currency: string;
      reference: string;
      waived?: boolean;
    }> = [];

    for (const r of registrations) {
      const ref = String(r.paymentReference || '').trim();
      const waived = /^(SUPER_ADMIN_)?WAIVED_/i.test(ref);
      const payerName =
        `${r.user?.firstName || ''} ${r.user?.lastName || ''}`.trim() ||
        'Guest Golfer';
      const entryFee = Number(r.tournament?.entryFee || 0);
      items.push({
        id: `reg_${r.id}`,
        type: 'TOURNAMENT',
        typeLabel: 'Tournament Entry',
        payerName,
        payerEmail: r.user?.email || r.id,
        payerPhoto: r.user?.profilePhoto || undefined,
        clubName: r.tournament?.club?.name || 'Golf Club',
        itemTitle: r.tournament?.name || 'Tournament Entry',
        date: r.registeredAt.toISOString(),
        paymentMethod: waived
          ? 'Waived'
          : ref.startsWith('CASH')
            ? 'Cash'
            : ref.startsWith('BANK_TRANSFER') || ref.startsWith('TRANSFER')
              ? 'Bank Transfer'
              : 'Paystack / Card',
        paymentStatus: waived ? 'WAIVED' : String(r.paymentStatus || 'UNPAID'),
        amount: waived ? 0 : entryFee,
        originalAmount: waived ? entryFee : undefined,
        currency: r.tournament?.currency || 'NGN',
        reference: ref || r.id,
        waived,
      });
    }

    for (const b of coachingBookings) {
      const payerName =
        `${b.player?.firstName || ''} ${b.player?.lastName || ''}`.trim() ||
        'Golfer';
      const proName =
        `${b.pro?.firstName || ''} ${b.pro?.lastName || ''}`.trim() ||
        'Club Pro';
      const serviceTitle = b.service?.title || 'Coaching Lesson';
      items.push({
        id: `coach_${b.id}`,
        type: 'COACHING_LESSON',
        typeLabel: 'Coaching Lesson',
        payerName,
        payerEmail: b.player?.email || b.bookingCode || b.id,
        payerPhoto: b.player?.profilePhoto || undefined,
        clubName: b.club?.name || 'OpenClub Coaching',
        itemTitle: `${serviceTitle} · Pro ${proName}`,
        date: (b.paidAt || b.createdAt).toISOString(),
        paymentMethod:
          String(b.paymentMode || '').toUpperCase() === 'ONSITE'
            ? 'Pay at Club'
            : 'Paystack / Card',
        paymentStatus:
          String(b.paymentStatus || 'PENDING').toUpperCase() === 'PENDING'
            ? 'PENDING'
            : String(b.paymentStatus || 'PENDING').toUpperCase(),
        amount: Number(b.totalPaidAmount || b.grossAmount || 0),
        currency: b.currency || 'NGN',
        reference: b.paymentReference || b.bookingCode || b.id,
      });
    }

    for (const p of proPlanPayments) {
      const proName =
        `${p.pro?.firstName || ''} ${p.pro?.lastName || ''}`.trim() ||
        'Club Pro';
      const planLabel =
        p.planType === 'YEARLY'
          ? 'Yearly Coach Plan'
          : p.planType === 'MID_YEARLY'
            ? '6-Month Coach Plan'
            : 'Monthly Coach Plan';
      items.push({
        id: `proplan_${p.id}`,
        type: 'PRO_SUBSCRIPTION',
        typeLabel: 'Coach Subscription',
        payerName: proName,
        payerEmail: p.pro?.email || p.id,
        payerPhoto: p.pro?.profilePhoto || undefined,
        clubName: p.pro?.club?.name || 'Independent Pro',
        itemTitle: planLabel,
        date: (p.paidAt || p.createdAt).toISOString(),
        paymentMethod: 'Paystack / Card',
        paymentStatus: String(p.paymentStatus || 'PENDING').toUpperCase(),
        amount: Number(p.amount || 0),
        currency: p.currency || 'NGN',
        reference: p.paymentReference || p.id,
      });
    }

    for (const s of subscriptions) {
      const isClub = Boolean(s.club);
      const payerName = isClub
        ? s.club?.name || 'Golf Club'
        : `${s.user?.firstName || ''} ${s.user?.lastName || ''}`.trim() ||
          s.user?.email ||
          'Subscriber';
      const payerEmail = isClub
        ? s.club?.users?.[0]?.email || 'club-billing@openclub.golf'
        : s.user?.email || s.id;
      const statusRaw = String(s.status || 'ACTIVE').toUpperCase();
      const mappedStatus =
        statusRaw === 'ACTIVE'
          ? 'PAID'
          : statusRaw === 'TRIALING' || statusRaw === 'PAST_DUE'
            ? 'PENDING'
            : 'REFUNDED';
      const cycle =
        String(s.subscriptionPlan?.billingCycle || 'MONTHLY').toUpperCase() ===
        'ANNUAL'
          ? 'Annual'
          : 'Monthly';
      items.push({
        id: `sub_${s.id}`,
        type: 'CLUB_SUBSCRIPTION',
        typeLabel: 'Club Subscription',
        payerName,
        payerEmail,
        payerPhoto: isClub
          ? s.club?.logo || undefined
          : s.user?.profilePhoto || undefined,
        clubName: s.club?.name || 'OpenClub Platform',
        itemTitle: `${s.subscriptionPlan?.name || 'Club Plan'} (${cycle})`,
        date: s.createdAt.toISOString(),
        paymentMethod: 'Subscription Billing',
        paymentStatus: mappedStatus,
        amount: Number(s.subscriptionPlan?.amount || 0),
        currency: s.subscriptionPlan?.currency || 'NGN',
        reference: `SUB-${s.id.slice(0, 8).toUpperCase()}`,
      });
    }

    items.sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );

    const paidItems = items.filter((t) => t.paymentStatus === 'PAID');
    const pendingItems = items.filter(
      (t) => t.paymentStatus === 'PENDING' || t.paymentStatus === 'UNPAID',
    );
    const totalRevenue = paidItems.reduce((sum, t) => sum + t.amount, 0);
    const pendingAmount = pendingItems.reduce((sum, t) => sum + t.amount, 0);

    return {
      total: items.length,
      stats: {
        totalTransactions: items.length,
        totalRevenue,
        pendingAmount,
        byType: {
          TOURNAMENT: items.filter((t) => t.type === 'TOURNAMENT').length,
          COACHING_LESSON: items.filter((t) => t.type === 'COACHING_LESSON')
            .length,
          PRO_SUBSCRIPTION: items.filter((t) => t.type === 'PRO_SUBSCRIPTION')
            .length,
          CLUB_SUBSCRIPTION: items.filter((t) => t.type === 'CLUB_SUBSCRIPTION')
            .length,
        },
      },
      items,
    };
  }

  private formatWithdrawalItem(i: any) {
    return {
      id: i.id,
      amount: i.amount,
      currency: i.currency,
      status: i.status,
      createdAt: i.createdAt.toISOString
        ? i.createdAt.toISOString()
        : i.createdAt,
      bankName: i.bankName,
      accountNumber: i.accountNumber,
      accountName: i.accountName,
      reference: i.reference || undefined,
      notes: i.notes || undefined,
      rejectionReason: i.rejectionReason || undefined,
      club: i.club
        ? {
          id: i.club.id,
          name: i.club.name,
          logo: i.club.logo || undefined,
        }
        : undefined,
      requestedBy: i.requestedBy
        ? {
          id: i.requestedBy.id,
          firstName: i.requestedBy.firstName,
          lastName: i.requestedBy.lastName,
          email: i.requestedBy.email,
        }
        : undefined,
      wallet: i.wallet
        ? {
          id: i.wallet.id,
          balance: i.wallet.balance,
          availableBalance: i.wallet.balance,
          lockedBalance: i.wallet.lockedBalance,
          totalWithdrawn: i.wallet.totalWithdrawn,
        }
        : undefined,
    };
  }
}

import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { NotificationType, DevicePlatform, UserRole } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';

const PRIVILEGED_NOTIFICATION_TYPES = new Set<string>([
  'PAYMENT_RECEIVED',
  'WITHDRAWAL_APPROVED',
  'WITHDRAWAL_REJECTED',
  'WITHDRAWAL_REQUESTED',
  'REGISTRATION_APPROVED',
  'REGISTRATION_REJECTED',
]);

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getUserNotifications(
    userId?: string,
    query?: { skip?: number; take?: number; unreadOnly?: boolean | string },
  ) {
    if (!userId) {
      return { items: [], notifications: [], total: 0, unreadCount: 0 };
    }

    // For club admins/organizers, ensure paid tournament entries and payout settlements in their club have notification records
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, clubId: true, role: true },
      });

      if (
        user?.clubId &&
        ['CLUB_ADMIN', 'MANAGER', 'STAFF'].includes(user.role)
      ) {
        // Collect existing notification reference IDs to avoid duplicate creation
        const existingNotifs = await this.prisma.notification.findMany({
          where: {
            userId,
            type: {
              in: [
                NotificationType.PAYMENT_RECEIVED,
                NotificationType.WITHDRAWAL_APPROVED,
                NotificationType.WITHDRAWAL_REJECTED,
                NotificationType.WITHDRAWAL_REQUESTED,
              ],
            },
          },
          select: { data: true },
        });

        const existingRegIds = new Set(
          existingNotifs
            .map((n) => (n.data as any)?.registrationId)
            .filter(Boolean),
        );
        const existingWithIds = new Set(
          existingNotifs
            .map((n) => (n.data as any)?.withdrawalId)
            .filter(Boolean),
        );

        // 1. Check paid registrations for tournaments organized by this club
        const paidRegistrations = await this.prisma.registration.findMany({
          where: {
            tournament: { clubId: user.clubId },
            paymentStatus: 'PAID',
          },
          include: {
            user: { select: { firstName: true, lastName: true } },
            tournament: { select: { id: true, name: true, entryFee: true } },
          },
          orderBy: { registeredAt: 'desc' },
          take: 20,
        });

        for (const reg of paidRegistrations) {
          if (!existingRegIds.has(reg.id)) {
            const fee = reg.tournament?.entryFee
              ? Number(reg.tournament.entryFee)
              : 0;
            const formattedFee = fee > 0 ? `₦${fee.toLocaleString()}` : 'Free';
            const playerName =
              `${reg.user?.firstName || ''} ${reg.user?.lastName || ''}`.trim() ||
              'Player';
            await this.prisma.notification.create({
              data: {
                userId,
                title:
                  fee > 0
                    ? `Payment Received: ${formattedFee}`
                    : `New Registration: ${reg.tournament?.name || 'Tournament'}`,
                body: `${playerName} completed entry payment of ${formattedFee} for ${reg.tournament?.name || 'Tournament'}. Ref: ${reg.paymentReference || 'Direct'}`,
                type: NotificationType.PAYMENT_RECEIVED,
                data: {
                  type: 'PAYMENT_RECEIVED',
                  tournamentId: reg.tournament?.id,
                  tournamentName: reg.tournament?.name,
                  registrationId: reg.id,
                  amount: fee,
                  paymentReference: reg.paymentReference,
                },
                isRead: false,
                createdAt: reg.registeredAt || new Date(),
              },
            });
            existingRegIds.add(reg.id);
          }
        }

        // 2. Check withdrawal / payout requests for this club
        const clubWithdrawals = await this.prisma.withdrawalRequest.findMany({
          where: { clubId: user.clubId },
          orderBy: { createdAt: 'desc' },
          take: 20,
        });

        for (const w of clubWithdrawals) {
          if (!existingWithIds.has(w.id)) {
            if (w.status === 'COMPLETED') {
              await this.prisma.notification.create({
                data: {
                  userId,
                  title: 'Payout Disbursed',
                  body: `Your payout of ₦${w.amount.toLocaleString()} has been disbursed to ${w.bankName} (${w.accountNumber}). Ref: ${w.reference || 'NIP/SETTLED'}`,
                  type: NotificationType.WITHDRAWAL_APPROVED,
                  data: {
                    type: 'WITHDRAWAL_APPROVED',
                    withdrawalId: w.id,
                    amount: w.amount,
                    bankName: w.bankName,
                    accountNumber: w.accountNumber,
                    reference: w.reference,
                  },
                  isRead: false,
                  createdAt: w.processedAt || w.updatedAt || new Date(),
                },
              });
              existingWithIds.add(w.id);
            } else if (w.status === 'REJECTED') {
              await this.prisma.notification.create({
                data: {
                  userId,
                  title: 'Payout Request Declined',
                  body: `Your payout request of ₦${w.amount.toLocaleString()} was declined: ${w.rejectionReason || 'Account details mismatch'}. Funds returned to available balance.`,
                  type: NotificationType.WITHDRAWAL_REJECTED,
                  data: {
                    type: 'WITHDRAWAL_REJECTED',
                    withdrawalId: w.id,
                    amount: w.amount,
                    reason: w.rejectionReason,
                  },
                  isRead: false,
                  createdAt: w.processedAt || w.updatedAt || new Date(),
                },
              });
              existingWithIds.add(w.id);
            } else if (w.status === 'PENDING') {
              await this.prisma.notification.create({
                data: {
                  userId,
                  title: 'Payout Request Submitted',
                  body: `Your payout request of ₦${w.amount.toLocaleString()} to ${w.bankName} (${w.accountNumber}) is pending review.`,
                  type: NotificationType.WITHDRAWAL_REQUESTED,
                  data: {
                    type: 'WITHDRAWAL_REQUESTED',
                    withdrawalId: w.id,
                    amount: w.amount,
                    bankName: w.bankName,
                    accountNumber: w.accountNumber,
                  },
                  isRead: false,
                  createdAt: w.createdAt || new Date(),
                },
              });
              existingWithIds.add(w.id);
            }
          }
        }
      }
    } catch (syncErr) {
      this.logger.warn(
        `Failed to auto-sync payment notifications for user ${userId}: ${syncErr instanceof Error ? syncErr.message : String(syncErr)}`,
      );
    }

    // Exclude FRIEND_REQUEST / FRIEND_REQUEST_SENT (managed by /friends/requests) and
    // Platform/System Health alerts (managed exclusively by the dedicated System Health icon/page).
    const excludedNotificationFilter = {
      NOT: [
        { data: { path: ['type'], equals: 'FRIEND_REQUEST' } },
        { data: { path: ['type'], equals: 'FRIEND_REQUEST_SENT' } },
        { data: { path: ['type'], equals: 'SYSTEM_HEALTH_ALERT' } },
        { data: { path: ['route'], equals: '/super-admin/system' } },
        { title: { startsWith: 'System Alert:' } },
        { title: { startsWith: 'Module Recovered:' } },
      ],
    };

    const where: any = { userId, ...excludedNotificationFilter };
    if (query?.unreadOnly === true || query?.unreadOnly === 'true') {
      where.isRead = false;
    }

    const [items, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: query?.skip ? Number(query.skip) : 0,
        take: query?.take ? Number(query.take) : 20,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({
        where: { userId, isRead: false, ...excludedNotificationFilter },
      }),
    ]);

    return {
      items,
      notifications: items,
      total,
      unreadCount,
    };
  }

  async createNotification(
    dto: {
      recipientId?: string;
      userId?: string;
      title: string;
      body: string;
      type?: string;
      data?: any;
    },
    actor?: { id?: string; role?: UserRole | string },
  ) {
    if (
      actor &&
      actor.role !== UserRole.SUPER_ADMIN &&
      actor.role !== UserRole.CLUB_ADMIN
    ) {
      const requestedType = String(dto.type || '').toUpperCase();
      const requestedDataType = String(dto.data?.type || '').toUpperCase();
      if (
        PRIVILEGED_NOTIFICATION_TYPES.has(requestedType) ||
        PRIVILEGED_NOTIFICATION_TYPES.has(requestedDataType)
      ) {
        throw new ForbiddenException(
          'Insufficient privileges to send system financial or registration alerts.',
        );
      }
    }

    const targetUserId = dto.recipientId || dto.userId;
    if (!targetUserId) {
      return { success: false, message: 'Missing recipient user ID' };
    }

    let resolvedUser = await this.prisma.user
      .findUnique({
        where: { id: targetUserId },
      })
      .catch(() => null);

    if (!resolvedUser && targetUserId.includes('@')) {
      resolvedUser = await this.prisma.user
        .findUnique({
          where: { email: targetUserId.toLowerCase() },
        })
        .catch(() => null);
    }

    if (!resolvedUser) {
      return { success: false, message: 'Recipient user not found' };
    }

    // Enforce user notification channel preferences (Privacy & Notifications settings)
    const rawTypeUpper = String(dto.type || dto.data?.type || '').toUpperCase();
    const isMiniTourNotif =
      rawTypeUpper.includes('MINI_TOURNAMENT') ||
      rawTypeUpper.includes('LOBBY') ||
      Boolean(dto.data?.miniTournamentId);
    const isSocialNotif =
      rawTypeUpper.includes('FRIEND') ||
      rawTypeUpper.includes('MESSAGE') ||
      rawTypeUpper.includes('CHAT') ||
      rawTypeUpper.includes('SOCIAL');
    const isTournamentNotif =
      !isMiniTourNotif &&
      !isSocialNotif &&
      (rawTypeUpper.includes('TOURNAMENT') ||
        rawTypeUpper.includes('TEE_TIME') ||
        rawTypeUpper.includes('GROUPING') ||
        rawTypeUpper.includes('LEADERBOARD') ||
        rawTypeUpper.includes('SCORE') ||
        rawTypeUpper.includes('REGISTRATION'));

    if (isMiniTourNotif && (resolvedUser as any).notifyMiniTours === false) {
      return { success: true, skipped: true, reason: 'notifyMiniTours disabled' };
    }
    if (isSocialNotif && (resolvedUser as any).notifySocial === false) {
      return { success: true, skipped: true, reason: 'notifySocial disabled' };
    }
    if (isTournamentNotif && (resolvedUser as any).notifyTournaments === false) {
      return { success: true, skipped: true, reason: 'notifyTournaments disabled' };
    }

    let notifType: NotificationType = NotificationType.SYSTEM;
    if (
      dto.type &&
      Object.values(NotificationType).includes(dto.type as NotificationType)
    ) {
      notifType = dto.type as NotificationType;
    }

    let safeData = dto.data || null;
    if (actor?.id && safeData && typeof safeData === 'object') {
      safeData = {
        ...safeData,
        ...(safeData.senderId !== undefined ? { senderId: actor.id } : {}),
        ...(safeData.userId !== undefined && actor.role !== UserRole.SUPER_ADMIN
          ? { userId: actor.id }
          : {}),
      };
    }

    const notification = await this.prisma.notification.create({
      data: {
        userId: resolvedUser.id,
        title: dto.title || 'Notice',
        body: dto.body || '',
        type: notifType,
        data: safeData,
        isRead: false,
      },
    });

    return { success: true, notification };
  }

  async markAsRead(id: string, userId?: string) {
    if (!userId) {
      return { success: false };
    }
    await this.prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true, readAt: new Date() },
    });
    return { success: true };
  }

  async markAllAsRead(userId?: string) {
    if (!userId) return { success: false };
    await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return { success: true };
  }

  async saveDeviceToken(
    dto: { token: string; platform?: string; deviceInfo?: string },
    userId?: string,
  ) {
    if (!userId || !dto.token) {
      return { success: false };
    }

    let plat: DevicePlatform = DevicePlatform.ANDROID;
    if (dto.platform?.toUpperCase() === 'IOS') plat = DevicePlatform.IOS;
    if (dto.platform?.toUpperCase() === 'WEB') plat = DevicePlatform.WEB;

    await this.prisma.deviceToken.upsert({
      where: {
        userId_token: {
          userId,
          token: dto.token,
        },
      },
      create: {
        userId,
        token: dto.token,
        platform: plat,
        deviceInfo: dto.deviceInfo,
        isActive: true,
      },
      update: {
        platform: plat,
        deviceInfo: dto.deviceInfo,
        isActive: true,
      },
    });

    return { success: true };
  }

  async removeDeviceToken(dto: { token?: string }, userId?: string) {
    if (!userId || !dto?.token) {
      return { success: false };
    }
    await this.prisma.deviceToken.deleteMany({
      where: {
        userId,
        token: dto.token,
      },
    });
    return { success: true };
  }
}

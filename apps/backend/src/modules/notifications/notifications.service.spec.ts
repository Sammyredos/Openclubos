import { ForbiddenException } from '@nestjs/common';
import { NotificationType, UserRole } from '@prisma/client';
import { NotificationsService } from './notifications.service';

describe('NotificationsService', () => {
  let service: NotificationsService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      user: { findUnique: jest.fn() },
      notification: {
        findMany: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        updateMany: jest.fn(),
      },
      registration: { findMany: jest.fn() },
      withdrawalRequest: { findMany: jest.fn() },
      deviceToken: { upsert: jest.fn() },
    };
    service = new NotificationsService(prisma);
  });

  describe('createNotification privilege and identity hardening', () => {
    it.each([
      UserRole.PLAYER,
      UserRole.MARKER,
      UserRole.MANAGER,
      UserRole.STAFF,
    ])('rejects %s sending privileged payment/withdrawal notification type', async (role) => {
      await expect(
        service.createNotification(
          {
            recipientId: 'victim-1',
            title: 'Fake Payout',
            body: 'Your payout is approved',
            type: 'WITHDRAWAL_APPROVED',
          },
          { id: 'attacker-1', role },
        ),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.createNotification(
          {
            recipientId: 'victim-1',
            title: 'Spoofed Data Type',
            body: 'Fake payment',
            type: 'SYSTEM',
            data: { type: 'PAYMENT_RECEIVED' },
          },
          { id: 'attacker-1', role },
        ),
      ).rejects.toThrow(ForbiddenException);

      expect(prisma.notification.create).not.toHaveBeenCalled();
    });

    it.each([UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN])(
      'allows %s to create privileged notifications',
      async (role) => {
        prisma.user.findUnique.mockResolvedValue({ id: 'recipient-1' });
        prisma.notification.create.mockResolvedValue({ id: 'notif-1' });

        const res = await service.createNotification(
          {
            recipientId: 'recipient-1',
            title: 'Payment Received',
            body: 'Confirmed',
            type: NotificationType.PAYMENT_RECEIVED,
          },
          { id: 'admin-1', role },
        );

        expect(res.success).toBe(true);
        expect(prisma.notification.create).toHaveBeenCalled();
      },
    );

    it('overwrites data.senderId and data.userId with actor.id for non-SUPER_ADMIN actors', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'recipient-1' });
      prisma.notification.create.mockImplementation(({ data }: any) => Promise.resolve(data));

      await service.createNotification(
        {
          recipientId: 'recipient-1',
          title: 'Friend Request',
          body: 'Hello',
          type: 'SYSTEM',
          data: {
            type: 'FRIEND_ACCEPTED',
            senderId: 'spoofed-sender',
            userId: 'spoofed-user',
          },
        },
        { id: 'real-actor', role: UserRole.PLAYER },
      );

      expect(prisma.notification.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 'recipient-1',
          data: {
            type: 'FRIEND_ACCEPTED',
            senderId: 'real-actor',
            userId: 'real-actor',
          },
        }),
      });
    });
  });

  describe('markAsRead ownership scoping', () => {
    it('returns success: false without updating when userId is missing', async () => {
      const res = await service.markAsRead('notif-1', undefined);
      expect(res).toEqual({ success: false });
      expect(prisma.notification.updateMany).not.toHaveBeenCalled();
    });

    it('scopes notification markAsRead update to both id and authenticated userId', async () => {
      prisma.notification.updateMany.mockResolvedValue({ count: 1 });

      const res = await service.markAsRead('notif-1', 'user-1');
      expect(res).toEqual({ success: true });
      expect(prisma.notification.updateMany).toHaveBeenCalledWith({
        where: { id: 'notif-1', userId: 'user-1' },
        data: expect.objectContaining({ isRead: true }),
      });
    });
  });
});


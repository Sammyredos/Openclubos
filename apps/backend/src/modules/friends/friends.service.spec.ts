import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { FriendshipStatus } from '@prisma/client';
import { FriendsService } from './friends.service';

describe('FriendsService', () => {
  let service: FriendsService;
  let prisma: any;
  let friendsGateway: any;

  const actorUser = {
    id: 'actor-uuid',
    email: 'actor@example.com',
    firstName: 'Ada',
    lastName: 'Lovelace',
    handicap: 12,
    club: { name: 'Ikoyi Club' },
    profilePhoto: null,
  };

  const victimUser = {
    id: 'victim-uuid',
    email: 'victim@example.com',
    firstName: 'Grace',
    lastName: 'Hopper',
    role: 'PLAYER',
    status: 'ACTIVE',
    handicap: 8,
    club: { name: 'Ikeja Golf Club' },
    profilePhoto: null,
  };

  beforeEach(() => {
    prisma = {
      user: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
      },
      friendship: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
      },
      blockedUser: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        deleteMany: jest.fn(),
      },
      notification: {
        findFirst: jest.fn(),
        create: jest.fn(),
        deleteMany: jest.fn(),
      },
      directMessage: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        updateMany: jest.fn(),
      },
    };

    friendsGateway = {
      emitFriendRequestReceived: jest.fn(),
      emitFriendRequestAccepted: jest.fn(),
      emitFriendRequestDeclined: jest.fn(),
      emitFriendRequestCancelled: jest.fn(),
      emitFriendRemoved: jest.fn(),
      emitFriendBlocked: jest.fn(),
      emitFriendUnblocked: jest.fn(),
      emitDirectMessage: jest.fn(),
      getOnlineUserIds: jest.fn().mockReturnValue([]),
    };

    service = new FriendsService(prisma, friendsGateway);
  });

  describe('sendRequest / qrConnect identity enforcement', () => {
    it('ignores spoofed dto.senderId and rejects when reqUser is missing', async () => {
      prisma.user.findUnique.mockImplementation(({ where }: any) => {
        if (where?.id === victimUser.id) return Promise.resolve(victimUser);
        return Promise.resolve(null);
      });

      await expect(
        service.sendRequest(
          { senderId: 'spoofed-victim', targetUserId: victimUser.id },
          undefined,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('uses authenticated reqUser.id even if attacker supplies dto.senderId', async () => {
      prisma.user.findUnique.mockImplementation(({ where }: any) => {
        if (where?.id === actorUser.id) return Promise.resolve(actorUser);
        if (where?.id === victimUser.id) return Promise.resolve(victimUser);
        return Promise.resolve(null);
      });
      prisma.friendship.findFirst.mockResolvedValue(null);
      prisma.friendship.create.mockResolvedValue({
        id: 'friendship-1',
        senderId: actorUser.id,
        receiverId: victimUser.id,
        status: FriendshipStatus.PENDING,
        createdAt: new Date(),
      });
      prisma.notification.create.mockResolvedValue({});

      const result = await service.sendRequest(
        { senderId: 'victim-impersonation', targetUserId: victimUser.id },
        { id: actorUser.id },
      );

      expect(result.success).toBe(true);
      expect(prisma.friendship.create).toHaveBeenCalledWith({
        data: {
          senderId: actorUser.id,
          receiverId: victimUser.id,
          status: FriendshipStatus.PENDING,
        },
      });
    });

    it('qrConnect ignores spoofed dto.senderId and authenticates via reqUser', async () => {
      prisma.user.findUnique.mockImplementation(({ where }: any) => {
        if (where?.id === victimUser.id) return Promise.resolve(victimUser);
        return Promise.resolve(null);
      });

      await expect(
        service.qrConnect(
          { senderId: 'spoofed-sender', targetUserId: victimUser.id },
          undefined,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('respondToRequest authorization and IDOR hardening', () => {
    it('ignores spoofed dto.userId and uses reqUser.id for lookup', async () => {
      prisma.user.findUnique.mockImplementation(({ where }: any) => {
        if (where?.id === actorUser.id) return Promise.resolve(actorUser);
        return Promise.resolve(null);
      });
      prisma.friendship.findFirst.mockResolvedValue(null);

      await service.respondToRequest(
        { requestId: 'req-uuid', userId: victimUser.id, accept: true },
        { id: actorUser.id },
      );

      expect(prisma.friendship.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            OR: expect.arrayContaining([
              {
                id: 'req-uuid',
                OR: [{ receiverId: actorUser.id }, { senderId: actorUser.id }],
              },
            ]),
          },
        }),
      );
    });

    it('throws ForbiddenException when the sender attempts to self-accept their own outgoing request', async () => {
      prisma.user.findUnique.mockResolvedValue(actorUser);
      prisma.friendship.findFirst.mockResolvedValue({
        id: 'req-uuid',
        senderId: actorUser.id,
        receiverId: victimUser.id,
        status: FriendshipStatus.PENDING,
      });

      await expect(
        service.respondToRequest(
          { requestId: 'req-uuid', accept: true },
          { id: actorUser.id },
        ),
      ).rejects.toThrow(ForbiddenException);

      expect(prisma.friendship.update).not.toHaveBeenCalled();
    });

    it('allows the receiver to accept a pending request', async () => {
      prisma.user.findUnique.mockImplementation(({ where }: any) => {
        if (where?.id === victimUser.id) return Promise.resolve(victimUser);
        if (where?.id === actorUser.id) return Promise.resolve(actorUser);
        return Promise.resolve(null);
      });
      prisma.friendship.findFirst.mockResolvedValue({
        id: 'req-uuid',
        senderId: actorUser.id,
        receiverId: victimUser.id,
        status: FriendshipStatus.PENDING,
      });
      prisma.friendship.update.mockResolvedValue({
        id: 'req-uuid',
        senderId: actorUser.id,
        receiverId: victimUser.id,
        status: FriendshipStatus.ACCEPTED,
        updatedAt: new Date(),
      });
      prisma.notification.create.mockResolvedValue({});

      const res = await service.respondToRequest(
        { requestId: 'req-uuid', accept: true },
        { id: victimUser.id },
      );

      expect(res.success).toBe(true);
      expect(res.status).toBe('ACCEPTED');
      expect(prisma.friendship.update).toHaveBeenCalledWith({
        where: { id: 'req-uuid' },
        data: { status: FriendshipStatus.ACCEPTED },
      });
    });
  });

  describe('authenticated messaging & query scoping', () => {
    it('sendMessage resolves sender solely from reqUser', async () => {
      prisma.user.findUnique.mockImplementation(({ where }: any) => {
        if (where?.id === victimUser.id) return Promise.resolve(victimUser);
        return Promise.resolve(null);
      });

      await expect(
        service.sendMessage({ receiverId: victimUser.id, text: 'Hello' }, undefined),
      ).rejects.toThrow(NotFoundException);
    });

    it('getRequests, getFriends, getUnreadMessages, getBlockedUsers resolve reqUser cleanly', async () => {
      prisma.user.findUnique.mockResolvedValue(actorUser);
      prisma.friendship.findMany.mockResolvedValue([]);
      prisma.directMessage.findMany.mockResolvedValue([]);
      prisma.blockedUser.findMany.mockResolvedValue([]);

      await service.getRequests({ id: actorUser.id });
      await service.getFriends({ id: actorUser.id });
      await service.getUnreadMessages({ id: actorUser.id });
      await service.getBlockedUsers({ id: actorUser.id });

      expect(prisma.friendship.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [{ senderId: actorUser.id }, { receiverId: actorUser.id }],
          }),
        }),
      );
      expect(prisma.directMessage.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ receiverId: actorUser.id }),
        }),
      );
      expect(prisma.blockedUser.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { blockerId: actorUser.id } }),
      );
    });

    it('getOnlineUsers returns only accepted friends and self from gateway online IDs', async () => {
      prisma.user.findUnique.mockResolvedValue(actorUser);
      prisma.friendship.findMany.mockResolvedValue([
        { senderId: actorUser.id, receiverId: victimUser.id },
      ]);
      friendsGateway.getOnlineUserIds.mockReturnValue([
        actorUser.id,
        victimUser.id,
        'stranger-uuid',
      ]);

      const result = await service.getOnlineUsers({ id: actorUser.id });

      expect(prisma.friendship.findMany).toHaveBeenCalledWith({
        where: {
          status: FriendshipStatus.ACCEPTED,
          OR: [{ senderId: actorUser.id }, { receiverId: actorUser.id }],
        },
        select: { senderId: true, receiverId: true },
      });
      expect(result).toEqual({ onlineUserIds: [actorUser.id, victimUser.id] });
    });
  });
});


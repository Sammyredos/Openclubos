import { ConfigService } from '@nestjs/config';
import { FriendshipStatus, MemberStatus } from '@prisma/client';
import * as jwt from 'jsonwebtoken';
import { FriendsGateway } from './friends.gateway';

describe('FriendsGateway', () => {
  const secret = 'test-ws-secret-key';
  let gateway: FriendsGateway;
  let prisma: any;
  let configService: any;
  let cacheService: any;
  let mockServer: any;
  let roomEmissions: Array<{ rooms: string[]; event: string; payload: any }>;

  const createMockClient = (overrides: Partial<any> = {}) => {
    const joinedRooms = new Set<string>();
    const emitted: Array<{ event: string; payload: any }> = [];
    const client: any = {
      id: overrides.id || 'socket-1',
      connected: true,
      data: {},
      handshake: {
        auth: {},
        headers: {},
        query: {},
        ...(overrides.handshake || {}),
      },
      join: jest.fn((room: string) => joinedRooms.add(room)),
      leave: jest.fn((room: string) => joinedRooms.delete(room)),
      emit: jest.fn((event: string, payload: any) => {
        emitted.push({ event, payload });
      }),
      disconnect: jest.fn(() => {
        client.connected = false;
      }),
      _joinedRooms: joinedRooms,
      _emitted: emitted,
      ...overrides,
    };
    if (overrides.handshake) {
      client.handshake = {
        auth: {},
        headers: {},
        query: {},
        ...overrides.handshake,
      };
    }
    return client;
  };

  const signToken = (sub: string, email = `${sub}@example.com`, extra: any = {}) =>
    jwt.sign({ sub, email, ...extra }, secret, {
      algorithm: 'HS256',
      header: { kid: 'v1', alg: 'HS256' },
      expiresIn: '1h',
    });

  beforeEach(() => {
    roomEmissions = [];
    prisma = {
      user: {
        findUnique: jest.fn().mockImplementation(async ({ where }: any) => ({
          id: where.id,
          email: `${where.id}@example.com`,
          status: MemberStatus.ACTIVE,
          deletedAt: null,
          updatedAt: new Date(1_700_000_000_000),
        })),
      },
      friendship: {
        findMany: jest.fn().mockResolvedValue([
          { senderId: 'user-a', receiverId: 'friend-1' },
        ]),
      },
    };

    configService = {
      get: jest.fn((key: string) => {
        if (key === 'JWT_SECRET') return secret;
        return undefined;
      }),
    };

    cacheService = {
      get: jest.fn().mockResolvedValue(null),
    };

    const makeToChain = (initialRoom: string) => {
      const rooms = [initialRoom];
      const chain: any = {
        to: (nextRoom: string) => {
          rooms.push(nextRoom);
          return chain;
        },
        emit: (event: string, payload: any) => {
          roomEmissions.push({ rooms: [...rooms], event, payload });
        },
      };
      return chain;
    };

    mockServer = {
      emit: jest.fn(),
      to: jest.fn((room: string | string[]) => {
        if (Array.isArray(room)) {
          return {
            emit: (event: string, payload: any) => {
              roomEmissions.push({ rooms: [...room], event, payload });
            },
          };
        }
        return makeToChain(room);
      }),
    };

    gateway = new FriendsGateway(
      prisma,
      configService as unknown as ConfigService,
      cacheService,
    );
    gateway.server = mockServer;
  });

  describe('handshake authentication & impersonation prevention', () => {
    it('disconnects unauthenticated sockets even when spoofed query.userId is supplied', async () => {
      const attacker = createMockClient({
        handshake: { query: { userId: 'victim-uuid' } },
      });

      await gateway.handleConnection(attacker);

      expect(attacker.disconnect).toHaveBeenCalledWith(true);
      expect(attacker.join).not.toHaveBeenCalled();
      expect(gateway.getOnlineUserIds()).toEqual([]);
      expect(mockServer.emit).not.toHaveBeenCalled();
    });

    it('disconnects sockets with invalid, blacklisted, or non-ACTIVE user tokens', async () => {
      const badSigClient = createMockClient({
        handshake: {
          auth: {
            token: jwt.sign({ sub: 'user-a' }, 'wrong-secret', {
              header: { kid: 'v1', alg: 'HS256' },
            }),
          },
        },
      });
      await gateway.handleConnection(badSigClient);
      expect(badSigClient.disconnect).toHaveBeenCalledWith(true);

      const blacklistedClient = createMockClient({
        id: 'socket-bl',
        handshake: { auth: { token: signToken('user-a') } },
      });
      cacheService.get.mockResolvedValueOnce('1');
      await gateway.handleConnection(blacklistedClient);
      expect(blacklistedClient.disconnect).toHaveBeenCalledWith(true);

      const suspendedClient = createMockClient({
        id: 'socket-susp',
        handshake: { auth: { token: signToken('user-a') } },
      });
      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-a',
        email: 'user-a@example.com',
        status: MemberStatus.SUSPENDED,
        deletedAt: null,
        updatedAt: new Date(1_700_000_000_000),
      });
      await gateway.handleConnection(suspendedClient);
      expect(suspendedClient.disconnect).toHaveBeenCalledWith(true);
    });

    it('authenticates valid Bearer/auth JWTs and joins only the authenticated user room', async () => {
      const token = signToken('user-a');
      const client = createMockClient({
        handshake: {
          auth: { token },
          query: { userId: 'victim-uuid' },
        },
      });

      await gateway.handleConnection(client);

      expect(client.disconnect).not.toHaveBeenCalled();
      expect(client._joinedRooms.has('user:user-a')).toBe(true);
      expect(client._joinedRooms.has('user:user-a@example.com')).toBe(true);
      expect(client._joinedRooms.has('user:victim-uuid')).toBe(false);
    });

    it('supports accessToken Cookie fallback from handshake headers', async () => {
      const token = signToken('user-cookie');
      const client = createMockClient({
        handshake: {
          headers: { cookie: `theme=light; accessToken=${encodeURIComponent(token)}` },
        },
      });

      await gateway.handleConnection(client);

      expect(client.disconnect).not.toHaveBeenCalled();
      expect(client._joinedRooms.has('user:user-cookie')).toBe(true);
    });
  });

  describe('room subscription isolation', () => {
    it('rejects subscribe:user and unsubscribe:user attempts for foreign userIds', async () => {
      const client = createMockClient({
        handshake: { auth: { token: signToken('user-a') } },
      });
      await gateway.handleConnection(client);

      const subRes = await gateway.handleSubscribeUser(client, {
        userId: 'victim-uuid',
      });
      expect(subRes).toEqual({
        status: 'forbidden',
        error: 'Cannot subscribe to another user room',
      });
      expect(client._joinedRooms.has('user:victim-uuid')).toBe(false);

      const unsubRes = await gateway.handleUnsubscribeUser(client, {
        userId: 'victim-uuid',
      });
      expect(unsubRes).toEqual({
        status: 'forbidden',
        error: 'Cannot unsubscribe another user room',
      });
    });

    it('rejects subscribe:user on unauthenticated sockets', async () => {
      const unauth = createMockClient();
      const res = await gateway.handleSubscribeUser(unauth, { userId: 'victim-uuid' });
      expect(res).toEqual({ status: 'unauthorized', error: 'Unauthorized' });
      expect(unauth.disconnect).toHaveBeenCalledWith(true);
    });
  });

  describe('elimination of global broadcast leaks', () => {
    it('emitFriendRemoved emits only to the two involved users without global server.emit', () => {
      gateway.emitFriendRemoved('victim-id', {
        friendId: 'victim-id',
        friendName: 'Victim Golfer',
        removedByUserId: 'actor-id',
      });

      expect(mockServer.emit).not.toHaveBeenCalled();
      expect(roomEmissions).toEqual([
        {
          rooms: ['user:victim-id', 'user:victim-id'],
          event: 'friend:removed',
          payload: expect.objectContaining({ friendId: 'victim-id', removedByUserId: 'actor-id' }),
        },
        {
          rooms: ['user:actor-id', 'user:actor-id'],
          event: 'friend:removed',
          payload: expect.objectContaining({ friendId: 'victim-id', removedByUserId: 'actor-id' }),
        },
      ]);
    });

    it('scopes user:online, user:offline, presence:sync, and presence:get_online strictly to accepted friends', async () => {
      prisma.friendship.findMany.mockImplementation(async ({ where }: any) => {
        const uid = where.OR[0].senderId;
        if (uid === 'user-a') return [{ senderId: 'user-a', receiverId: 'friend-1' }];
        if (uid === 'stranger-9') return [];
        if (uid === 'friend-1') return [{ senderId: 'user-a', receiverId: 'friend-1' }];
        return [];
      });

      const stranger = createMockClient({
        id: 'sock-stranger',
        handshake: { auth: { token: signToken('stranger-9') } },
      });
      const friend = createMockClient({
        id: 'sock-friend',
        handshake: { auth: { token: signToken('friend-1') } },
      });
      const userA = createMockClient({
        id: 'sock-userA',
        handshake: { auth: { token: signToken('user-a') } },
      });

      await gateway.handleConnection(stranger);
      await gateway.handleConnection(friend);
      await gateway.handleConnection(userA);

      // Never uses global broadcast server.emit for presence
      expect(mockServer.emit).not.toHaveBeenCalled();

      // userA user:online goes only to friend-1, never stranger-9
      const onlineEmissions = roomEmissions.filter((e) => e.event === 'user:online');
      expect(onlineEmissions.some((e) => e.rooms.includes('user:friend-1') && e.payload.userId === 'user-a')).toBe(true);
      expect(onlineEmissions.some((e) => e.rooms.includes('user:stranger-9'))).toBe(false);

      // presence:get_online for userA includes friend-1, NOT stranger-9
      const userAOnline = await gateway.handleGetOnlineUsers(userA);
      expect(userAOnline).toEqual({ onlineUserIds: ['friend-1'] });

      // presence:get_online for stranger-9 sees nobody online
      const strangerOnline = await gateway.handleGetOnlineUsers(stranger);
      expect(strangerOnline).toEqual({ onlineUserIds: [] });

      // Disconnecting userA emits user:offline only to friend-1, never globally
      await gateway.handleDisconnect(userA);
      expect(mockServer.emit).not.toHaveBeenCalled();
      const offlineEmissions = roomEmissions.filter((e) => e.event === 'user:offline');
      expect(offlineEmissions.some((e) => e.rooms.includes('user:friend-1') && e.payload.userId === 'user-a')).toBe(true);
      expect(offlineEmissions.some((e) => e.rooms.includes('user:stranger-9'))).toBe(false);
    });
  });
});


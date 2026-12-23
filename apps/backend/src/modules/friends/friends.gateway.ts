import * as crypto from 'crypto';
import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { FriendshipStatus, MemberStatus } from '@prisma/client';
import * as jwt from 'jsonwebtoken';
import { Server, Socket } from 'socket.io';
import { CacheService } from '../../common/cache/cache.service';
import { PrismaService } from '../../common/prisma.service';

export interface FriendRequestReceivedPayload {
  id: string;
  requestId: string;
  senderId: string;
  senderName: string;
  senderEmail: string;
  senderClub?: string | null;
  senderHcp?: string | number | null;
  senderAvatar?: string | null;
  profilePhoto?: string | null;
  createdAt: string;
}

export interface FriendAcceptedPayload {
  friendshipId?: string;
  friendId: string;
  name: string;
  email: string;
  club?: string | null;
  handicap?: string | number | null;
  profilePhoto?: string | null;
  connectedAt: string;
}

export interface FriendPlayingPayload {
  friendId: string;
  name: string;
  tournamentId?: string;
  tournamentName?: string;
  holeNumber?: number;
  thru?: number;
  score?: string;
  gross?: number | string;
  isPlaying: boolean;
}

export interface FriendTeeOffPayload {
  friendId: string;
  name: string;
  mode: 'casual' | 'mini' | 'tournament';
  sessionId: string;
  venueOrEventName: string;
  roundDay?: number;
  title: string;
  body: string;
  sound: string;
  timestamp: string;
}

type AuthenticatedSocketUser = {
  id: string;
  email?: string | null;
};

const CAPACITOR_ORIGINS = [
  'https://localhost',
  'capacitor://localhost',
  'http://localhost',
];

@WebSocketGateway({
  cors: {
    origin:
      process.env.NODE_ENV === 'production'
        ? [
            ...(process.env.FRONTEND_URL
              ? process.env.FRONTEND_URL.split(',').map((s) => s.trim()).filter(Boolean)
              : []),
            ...CAPACITOR_ORIGINS,
          ]
        : true,
    credentials: true,
  },
})
@Injectable()
export class FriendsGateway
  implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(FriendsGateway.name);

  @WebSocketServer()
  server: Server;

  private readonly userSockets: Map<string, Set<string>> = new Map();
  private readonly socketUsers: Map<string, Set<string>> = new Map();

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    @Optional() private readonly cacheService?: CacheService,
  ) { }

  private extractTokenFromHandshake(client: Socket): string | null {
    const authToken = client.handshake?.auth?.token;
    if (typeof authToken === 'string' && authToken.trim()) {
      return authToken.startsWith('Bearer ')
        ? authToken.slice(7).trim()
        : authToken.trim();
    }

    const authHeader = client.handshake?.headers?.authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      const bearer = authHeader.slice(7).trim();
      if (bearer) return bearer;
    }

    const rawCookie = client.handshake?.headers?.cookie;
    if (typeof rawCookie === 'string' && rawCookie.trim()) {
      const match = rawCookie.match(/(?:^|;\s*)accessToken=([^;]+)/);
      if (match && match[1]) {
        try {
          return decodeURIComponent(match[1]);
        } catch {
          return match[1];
        }
      }
    }

    return null;
  }

  private async authenticateSocket(
    client: Socket,
  ): Promise<AuthenticatedSocketUser | null> {
    const token = this.extractTokenFromHandshake(client);
    if (!token) {
      this.logger.warn(`Socket ${client.id} rejected: missing JWT token`);
      client.emit('auth:error', { message: 'Unauthorized' });
      client.disconnect(true);
      return null;
    }

    let payload: any;
    try {
      const decoded = jwt.decode(token, { complete: true });
      if (!decoded || typeof decoded === 'string' || !decoded.header) {
        throw new Error('Malformed JWT header');
      }

      const keysJson = this.configService.get<string>('JWT_KEYS');
      const keys = keysJson
        ? JSON.parse(keysJson)
        : { v1: this.configService.get<string>('JWT_SECRET') };
      const kid = decoded.header.kid || 'v1';
      const secret = keys[kid];
      if (!secret) {
        throw new Error('Invalid JWT signing key');
      }

      payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
    } catch (err: any) {
      this.logger.warn(
        `Socket ${client.id} rejected: invalid JWT (${err?.message || 'unknown'})`,
      );
      client.emit('auth:error', { message: 'Unauthorized' });
      client.disconnect(true);
      return null;
    }

    if (!payload?.sub || typeof payload.sub !== 'string') {
      client.emit('auth:error', { message: 'Unauthorized' });
      client.disconnect(true);
      return null;
    }

    if (this.cacheService) {
      const accessHash = crypto.createHash('sha256').update(token).digest('hex');
      const isBlacklisted = await this.cacheService
        .get(`auth:blacklist:${accessHash}`)
        .catch(() => null);
      if (isBlacklisted) {
        client.emit('auth:error', { message: 'TOKEN_REVOKED' });
        client.disconnect(true);
        return null;
      }
    }

    const user = await this.prisma.user
      .findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          email: true,
          status: true,
          deletedAt: true,
          updatedAt: true,
        },
      })
      .catch(() => null);

    if (
      !user ||
      user.deletedAt != null ||
      user.status !== MemberStatus.ACTIVE
    ) {
      client.emit('auth:error', { message: 'Unauthorized' });
      client.disconnect(true);
      return null;
    }

    if (payload.uat != null) {
      const tokenUat = Number(payload.uat);
      if (
        !Number.isFinite(tokenUat) ||
        tokenUat !== user.updatedAt.getTime()
      ) {
        client.emit('auth:error', { message: 'TOKEN_REVOKED' });
        client.disconnect(true);
        return null;
      }
    } else if (payload.iat != null) {
      const tokenIatSeconds = Number(payload.iat);
      if (
        !Number.isFinite(tokenIatSeconds) ||
        tokenIatSeconds * 1000 < user.updatedAt.getTime()
      ) {
        client.emit('auth:error', { message: 'TOKEN_REVOKED' });
        client.disconnect(true);
        return null;
      }
    }

    const authUser: AuthenticatedSocketUser = {
      id: user.id,
      email: user.email,
    };
    client.data = client.data || {};
    client.data.user = authUser;
    return authUser;
  }

  private async ensureAuthenticated(
    client: Socket,
  ): Promise<AuthenticatedSocketUser | null> {
    if (client.data?.authPromise) {
      await client.data.authPromise;
    }
    const authUser = client.data?.user as AuthenticatedSocketUser | undefined;
    if (!authUser?.id) {
      client.emit('auth:error', { message: 'Unauthorized' });
      client.disconnect(true);
      return null;
    }
    return authUser;
  }

  private async getAcceptedFriendIds(userId: string): Promise<string[]> {
    try {
      const friendships = await this.prisma.friendship.findMany({
        where: {
          status: FriendshipStatus.ACCEPTED,
          OR: [{ senderId: userId }, { receiverId: userId }],
        },
        select: { senderId: true, receiverId: true },
      });
      return friendships
        .map((f) => (f.senderId === userId ? f.receiverId : f.senderId))
        .filter((id): id is string => Boolean(id));
    } catch {
      return [];
    }
  }

  private async registerUserSocket(client: Socket, rawUserId: string) {
    if (!rawUserId || typeof rawUserId !== 'string' || !rawUserId.trim())
      return;
    const cleanId = rawUserId.trim().toLowerCase();

    if (!this.socketUsers.has(client.id)) {
      this.socketUsers.set(client.id, new Set());
    }
    this.socketUsers.get(client.id)!.add(cleanId);

    const existingSockets = this.userSockets.get(cleanId);
    const wasOnline = existingSockets && existingSockets.size > 0;
    if (!existingSockets) {
      this.userSockets.set(cleanId, new Set([client.id]));
    } else {
      existingSockets.add(client.id);
    }

    const friendIds = await this.getAcceptedFriendIds(rawUserId.trim());
    client.data = client.data || {};
    client.data.friendIds = friendIds;

    if (!wasOnline) {
      this.logger.log(`User online: ${cleanId}`);
      for (const friendId of friendIds) {
        this.emitToUser(friendId, 'user:online', {
          userId: cleanId,
          rawUserId: rawUserId.trim(),
        });
      }
    }

    const onlineFriendIds = friendIds
      .filter((fid) => this.userSockets.has(fid.toLowerCase()))
      .map((fid) => fid.toLowerCase());

    client.emit('presence:sync', {
      onlineUserIds: onlineFriendIds,
    });
  }

  private async unregisterUserSocket(client: Socket, rawUserId: string) {
    if (!rawUserId || typeof rawUserId !== 'string' || !rawUserId.trim())
      return;
    const cleanId = rawUserId.trim().toLowerCase();

    const sockets = this.userSockets.get(cleanId);
    if (sockets) {
      sockets.delete(client.id);
      if (sockets.size === 0) {
        this.userSockets.delete(cleanId);
        this.logger.log(`User offline: ${cleanId}`);
        const friendIds: string[] = Array.isArray(client.data?.friendIds)
          ? client.data.friendIds
          : await this.getAcceptedFriendIds(rawUserId.trim());
        for (const friendId of friendIds) {
          this.emitToUser(friendId, 'user:offline', {
            userId: cleanId,
            rawUserId: rawUserId.trim(),
          });
        }
      }
    }

    const userSet = this.socketUsers.get(client.id);
    if (userSet) {
      userSet.delete(cleanId);
    }
  }

  private async cleanupClientSockets(client: Socket) {
    const userSet = this.socketUsers.get(client.id);
    if (userSet) {
      for (const cleanId of userSet) {
        const sockets = this.userSockets.get(cleanId);
        if (sockets) {
          sockets.delete(client.id);
          if (sockets.size === 0) {
            this.userSockets.delete(cleanId);
            this.logger.log(`User offline: ${cleanId}`);
            const authId = client.data?.user?.id || cleanId;
            const friendIds: string[] = Array.isArray(client.data?.friendIds)
              ? client.data.friendIds
              : await this.getAcceptedFriendIds(authId);
            for (const friendId of friendIds) {
              this.emitToUser(friendId, 'user:offline', { userId: cleanId });
            }
          }
        }
      }
      this.socketUsers.delete(client.id);
    }
  }

  async handleConnection(client: Socket) {
    client.data = client.data || {};
    const authTask = this.authenticateSocket(client);
    client.data.authPromise = authTask;
    const authUser = await authTask;
    if (!authUser || client.data.disconnected) {
      return;
    }

    const room = `user:${authUser.id.toLowerCase()}`;
    client.join(room);
    client.join(`user:${authUser.id}`);
    if (authUser.email) {
      client.join(`user:${authUser.email.toLowerCase()}`);
    }
    await this.registerUserSocket(client, authUser.id);
    this.logger.debug(
      `Socket ${client.id} authenticated and joined room ${room}`,
    );
  }

  async handleDisconnect(client: Socket) {
    client.data = client.data || {};
    client.data.disconnected = true;
    await this.cleanupClientSockets(client);
    this.logger.debug(`Socket disconnected: ${client.id}`);
  }

  private isOwnUserIdentifier(
    authUser: AuthenticatedSocketUser,
    requestedId?: string,
  ): boolean {
    if (!requestedId || typeof requestedId !== 'string') return true;
    const normalized = requestedId.trim().toLowerCase();
    if (!normalized) return true;
    if (normalized === authUser.id.toLowerCase()) return true;
    if (authUser.email && normalized === authUser.email.toLowerCase()) {
      return true;
    }
    return false;
  }

  @SubscribeMessage('subscribe:user')
  async handleSubscribeUser(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { userId: string } | string,
  ) {
    const authUser = await this.ensureAuthenticated(client);
    if (!authUser) {
      return { status: 'unauthorized', error: 'Unauthorized' };
    }

    const rawId = typeof data === 'string' ? data : data?.userId;
    if (!this.isOwnUserIdentifier(authUser, rawId)) {
      return {
        status: 'forbidden',
        error: 'Cannot subscribe to another user room',
      };
    }

    const room = `user:${authUser.id.toLowerCase()}`;
    client.join(room);
    client.join(`user:${authUser.id}`);
    if (authUser.email) {
      client.join(`user:${authUser.email.toLowerCase()}`);
    }
    await this.registerUserSocket(client, authUser.id);
    this.logger.debug(`Socket ${client.id} subscribed to room ${room}`);
    return { status: 'subscribed', room };
  }

  @SubscribeMessage('unsubscribe:user')
  async handleUnsubscribeUser(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { userId: string } | string,
  ) {
    const authUser = await this.ensureAuthenticated(client);
    if (!authUser) {
      return { status: 'unauthorized', error: 'Unauthorized' };
    }

    const rawId = typeof data === 'string' ? data : data?.userId;
    if (!this.isOwnUserIdentifier(authUser, rawId)) {
      return {
        status: 'forbidden',
        error: 'Cannot unsubscribe another user room',
      };
    }

    const room = `user:${authUser.id.toLowerCase()}`;
    client.leave(room);
    client.leave(`user:${authUser.id}`);
    if (authUser.email) {
      client.leave(`user:${authUser.email.toLowerCase()}`);
    }
    await this.unregisterUserSocket(client, authUser.id);
    this.logger.debug(`Socket ${client.id} unsubscribed from room ${room}`);
    return { status: 'unsubscribed', room };
  }

  @SubscribeMessage('presence:get_online')
  async handleGetOnlineUsers(@ConnectedSocket() client: Socket) {
    const authUser = await this.ensureAuthenticated(client);
    if (!authUser) {
      return { onlineUserIds: [] };
    }

    const friendIds = await this.getAcceptedFriendIds(authUser.id);
    const onlineFriendIds = friendIds
      .filter((fid) => this.userSockets.has(fid.toLowerCase()))
      .map((fid) => fid.toLowerCase());

    return { onlineUserIds: onlineFriendIds };
  }

  getOnlineUserIds(): string[] {
    return Array.from(this.userSockets.keys());
  }

  /**
   * Helper: dispatch event to both raw ID and lowercased ID user rooms
   */
  private emitToUser(userId: string, event: string, payload: any) {
    if (!this.server || !userId) return;
    const clean = String(userId).trim();
    try {
      this.server
        .to(`user:${clean}`)
        .to(`user:${clean.toLowerCase()}`)
        .emit(event, payload);
    } catch (e: any) {
      this.logger.warn(
        `Failed to emit ${event} to user ${clean}: ${e.message}`,
      );
    }
  }

  /**
   * Real-time: New friend request received by target user
   */
  emitFriendRequestReceived(
    targetUserId: string,
    payload: FriendRequestReceivedPayload,
  ) {
    this.emitToUser(targetUserId, 'friend:request_received', payload);
  }

  /**
   * Real-time: Friend request cancelled by sender
   */
  emitFriendRequestCancelled(
    targetUserId: string,
    payload: { senderId: string; targetId: string; requestId?: string },
  ) {
    this.emitToUser(targetUserId, 'friend:request_cancelled', payload);
    // Also sync other tabs of the sender
    this.emitToUser(payload.senderId, 'friend:request_cancelled', payload);
  }

  /**
   * Real-time: Friend request accepted (mutual connection established)
   */
  emitFriendRequestAccepted(
    targetUserId: string,
    payload: {
      friendshipId?: string;
      friend: FriendAcceptedPayload;
      byUserId: string;
      byUserName: string;
    },
  ) {
    this.emitToUser(targetUserId, 'friend:request_accepted', payload);
  }

  /**
   * Real-time: Friend request declined
   */
  emitFriendRequestDeclined(
    targetUserId: string,
    payload: { senderId: string; targetId: string; requestId?: string },
  ) {
    this.emitToUser(targetUserId, 'friend:request_declined', payload);
    this.emitToUser(payload.targetId, 'friend:request_declined', payload);
  }

  /**
   * Real-time: Friend removed / Unfriended (scoped strictly to involved users)
   */
  emitFriendRemoved(
    targetUserId: string,
    payload: {
      friendId: string;
      friendName?: string;
      removedByUserId: string;
      targetUserId?: string;
      targetName?: string;
    },
  ) {
    this.emitToUser(targetUserId, 'friend:removed', payload);
    this.emitToUser(payload.removedByUserId, 'friend:removed', payload);
  }

  /**
   * Real-time: User blocked
   */
  emitFriendBlocked(
    targetUserId: string,
    payload: { blockerId: string; blockedId: string; blockerName?: string },
  ) {
    this.emitToUser(targetUserId, 'friend:blocked', payload);
    this.emitToUser(payload.blockerId, 'friend:blocked', payload);
  }

  /**
   * Real-time: User unblocked
   */
  emitFriendUnblocked(
    targetUserId: string,
    payload: { unblockerId: string; unblockedId: string },
  ) {
    this.emitToUser(targetUserId, 'friend:unblocked', payload);
    this.emitToUser(payload.unblockerId, 'friend:unblocked', payload);
  }

  /**
   * Real-time: Friend course playing status update (tee-off, score, hole advance)
   */
  emitFriendPlayingStatus(
    recipientUserIds: string[],
    payload: FriendPlayingPayload,
  ) {
    if (!this.server || !recipientUserIds || recipientUserIds.length === 0)
      return;
    for (const id of recipientUserIds) {
      this.emitToUser(id, 'friend:playing_update', payload);
    }
  }

  /**
   * Real-time: Friend just teed off (plays custom tee-off sound in-app)
   */
  emitFriendTeedOff(
    recipientUserIds: string[],
    payload: FriendTeeOffPayload,
  ) {
    if (!this.server || !recipientUserIds || recipientUserIds.length === 0)
      return;
    for (const id of recipientUserIds) {
      this.emitToUser(id, 'friend:teed_off', payload);
    }
  }

  /**
   * Real-time: Direct message sent between friends
   */
  emitDirectMessage(targetUserId: string | string[], payload: any) {
    if (!this.server || !payload) return;
    const list = Array.isArray(targetUserId) ? targetUserId : [targetUserId];
    const roomSet = new Set<string>();
    for (const item of list) {
      if (item && typeof item === 'string' && item.trim()) {
        const clean = item.trim();
        roomSet.add(`user:${clean}`);
        roomSet.add(`user:${clean.toLowerCase()}`);
      }
    }
    if (roomSet.size === 0) return;

    try {
      const rooms = Array.from(roomSet);
      // In Socket.IO, passing an array of rooms to .to(rooms) emits to the union of matching sockets,
      // guaranteeing each client socket receives the packet exactly ONCE regardless of multiple alias rooms.
      this.server.to(rooms).emit('chat:message_received', payload);
    } catch (e: any) {
      this.logger.warn(`Failed to emit direct message: ${e.message}`);
    }
  }
}

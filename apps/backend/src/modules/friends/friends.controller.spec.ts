import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard';
import { FriendsController } from './friends.controller';
import { FriendsService } from './friends.service';

describe('FriendsController', () => {
  let controller: FriendsController;

  const mockFriendsService = {
    resolveUserPublic: jest.fn(),
    sendRequest: jest.fn(),
    qrConnect: jest.fn(),
    getRequests: jest.fn(),
    respondToRequest: jest.fn(),
    cancelRequest: jest.fn(),
    getBlockedUsers: jest.fn(),
    blockUser: jest.fn(),
    unblockUser: jest.fn(),
    sendMessage: jest.fn(),
    getUnreadMessages: jest.fn(),
    markMessagesRead: jest.fn(),
    getMessages: jest.fn(),
    removeFriend: jest.fn(),
    getOnlineUsers: jest.fn(),
    getFriends: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FriendsController],
      providers: [{ provide: FriendsService, useValue: mockFriendsService }],
    }).compile();

    controller = module.get<FriendsController>(FriendsController);
  });

  it('enforces JwtAuthGuard at class level without OptionalJwtAuthGuard', () => {
    const classGuards = Reflect.getMetadata(GUARDS_METADATA, FriendsController) || [];
    expect(classGuards).toContain(JwtAuthGuard);
    expect(classGuards).not.toContain(OptionalJwtAuthGuard);
    expect(Reflect.getMetadata('skipClubGuard', FriendsController)).toBe(true);

    const methodNames: (keyof FriendsController)[] = [
      'resolveGolfer',
      'sendRequest',
      'qrConnect',
      'getRequests',
      'respondToRequest',
      'cancelRequest',
      'cancelRequestByParam',
      'getBlockedUsers',
      'blockUser',
      'unblockUser',
      'sendMessage',
      'getUnreadMessages',
      'markMessagesRead',
      'getMessages',
      'removeFriend',
      'getOnlineUsers',
      'getFriends',
    ];
    for (const method of methodNames) {
      const methodGuards = Reflect.getMetadata(GUARDS_METADATA, FriendsController.prototype[method]) || [];
      expect(methodGuards).not.toContain(OptionalJwtAuthGuard);
    }
  });

  it('forwards only req.user (ignoring x-user-id / x-player-id) across friend endpoints', async () => {
    const spoofedReq = {
      user: { id: 'auth-user-1' },
      headers: { 'x-user-id': 'victim-id', 'x-player-id': 'victim-player' },
    };

    const reqDto = { targetUserId: 'target-1' };
    await controller.sendRequest(reqDto, spoofedReq);
    expect(mockFriendsService.sendRequest).toHaveBeenCalledWith(reqDto, { id: 'auth-user-1' });

    await controller.qrConnect(reqDto, spoofedReq);
    expect(mockFriendsService.qrConnect).toHaveBeenCalledWith(reqDto, { id: 'auth-user-1' });

    await controller.getRequests(spoofedReq);
    expect(mockFriendsService.getRequests).toHaveBeenCalledWith({ id: 'auth-user-1' });

    const respondDto = { requestId: 'req-1', accept: true, userId: 'victim-id' };
    await controller.respondToRequest(respondDto, spoofedReq);
    expect(mockFriendsService.respondToRequest).toHaveBeenCalledWith(respondDto, { id: 'auth-user-1' });

    await controller.cancelRequest({ targetUserId: 'target-1' }, spoofedReq);
    expect(mockFriendsService.cancelRequest).toHaveBeenCalledWith('target-1', { id: 'auth-user-1' });

    await controller.cancelRequestByParam('target-2', spoofedReq);
    expect(mockFriendsService.cancelRequest).toHaveBeenCalledWith('target-2', { id: 'auth-user-1' });

    await controller.getBlockedUsers(spoofedReq);
    expect(mockFriendsService.getBlockedUsers).toHaveBeenCalledWith({ id: 'auth-user-1' });

    await controller.blockUser('target-3', spoofedReq);
    expect(mockFriendsService.blockUser).toHaveBeenCalledWith('target-3', { id: 'auth-user-1' });

    await controller.unblockUser('target-3', spoofedReq);
    expect(mockFriendsService.unblockUser).toHaveBeenCalledWith('target-3', { id: 'auth-user-1' });

    const msgDto = { receiverId: 'friend-1', text: 'Tee off at 8?' };
    await controller.sendMessage(msgDto, spoofedReq);
    expect(mockFriendsService.sendMessage).toHaveBeenCalledWith(msgDto, { id: 'auth-user-1' });

    await controller.getUnreadMessages(spoofedReq);
    expect(mockFriendsService.getUnreadMessages).toHaveBeenCalledWith({ id: 'auth-user-1' });

    await controller.markMessagesRead({ friendId: 'friend-1' }, spoofedReq);
    expect(mockFriendsService.markMessagesRead).toHaveBeenCalledWith('friend-1', { id: 'auth-user-1' });

    await controller.getMessages('friend-1', spoofedReq);
    expect(mockFriendsService.getMessages).toHaveBeenCalledWith('friend-1', { id: 'auth-user-1' });

    await controller.removeFriend('friend-1', spoofedReq);
    expect(mockFriendsService.removeFriend).toHaveBeenCalledWith('friend-1', { id: 'auth-user-1' });

    await controller.getFriends(spoofedReq);
    expect(mockFriendsService.getFriends).toHaveBeenCalledWith({ id: 'auth-user-1' });

    await controller.getOnlineUsers(spoofedReq);
    expect(mockFriendsService.getOnlineUsers).toHaveBeenCalledWith({ id: 'auth-user-1' });
  });
});


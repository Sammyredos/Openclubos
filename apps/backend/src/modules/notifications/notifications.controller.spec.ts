import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

describe('NotificationsController', () => {
  let controller: NotificationsController;

  const mockNotificationsService = {
    getUserNotifications: jest.fn(),
    createNotification: jest.fn(),
    markAsRead: jest.fn(),
    markAllAsRead: jest.fn(),
    saveDeviceToken: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationsController],
      providers: [
        { provide: NotificationsService, useValue: mockNotificationsService },
      ],
    }).compile();

    controller = module.get<NotificationsController>(NotificationsController);
  });

  it('requires JwtAuthGuard at class level and skips ClubGuard', () => {
    const classGuards = Reflect.getMetadata(GUARDS_METADATA, NotificationsController) || [];
    expect(classGuards).toContain(JwtAuthGuard);
    expect(classGuards).not.toContain(OptionalJwtAuthGuard);
    expect(Reflect.getMetadata('skipClubGuard', NotificationsController)).toBe(true);
  });

  it('uses req.user.id and ignores spoofed x-user-id / x-player-id headers on getNotifications', async () => {
    mockNotificationsService.getUserNotifications.mockResolvedValue({
      items: [],
      notifications: [],
      total: 0,
      unreadCount: 0,
    });

    await controller.getNotifications(
      {
        user: { id: 'real-user-1' },
        headers: { 'x-user-id': 'victim-user', 'x-player-id': 'victim-player' },
      },
      { take: '10' },
    );

    expect(mockNotificationsService.getUserNotifications).toHaveBeenCalledWith(
      'real-user-1',
      { take: '10' },
    );
  });

  it('forwards authenticated req.user actor on sendNotification', async () => {
    mockNotificationsService.createNotification.mockResolvedValue({ success: true });
    const dto = { recipientId: 'target-1', title: 'Hi', body: 'Msg', type: 'SYSTEM' };
    const actor = { id: 'sender-1', role: 'PLAYER' };

    await controller.sendNotification(dto, { user: actor });

    expect(mockNotificationsService.createNotification).toHaveBeenCalledWith(dto, actor);
  });

  it('uses req.user.id and ignores spoofed headers on markAsRead, markAllAsRead, and saveDeviceToken', async () => {
    const req = {
      user: { id: 'real-user-1' },
      headers: { 'x-user-id': 'victim-user', 'x-player-id': 'victim-player' },
    };

    await controller.markAsRead('notif-1', req);
    expect(mockNotificationsService.markAsRead).toHaveBeenCalledWith('notif-1', 'real-user-1');

    await controller.markAllAsRead(req);
    expect(mockNotificationsService.markAllAsRead).toHaveBeenCalledWith('real-user-1');

    const deviceDto = { token: 'fcm-token', platform: 'ANDROID' };
    await controller.saveDeviceToken(deviceDto, req);
    expect(mockNotificationsService.saveDeviceToken).toHaveBeenCalledWith(deviceDto, 'real-user-1');
  });
});


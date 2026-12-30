import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ROLES_KEY } from '../../common/guards/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { SubscriptionsController } from './subscriptions.controller';
import { SubscriptionsService } from './subscriptions.service';

describe('SubscriptionsController (RBAC & Guards)', () => {
  let controller: SubscriptionsController;
  let reflector: Reflector;
  let rolesGuard: RolesGuard;

  const mockSubscriptionsService = {
    findAll: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    getAdminStats: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SubscriptionsController],
      providers: [
        { provide: SubscriptionsService, useValue: mockSubscriptionsService },
        Reflector,
        RolesGuard,
      ],
    }).compile();

    controller = module.get<SubscriptionsController>(SubscriptionsController);
    reflector = module.get<Reflector>(Reflector);
    rolesGuard = module.get<RolesGuard>(RolesGuard);
  });

  it('applies JwtAuthGuard and RolesGuard with SUPER_ADMIN across all admin endpoints', () => {
    const classGuards =
      Reflect.getMetadata(GUARDS_METADATA, SubscriptionsController) || [];

    for (const method of [
      'getPlans',
      'createPlan',
      'updatePlan',
      'deletePlan',
      'getAdminStats',
    ] as const) {
      const handler = SubscriptionsController.prototype[method] as Function;
      const methodGuards = Reflect.getMetadata(GUARDS_METADATA, handler) || [];
      const effectiveGuards = [...classGuards, ...methodGuards];
      expect(effectiveGuards).toContain(JwtAuthGuard);
      expect(effectiveGuards).toContain(RolesGuard);
      const requiredRoles = reflector.getAllAndOverride<string[]>(ROLES_KEY, [
        handler,
        SubscriptionsController,
      ]);
      expect(requiredRoles).toEqual([UserRole.SUPER_ADMIN]);

      const checkRole = (role: UserRole) =>
        rolesGuard.canActivate({
          getHandler: () => handler,
          getClass: () => SubscriptionsController,
          switchToHttp: () => ({
            getRequest: () => ({ user: { id: 'u-1', role } }),
          }),
        } as any);

      expect(checkRole(UserRole.PLAYER)).toBe(false);
      expect(checkRole(UserRole.CLUB_ADMIN)).toBe(false);
      expect(checkRole(UserRole.MARKER)).toBe(false);
      expect(checkRole(UserRole.STAFF)).toBe(false);
      expect(checkRole(UserRole.SUPER_ADMIN)).toBe(true);
    }
  });

  it('delegates CRUD and admin stats calls cleanly for authorized SUPER_ADMIN', async () => {
    mockSubscriptionsService.findAll.mockResolvedValue([{ id: 'p-1' }]);
    mockSubscriptionsService.create.mockResolvedValue({ id: 'p-2' });
    mockSubscriptionsService.update.mockResolvedValue({ id: 'p-2', amount: 5000 });
    mockSubscriptionsService.remove.mockResolvedValue({ id: 'p-2' });
    mockSubscriptionsService.getAdminStats.mockResolvedValue({ total: 0 });

    await expect(controller.getPlans()).resolves.toEqual([{ id: 'p-1' }]);
    await expect(
      controller.createPlan({ name: 'Pro', amount: 15000 }),
    ).resolves.toEqual({ id: 'p-2' });
    await expect(
      controller.updatePlan('p-2', { amount: 5000 }),
    ).resolves.toEqual({ id: 'p-2', amount: 5000 });
    await expect(controller.deletePlan('p-2')).resolves.toEqual({ id: 'p-2' });
    await expect(controller.getAdminStats('ORGANIZER')).resolves.toEqual({
      total: 0,
    });
  });
});


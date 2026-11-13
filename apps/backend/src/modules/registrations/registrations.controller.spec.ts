import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import { ROLES_KEY } from '../../common/guards/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { RegistrationsController } from './registrations.controller';
import { RegistrationsService } from './registrations.service';

describe('RegistrationsController (RBAC & Payment Controls)', () => {
  let controller: RegistrationsController;
  let reflector: Reflector;
  let rolesGuard: RolesGuard;

  const mockRegistrationsService = {
    register: jest.fn(),
    invitePlayer: jest.fn(),
    getMyRegistrations: jest.fn(),
    getStats: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    updateStatus: jest.fn(),
    addStrokes: jest.fn(),
    clearStrokes: jest.fn(),
    confirmPayment: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RegistrationsController],
      providers: [
        { provide: RegistrationsService, useValue: mockRegistrationsService },
        Reflector,
        RolesGuard,
      ],
    }).compile();

    controller = module.get<RegistrationsController>(RegistrationsController);
    reflector = module.get<Reflector>(Reflector);
    rolesGuard = module.get<RolesGuard>(RolesGuard);
  });

  const checkRoleAccess = (
    methodName: keyof RegistrationsController,
    role: UserRole,
  ) => {
    const handler = RegistrationsController.prototype[methodName] as Function;
    const requiredRoles = reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      handler,
      RegistrationsController,
    ]);
    const ctx: any = {
      getHandler: () => handler,
      getClass: () => RegistrationsController,
      switchToHttp: () => ({
        getRequest: () => ({ user: { id: 'user-1', role } }),
      }),
    };
    return { requiredRoles, allowed: rolesGuard.canActivate(ctx) };
  };

  it('requires SUPER_ADMIN or CLUB_ADMIN on updateStatus, addStrokes, clearStrokes, and confirmPayment', () => {
    for (const method of [
      'updateStatus',
      'addStrokes',
      'clearStrokes',
      'confirmPayment',
    ] as const) {
      const playerCheck = checkRoleAccess(method, UserRole.PLAYER);
      expect(playerCheck.requiredRoles).toEqual([
        UserRole.SUPER_ADMIN,
        UserRole.CLUB_ADMIN,
      ]);
      expect(playerCheck.allowed).toBe(false);

      expect(checkRoleAccess(method, UserRole.MARKER).allowed).toBe(false);
      expect(checkRoleAccess(method, UserRole.STAFF).allowed).toBe(false);
      expect(checkRoleAccess(method, UserRole.MANAGER).allowed).toBe(false);
      expect(checkRoleAccess(method, UserRole.CLUB_ADMIN).allowed).toBe(true);
      expect(checkRoleAccess(method, UserRole.SUPER_ADMIN).allowed).toBe(true);
    }
  });

  it('blocks CLUB_ADMIN from confirming payment on a registration from another club', async () => {
    mockRegistrationsService.findOne.mockResolvedValue({
      id: 'reg-1',
      tournament: { clubId: 'club-other' },
    });

    await expect(
      controller.confirmPayment(
        {
          user: {
            id: 'admin-1',
            role: UserRole.CLUB_ADMIN,
            clubId: 'club-own',
          },
        },
        'reg-1',
        'CASH_123',
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(mockRegistrationsService.confirmPayment).not.toHaveBeenCalled();
  });

  it('does not elevate PLAYER or STAFF to admin in register and forwards req.user', async () => {
    const staffActor = {
      id: 'staff-1',
      role: UserRole.STAFF,
      clubId: 'club-1',
    };
    const dto = {
      tournamentId: 'tourney-1',
      userId: 'other-user',
      paymentReference: 'REF-1',
    } as any;

    await controller.register({ user: staffActor, headers: {} }, dto);

    expect(mockRegistrationsService.register).toHaveBeenCalledWith(
      'staff-1',
      dto,
      false,
      staffActor,
    );
  });
});


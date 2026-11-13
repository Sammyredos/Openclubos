import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ROLES_KEY } from '../../common/guards/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

describe('ReportsController (RBAC & Auth Guards)', () => {
  let controller: ReportsController;
  let reflector: Reflector;
  let rolesGuard: RolesGuard;

  const mockReportsService = {
    createReport: jest.fn(),
    findAllReports: jest.fn(),
    executeAction: jest.fn(),
    deleteReport: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReportsController],
      providers: [
        { provide: ReportsService, useValue: mockReportsService },
        Reflector,
        RolesGuard,
      ],
    }).compile();

    controller = module.get<ReportsController>(ReportsController);
    reflector = module.get<Reflector>(Reflector);
    rolesGuard = module.get<RolesGuard>(RolesGuard);
  });

  const checkRoleAccess = (
    methodName: keyof ReportsController,
    role: UserRole,
  ) => {
    const handler = ReportsController.prototype[methodName] as Function;
    const guards = Reflect.getMetadata(GUARDS_METADATA, handler) || [];
    const requiredRoles = reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      handler,
      ReportsController,
    ]);
    const ctx: any = {
      getHandler: () => handler,
      getClass: () => ReportsController,
      switchToHttp: () => ({
        getRequest: () => ({ user: { id: 'user-1', role } }),
      }),
    };
    return {
      guards,
      requiredRoles,
      allowed: rolesGuard.canActivate(ctx),
    };
  };

  it('requires strict JwtAuthGuard on createReport and ignores spoofed headers', async () => {
    const handler = ReportsController.prototype.createReport;
    const guards = Reflect.getMetadata(GUARDS_METADATA, handler) || [];
    expect(guards).toContain(JwtAuthGuard);

    const actor = { id: 'player-1', role: UserRole.PLAYER, email: 'p@club.com' };
    const dto = { reportedId: 'player-2', reason: 'Cheating' } as any;
    await controller.createReport(dto, {
      user: actor,
      headers: { 'x-user-id': 'spoofed-victim-id' },
    });

    expect(mockReportsService.createReport).toHaveBeenCalledWith(dto, actor);
  });

  it('restricts findAllReports, executeAction, and deleteReport strictly to SUPER_ADMIN', () => {
    for (const method of [
      'findAllReports',
      'executeAction',
      'deleteReport',
    ] as const) {
      const playerCheck = checkRoleAccess(method, UserRole.PLAYER);
      expect(playerCheck.guards).toContain(JwtAuthGuard);
      expect(playerCheck.guards).toContain(RolesGuard);
      expect(playerCheck.requiredRoles).toEqual([UserRole.SUPER_ADMIN]);
      expect(playerCheck.allowed).toBe(false);

      expect(checkRoleAccess(method, UserRole.CLUB_ADMIN).allowed).toBe(false);
      expect(checkRoleAccess(method, UserRole.MARKER).allowed).toBe(false);
      expect(checkRoleAccess(method, UserRole.STAFF).allowed).toBe(false);
      expect(checkRoleAccess(method, UserRole.SUPER_ADMIN).allowed).toBe(true);
    }
  });
});


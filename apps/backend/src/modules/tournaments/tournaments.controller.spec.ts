import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ROLES_KEY } from '../../common/guards/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { TournamentsController } from './tournaments.controller';
import { TournamentsService } from './tournaments.service';

describe('TournamentsController', () => {
  let controller: TournamentsController;
  let reflector: Reflector;
  let rolesGuard: RolesGuard;

  const mockTournamentsService = {
    create: jest.fn(),
    checkName: jest.fn(),
    findAll: jest.fn(),
    findAllPaged: jest.fn(),
    toggleFeatured: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    publishGroupingsEmail: jest.fn(),
    publishGroupingsWhatsApp: jest.fn(),
    getGroupings: jest.fn(),
    movePlayerInGroupings: jest.fn(),
    generateGroupings: jest.fn(),
    updateGroupingTime: jest.fn(),
    clearGroupings: jest.fn(),
    remove: jest.fn(),
    applyCut: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TournamentsController],
      providers: [
        { provide: TournamentsService, useValue: mockTournamentsService },
        Reflector,
        RolesGuard,
      ],
    }).compile();

    controller = module.get<TournamentsController>(TournamentsController);
    reflector = module.get<Reflector>(Reflector);
    rolesGuard = module.get<RolesGuard>(RolesGuard);
  });

  const canRoleActivate = (methodName: keyof TournamentsController, role: UserRole) => {
    const handler = TournamentsController.prototype[methodName] as Function;
    const guards = Reflect.getMetadata(GUARDS_METADATA, handler) || [];
    const requiredRoles = reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      handler,
      TournamentsController,
    ]);
    const ctx: any = {
      getHandler: () => handler,
      getClass: () => TournamentsController,
      switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }),
    };
    return {
      guards,
      requiredRoles,
      allowed: rolesGuard.canActivate(ctx),
    };
  };

  it('requires JwtAuthGuard, RolesGuard, and admin roles on all management endpoints', () => {
    const adminMethods: (keyof TournamentsController)[] = [
      'create',
      'checkName',
      'toggleFeatured',
      'update',
      'publishGroupingsEmail',
      'publishGroupingsWhatsApp',
      'movePlayerInGroupings',
      'generateGroupings',
      'updateGroupingTime',
      'clearGroupings',
      'remove',
      'applyCut',
    ];

    for (const method of adminMethods) {
      for (const deniedRole of [UserRole.PLAYER, UserRole.MARKER, UserRole.MANAGER, UserRole.STAFF]) {
        const res = canRoleActivate(method, deniedRole);
        expect(res.guards).toContain(JwtAuthGuard);
        expect(res.guards).toContain(RolesGuard);
        expect(res.allowed).toBe(false);
      }

      expect(canRoleActivate(method, UserRole.CLUB_ADMIN).allowed).toBe(true);
      expect(canRoleActivate(method, UserRole.SUPER_ADMIN).allowed).toBe(true);
    }
  });

  it('pins checkName clubId to req.user.clubId for CLUB_ADMIN callers', async () => {
    mockTournamentsService.checkName.mockResolvedValue(true);

    await controller.checkName(
      { user: { role: UserRole.CLUB_ADMIN, clubId: 'club-A' } },
      'Lagos Open',
      undefined,
      'club-B',
    );

    expect(mockTournamentsService.checkName).toHaveBeenCalledWith(
      'Lagos Open',
      undefined,
      'club-A',
    );
  });

  it('forwards req.user actor to mutation service handlers', async () => {
    const actor = { id: 'admin-1', role: UserRole.CLUB_ADMIN, clubId: 'club-A' };

    await controller.create({ user: actor }, { name: 'Open' } as any);
    expect(mockTournamentsService.create).toHaveBeenCalledWith({ name: 'Open' }, actor);

    await controller.update({ user: actor }, 't-1', { name: 'Updated' } as any);
    expect(mockTournamentsService.update).toHaveBeenCalledWith('t-1', { name: 'Updated' }, actor);

    await controller.remove({ user: actor }, 't-1');
    expect(mockTournamentsService.remove).toHaveBeenCalledWith('t-1', actor);

    await controller.applyCut({ user: actor }, 't-1');
    expect(mockTournamentsService.applyCut).toHaveBeenCalledWith('t-1', actor);

    await controller.toggleFeatured({ user: actor }, 't-1', true);
    expect(mockTournamentsService.toggleFeatured).toHaveBeenCalledWith('t-1', true, actor);
  });
});


import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import { ROLES_KEY } from '../../common/guards/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { MembersController } from './members.controller';
import { MembersService } from './members.service';

describe('MembersController', () => {
  let controller: MembersController;
  let reflector: Reflector;
  let rolesGuard: RolesGuard;

  const mockMembersService = {
    create: jest.fn(),
    findAll: jest.fn(),
    getStats: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    forceLogout: jest.fn(),
    remove: jest.fn(),
    inviteManager: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MembersController],
      providers: [
        { provide: MembersService, useValue: mockMembersService },
        Reflector,
        RolesGuard,
      ],
    }).compile();

    controller = module.get<MembersController>(MembersController);
    reflector = module.get<Reflector>(Reflector);
    rolesGuard = module.get<RolesGuard>(RolesGuard);
  });

  const checkRoleAccess = (methodName: keyof MembersController, role: UserRole) => {
    const handler = MembersController.prototype[methodName] as Function;
    const requiredRoles = reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      handler,
      MembersController,
    ]);
    const ctx: any = {
      getHandler: () => handler,
      getClass: () => MembersController,
      switchToHttp: () => ({
        getRequest: () => ({ user: { id: 'user-1', role } }),
      }),
    };
    return { requiredRoles, allowed: rolesGuard.canActivate(ctx) };
  };

  it('requires SUPER_ADMIN or CLUB_ADMIN roles on GET :id and PATCH :id', () => {
    for (const method of ['findOne', 'update'] as const) {
      const playerCheck = checkRoleAccess(method, UserRole.PLAYER);
      expect(playerCheck.requiredRoles).toEqual([
        UserRole.SUPER_ADMIN,
        UserRole.CLUB_ADMIN,
      ]);
      expect(playerCheck.allowed).toBe(false);

      expect(checkRoleAccess(method, UserRole.MARKER).allowed).toBe(false);
      expect(checkRoleAccess(method, UserRole.STAFF).allowed).toBe(false);
      expect(checkRoleAccess(method, UserRole.CLUB_ADMIN).allowed).toBe(true);
      expect(checkRoleAccess(method, UserRole.SUPER_ADMIN).allowed).toBe(true);
    }
  });

  it('forwards req.user to create, findOne, update, and remove', async () => {
    const actor = {
      id: 'admin-1',
      role: UserRole.CLUB_ADMIN,
      clubId: 'club-1',
    };
    await controller.create({ user: actor }, { email: 'a@b.com' } as any);
    expect(mockMembersService.create).toHaveBeenCalledWith(
      { email: 'a@b.com' },
      actor,
    );

    await controller.findOne({ user: actor }, 'member-1');
    expect(mockMembersService.findOne).toHaveBeenCalledWith('member-1', actor);

    await controller.update(
      { user: actor },
      'member-1',
      { firstName: 'Updated' } as any,
    );
    expect(mockMembersService.update).toHaveBeenCalledWith(
      'member-1',
      { firstName: 'Updated' },
      actor,
    );

    await controller.remove({ user: actor }, 'member-1');
    expect(mockMembersService.remove).toHaveBeenCalledWith('member-1', actor);
  });

  it('blocks scoped managers from inviting other managers', async () => {
    await expect(
      controller.inviteManager(
        {
          user: {
            id: 'scoped-1',
            role: UserRole.CLUB_ADMIN,
            clubId: 'club-1',
            managerScope: 'TOURNAMENTS',
          },
        },
        {
          email: 'm@club.com',
          firstName: 'Sam',
          lastName: 'Doe',
          scope: 'FINANCE',
        } as any,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('ignores spoofed x-user-id / x-player-id headers and uses req.user.id as viewerId on findAll', () => {
    mockMembersService.findAll.mockResolvedValue({ items: [], total: 0 });

    controller.findAll(
      {
        user: { id: 'real-viewer', role: UserRole.PLAYER, clubId: 'club-1' },
        headers: { 'x-user-id': 'spoofed-viewer', 'x-player-id': 'spoofed-player' },
      },
      0,
      20,
      undefined,
      undefined,
      'club-1',
      undefined,
    );

    expect(mockMembersService.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        viewerId: 'real-viewer',
      }),
    );

    controller.findAll({
      headers: { 'x-user-id': 'spoofed-viewer', 'x-player-id': 'spoofed-player' },
    });

    expect(mockMembersService.findAll).toHaveBeenLastCalledWith(
      expect.objectContaining({
        viewerId: undefined,
      }),
    );
  });
});


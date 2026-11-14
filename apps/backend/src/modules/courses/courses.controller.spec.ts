import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CoursesController } from './courses.controller';
import { CoursesService } from './courses.service';

describe('CoursesController', () => {
  let controller: CoursesController;
  let reflector: Reflector;
  let rolesGuard: RolesGuard;

  const mockCoursesService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findAllAdmin: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CoursesController],
      providers: [
        { provide: CoursesService, useValue: mockCoursesService },
        Reflector,
        RolesGuard,
      ],
    }).compile();

    controller = module.get<CoursesController>(CoursesController);
    reflector = module.get<Reflector>(Reflector);
    rolesGuard = module.get<RolesGuard>(RolesGuard);
  });

  const checkMethodGuards = (methodName: keyof CoursesController, role: UserRole) => {
    const handler = CoursesController.prototype[methodName] as Function;
    const guards = Reflect.getMetadata(GUARDS_METADATA, handler) || [];
    const ctx: any = {
      getHandler: () => handler,
      getClass: () => CoursesController,
      switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }),
    };
    return {
      guards,
      allowed: rolesGuard.canActivate(ctx),
    };
  };

  it('enforces JwtAuthGuard, RolesGuard, and SUPER_ADMIN-only on create, findAllPaged (admin), update, and remove', () => {
    const superAdminMethods: (keyof CoursesController)[] = [
      'create',
      'findAllPaged',
      'update',
      'remove',
    ];

    for (const method of superAdminMethods) {
      for (const deniedRole of [
        UserRole.PLAYER,
        UserRole.MARKER,
        UserRole.MANAGER,
        UserRole.STAFF,
        UserRole.CLUB_ADMIN,
      ]) {
        const res = checkMethodGuards(method, deniedRole);
        expect(res.guards).toContain(JwtAuthGuard);
        expect(res.guards).toContain(RolesGuard);
        expect(res.allowed).toBe(false);
      }

      expect(checkMethodGuards(method, UserRole.SUPER_ADMIN).allowed).toBe(true);
    }
  });

  it('forwards req.user actor to create, update, and remove', async () => {
    const superAdmin = { id: 'super-1', role: UserRole.SUPER_ADMIN };

    await controller.create({ user: superAdmin }, { name: 'Ikoyi Course' } as any);
    expect(mockCoursesService.create).toHaveBeenCalledWith(
      { name: 'Ikoyi Course' },
      superAdmin,
    );

    await controller.update({ user: superAdmin }, 'course-1', { name: 'Updated' } as any);
    expect(mockCoursesService.update).toHaveBeenCalledWith(
      'course-1',
      { name: 'Updated' },
      superAdmin,
    );

    await controller.remove({ user: superAdmin }, 'course-1');
    expect(mockCoursesService.remove).toHaveBeenCalledWith('course-1', superAdmin);
  });
});


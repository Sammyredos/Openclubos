import { ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CoursesService } from './courses.service';

describe('CoursesService authorization', () => {
  let service: CoursesService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      course: {
        findFirst: jest.fn().mockResolvedValue(null),
        findUnique: jest.fn().mockResolvedValue({
          id: 'course-1',
          name: 'Ikoyi Course',
          city: 'Lagos',
          country: 'NG',
          email: null,
          phone: null,
          _count: { tournaments: 0 },
        }),
        create: jest.fn().mockResolvedValue({ id: 'course-1', holesCount: 18, holes: [], teeBoxes: [] }),
        update: jest.fn().mockResolvedValue({ id: 'course-1', holesCount: 18, holes: [], teeBoxes: [] }),
        delete: jest.fn().mockResolvedValue({ id: 'course-1' }),
      },
      hole: {
        findMany: jest.fn().mockResolvedValue([]),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      score: { deleteMany: jest.fn() },
      teeBox: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
      $transaction: jest.fn().mockImplementation(async (cb: any) => cb(prisma)),
    };

    service = new CoursesService(prisma);
  });

  it.each([UserRole.PLAYER, UserRole.CLUB_ADMIN, UserRole.MANAGER, UserRole.MARKER])(
    'rejects %s from creating, updating, or deleting courses',
    async (role) => {
      const actor = { role };

      await expect(service.create({ name: 'New Course' }, actor)).rejects.toThrow(
        ForbiddenException,
      );
      await expect(service.update('course-1', { name: 'Hack' }, actor)).rejects.toThrow(
        ForbiddenException,
      );
      await expect(service.remove('course-1', actor)).rejects.toThrow(
        ForbiddenException,
      );

      expect(prisma.course.create).not.toHaveBeenCalled();
      expect(prisma.course.update).not.toHaveBeenCalled();
      expect(prisma.course.delete).not.toHaveBeenCalled();
    },
  );

  it('allows SUPER_ADMIN to create, update, and remove courses', async () => {
    const superAdmin = { role: UserRole.SUPER_ADMIN };

    await expect(
      service.create({ name: 'New Course', city: 'Lagos', country: 'NG' }, superAdmin),
    ).resolves.toMatchObject({ id: 'course-1' });

    await expect(
      service.update('course-1', { name: 'Updated Course' }, superAdmin),
    ).resolves.toMatchObject({ id: 'course-1' });

    await expect(service.remove('course-1', superAdmin)).resolves.toEqual({
      id: 'course-1',
      deleted: true,
    });
  });
});


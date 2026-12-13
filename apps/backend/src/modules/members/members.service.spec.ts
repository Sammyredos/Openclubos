import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { UserRole, MemberStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { JobsService } from '../jobs/jobs.service';
import { NotificationsService } from '../notifications/notifications.service';
import { EmailService } from '../email/email.service';
import { MembersService } from './members.service';

describe('MembersService (Authorization & Privilege Escalation Guards)', () => {
  let service: MembersService;

  const mockPrisma = {
    user: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
      deleteMany: jest.fn(),
    },
    club: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const mockJobsService = {
    queueEmail: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MembersService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JobsService, useValue: mockJobsService },
        {
          provide: NotificationsService,
          useValue: { createNotification: jest.fn().mockResolvedValue(undefined) },
        },
        {
          provide: EmailService,
          useValue: { sendEmail: jest.fn().mockResolvedValue(undefined) },
        },
      ],
    }).compile();

    service = module.get<MembersService>(MembersService);
  });

  const clubAdminActor = {
    id: 'admin-1',
    role: UserRole.CLUB_ADMIN,
    clubId: 'club-1',
    managerScope: null,
  };

  const superAdminActor = {
    id: 'super-1',
    role: UserRole.SUPER_ADMIN,
    clubId: null,
    managerScope: null,
  };

  describe('update', () => {
    it('blocks CLUB_ADMIN from escalating any member or self to SUPER_ADMIN', async () => {
      mockPrisma.user.findFirst.mockResolvedValue({
        id: 'admin-1',
        role: UserRole.CLUB_ADMIN,
        clubId: 'club-1',
        handicap: 10,
        gender: 'MALE',
      });

      await expect(
        service.update(
          'admin-1',
          { role: UserRole.SUPER_ADMIN } as any,
          clubAdminActor,
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    it('blocks CLUB_ADMIN from modifying clubPlan or transferring member to another clubId', async () => {
      mockPrisma.user.findFirst.mockResolvedValue({
        id: 'member-1',
        role: UserRole.CLUB_ADMIN,
        clubId: 'club-1',
        handicap: 10,
        gender: 'MALE',
      });

      await expect(
        service.update(
          'member-1',
          { clubPlan: 'PRO' } as any,
          clubAdminActor,
        ),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.update(
          'member-1',
          { clubId: 'club-2' } as any,
          clubAdminActor,
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    it('blocks CLUB_ADMIN from modifying a SUPER_ADMIN or cross-club member', async () => {
      mockPrisma.user.findFirst.mockResolvedValueOnce({
        id: 'super-1',
        role: UserRole.SUPER_ADMIN,
        clubId: null,
        handicap: null,
        gender: null,
      });

      await expect(
        service.update('super-1', { firstName: 'Hacked' } as any, clubAdminActor),
      ).rejects.toThrow(ForbiddenException);

      mockPrisma.user.findFirst.mockResolvedValueOnce({
        id: 'other-1',
        role: UserRole.CLUB_ADMIN,
        clubId: 'club-2',
        handicap: null,
        gender: null,
      });

      await expect(
        service.update('other-1', { firstName: 'Hacked' } as any, clubAdminActor),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    it('blocks scoped managers and PLAYER actors from updating members', async () => {
      mockPrisma.user.findFirst.mockResolvedValue({
        id: 'scoped-1',
        role: UserRole.CLUB_ADMIN,
        clubId: 'club-1',
        handicap: null,
        gender: null,
      });

      await expect(
        service.update(
          'scoped-1',
          { managerScope: '' } as any,
          { ...clubAdminActor, managerScope: 'TOURNAMENTS' },
        ),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.update(
          'scoped-1',
          { role: UserRole.SUPER_ADMIN } as any,
          { id: 'player-1', role: UserRole.PLAYER, clubId: null },
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows primary CLUB_ADMIN to update same-club member and strips sensitive fields', async () => {
      mockPrisma.user.findFirst.mockResolvedValue({
        id: 'mgr-1',
        role: UserRole.CLUB_ADMIN,
        clubId: 'club-1',
        handicap: null,
        gender: null,
      });
      mockPrisma.user.update.mockResolvedValue({
        id: 'mgr-1',
        email: 'mgr@club.com',
        role: UserRole.CLUB_ADMIN,
        clubId: 'club-1',
        status: MemberStatus.SUSPENDED,
        password: '$2b$10$hashedpassword',
        passwordResetToken: 'secret-reset',
        inviteToken: 'secret-invite',
      });

      const res: any = await service.update(
        'mgr-1',
        { status: MemberStatus.SUSPENDED } as any,
        clubAdminActor,
      );

      expect(mockPrisma.user.update).toHaveBeenCalledTimes(1);
      expect(res.status).toBe(MemberStatus.SUSPENDED);
      expect(res.password).toBeUndefined();
      expect(res.passwordResetToken).toBeUndefined();
      expect(res.inviteToken).toBeUndefined();
    });

    it('allows SUPER_ADMIN to assign roles and strips sensitive fields', async () => {
      mockPrisma.user.findFirst.mockResolvedValue({
        id: 'user-1',
        role: UserRole.PLAYER,
        clubId: null,
        handicap: 12,
        gender: 'MALE',
      });
      mockPrisma.user.update.mockResolvedValue({
        id: 'user-1',
        role: UserRole.SUPER_ADMIN,
        clubId: null,
        password: '$2b$10$hashedpassword',
      });

      const res: any = await service.update(
        'user-1',
        { role: UserRole.SUPER_ADMIN } as any,
        superAdminActor,
      );

      expect(res.role).toBe(UserRole.SUPER_ADMIN);
      expect(res.password).toBeUndefined();
    });
  });

  describe('create', () => {
    it('blocks CLUB_ADMIN from creating a SUPER_ADMIN or cross-club user', async () => {
      await expect(
        service.create(
          {
            email: 'new@test.com',
            password: 'Password123!',
            firstName: 'New',
            lastName: 'Admin',
            role: UserRole.SUPER_ADMIN,
          } as any,
          clubAdminActor,
        ),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.create(
          {
            email: 'new@test.com',
            password: 'Password123!',
            firstName: 'New',
            lastName: 'User',
            role: UserRole.PLAYER,
            clubId: 'club-2',
          } as any,
          clubAdminActor,
        ),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.create(
          {
            email: 'new@test.com',
            password: 'Password123!',
            firstName: 'New',
            lastName: 'Org',
            role: UserRole.CLUB_ADMIN,
            clubName: 'Rogue Org',
          } as any,
          clubAdminActor,
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('findOne & remove', () => {
    it('blocks CLUB_ADMIN from reading or deleting cross-club or SUPER_ADMIN accounts', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'other-1',
        email: 'other@club.com',
        role: UserRole.CLUB_ADMIN,
        clubId: 'club-2',
        password: 'hash',
      });
      await expect(service.findOne('other-1', clubAdminActor)).rejects.toThrow(
        ForbiddenException,
      );

      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'super-1',
        email: 'root@openclub.com',
        role: UserRole.SUPER_ADMIN,
        clubId: null,
      });
      await expect(service.remove('super-1', clubAdminActor)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('sanitizes password and tokens from findOne response', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'member-1',
        email: 'm@club.com',
        role: UserRole.CLUB_ADMIN,
        clubId: 'club-1',
        password: '$2b$10$hashedpassword',
        emailVerificationToken: 'verify-tok',
        passwordResetToken: 'reset-tok',
        inviteToken: 'invite-tok',
      });

      const res: any = await service.findOne('member-1', clubAdminActor);
      expect(res.id).toBe('member-1');
      expect(res.password).toBeUndefined();
      expect(res.emailVerificationToken).toBeUndefined();
      expect(res.passwordResetToken).toBeUndefined();
      expect(res.inviteToken).toBeUndefined();
    });
  });
});


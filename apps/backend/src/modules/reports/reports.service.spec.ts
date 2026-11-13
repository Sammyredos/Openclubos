import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ReportStatus, MemberStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { ReportsService } from './reports.service';

describe('ReportsService (Report-flow Fix & Account Creation Prevention)', () => {
  let service: ReportsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      userReport: {
        create: jest.fn(),
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [ReportsService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<ReportsService>(ReportsService);
  });

  describe('createReport', () => {
    it('should NEVER create a dummy user account when reported player is unregistered', async () => {
      // Reporter exists
      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'u-reporter-1',
        email: 'alice@golf.com',
        firstName: 'Alice',
        lastName: 'Smith',
      });

      // Reported player does not exist
      prisma.user.findUnique.mockResolvedValueOnce(null);
      prisma.user.findFirst.mockResolvedValueOnce(null);

      const mockSavedReport = {
        id: 'rep-101',
        reporterId: 'u-reporter-1',
        reportedId: null,
        reportedName: 'Unknown Golfer',
        reportedClub: 'External GC',
        reportedHcp: '14.2',
        reporterName: 'Alice Smith',
        reporterEmail: 'alice@golf.com',
        reason: 'Unsportsmanlike Conduct',
        details: 'Refused to sign scorecard',
        status: ReportStatus.PENDING,
        actionTaken: 'NONE',
        actionNotes: null,
        createdAt: new Date('2026-10-18T10:00:00Z'),
        resolvedAt: null,
        resolvedBy: null,
        reporter: {
          id: 'u-reporter-1',
          email: 'alice@golf.com',
          firstName: 'Alice',
          lastName: 'Smith',
        },
        reported: null,
      };

      prisma.userReport.create.mockResolvedValue(mockSavedReport);

      const result = await service.createReport({
        reporterId: 'u-reporter-1',
        reportedId: 'non-existent-id',
        reportedName: 'Unknown Golfer',
        reportedClub: 'External GC',
        reportedHcp: '14.2',
        reason: 'Unsportsmanlike Conduct',
        details: 'Refused to sign scorecard',
      });

      // Crucial assertion: User table create was NEVER called
      expect(prisma.user.create).not.toHaveBeenCalled();

      // Report saved with reportedId: null
      expect(prisma.userReport.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            reporterId: 'u-reporter-1',
            reportedId: null,
            reportedName: 'Unknown Golfer',
            reportedClub: 'External GC',
            reportedHcp: '14.2',
            reason: 'Unsportsmanlike Conduct',
          }),
        }),
      );

      expect(result.reportedId).toBeNull();
      expect(result.reportedName).toBe('Unknown Golfer');
      expect(result.reportedClub).toBe('External GC');
      expect(result.reportedHcp).toBe('14.2');
    });

    it('should link reportedId when golfer is an existing registered user', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce({
          id: 'u-reporter-1',
          email: 'reporter@golf.com',
          firstName: 'Reporter',
          lastName: 'User',
        })
        .mockResolvedValueOnce({
          id: 'u-golfer-2',
          email: 'bob@openclubos.com',
          firstName: 'Bob',
          lastName: 'Jones',
          handicap: 8.5,
          club: { name: 'Ikoyi Golf Club' },
        });

      const mockSavedReport = {
        id: 'rep-102',
        reporterId: 'u-reporter-1',
        reportedId: 'u-golfer-2',
        reportedName: 'Bob Jones',
        reportedClub: 'Ikoyi Golf Club',
        reportedHcp: '8.5',
        reporterName: 'Reporter User',
        reporterEmail: 'reporter@golf.com',
        reason: 'Wrong Ball Played',
        details: 'Hole 7 infraction',
        status: ReportStatus.PENDING,
        createdAt: new Date(),
        reporter: {
          id: 'u-reporter-1',
          firstName: 'Reporter',
          lastName: 'User',
        },
        reported: {
          id: 'u-golfer-2',
          firstName: 'Bob',
          lastName: 'Jones',
          handicap: 8.5,
          club: { name: 'Ikoyi Golf Club' },
        },
      };

      prisma.userReport.create.mockResolvedValue(mockSavedReport);

      const result = await service.createReport({
        reporterId: 'u-reporter-1',
        reportedId: 'u-golfer-2',
        reason: 'Wrong Ball Played',
      });

      expect(prisma.user.create).not.toHaveBeenCalled();
      expect(prisma.userReport.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            reporterId: 'u-reporter-1',
            reportedId: 'u-golfer-2',
            reportedName: 'Bob Jones',
            reportedClub: 'Ikoyi Golf Club',
            reportedHcp: '8.5',
          }),
        }),
      );
      expect(result.reportedId).toBe('u-golfer-2');
      expect(result.reportedName).toBe('Bob Jones');
    });

    it('should allow anonymous or unauthenticated reports without creating a system reporter account', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.findFirst.mockResolvedValue(null);

      const mockSavedReport = {
        id: 'rep-103',
        reporterId: null,
        reportedId: null,
        reportedName: 'Guest Golfer',
        reportedClub: 'OpenClub Golfer',
        reportedHcp: '0.0',
        reporterName: 'Anonymous Spectator',
        reporterEmail: null,
        reason: 'Sandbagging',
        status: ReportStatus.PENDING,
        createdAt: new Date(),
        reporter: null,
        reported: null,
      };

      prisma.userReport.create.mockResolvedValue(mockSavedReport);

      const result = await service.createReport({
        reporterId: 'anonymous',
        reporterName: 'Anonymous Spectator',
        reportedName: 'Guest Golfer',
        reason: 'Sandbagging',
      });

      expect(prisma.user.create).not.toHaveBeenCalled();
      expect(result.reporterId).toBeNull();
      expect(result.reporterName).toBe('Anonymous Spectator');
    });
  });

  describe('executeAction', () => {
    it('should suspend user when reportedId is present', async () => {
      prisma.userReport.findUnique.mockResolvedValue({
        id: 'rep-201',
        reportedId: 'u-suspend-me',
        status: ReportStatus.PENDING,
      });

      prisma.user.update.mockResolvedValue({
        id: 'u-suspend-me',
        status: MemberStatus.SUSPENDED,
      });
      prisma.userReport.update.mockResolvedValue({
        id: 'rep-201',
        reportedId: 'u-suspend-me',
        status: ReportStatus.RESOLVED,
        actionTaken: 'SUSPEND',
        actionNotes: 'Repeated cheating',
        reporter: null,
        reported: {
          id: 'u-suspend-me',
          firstName: 'Bad',
          lastName: 'Actor',
          status: MemberStatus.SUSPENDED,
        },
      });

      const res = await service.executeAction('rep-201', {
        action: 'SUSPEND',
        notes: 'Repeated cheating',
      });

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u-suspend-me' },
        data: { status: MemberStatus.SUSPENDED },
      });
      expect(res.actionTaken).toBe('SUSPEND');
      expect(res.status).toBe(ReportStatus.RESOLVED);
    });

    it('should gracefully handle SUSPEND action when reportedId is null without throwing error', async () => {
      prisma.userReport.findUnique.mockResolvedValue({
        id: 'rep-202',
        reportedId: null,
        reportedName: 'Unregistered Golfer',
        status: ReportStatus.PENDING,
      });

      prisma.userReport.update.mockResolvedValue({
        id: 'rep-202',
        reportedId: null,
        reportedName: 'Unregistered Golfer',
        status: ReportStatus.RESOLVED,
        actionTaken: 'SUSPEND',
        actionNotes: 'Noted for tournament ban',
        reporter: null,
        reported: null,
      });

      const res = await service.executeAction('rep-202', {
        action: 'SUSPEND',
        notes: 'Noted for tournament ban',
      });

      // User.update should not be called because there is no User ID
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(res.actionTaken).toBe('SUSPEND');
      expect(res.status).toBe(ReportStatus.RESOLVED);
    });

    it('should throw NotFoundException if report does not exist', async () => {
      prisma.userReport.findUnique.mockResolvedValue(null);

      await expect(
        service.executeAction('non-existent', { action: 'DISMISS' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('deleteReport', () => {
    it('should delete report directly without touching user accounts', async () => {
      prisma.userReport.findUnique.mockResolvedValue({
        id: 'rep-301',
        reportedId: null,
      });
      prisma.userReport.delete.mockResolvedValue({ id: 'rep-301' });

      const result = await service.deleteReport('rep-301');

      expect(prisma.userReport.delete).toHaveBeenCalledWith({
        where: { id: 'rep-301' },
      });
      expect(prisma.user.delete).not.toHaveBeenCalled();
      expect(result.success).toBe(true);
    });

    it('should forbid non-SUPER_ADMIN reqUser from deleting reports', async () => {
      await expect(
        service.deleteReport('rep-301', {
          id: 'u-player-1',
          role: UserRole.PLAYER,
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.userReport.delete).not.toHaveBeenCalled();
    });
  });

  describe('security guards & anti-spoofing', () => {
    it('binds reporter strictly to authenticated reqUser and ignores spoofed dto.reporterId / xUserId', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'u-auth-1',
        email: 'real@golf.com',
        firstName: 'Real',
        lastName: 'Golfer',
      });
      prisma.user.findFirst.mockResolvedValueOnce(null);

      prisma.userReport.create.mockResolvedValue({
        id: 'rep-sec-1',
        reporterId: 'u-auth-1',
        reportedId: null,
        reportedName: 'Target Golfer',
        reporterName: 'Real Golfer',
        reporterEmail: 'real@golf.com',
        reason: 'Conduct',
        status: ReportStatus.PENDING,
        createdAt: new Date(),
        reporter: { id: 'u-auth-1', email: 'real@golf.com' },
        reported: null,
      });

      await service.createReport(
        {
          reporterId: 'victim-id',
          reporterName: 'Victim Name',
          reporterEmail: 'victim@golf.com',
          reportedName: 'Target Golfer',
          reason: 'Conduct',
        },
        { id: 'u-auth-1', email: 'real@golf.com', role: UserRole.PLAYER },
        'x-spoofed-id',
      );

      expect(prisma.userReport.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            reporterId: 'u-auth-1',
            reporterName: 'Real Golfer',
            reporterEmail: 'real@golf.com',
          }),
        }),
      );
    });

    it('forbids non-SUPER_ADMIN reqUser from executing moderation actions and blocks suspending SUPER_ADMIN', async () => {
      await expect(
        service.executeAction(
          'rep-201',
          { action: 'SUSPEND' },
          { id: 'u-club-1', role: UserRole.CLUB_ADMIN },
        ),
      ).rejects.toThrow(ForbiddenException);

      prisma.userReport.findUnique.mockResolvedValue({
        id: 'rep-super-1',
        reportedId: 'super-1',
        status: ReportStatus.PENDING,
        reported: { id: 'super-1', role: UserRole.SUPER_ADMIN },
      });

      await expect(
        service.executeAction(
          'rep-super-1',
          { action: 'SUSPEND' },
          { id: 'super-actor', role: UserRole.SUPER_ADMIN },
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });
});

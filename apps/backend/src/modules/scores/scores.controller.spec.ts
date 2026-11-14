import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ROLES_KEY } from '../../common/guards/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ScoresController } from './scores.controller';
import { ScoresService } from './scores.service';

describe('ScoresController', () => {
  let controller: ScoresController;

  const mockScoresService = {
    upsertScore: jest.fn(),
    confirmScore: jest.fn(),
    adminOverride: jest.fn(),
    findByGroup: jest.fn(),
    getPublicLeaderboardData: jest.fn(),
    findByTournament: jest.fn(),
    verifyScorecard: jest.fn(),
    forfeitTournamentRound: jest.fn(),
    getGolferHandicapProfile: jest.fn(),
    computeCourseHandicap: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ScoresController],
      providers: [{ provide: ScoresService, useValue: mockScoresService }],
    }).compile();

    controller = module.get<ScoresController>(ScoresController);
  });

  it('protects write and admin override handlers with JwtAuthGuard, RolesGuard, and @Roles', () => {
    for (const methodName of [
      'upsert',
      'confirm',
      'override',
      'forfeitTournamentRound',
    ] as const) {
      const guards =
        Reflect.getMetadata(GUARDS_METADATA, ScoresController.prototype[methodName]) ||
        [];
      expect(guards).toContain(JwtAuthGuard);
      expect(guards).toContain(RolesGuard);
    }

    const overrideRoles = Reflect.getMetadata(
      ROLES_KEY,
      ScoresController.prototype.override,
    );
    expect(overrideRoles).toEqual([UserRole.SUPER_ADMIN, UserRole.CLUB_ADMIN]);
  });

  it('forwards authenticated req.user into adminOverride', async () => {
    const req = {
      user: { id: 'admin-1', role: UserRole.CLUB_ADMIN, clubId: 'club-1' },
    };
    const dto = { strokes: 4, reason: 'Rule 3.3 correction' };

    await controller.override(req, 'score-1', dto);

    expect(mockScoresService.adminOverride).toHaveBeenCalledWith(
      'score-1',
      dto,
      req.user,
    );
  });

  it('delegates getMyHandicapProfile and getGolferHandicapProfile to service', async () => {
    mockScoresService.getGolferHandicapProfile.mockResolvedValue({
      userId: 'user-1',
      handicapIndex: 14.2,
    });

    const res1 = await controller.getMyHandicapProfile({ user: { id: 'user-1' } });
    expect(res1).toEqual({ userId: 'user-1', handicapIndex: 14.2 });
    expect(mockScoresService.getGolferHandicapProfile).toHaveBeenCalledWith('user-1');

    const res2 = await controller.getGolferHandicapProfile('user-2');
    expect(mockScoresService.getGolferHandicapProfile).toHaveBeenCalledWith('user-2');
  });

  it('delegates computeCourseHandicap to service', async () => {
    mockScoresService.computeCourseHandicap.mockResolvedValue({
      handicapIndex: 12.0,
      courseHandicap: 13,
      playingHandicap: 12,
    });

    const res = await controller.computeCourseHandicap('12.0', 'course-1', 'teebox-1', '95');
    expect(mockScoresService.computeCourseHandicap).toHaveBeenCalledWith({
      handicapIndex: 12.0,
      courseId: 'course-1',
      teeBoxId: 'teebox-1',
      allowancePercent: 95,
    });
    expect(res.courseHandicap).toBe(13);
  });
});


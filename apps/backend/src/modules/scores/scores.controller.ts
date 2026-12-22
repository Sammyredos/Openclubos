import {
  Controller,
  Get,
  Header,
  Post,
  Body,
  Patch,
  Param,
  UseGuards,
  Request,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Roles } from '../../common/guards/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CreateScoreDto } from './dto/create-score.dto';
import { OverrideScoreDto } from './dto/override-score.dto';
import { ScoresService } from './scores.service';

@ApiTags('Scores & Leaderboard')
@ApiBearerAuth('JWT-auth')
@Controller('scores')
export class ScoresController {
  constructor(private readonly scoresService: ScoresService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  upsert(@Request() req: any, @Body() createScoreDto: CreateScoreDto) {
    const headerKey =
      req.headers?.['x-idempotency-key'] || req.headers?.['idempotency-key'];
    if (headerKey && !createScoreDto.idempotencyKey) {
      createScoreDto.idempotencyKey = String(headerKey);
    }
    return this.scoresService.upsertScore(createScoreDto, req.user);
  }

  @Post(':id/confirm')
  @UseGuards(JwtAuthGuard, RolesGuard)
  confirm(@Request() req: any, @Param('id') id: string) {
    return this.scoresService.confirmScore(id, req.user);
  }

  @Patch(':id/override')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.CLUB_ADMIN)
  override(
    @Request() req: any,
    @Param('id') id: string,
    @Body() updateData: OverrideScoreDto,
  ) {
    return this.scoresService.adminOverride(id, updateData, req.user);
  }

  @Get('group/:groupId')
  findByGroup(
    @Param('groupId') groupId: string,
    @Query('skip') skip?: string,
    @Query('take') take?: string,
  ) {
    return this.scoresService.findByGroup(
      groupId,
      skip ? Number(skip) : undefined,
      take ? Number(take) : undefined,
    );
  }

  @Get('tournament/:tournamentId/leaderboard-data')
  @Header('Cache-Control', 'public, max-age=10, stale-while-revalidate=30')
  getPublicLeaderboardData(@Param('tournamentId') tournamentId: string) {
    return this.scoresService.getPublicLeaderboardData(tournamentId);
  }

  @Get('tournament/:tournamentId/cached-leaderboard')
  @Header('Cache-Control', 'public, max-age=10, stale-while-revalidate=30')
  getCachedTournamentLeaderboard(@Param('tournamentId') tournamentId: string) {
    return this.scoresService.getCachedTournamentLeaderboard(tournamentId);
  }

  @Get('tournament/:tournamentId')
  findByTournament(
    @Param('tournamentId') tournamentId: string,
    @Query('skip') skip?: string,
    @Query('take') take?: string,
  ) {
    return this.scoresService.findByTournament(
      tournamentId,
      skip ? Number(skip) : undefined,
      take ? Number(take) : undefined,
    );
  }

  @Get('verify/:tournamentId/:userId')
  verifyScorecard(
    @Param('tournamentId') tournamentId: string,
    @Param('userId') userId: string,
    @Query('groupId') groupId?: string,
  ) {
    return this.scoresService.verifyScorecard(tournamentId, userId, groupId);
  }

  @Post('tournament/:tournamentId/forfeit')
  @UseGuards(JwtAuthGuard, RolesGuard)
  forfeitTournamentRound(
    @Request() req: any,
    @Param('tournamentId') tournamentId: string,
    @Body('reason') reason?: string,
  ) {
    return this.scoresService.forfeitTournamentRound(
      tournamentId,
      req.user,
      reason,
    );
  }

  @Get('handicap/me')
  @UseGuards(JwtAuthGuard)
  getMyHandicapProfile(@Request() req: any) {
    const userId = req.user?.id || req.user?.userId;
    return this.scoresService.getGolferHandicapProfile(userId);
  }

  @Get('handicap/profile/:userId')
  getGolferHandicapProfile(@Param('userId') userId: string) {
    return this.scoresService.getGolferHandicapProfile(userId);
  }

  @Get('handicap/course-handicap')
  computeCourseHandicap(
    @Query('handicapIndex') handicapIndex: string,
    @Query('courseId') courseId?: string,
    @Query('teeBoxId') teeBoxId?: string,
    @Query('allowancePercent') allowancePercent?: string,
  ) {
    return this.scoresService.computeCourseHandicap({
      handicapIndex: Number(handicapIndex) || 0,
      courseId,
      teeBoxId,
      allowancePercent: allowancePercent ? Number(allowancePercent) : 100,
    });
  }
}

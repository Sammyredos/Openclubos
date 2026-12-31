import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
  Request,
  ForbiddenException,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuditLog } from '../../common/decorators/audit-log.decorator';
import { SkipClubGuard } from '../../common/guards/club.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard';
import { Roles } from '../../common/guards/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CreateTournamentDto } from './dto/create-tournament.dto';
import { UpdateTournamentDto } from './dto/update-tournament.dto';
import { TournamentsService } from './tournaments.service';

@ApiTags('Tournaments')
@ApiBearerAuth('JWT-auth')
@Controller('tournaments')
export class TournamentsController {
  constructor(private readonly tournamentsService: TournamentsService) { }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  create(@Request() req: any, @Body() createTournamentDto: CreateTournamentDto) {
    return this.tournamentsService.create(createTournamentDto, req.user);
  }

  @Get('check-name')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  async checkName(
    @Request() req: any,
    @Query('name') name: string,
    @Query('excludeId') excludeId?: string,
    @Query('clubId') clubId?: string,
  ) {
    if (!name || !name.trim()) return { isUnique: false };
    const effectiveClubId =
      req.user?.role === UserRole.SUPER_ADMIN ? clubId : req.user?.clubId;
    const isUnique = await this.tournamentsService.checkName(
      name.trim(),
      excludeId,
      effectiveClubId,
    );
    return { isUnique };
  }

  @Get('live-summary')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.CLUB_ADMIN,
    UserRole.MARKER,
    UserRole.MANAGER,
    UserRole.STAFF,
  )
  liveSummary(@Request() req: any, @Query('clubId') clubId?: string) {
    const role = req.user?.role as UserRole | undefined;
    const effectiveClubId =
      role === UserRole.SUPER_ADMIN ? clubId : (req.user?.clubId as string | undefined);
    return this.tournamentsService.liveSummary(effectiveClubId);
  }

  @Get('public')
  @UseGuards(OptionalJwtAuthGuard)
  findAllPublic(
    @Request() req: any,
    @Res({ passthrough: true }) res: Response,
    @Query('status') status?: string,
    @Query('clubId') clubId?: string,
    @Query('take') take?: string,
    @Query('cursor') cursor?: string,
  ) {
    res.setHeader('Vary', 'Authorization, Cookie');
    if (req.user?.id) {
      res.setHeader('Cache-Control', 'private, no-store');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
    }
    return this.tournamentsService.findAll({
      clubId,
      status,
      publicOnly: true,
      viewerUserId: req.user?.id as string | undefined,
      take: take ? parseInt(take, 10) : undefined,
      cursor: cursor || undefined,
    });
  }

  @Get(':id/banner')
  @SkipClubGuard()
  async getBanner(
    @Request() req: any,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const banner = await this.tournamentsService.getTournamentBanner(id);
    if (!banner) return res.status(404).end();
    if (banner.redirectUrl) return res.redirect(302, banner.redirectUrl);
    if (banner.etag && req.headers?.['if-none-match'] === banner.etag) {
      return res.status(304).end();
    }
    if (banner.etag) res.setHeader('ETag', banner.etag);
    res.setHeader('Content-Type', banner.contentType || 'image/webp');
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    return res.send(banner.buffer);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  findAll(
    @Request() req: any,
    @Query('clubId') clubId?: string,
    @Query('organizerId') organizerId?: string,
    @Query('status') status?: string,
    @Query('includeDeleted') includeDeleted?: 'true' | 'only',
  ) {
    const role = req.user?.role as UserRole | undefined;
    const userClubId = req.user?.clubId as string | undefined;

    const isOrgRole =
      role &&
      (
        [
          UserRole.CLUB_ADMIN,
          UserRole.MARKER,
          UserRole.MANAGER,
          UserRole.STAFF,
        ] as UserRole[]
      ).includes(role);

    const effectiveClubId = isOrgRole ? userClubId : (clubId ?? organizerId);
    const isPlayer = role === UserRole.PLAYER;

    return this.tournamentsService.findAll({
      clubId: effectiveClubId,
      status,
      publicOnly: isPlayer,
      viewerUserId: isPlayer ? (req.user?.id as string | undefined) : undefined,
      includeDeleted: role === UserRole.SUPER_ADMIN ? includeDeleted : undefined,
    });
  }

  @Get('paged')
  @UseGuards(JwtAuthGuard, RolesGuard)
  findAllPaged(
    @Request() req: any,
    @Query('clubId') clubId?: string,
    @Query('organizerId') organizerId?: string,
    @Query('status') status?: string,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('includeDeleted') includeDeleted?: 'true' | 'only',
  ) {
    const role = req.user?.role as UserRole | undefined;
    const userClubId = req.user?.clubId as string | undefined;

    const isOrgRole =
      role &&
      (
        [
          UserRole.CLUB_ADMIN,
          UserRole.MARKER,
          UserRole.MANAGER,
          UserRole.STAFF,
        ] as UserRole[]
      ).includes(role);

    const effectiveClubId = isOrgRole ? userClubId : (clubId ?? organizerId);
    const isPlayer = role === UserRole.PLAYER;

    return this.tournamentsService.findAllPaged({
      clubId: effectiveClubId,
      status,
      skip,
      take,
      publicOnly: isPlayer,
      viewerUserId: isPlayer ? (req.user?.id as string | undefined) : undefined,
      includeDeleted: role === UserRole.SUPER_ADMIN ? includeDeleted : undefined,
    });
  }

  @Get('bookmarks/my')
  @UseGuards(JwtAuthGuard)
  @SkipClubGuard()
  async getMyBookmarks(@Request() req: any) {
    return this.tournamentsService.getMyBookmarks(req.user.id);
  }

  @Get('markers/my-assignments')
  @UseGuards(JwtAuthGuard)
  @SkipClubGuard()
  async getMyMarkerAssignments(@Request() req: any) {
    return this.tournamentsService.getMyMarkerAssignments(req.user.id);
  }

  @Get('markers/directory')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  async getMarkerDirectory(
    @Request() req: any,
    @Query('search') search?: string,
    @Query('clubId') clubId?: string,
  ) {
    return this.tournamentsService.getMarkerDirectory(req.user, search, clubId);
  }

  @Post('markers/directory')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  async addClubMarker(
    @Request() req: any,
    @Body()
    dto: {
      userId?: string;
      firstName?: string;
      lastName?: string;
      email?: string;
      phone?: string;
      clubId?: string;
    },
  ) {
    return this.tournamentsService.addClubMarker(dto, req.user);
  }

  @Delete('markers/directory/:userId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  async removeClubMarker(
    @Request() req: any,
    @Param('userId') userId: string,
  ) {
    return this.tournamentsService.removeClubMarker(userId, req.user);
  }

  @Post(':id/markers/auto-generate-codes')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  async autoGenerateMissingMarkerCodes(
    @Request() req: any,
    @Param('id') id: string,
    @Body('day') day?: number,
  ) {
    return this.tournamentsService.autoGenerateMissingMarkerCodes(
      id,
      day ? Number(day) : 1,
      req.user,
    );
  }

  @Post('markers/join')
  @SkipClubGuard()
  @UseGuards(OptionalJwtAuthGuard)
  async joinMarkerFlight(
    @Request() req: any,
    @Body()
    dto: {
      code: string;
      markerName?: string;
      markerPhone?: string;
    },
  ) {
    return this.tournamentsService.joinMarkerFlight(dto, req.user);
  }

  @Get('markers/session/:code')
  @SkipClubGuard()
  @UseGuards(OptionalJwtAuthGuard)
  async getMarkerSession(@Param('code') code: string) {
    return this.tournamentsService.getMarkerSession(code);
  }

  @Post('markers/session/:code/score')
  @SkipClubGuard()
  @UseGuards(OptionalJwtAuthGuard)
  async submitMarkerHoleScore(
    @Request() req: any,
    @Param('code') code: string,
    @Body()
    dto: {
      userId: string;
      holeId: string;
      strokes: number;
      putts?: number | null;
      fairway?: string | null;
      penaltyStrokes?: number | null;
      holeStatus?: string | null;
    },
  ) {
    return this.tournamentsService.submitMarkerHoleScore(code, dto, req.user);
  }

  @Post('markers/session/:code/attest')
  @SkipClubGuard()
  @UseGuards(OptionalJwtAuthGuard)
  async attestMarkerFlight(
    @Request() req: any,
    @Param('code') code: string,
    @Body()
    dto: {
      markerName?: string;
      signature: string;
      playerVerifications: Record<string, boolean>;
      certified: boolean;
    },
  ) {
    return this.tournamentsService.attestMarkerFlight(code, dto, req.user);
  }

  @Get(':id/markers/candidates')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  async getMarkerCandidates(
    @Request() req: any,
    @Param('id') id: string,
    @Query('search') search?: string,
  ) {
    return this.tournamentsService.getMarkerCandidates(id, search, req.user);
  }

  @Post(':id/groupings/:groupId/marker/code')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  async generateGroupMarkerCode(
    @Request() req: any,
    @Param('id') id: string,
    @Param('groupId') groupId: string,
    @Body('regenerate') regenerate?: boolean,
  ) {
    return this.tournamentsService.generateGroupMarkerCode(
      id,
      groupId,
      Boolean(regenerate),
      req.user,
    );
  }

  @Post(':id/groupings/:groupId/marker/assign')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  async assignRegisteredMarker(
    @Request() req: any,
    @Param('id') id: string,
    @Param('groupId') groupId: string,
    @Body('markerUserId') markerUserId: string,
  ) {
    return this.tournamentsService.assignRegisteredMarker(
      id,
      groupId,
      markerUserId,
      req.user,
    );
  }

  @Delete(':id/groupings/:groupId/marker')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  async revokeGroupMarker(
    @Request() req: any,
    @Param('id') id: string,
    @Param('groupId') groupId: string,
    @Query('mode') mode?: string,
  ) {
    return this.tournamentsService.revokeGroupMarker(
      id,
      groupId,
      mode || 'all',
      req.user,
    );
  }

  @Post(':id/bookmark')
  @UseGuards(JwtAuthGuard)
  @SkipClubGuard()
  async addBookmark(@Request() req: any, @Param('id') id: string) {
    return this.tournamentsService.addBookmark(req.user.id, id);
  }

  @Delete(':id/bookmark')
  @UseGuards(JwtAuthGuard)
  @SkipClubGuard()
  async removeBookmark(@Request() req: any, @Param('id') id: string) {
    return this.tournamentsService.removeBookmark(req.user.id, id);
  }

  @Get(':id')
  @SkipClubGuard()
  async findOne(@Request() req: any, @Param('id') id: string) {
    return this.tournamentsService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  @AuditLog('Tournament', 'UPDATE')
  async update(
    @Request() req: any,
    @Param('id') id: string,
    @Body() updateTournamentDto: UpdateTournamentDto,
  ) {
    return this.tournamentsService.update(
      id,
      updateTournamentDto,
      req.user,
    );
  }

  @Post(':id/groupings/email')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  async publishGroupingsEmail(
    @Request() req: any,
    @Param('id') id: string,
    @Body() dto: any,
  ) {
    return this.tournamentsService.publishGroupingsEmail(id, dto, req.user);
  }

  @Post(':id/groupings/whatsapp')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  async publishGroupingsWhatsApp(
    @Request() req: any,
    @Param('id') id: string,
    @Body() dto: any,
  ) {
    return this.tournamentsService.publishGroupingsWhatsApp(id, dto, req.user);
  }

  @Get(':id/groupings')
  @Header('Cache-Control', 'public, max-age=10, stale-while-revalidate=30')
  @SkipClubGuard()
  @UseGuards(OptionalJwtAuthGuard)
  async getGroupings(@Param('id') id: string, @Query('day') day?: string) {
    return this.tournamentsService.getGroupings(
      id,
      day ? parseInt(day, 10) : 1,
    );
  }

  @Post(':id/groupings/move')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  async movePlayerInGroupings(
    @Request() req: any,
    @Param('id') id: string,
    @Body()
    dto: { registrationId: string; targetGroupId: string | null; day: number },
  ) {
    return this.tournamentsService.movePlayerInGroupings(
      id,
      dto.registrationId,
      dto.targetGroupId,
      dto.day,
      req.user,
    );
  }

  @Post(':id/groupings/generate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  async generateGroupings(
    @Request() req: any,
    @Param('id') id: string,
    @Query('day') day?: string,
    @Body('rule') rule?: string,
    @Body('teeStartTime') teeStartTime?: string,
    @Body('maxPlayersPerGroup') maxPlayersPerGroup?: number,
    @Body('teeIntervalMinutes') teeIntervalMinutes?: number,
  ) {
    return this.tournamentsService.generateGroupings(
      id,
      day ? parseInt(day, 10) : 1,
      rule || 'RANDOM',
      req.user,
      teeStartTime,
      maxPlayersPerGroup,
      teeIntervalMinutes,
    );
  }

  @Patch(':id/groupings/:groupId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  async updateGroupingTime(
    @Request() req: any,
    @Param('id') id: string,
    @Param('groupId') groupId: string,
    @Body() dto: { name?: string; startTime?: string; day: number },
  ) {
    return this.tournamentsService.updateGroupingTime(
      id,
      groupId,
      dto,
      req.user,
    );
  }

  @Delete(':id/groupings')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  async clearGroupings(
    @Request() req: any,
    @Param('id') id: string,
    @Query('day') day?: string,
  ) {
    return this.tournamentsService.clearGroupings(
      id,
      day ? parseInt(day, 10) : 1,
      req.user,
    );
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  @AuditLog('Tournament', 'DELETE')
  async remove(@Request() req: any, @Param('id') id: string) {
    return this.tournamentsService.remove(id, req.user);
  }

  @Post(':id/restore')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @AuditLog('Tournament', 'RESTORE')
  async restore(@Request() req: any, @Param('id') id: string) {
    return this.tournamentsService.restore(id, req.user);
  }

  @Delete(':id/permanent')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @AuditLog('Tournament', 'HARD_DELETE')
  async hardDelete(@Request() req: any, @Param('id') id: string) {
    return this.tournamentsService.hardDelete(id, req.user);
  }

  @Post(':id/apply-cut')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  @AuditLog('Tournament', 'APPLY_CUT')
  async applyCut(
    @Request() req: any,
    @Param('id') id: string,
    @Body()
    body?: {
      cuts?: Array<{ division: string; gender: string; cutLine: number }>;
      gender?: string;
      category?: string;
      cutLine?: number;
    },
  ) {
    return this.tournamentsService.applyCut(id, req.user, body);
  }
}

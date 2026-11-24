import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
  Request,
  ForbiddenException,
} from '@nestjs/common';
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
  constructor(private readonly tournamentsService: TournamentsService) {}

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
  findAllPublic(
    @Query('status') status?: string,
    @Query('clubId') clubId?: string,
    @Query('isFeatured') isFeatured?: string,
  ) {
    const featuredBool =
      isFeatured !== undefined ? isFeatured === 'true' : undefined;
    return this.tournamentsService.findAll({
      clubId,
      status,
      isFeatured: featuredBool,
    });
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  findAll(
    @Request() req: any,
    @Query('clubId') clubId?: string,
    @Query('organizerId') organizerId?: string,
    @Query('status') status?: string,
    @Query('isFeatured') isFeatured?: string,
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
    const featuredBool =
      isFeatured !== undefined ? isFeatured === 'true' : undefined;

    return this.tournamentsService.findAll({
      clubId: effectiveClubId,
      status,
      isFeatured: featuredBool,
    });
  }

  @Get('paged')
  @UseGuards(JwtAuthGuard, RolesGuard)
  findAllPaged(
    @Request() req: any,
    @Query('clubId') clubId?: string,
    @Query('organizerId') organizerId?: string,
    @Query('status') status?: string,
    @Query('isFeatured') isFeatured?: string,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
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
    const featuredBool =
      isFeatured !== undefined ? isFeatured === 'true' : undefined;

    return this.tournamentsService.findAllPaged({
      clubId: effectiveClubId,
      status,
      isFeatured: featuredBool,
      skip,
      take,
    });
  }

  @Patch(':id/feature')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  @AuditLog('Tournament', 'UPDATE')
  async toggleFeatured(
    @Request() req: any,
    @Param('id') id: string,
    @Body('isFeatured') isFeatured: boolean,
  ) {
    return this.tournamentsService.toggleFeatured(
      id,
      Boolean(isFeatured),
      req.user,
    );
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
  ) {
    return this.tournamentsService.generateGroupings(
      id,
      day ? parseInt(day, 10) : 1,
      rule || 'RANDOM',
      req.user,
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

  @Post(':id/apply-cut')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  @AuditLog('Tournament', 'APPLY_CUT')
  async applyCut(@Request() req: any, @Param('id') id: string) {
    return this.tournamentsService.applyCut(id, req.user);
  }
}

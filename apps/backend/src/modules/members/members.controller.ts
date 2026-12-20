import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  Request,
  ForbiddenException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { MemberStatus, UserRole } from '@prisma/client';
import { SkipClubGuard } from '../../common/guards/club.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard';
import { Roles } from '../../common/guards/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CreateMemberDto } from './dto/create-member.dto';
import { InviteManagerDto } from './dto/invite-manager.dto';
import { UpdateMemberDto } from './dto/update-member.dto';
import { MembersService } from './members.service';

@Controller('members')
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  @Get('confirm-identity-change')
  @SkipClubGuard()
  confirmIdentityChangeGet(
    @Query('token') token: string,
    @Query('action') action?: string,
  ) {
    const normalizedAction = action === 'reject' ? 'reject' : 'approve';
    return this.membersService.confirmIdentityChange(token, normalizedAction);
  }

  @Post('confirm-identity-change')
  @SkipClubGuard()
  @HttpCode(HttpStatus.OK)
  confirmIdentityChangePost(
    @Body() body: { token: string; action?: 'approve' | 'reject' },
  ) {
    const normalizedAction = body?.action === 'reject' ? 'reject' : 'approve';
    return this.membersService.confirmIdentityChange(body?.token, normalizedAction);
  }

  @Post('invite')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN)
  @SkipClubGuard()
  @HttpCode(HttpStatus.CREATED)
  async inviteManager(@Request() req: any, @Body() dto: InviteManagerDto) {
    const clubId = req.user?.clubId;
    const clubName = req.user?.clubName || 'Your Club';
    if (!clubId) {
      throw new ForbiddenException(
        'You must be associated with a club to invite managers.',
      );
    }
    if (req.user?.managerScope && String(req.user.managerScope).trim() !== '') {
      throw new ForbiddenException(
        'Scoped managers cannot invite other managers.',
      );
    }
    return this.membersService.inviteManager({
      ...dto,
      clubId,
      clubName,
    });
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  create(@Request() req: any, @Body() createMemberDto: CreateMemberDto) {
    return this.membersService.create(createMemberDto, req.user);
  }

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  findAll(
    @Request() req: any,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('search') search?: string,
    @Query('status') status?: MemberStatus,
    @Query('clubId') clubId?: string,
    @Query('role') filterRole?: UserRole,
  ) {
    const role = req.user?.role as UserRole | undefined;
    const userClubId = req.user?.clubId as string | undefined;

    const isAdminViewer =
      role === UserRole.SUPER_ADMIN ||
      role === UserRole.CLUB_ADMIN ||
      role === UserRole.MANAGER ||
      role === UserRole.STAFF ||
      role === UserRole.MARKER;

    const effectiveClubId = role === UserRole.CLUB_ADMIN ? userClubId : clubId;
    const effectiveRole = isAdminViewer ? filterRole : UserRole.PLAYER;
    const viewerId = req.user?.id || req.user?.userId;

    return this.membersService.findAll({
      skip,
      take,
      search,
      status,
      clubId: effectiveClubId,
      role: effectiveRole,
      viewerId,
    });
  }

  @Get('all')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  findAllUsers(
    @Query('skip') skip?: number,
    @Query('take') take?: number,
    @Query('search') search?: string,
    @Query('status') status?: MemberStatus,
    @Query('clubId') clubId?: string,
    @Query('role') role?: UserRole,
    @Query('handicap') handicap?: string,
    @Query('isPrimaryOrganizer') isPrimaryOrganizer?: string,
  ) {
    return this.membersService.findAllUsers({
      skip,
      take,
      search,
      status,
      clubId,
      role,
      handicap,
      isPrimaryOrganizer: isPrimaryOrganizer === 'true',
    });
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  async updateMyProfile(@Request() req: any, @Body() body: any) {
    return this.membersService.updateMyProfile(req.user.id, body);
  }

  @Delete('me')
  @UseGuards(JwtAuthGuard)
  async deleteMyAccount(@Request() req: any) {
    return this.membersService.deleteMyAccount(req.user.id);
  }

  @Get('profile/:id')
  @UseGuards(JwtAuthGuard)
  async getPublicGolfProfile(@Request() req: any, @Param('id') id: string) {
    return this.membersService.getPublicGolfProfile(id, req.user?.id);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.CLUB_ADMIN)
  async findOne(@Request() req: any, @Param('id') id: string) {
    return this.membersService.findOne(id, req.user);
  }

  @Patch(':id/verify-club-membership')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.CLUB_ADMIN)
  async verifyClubMembership(
    @Request() req: any,
    @Param('id') id: string,
    @Body() body: { status: 'VERIFIED' | 'UNVERIFIED'; clubMemberNumber?: string },
  ) {
    return this.membersService.verifyClubMembership(id, body, req.user);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.CLUB_ADMIN)
  async update(
    @Request() req: any,
    @Param('id') id: string,
    @Body() updateMemberDto: UpdateMemberDto,
  ) {
    return this.membersService.update(id, updateMemberDto, req.user);
  }

  @Post(':id/force-logout')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  forceLogout(@Param('id') id: string) {
    return this.membersService.forceLogout(id);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN, UserRole.CLUB_ADMIN)
  remove(@Request() req: any, @Param('id') id: string) {
    return this.membersService.remove(id, req.user);
  }
}

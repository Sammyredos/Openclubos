import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { SkipClubGuard } from '../../common/guards/club.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Roles } from '../../common/guards/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import {
  SpotlightAdsService,
  type OrganizerSponsorDto,
  type UpsertSpotlightAdDto,
} from './spotlight-ads.service';

@Controller('spotlight-ads')
export class SpotlightAdsController {
  constructor(private readonly spotlightAdsService: SpotlightAdsService) {}

  @Get('active')
  @SkipClubGuard()
  listActive(@Query('country') country?: string) {
    return this.spotlightAdsService.listActive(country);
  }

  @Post(':id/impression')
  @SkipClubGuard()
  recordImpression(@Param('id') id: string) {
    return this.spotlightAdsService.recordImpression(id);
  }

  @Post(':id/click')
  @SkipClubGuard()
  recordClick(@Param('id') id: string) {
    return this.spotlightAdsService.recordClick(id);
  }

  @Get('tiers')
  @SkipClubGuard()
  getSponsorshipTiers() {
    return this.spotlightAdsService.getSponsorshipTiers();
  }

  @Get('my')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  listMyClubAds(
    @Req() req: any,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    return this.spotlightAdsService.listForClub(req.user, { status, search });
  }

  @Post('sponsor/initialize')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  initializeOrganizerSponsorship(@Req() req: any, @Body() dto: OrganizerSponsorDto) {
    return this.spotlightAdsService.initializeOrganizerSponsorship(req.user, dto);
  }

  @Post('sponsor/verify')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  verifyOrganizerSponsorship(
    @Req() req: any,
    @Body() body: { paymentReference: string },
  ) {
    return this.spotlightAdsService.verifyOrganizerSponsorship(
      req.user,
      body?.paymentReference,
    );
  }

  @Patch('my/:id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLUB_ADMIN, UserRole.SUPER_ADMIN)
  toggleOrganizerAdStatus(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { status: 'ACTIVE' | 'PAUSED' },
  ) {
    return this.spotlightAdsService.toggleOrganizerAdStatus(
      req.user,
      id,
      body?.status === 'ACTIVE' ? 'ACTIVE' : 'PAUSED',
    );
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @SkipClubGuard()
  listAdmin(@Query('status') status?: string, @Query('search') search?: string) {
    return this.spotlightAdsService.listAdmin({ status, search });
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @SkipClubGuard()
  create(@Req() req: any, @Body() dto: UpsertSpotlightAdDto) {
    return this.spotlightAdsService.create(dto, req?.user?.id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @SkipClubGuard()
  update(@Param('id') id: string, @Body() dto: UpsertSpotlightAdDto) {
    return this.spotlightAdsService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @SkipClubGuard()
  remove(@Param('id') id: string) {
    return this.spotlightAdsService.remove(id);
  }
}

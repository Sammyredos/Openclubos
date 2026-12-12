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
import { SpotlightAdsService, type UpsertSpotlightAdDto } from './spotlight-ads.service';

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

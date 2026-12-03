import {
  Controller,
  ForbiddenException,
  Get,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Roles } from '../../common/guards/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { SuperAdminDashboardService } from './super-admin-dashboard.service';

@Controller('organizer/analytics')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.CLUB_ADMIN, UserRole.MANAGER, UserRole.STAFF)
export class OrganizerAnalyticsController {
  constructor(private readonly dashboard: SuperAdminDashboardService) {}

  @Get('overview')
  overview(
    @Request() req: any,
    @Query('dateRange') dateRange?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('format') format?: string,
  ) {
    const clubId = req.user?.clubId as string | undefined;
    if (!clubId) {
      throw new ForbiddenException(
        'Organizer club context is required to view analytics.',
      );
    }
    return this.dashboard.organizerAnalyticsOverview(clubId, {
      dateRange,
      startDate,
      endDate,
      format,
    });
  }
}

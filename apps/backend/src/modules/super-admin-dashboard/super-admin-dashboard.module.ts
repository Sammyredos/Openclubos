import { Module } from '@nestjs/common';
import { CacheModule } from '../../common/cache/cache.module';
import { OrganizerAnalyticsController } from './organizer-analytics.controller';
import { SuperAdminDashboardController } from './super-admin-dashboard.controller';
import { SuperAdminDashboardService } from './super-admin-dashboard.service';

@Module({
  imports: [CacheModule],
  controllers: [SuperAdminDashboardController, OrganizerAnalyticsController],
  providers: [SuperAdminDashboardService],
  exports: [SuperAdminDashboardService],
})
export class SuperAdminDashboardModule {}

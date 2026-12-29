import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { PrismaService } from '../../common/prisma.service';
import { QueueHealthIndicator } from '../../common/health/queue.health';
import { RedisHealthIndicator } from '../../common/health/redis.health';
import { JobsModule } from '../jobs/jobs.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { HealthController } from './health.controller';
import { HealthMonitorService } from './health-monitor.service';
import { TranslateController } from './translate.controller';

@Module({
  imports: [TerminusModule, JobsModule, NotificationsModule],
  controllers: [HealthController, TranslateController],
  providers: [
    PrismaService,
    QueueHealthIndicator,
    RedisHealthIndicator,
    HealthMonitorService,
  ],
  exports: [HealthMonitorService],
})
export class HealthModule {}

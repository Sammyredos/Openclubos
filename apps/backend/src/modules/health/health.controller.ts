import { Controller, ForbiddenException, Get, Post, Req, UseGuards } from '@nestjs/common';
import { HealthCheckService, HealthCheck } from '@nestjs/terminus';
import { UserRole } from '@prisma/client';
import { QueueHealthIndicator } from '../../common/health/queue.health';
import { RedisHealthIndicator } from '../../common/health/redis.health';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { HealthMonitorService } from './health-monitor.service';

@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly queueHealth: QueueHealthIndicator,
    private readonly redisHealth: RedisHealthIndicator,
    private readonly healthMonitor: HealthMonitorService,
  ) {}

  @Get()
  @HealthCheck()
  check() {
    return this.health.check([
      () => this.queueHealth.isHealthy('redis_queue'),
      () => this.redisHealth.isHealthy('redis_cache'),
    ]);
  }

  @Get('ping')
  ping() {
    return 'ok';
  }

  @Get('modules')
  @UseGuards(JwtAuthGuard)
  getModuleDiagnostics(@Req() req: any) {
    if (req?.user?.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only Super Administrators can access module health diagnostics.');
    }
    return this.healthMonitor.getLatestReport();
  }

  @Post('modules/run')
  @UseGuards(JwtAuthGuard)
  runModuleDiagnosticsNow(@Req() req: any) {
    if (req?.user?.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only Super Administrators can run module health diagnostics.');
    }
    return this.healthMonitor.runFullDiagnostics(true);
  }
}

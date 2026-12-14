import { Injectable, Logger, Optional } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { QueueHealthIndicator } from '../../common/health/queue.health';
import { RedisHealthIndicator } from '../../common/health/redis.health';
import { NotificationsService } from '../notifications/notifications.service';

export type ModuleHealthStatus = 'HEALTHY' | 'DEGRADED' | 'DOWN';

export interface ModuleProbeResult {
  id: string;
  name: string;
  category: 'Infrastructure' | 'Core Golf' | 'Social & Commerce';
  status: ModuleHealthStatus;
  latencyMs: number;
  summary: string;
  error?: string | null;
  checkedAt: string;
}

export interface HealthIncident {
  id: string;
  moduleId: string;
  moduleName: string;
  previousStatus: ModuleHealthStatus;
  newStatus: ModuleHealthStatus;
  message: string;
  timestamp: string;
}

export interface SystemHealthReport {
  overallStatus: ModuleHealthStatus;
  healthyCount: number;
  degradedCount: number;
  downCount: number;
  totalCount: number;
  avgLatencyMs: number;
  uptimeSeconds: number;
  memoryMb: number;
  checkedAt: string;
  modules: ModuleProbeResult[];
  incidents: HealthIncident[];
}

@Injectable()
export class HealthMonitorService {
  private readonly logger = new Logger(HealthMonitorService.name);
  private readonly lastStatusByModule = new Map<string, ModuleHealthStatus>();
  private readonly lastAlertSentAt = new Map<string, number>();
  private readonly incidents: HealthIncident[] = [];
  private lastReport: SystemHealthReport | null = null;
  private readonly ALERT_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes per module

  constructor(
    private readonly prisma: PrismaService,
    private readonly queueHealth: QueueHealthIndicator,
    private readonly redisHealth: RedisHealthIndicator,
    @Optional() private readonly notifications?: NotificationsService,
  ) {}

  private async runProbe(
    id: string,
    name: string,
    category: ModuleProbeResult['category'],
    fn: () => Promise<{ status?: ModuleHealthStatus; summary: string; error?: string }>,
    degradedThresholdMs = 1200,
  ): Promise<ModuleProbeResult> {
    const start = Date.now();
    try {
      const res = await fn();
      const latencyMs = Date.now() - start;
      let status: ModuleHealthStatus = res.status || 'HEALTHY';
      if (status === 'HEALTHY' && latencyMs > degradedThresholdMs) {
        status = 'DEGRADED';
      }
      return {
        id,
        name,
        category,
        status,
        latencyMs,
        summary: res.summary,
        error: res.error || null,
        checkedAt: new Date().toISOString(),
      };
    } catch (err: any) {
      const latencyMs = Date.now() - start;
      const errMsg = err?.message ? String(err.message).slice(0, 220) : 'Module probe failed';
      return {
        id,
        name,
        category,
        status: 'DOWN',
        latencyMs,
        summary: 'Service probe failed',
        error: errMsg,
        checkedAt: new Date().toISOString(),
      };
    }
  }

  async runFullDiagnostics(notifyOnTransition = false): Promise<SystemHealthReport> {
    const modules = await Promise.all([
      this.runProbe('database', 'PostgreSQL Database', 'Infrastructure', async () => {
        await this.prisma.$queryRaw`SELECT 1`;
        return { summary: 'Primary PostgreSQL connection active' };
      }, 600),

      this.runProbe('redis', 'Redis Cache & Rate Limiter', 'Infrastructure', async () => {
        try {
          await this.redisHealth.isHealthy('redis_cache');
          return { summary: 'Redis PING responsive' };
        } catch (err: any) {
          return {
            status: 'DEGRADED',
            summary: 'Fallback in-memory cache active',
            error: err?.message ? String(err.message).slice(0, 180) : 'Redis unreachable',
          };
        }
      }, 600),

      this.runProbe('queue', 'Background Job Queue (BullMQ)', 'Infrastructure', async () => {
        try {
          await this.queueHealth.isHealthy('redis_queue');
          return { summary: 'BullMQ worker queue connected' };
        } catch (err: any) {
          return {
            status: 'DEGRADED',
            summary: 'Queue disconnected (direct fallback active)',
            error: err?.message ? String(err.message).slice(0, 180) : 'Queue unreachable',
          };
        }
      }, 800),

      this.runProbe('auth', 'Auth & Active Sessions', 'Core Golf', async () => {
        const [users, activeSessions] = await Promise.all([
          this.prisma.user.count({ where: { deletedAt: null } }),
          (this.prisma as any).userSession?.count
            ? (this.prisma as any).userSession.count({ where: { revokedAt: null } })
            : Promise.resolve(0),
        ]);
        return {
          summary: `${users.toLocaleString()} users · ${Number(activeSessions).toLocaleString()} active sessions`,
        };
      }),

      this.runProbe('tournaments', 'Tournaments & Bookmarks', 'Core Golf', async () => {
        const [tournaments, bookmarks] = await Promise.all([
          this.prisma.tournament.count(),
          (this.prisma as any).tournamentBookmark?.count
            ? (this.prisma as any).tournamentBookmark.count()
            : Promise.resolve(0),
        ]);
        return {
          summary: `${tournaments.toLocaleString()} tournaments · ${Number(bookmarks).toLocaleString()} saved bookmarks`,
        };
      }),

      this.runProbe('scoring', 'Live Scoring & WHS Handicaps', 'Core Golf', async () => {
        const [scores, ratedPlayers] = await Promise.all([
          this.prisma.score.count(),
          this.prisma.user.count({ where: { role: UserRole.PLAYER, deletedAt: null } }),
        ]);
        return {
          summary: `${scores.toLocaleString()} scorecards · ${ratedPlayers.toLocaleString()} WHS handicapped players`,
        };
      }),

      this.runProbe('play_golf', 'Play Golf & Mini Tournaments', 'Core Golf', async () => {
        const [casualRounds, miniTours] = await Promise.all([
          this.prisma.casualRound.count(),
          this.prisma.miniTournament.count(),
        ]);
        return {
          summary: `${casualRounds.toLocaleString()} casual rounds · ${miniTours.toLocaleString()} mini tours`,
        };
      }),

      this.runProbe('friends_chat', 'Friends, Direct Chat & Sockets', 'Social & Commerce', async () => {
        const [friendships, messages] = await Promise.all([
          this.prisma.friendship.count(),
          this.prisma.directMessage.count(),
        ]);
        return {
          summary: `${friendships.toLocaleString()} friendships · ${messages.toLocaleString()} chat messages`,
        };
      }),

      this.runProbe('coaching', 'Pro Coaching & Applications', 'Social & Commerce', async () => {
        const [services, pendingApps] = await Promise.all([
          this.prisma.coachingService.count(),
          (this.prisma as any).proCoachingApplication?.count
            ? (this.prisma as any).proCoachingApplication.count({ where: { status: 'PENDING' } })
            : Promise.resolve(0),
        ]);
        return {
          summary: `${services.toLocaleString()} coaching services · ${Number(pendingApps)} pending applications`,
        };
      }),

      this.runProbe('payments', 'Payments & Withdrawals', 'Social & Commerce', async () => {
        const withdrawals = await this.prisma.withdrawalRequest.count();
        const hasGateway = Boolean(
          process.env.PAYSTACK_SECRET_KEY || process.env.FLUTTERWAVE_SECRET_KEY,
        );
        return {
          status: hasGateway ? 'HEALTHY' : 'DEGRADED',
          summary: `${withdrawals.toLocaleString()} withdrawal records · ${hasGateway ? 'Gateway configured' : 'Test/unconfigured gateway keys'}`,
          error: hasGateway ? undefined : 'No live Paystack or Flutterwave secret key detected in environment',
        };
      }),
    ]);

    const healthyCount = modules.filter((m) => m.status === 'HEALTHY').length;
    const degradedCount = modules.filter((m) => m.status === 'DEGRADED').length;
    const downCount = modules.filter((m) => m.status === 'DOWN').length;
    const avgLatencyMs = Math.round(
      modules.reduce((acc, m) => acc + m.latencyMs, 0) / Math.max(modules.length, 1),
    );
    const overallStatus: ModuleHealthStatus =
      downCount > 0 ? 'DOWN' : degradedCount > 0 ? 'DEGRADED' : 'HEALTHY';

    await this.processStateTransitions(modules, notifyOnTransition);

    const report: SystemHealthReport = {
      overallStatus,
      healthyCount,
      degradedCount,
      downCount,
      totalCount: modules.length,
      avgLatencyMs,
      uptimeSeconds: Math.floor(process.uptime()),
      memoryMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
      checkedAt: new Date().toISOString(),
      modules,
      incidents: this.incidents.slice(0, 25),
    };
    this.lastReport = report;
    return report;
  }

  async getLatestReport(): Promise<SystemHealthReport> {
    if (
      this.lastReport &&
      Date.now() - new Date(this.lastReport.checkedAt).getTime() < 30_000
    ) {
      return this.lastReport;
    }
    return this.runFullDiagnostics(false);
  }

  private async processStateTransitions(
    modules: ModuleProbeResult[],
    notifySuperAdmins: boolean,
  ) {
    const now = Date.now();
    for (const mod of modules) {
      const prev = this.lastStatusByModule.get(mod.id);
      this.lastStatusByModule.set(mod.id, mod.status);

      if (!prev || prev === mod.status) continue;

      const incident: HealthIncident = {
        id: `${mod.id}-${now}`,
        moduleId: mod.id,
        moduleName: mod.name,
        previousStatus: prev,
        newStatus: mod.status,
        message:
          mod.status === 'HEALTHY'
            ? `${mod.name} recovered and is operating normally (${mod.latencyMs}ms).`
            : `${mod.name} changed from ${prev} to ${mod.status}${mod.error ? `: ${mod.error}` : ''}.`,
        timestamp: new Date().toISOString(),
      };
      this.incidents.unshift(incident);
      if (this.incidents.length > 50) {
        this.incidents.length = 50;
      }

      if (mod.status === 'DOWN') {
        this.logger.error(`[SYSTEM HEALTH] ${incident.message}`);
      } else if (mod.status === 'DEGRADED') {
        this.logger.warn(`[SYSTEM HEALTH] ${incident.message}`);
      } else {
        this.logger.log(`[SYSTEM HEALTH] ${incident.message}`);
      }

      if (!notifySuperAdmins || !this.notifications) continue;

      const lastAlert = this.lastAlertSentAt.get(mod.id) || 0;
      if (mod.status !== 'HEALTHY' && now - lastAlert < this.ALERT_COOLDOWN_MS) {
        continue;
      }
      this.lastAlertSentAt.set(mod.id, now);

      try {
        const superAdmins = await this.prisma.user.findMany({
          where: { role: UserRole.SUPER_ADMIN, deletedAt: null },
          select: { id: true },
        });
        await Promise.all(
          superAdmins.map((admin) =>
            this.notifications!.createNotification({
              userId: admin.id,
              title:
                mod.status === 'HEALTHY'
                  ? `Module Recovered: ${mod.name}`
                  : `System Alert: ${mod.name} is ${mod.status}`,
              body: incident.message,
              type: 'SYSTEM' as any,
              data: {
                type: 'SYSTEM_HEALTH_ALERT',
                moduleId: mod.id,
                status: mod.status,
                route: '/super-admin/system',
              },
            }),
          ),
        );
      } catch {
        // Non-blocking notification failure
      }
    }
  }

  @Cron(CronExpression.EVERY_5_MINUTES)
  async scheduledHealthCheck() {
    if (process.env.NODE_ENV === 'test') return;
    try {
      await this.runFullDiagnostics(true);
    } catch (err: any) {
      this.logger.error(`Scheduled health check failed: ${err?.message || err}`);
    }
  }
}

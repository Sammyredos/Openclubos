import { Injectable, Logger, Optional } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { UserRole } from '@prisma/client';
import * as os from 'os';
import { PrismaService } from '../../common/prisma.service';
import { QueueHealthIndicator } from '../../common/health/queue.health';
import { RedisHealthIndicator } from '../../common/health/redis.health';
import { NotificationsService } from '../notifications/notifications.service';

export type ModuleHealthStatus = 'HEALTHY' | 'DEGRADED' | 'DOWN';
export type CapacityUpgradeStatus = 'COMFORTABLE' | 'PLAN_UPGRADE_SOON' | 'UPGRADE_NOW';

export interface ServerCapacityForecast {
  provider: string;
  detectedPlan: string;
  nodeVersion: string;
  platform: string;
  cpuCores: number;
  loadAvg1m: number;
  cpuUsagePct: number;
  totalRamMb: number;
  usedRamMb: number;
  ramUsagePct: number;
  processRssMb: number;
  heapUsedMb: number;
  heapTotalMb: number;
  dbSizeMb: number | null;
  dbActiveConnections: number | null;
  dbMaxConnections: number | null;
  dbConnectionPct: number | null;
  estimatedConcurrentPlayers: number;
  upgradeStatus: CapacityUpgradeStatus;
  recommendedNextPlan: string | null;
  recommendations: string[];
}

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
  capacity: ServerCapacityForecast;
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
  private dbWarmedUp = false;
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
    // Warm up the PostgreSQL pool once on cold boot so the very first login
    // doesn't trigger false DEGRADED alerts from TCP/V8 JIT cold-start latency.
    if (!this.dbWarmedUp) {
      await this.prisma.$queryRaw`SELECT 1`.catch(() => {});
      this.dbWarmedUp = true;
    }

    // Single batched PostgreSQL catalog query (eliminates 17-way COUNT(*) pool contention)
    const dbStart = Date.now();
    let dbOk = false;
    let dbError: string | undefined;
    const tableCounts = new Map<string, number>();
    let dbProbeMs = 0;

    try {
      const rows = await this.prisma.$queryRaw<
        Array<{ relname: string; approx_rows: bigint | number }>
      >`
        SELECT relname, COALESCE(n_live_tup, 0)::bigint AS approx_rows
        FROM pg_stat_user_tables
        WHERE schemaname = 'public'
      `;
      dbProbeMs = Date.now() - dbStart;
      dbOk = true;
      for (const r of rows || []) {
        tableCounts.set(String(r.relname || '').toLowerCase(), Number(r.approx_rows || 0));
      }
    } catch (err: any) {
      dbProbeMs = Date.now() - dbStart;
      dbError = err?.message ? String(err.message).slice(0, 200) : 'Database unreachable';
    }

    const getCount = (...names: string[]) => {
      for (const n of names) {
        const val = tableCounts.get(n.toLowerCase());
        if (val !== undefined) return val;
      }
      return 0;
    };

    // Run Redis & BullMQ checks in parallel alongside fast DB metadata assembly
    const [redisProbe, queueProbe] = await Promise.all([
      this.runProbe('redis', 'Redis Cache & Rate Limiter', 'Infrastructure', async () => {
        try {
          await this.redisHealth.isHealthy('redis_cache');
          return { summary: 'Redis PING responsive (persistent socket)' };
        } catch (err: any) {
          return {
            status: 'DEGRADED',
            summary: 'Fallback in-memory cache active',
            error: err?.message ? String(err.message).slice(0, 180) : 'Redis unreachable',
          };
        }
      }, 250),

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
      }, 250),
    ]);

    const nowIso = new Date().toISOString();
    const makeDbModule = (
      id: string,
      name: string,
      category: ModuleProbeResult['category'],
      summary: string,
      override?: { status?: ModuleHealthStatus; error?: string },
    ): ModuleProbeResult => {
      if (!dbOk) {
        return {
          id,
          name,
          category,
          status: 'DOWN',
          latencyMs: dbProbeMs,
          summary: 'PostgreSQL probe failed',
          error: dbError || 'Database unreachable',
          checkedAt: nowIso,
        };
      }
      const status: ModuleHealthStatus =
        override?.status || (dbProbeMs > 250 ? 'DEGRADED' : 'HEALTHY');
      return {
        id,
        name,
        category,
        status,
        latencyMs: dbProbeMs,
        summary,
        error: override?.error || null,
        checkedAt: nowIso,
      };
    };

    const hasGateway = Boolean(
      process.env.PAYSTACK_SECRET_KEY || process.env.FLUTTERWAVE_SECRET_KEY,
    );

    const modules: ModuleProbeResult[] = [
      makeDbModule(
        'database',
        'PostgreSQL Database',
        'Infrastructure',
        'Primary PostgreSQL connection active',
      ),
      redisProbe,
      queueProbe,
      makeDbModule(
        'auth',
        'Auth & Active Sessions',
        'Core Golf',
        `${getCount('User', 'users').toLocaleString()} users · ${getCount('UserSession', 'user_sessions').toLocaleString()} tracked sessions`,
      ),
      makeDbModule(
        'tournaments',
        'Tournaments & Bookmarks',
        'Core Golf',
        `${getCount('Tournament', 'tournaments').toLocaleString()} tournaments · ${getCount('TournamentBookmark', 'tournament_bookmarks').toLocaleString()} saved bookmarks`,
      ),
      makeDbModule(
        'scoring',
        'Live Scoring & WHS Handicaps',
        'Core Golf',
        `${getCount('Score', 'scores').toLocaleString()} scorecards · WHS handicap engine ready`,
      ),
      makeDbModule(
        'play_golf',
        'Play Golf & Mini Tournaments',
        'Core Golf',
        `${getCount('CasualRound', 'casual_rounds').toLocaleString()} casual rounds · ${getCount('MiniTournament', 'mini_tournaments').toLocaleString()} mini tours`,
      ),
      makeDbModule(
        'friends_chat',
        'Friends, Direct Chat & Sockets',
        'Social & Commerce',
        `${getCount('Friendship', 'friendships').toLocaleString()} friendships · ${getCount('DirectMessage', 'direct_messages').toLocaleString()} chat messages`,
      ),
      makeDbModule(
        'coaching',
        'Pro Coaching & Applications',
        'Social & Commerce',
        `${getCount('CoachingService', 'coaching_services').toLocaleString()} coaching services · ${getCount('ProCoachingApplication', 'pro_coaching_applications').toLocaleString()} pro applications`,
      ),
      makeDbModule(
        'payments',
        'Payments & Withdrawals',
        'Social & Commerce',
        `${getCount('WithdrawalRequest', 'withdrawal_requests').toLocaleString()} withdrawal records · ${hasGateway ? 'Gateway configured' : 'Test/unconfigured gateway keys'}`,
        hasGateway
          ? undefined
          : {
              status: 'DEGRADED',
              error: 'No live Paystack or Flutterwave secret key detected in environment',
            },
      ),
    ];

    const healthyCount = modules.filter((m) => m.status === 'HEALTHY').length;
    const degradedCount = modules.filter((m) => m.status === 'DEGRADED').length;
    const downCount = modules.filter((m) => m.status === 'DOWN').length;
    const avgLatencyMs = Math.round(
      modules.reduce((acc, m) => acc + m.latencyMs, 0) / Math.max(modules.length, 1),
    );
    const overallStatus: ModuleHealthStatus =
      downCount > 0 ? 'DOWN' : degradedCount > 0 ? 'DEGRADED' : 'HEALTHY';

    const capacity = await this.collectServerCapacity(avgLatencyMs, modules);

    await this.processStateTransitions(modules, notifyOnTransition);

    const report: SystemHealthReport = {
      overallStatus,
      healthyCount,
      degradedCount,
      downCount,
      totalCount: modules.length,
      avgLatencyMs,
      uptimeSeconds: Math.floor(process.uptime()),
      memoryMb: capacity.processRssMb,
      checkedAt: new Date().toISOString(),
      capacity,
      modules,
      incidents: this.incidents.slice(0, 25),
    };
    this.lastReport = report;
    return report;
  }

  private detectHostProvider(): string {
    if (process.env.RENDER_INSTANCE_ID || process.env.RENDER) return 'Render';
    if (process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID) return 'Railway';
    if (process.env.FLY_ALLOC_ID || process.env.FLY_APP_NAME) return 'Fly.io';
    if (process.env.DIGITALOCEAN_APP_ID) return 'DigitalOcean App Platform';
    if (process.env.AWS_EXECUTION_ENV || process.env.ECS_CONTAINER_METADATA_URI) return 'AWS';
    if (process.env.K_SERVICE) return 'Google Cloud Run';
    if (process.env.VERCEL) return 'Vercel';
    if (process.env.NODE_ENV !== 'production') return 'Local Development Host';
    return 'Self-Hosted / VPS';
  }

  private classifyServerPlan(totalRamMb: number, cpuCores: number, provider: string): {
    current: string;
    next: string | null;
  } {
    if (provider === 'Local Development Host') {
      return {
        current: `Local Dev (${Math.round(totalRamMb / 1024)} GB RAM · ${cpuCores} vCPU)`,
        next: 'Production Starter/Growth (2 GB RAM · 2 vCPU) for launch',
      };
    }
    if (totalRamMb <= 1024) {
      return {
        current: `Starter (${totalRamMb} MB RAM · ${cpuCores} vCPU)`,
        next: 'Growth (2 GB RAM · 2 vCPU)',
      };
    }
    if (totalRamMb <= 2560) {
      return {
        current: `Standard (${Math.round(totalRamMb / 1024)} GB RAM · ${cpuCores} vCPU)`,
        next: 'Growth (4 GB RAM · 2–4 vCPU)',
      };
    }
    if (totalRamMb <= 4608) {
      return {
        current: `Growth (${Math.round(totalRamMb / 1024)} GB RAM · ${cpuCores} vCPU)`,
        next: 'Scale (8 GB RAM · 4 vCPU)',
      };
    }
    if (totalRamMb <= 9216) {
      return {
        current: `Scale (${Math.round(totalRamMb / 1024)} GB RAM · ${cpuCores} vCPU)`,
        next: 'Enterprise (16 GB RAM · 8 vCPU + Read Replica)',
      };
    }
    return {
      current: `Dedicated / High-Capacity (${Math.round(totalRamMb / 1024)} GB RAM · ${cpuCores} vCPU)`,
      next: null,
    };
  }

  private async collectServerCapacity(
    avgLatencyMs: number,
    modules: ModuleProbeResult[],
  ): Promise<ServerCapacityForecast> {
    const provider = this.detectHostProvider();
    const cpuCores = Math.max(os.cpus()?.length || 1, 1);
    const totalRamMb = Math.round(os.totalmem() / (1024 * 1024));
    const freeRamMb = Math.round(os.freemem() / (1024 * 1024));
    const usedRamMb = Math.max(totalRamMb - freeRamMb, 0);
    const ramUsagePct = totalRamMb > 0 ? Math.min(100, Math.round((usedRamMb / totalRamMb) * 100)) : 0;
    const mem = process.memoryUsage();
    const processRssMb = Math.round(mem.rss / (1024 * 1024));
    const heapUsedMb = Math.round(mem.heapUsed / (1024 * 1024));
    const heapTotalMb = Math.round(mem.heapTotal / (1024 * 1024));
    const loadAvg1m = Number((os.loadavg?.()[0] || 0).toFixed(2));
    const cpuUsagePct = Math.min(100, Math.round((loadAvg1m / cpuCores) * 100));

    let dbSizeMb: number | null = null;
    let dbActiveConnections: number | null = null;
    let dbMaxConnections: number | null = null;
    let dbConnectionPct: number | null = null;

    try {
      const [sizeRows, connRows, maxRows] = await Promise.all([
        this.prisma.$queryRaw<Array<{ size_bytes: bigint | number }>>`
          SELECT pg_database_size(current_database()) AS size_bytes
        `,
        this.prisma.$queryRaw<Array<{ active: bigint | number }>>`
          SELECT count(*)::int AS active FROM pg_stat_activity WHERE datname = current_database()
        `,
        this.prisma.$queryRaw<Array<{ max_connections: string }>>`
          SHOW max_connections
        `,
      ]);
      const sizeBytes = Number(sizeRows?.[0]?.size_bytes ?? 0);
      if (Number.isFinite(sizeBytes) && sizeBytes > 0) {
        dbSizeMb = Number((sizeBytes / (1024 * 1024)).toFixed(1));
      }
      dbActiveConnections = Number(connRows?.[0]?.active ?? 0);
      dbMaxConnections = Number(maxRows?.[0]?.max_connections ?? 100);
      if (dbMaxConnections > 0) {
        dbConnectionPct = Math.min(100, Math.round((dbActiveConnections / dbMaxConnections) * 100));
      }
    } catch {
      // Non-blocking if restricted DB permissions
    }

    const plan = this.classifyServerPlan(totalRamMb, cpuCores, provider);
    const recommendations: string[] = [];
    let upgradeStatus: CapacityUpgradeStatus = 'COMFORTABLE';

    if (ramUsagePct >= 85 || (dbConnectionPct !== null && dbConnectionPct >= 80) || avgLatencyMs >= 600) {
      upgradeStatus = 'UPGRADE_NOW';
    } else if (ramUsagePct >= 70 || (dbConnectionPct !== null && dbConnectionPct >= 60) || avgLatencyMs >= 300) {
      upgradeStatus = 'PLAN_UPGRADE_SOON';
    }

    if (ramUsagePct >= 85) {
      recommendations.push(
        `Host RAM is critically high (${ramUsagePct}% used). Upgrade to ${plan.next || 'a higher memory tier'} to prevent OOM restarts during tournament peaks.`,
      );
    } else if (ramUsagePct >= 70) {
      recommendations.push(
        `Host RAM is at ${ramUsagePct}% (${usedRamMb} MB / ${totalRamMb} MB). Plan an upgrade to ${plan.next || 'the next RAM tier'} before large 150+ player events.`,
      );
    }

    if (dbConnectionPct !== null && dbConnectionPct >= 60) {
      recommendations.push(
        `PostgreSQL connections are at ${dbConnectionPct}% (${dbActiveConnections}/${dbMaxConnections}). Enable PgBouncer connection pooling or upgrade your DB tier.`,
      );
    }

    if (avgLatencyMs >= 300) {
      recommendations.push(
        `Average module probe latency is ${avgLatencyMs}ms. Check database indexes, co-locate API & PostgreSQL in the same region, or scale CPU.`,
      );
    }

    const redisMod = modules.find((m) => m.id === 'redis');
    if (redisMod && redisMod.status !== 'HEALTHY') {
      recommendations.push(
        'Redis cache is running in fallback mode. Connect a managed Redis instance before scaling beyond 100 concurrent players so rate limits & Socket.IO sessions stay shared across workers.',
      );
    }

    if (recommendations.length === 0) {
      recommendations.push(
        `Healthy headroom on ${plan.current}. No immediate server upgrade required — continue monitoring during weekend tournament peaks.`,
      );
    }

    // Conservative estimate of concurrent active players supported comfortably
    const ramHeadroomPlayers = Math.max(50, Math.round((totalRamMb * 0.5) / 4));
    const dbHeadroomPlayers = dbMaxConnections ? Math.max(50, dbMaxConnections * 4) : 400;
    const estimatedConcurrentPlayers = Math.min(ramHeadroomPlayers, dbHeadroomPlayers);

    return {
      provider,
      detectedPlan: plan.current,
      nodeVersion: process.version,
      platform: `${os.platform()} (${os.arch()})`,
      cpuCores,
      loadAvg1m,
      cpuUsagePct,
      totalRamMb,
      usedRamMb,
      ramUsagePct,
      processRssMb,
      heapUsedMb,
      heapTotalMb,
      dbSizeMb,
      dbActiveConnections,
      dbMaxConnections,
      dbConnectionPct,
      estimatedConcurrentPlayers,
      upgradeStatus,
      recommendedNextPlan: upgradeStatus === 'COMFORTABLE' ? null : plan.next,
      recommendations,
    };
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

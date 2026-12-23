import { Controller, ForbiddenException, Get, Post, Req, UseGuards } from '@nestjs/common';
import { HealthCheckService, HealthCheck } from '@nestjs/terminus';
import { UserRole } from '@prisma/client';
import { QueueHealthIndicator } from '../../common/health/queue.health';
import { RedisHealthIndicator } from '../../common/health/redis.health';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { HealthMonitorService } from './health-monitor.service';

const FALLBACK_FX_RATES: Record<string, number> = {
  NGN: 1,
  USD: 0.00064,
  GBP: 0.00051,
  EUR: 0.00059,
  ZAR: 0.0117,
  KES: 0.0825,
  GHS: 0.0096,
  CAD: 0.00089,
  AED: 0.00235,
};

const FX_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

@Controller('health')
export class HealthController {
  private fxCache: {
    base: string;
    rates: Record<string, number>;
    updatedAt: string;
    fetchedAtMs: number;
    source: 'live' | 'fallback';
  } | null = null;

  constructor(
    private readonly health: HealthCheckService,
    private readonly queueHealth: QueueHealthIndicator,
    private readonly redisHealth: RedisHealthIndicator,
    private readonly healthMonitor: HealthMonitorService,
  ) {}

  @Get('fx-rates')
  async getFxRates() {
    const now = Date.now();
    if (this.fxCache && now - this.fxCache.fetchedAtMs < FX_CACHE_TTL_MS) {
      return {
        base: this.fxCache.base,
        rates: this.fxCache.rates,
        updatedAt: this.fxCache.updatedAt,
        source: this.fxCache.source,
      };
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch('https://open.er-api.com/v6/latest/NGN', {
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (res.ok) {
        const data = (await res.json()) as {
          result?: string;
          rates?: Record<string, number>;
        };
        if (data?.rates && typeof data.rates.USD === 'number') {
          const picked: Record<string, number> = { NGN: 1 };
          for (const code of Object.keys(FALLBACK_FX_RATES)) {
            if (typeof data.rates[code] === 'number' && data.rates[code] > 0) {
              picked[code] = data.rates[code];
            } else {
              picked[code] = FALLBACK_FX_RATES[code];
            }
          }
          this.fxCache = {
            base: 'NGN',
            rates: picked,
            updatedAt: new Date(now).toISOString(),
            fetchedAtMs: now,
            source: 'live',
          };
          return {
            base: this.fxCache.base,
            rates: this.fxCache.rates,
            updatedAt: this.fxCache.updatedAt,
            source: this.fxCache.source,
          };
        }
      }
    } catch {
      // Fall back safely when external FX endpoint is unreachable
    }

    const fallback = {
      base: 'NGN',
      rates: { ...FALLBACK_FX_RATES },
      updatedAt: new Date(now).toISOString(),
      fetchedAtMs: now,
      source: 'fallback' as const,
    };
    this.fxCache = fallback;
    return {
      base: fallback.base,
      rates: fallback.rates,
      updatedAt: fallback.updatedAt,
      source: fallback.source,
    };
  }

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

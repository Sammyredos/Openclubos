import * as crypto from 'crypto';
import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { Queue } from 'bullmq';
import { PrismaService } from '../../common/prisma.service';
import { TraceContextService } from '../../common/services/trace-context.service';

const DEDUP_WINDOW_MS = 60_000; // 60-second deduplication window for identical notifications

@Injectable()
export class JobsService implements OnModuleInit {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    @InjectQueue('background-jobs') private readonly queue: Queue,
    private readonly prisma: PrismaService,
  ) {}

  private computeDedupHash(prefix: string, payload: unknown): string {
    const serialized = JSON.stringify(payload);
    const digest = crypto.createHash('sha256').update(serialized).digest('hex');
    return `${prefix}-${digest.slice(0, 32)}`;
  }

  async onModuleInit() {
    try {
      // Register/Update repeatable job for tournament updates every 5 minutes
      await this.queue.add(
        'AUTO_UPDATE_TOURNAMENTS',
        {},
        {
          repeat: {
            pattern: '*/5 * * * *',
          },
          jobId: 'auto-update-tournaments',
          removeOnComplete: true,
          removeOnFail: true,
        },
      );
      this.logger.log(
        'Repeatable job AUTO_UPDATE_TOURNAMENTS registered successfully.',
      );

      await this.queue.add(
        'SEND_TOURNAMENT_REMINDERS',
        {},
        {
          repeat: {
            pattern: '0 9 * * *',
          },
          jobId: 'send-tournament-reminders',
          removeOnComplete: true,
          removeOnFail: true,
        },
      );
      this.logger.log(
        'Repeatable job SEND_TOURNAMENT_REMINDERS registered successfully.',
      );

      await this.queue.add(
        'DATA_RETENTION_CLEANUP',
        {},
        {
          repeat: {
            pattern: '0 2 * * *', // Run every day at 2:00 AM
          },
          jobId: 'data-retention-cleanup',
          removeOnComplete: true,
          removeOnFail: true,
        },
      );
      this.logger.log(
        'Repeatable job DATA_RETENTION_CLEANUP registered successfully.',
      );

      await this.queue.add(
        'RECONCILE_LEADERBOARDS',
        {},
        {
          repeat: {
            pattern: '*/1 * * * *', // Run every 60 seconds
          },
          jobId: 'reconcile-leaderboards',
          removeOnComplete: true,
          removeOnFail: true,
        },
      );
      this.logger.log(
        'Repeatable job RECONCILE_LEADERBOARDS registered successfully.',
      );

      await this.queue.add(
        'CLEANUP_EXPIRED_INVITATIONS',
        {},
        {
          repeat: {
            pattern: '*/5 * * * *', // Run every 5 minutes
          },
          jobId: 'cleanup-expired-invitations',
          removeOnComplete: true,
          removeOnFail: true,
        },
      );
      this.logger.log(
        'Repeatable job CLEANUP_EXPIRED_INVITATIONS registered successfully.',
      );
    } catch (err) {
      this.logger.error(
        `Failed to schedule repeatable job: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  /**
   * Enqueues an email sending job into the background-jobs queue.
   *
   * @param template Template name matching a case in JobsProcessor.dispatchEmail()
   * @param to Recipient email address
   * @param data Payload data for the selected email template
   */
  async queueEmail(
    template: string,
    to: string,
    data: Record<string, any> = {},
  ) {
    const correlationId = TraceContextService.getCorrelationId();
    const sentryTrace = TraceContextService.getSentryTrace();
    const normalizedTo = (to || '').trim().toLowerCase();
    const now = Date.now();

    const explicitKey = data?.idempotencyKey
      ? String(data.idempotencyKey)
      : null;
    const dedupKey = explicitKey
      ? `email-key-${crypto.createHash('sha256').update(`${template}:${normalizedTo}:${explicitKey}`).digest('hex').slice(0, 32)}`
      : this.computeDedupHash('email', {
          template,
          to: normalizedTo,
          data,
        });

    const resourceKey = `Job:${dedupKey}`;
    const existingLog = await this.prisma.auditLog.findFirst({
      where: {
        action: 'JOB_DISPATCHED',
        resource: resourceKey,
        ...(explicitKey
          ? {}
          : { createdAt: { gte: new Date(now - DEDUP_WINDOW_MS) } }),
      },
      orderBy: { createdAt: 'desc' },
    });

    const timeBucket = Math.floor(now / DEDUP_WINDOW_MS);
    const jobId = explicitKey ? dedupKey : `${dedupKey}-${timeBucket}`;

    if (existingLog) {
      this.logger.log(
        `Skipping duplicate SEND_EMAIL job recorded in database (template=${template}, to=${to}, dedupKey=${dedupKey})`,
      );
      return {
        id: (existingLog.after as any)?.jobId || jobId,
        name: 'SEND_EMAIL',
        deduplicated: true,
      };
    }

    this.logger.log(
      `Enqueuing SEND_EMAIL job (template=${template}, to=${to}, correlationId=${correlationId})`,
    );
    try {
      const job = await this.queue.add(
        'SEND_EMAIL',
        {
          template,
          to,
          data,
          _correlationId: correlationId,
          _sentryTrace: sentryTrace,
          _idempotencyKey: jobId,
        },
        {
          jobId,
          removeOnComplete: true,
          removeOnFail: false,
        },
      );

      await this.prisma.auditLog.create({
        data: {
          action: 'JOB_DISPATCHED',
          resource: resourceKey,
          after: {
            jobId: job.id || jobId,
            name: 'SEND_EMAIL',
            template,
            to: normalizedTo,
            dispatchedAt: new Date(now).toISOString(),
          },
        },
      });

      this.logger.log(
        `SEND_EMAIL job enqueued successfully with ID: ${job.id}`,
      );
      return job;
    } catch (err: any) {
      this.logger.error(`Failed to enqueue SEND_EMAIL job: ${err.message}`);
      throw err;
    }
  }

  /**
   * Enqueues multiple email sending jobs in bulk into the background-jobs queue.
   */
  async queueEmailBulk(
    jobs: {
      name: string;
      data: { template: string; to: string; data?: Record<string, any> };
    }[],
  ) {
    const correlationId = TraceContextService.getCorrelationId();
    const sentryTrace = TraceContextService.getSentryTrace();
    const now = Date.now();
    const timeBucket = Math.floor(now / DEDUP_WINDOW_MS);

    const seenInBatch = new Set<string>();
    const candidateItems: {
      dedupKey: string;
      resourceKey: string;
      explicitKey: string | null;
      normalizedTo: string;
      bullJob: {
        name: string;
        data: Record<string, any>;
        opts: { jobId: string; removeOnComplete: boolean; removeOnFail: boolean };
      };
    }[] = [];

    for (const j of jobs) {
      const normalizedTo = (j.data?.to || '').trim().toLowerCase();
      if (!normalizedTo) continue;

      const explicitKey = j.data?.data?.idempotencyKey
        ? String(j.data.data.idempotencyKey)
        : null;
      const dedupKey = explicitKey
        ? `email-key-${crypto.createHash('sha256').update(`${j.data.template}:${normalizedTo}:${explicitKey}`).digest('hex').slice(0, 32)}`
        : this.computeDedupHash('email', {
            name: j.name,
            template: j.data.template,
            to: normalizedTo,
            data: j.data.data || {},
          });

      if (seenInBatch.has(dedupKey)) {
        continue;
      }

      seenInBatch.add(dedupKey);
      const jobId = explicitKey ? dedupKey : `${dedupKey}-${timeBucket}`;

      candidateItems.push({
        dedupKey,
        resourceKey: `Job:${dedupKey}`,
        explicitKey,
        normalizedTo,
        bullJob: {
          name: j.name,
          data: {
            ...j.data,
            _correlationId: correlationId,
            _sentryTrace: sentryTrace,
            _idempotencyKey: jobId,
          },
          opts: {
            jobId,
            removeOnComplete: true,
            removeOnFail: false,
          },
        },
      });
    }

    if (candidateItems.length === 0) {
      return [];
    }

    // Query PostgreSQL AuditLog for any already-dispatched jobs in this batch
    const existingLogs = await this.prisma.auditLog.findMany({
      where: {
        action: 'JOB_DISPATCHED',
        resource: { in: candidateItems.map((c) => c.resourceKey) },
      },
      orderBy: { createdAt: 'desc' },
    });

    const cutoffMs = now - DEDUP_WINDOW_MS;
    const deduplicatedJobs = candidateItems.filter((item) => {
      const matchingLog = existingLogs.find(
        (l) => l.resource === item.resourceKey,
      );
      if (!matchingLog) return true;
      if (item.explicitKey) {
        this.logger.log(
          `Skipping duplicate bulk SEND_EMAIL job with explicit key recorded in database (template=${item.bullJob.data.template}, to=${item.bullJob.data.to})`,
        );
        return false;
      }
      const createdMs = matchingLog.createdAt
        ? new Date(matchingLog.createdAt).getTime()
        : 0;
      if (createdMs >= cutoffMs) {
        this.logger.log(
          `Skipping duplicate bulk SEND_EMAIL job within database deduplication window (template=${item.bullJob.data.template}, to=${item.bullJob.data.to})`,
        );
        return false;
      }
      return true;
    });

    if (deduplicatedJobs.length === 0) {
      this.logger.log(
        `All ${jobs.length} bulk SEND_EMAIL job(s) were deduplicated via database audit log.`,
      );
      return [];
    }

    this.logger.log(
      `Enqueuing ${deduplicatedJobs.length} SEND_EMAIL jobs in bulk (correlationId=${correlationId})`,
    );
    try {
      const bullJobs = deduplicatedJobs.map((item) => item.bullJob);
      const result = await this.queue.addBulk(bullJobs);

      await this.prisma.auditLog.createMany({
        data: deduplicatedJobs.map((item) => ({
          action: 'JOB_DISPATCHED',
          resource: item.resourceKey,
          after: {
            jobId: item.bullJob.opts.jobId,
            name: item.bullJob.name,
            template: item.bullJob.data.template,
            to: item.normalizedTo,
            dispatchedAt: new Date(now).toISOString(),
          },
        })),
      });

      this.logger.log(
        `Successfully enqueued ${deduplicatedJobs.length} SEND_EMAIL jobs in bulk`,
      );
      return result;
    } catch (err: any) {
      this.logger.error(
        `Failed to enqueue bulk SEND_EMAIL jobs: ${err.message}`,
      );
      throw err;
    }
  }

  /**
   * Enqueues a push notification job into the background-jobs queue.
   */
  async queuePushNotification(payload: {
    tokens: string[];
    title: string;
    body: string;
    data?: Record<string, string>;
  }) {
    const correlationId = TraceContextService.getCorrelationId();
    const sentryTrace = TraceContextService.getSentryTrace();
    const now = Date.now();

    const uniqueTokens = Array.from(
      new Set((payload.tokens || []).map((t) => t?.trim()).filter(Boolean)),
    ).sort();

    if (uniqueTokens.length === 0) {
      return null;
    }

    const explicitKey = payload.data?.idempotencyKey
      ? String(payload.data.idempotencyKey)
      : null;
    const dedupKey = explicitKey
      ? `push-key-${crypto.createHash('sha256').update(`${uniqueTokens.join(',')}:${explicitKey}`).digest('hex').slice(0, 32)}`
      : this.computeDedupHash('push', {
          tokens: uniqueTokens,
          title: payload.title,
          body: payload.body,
          data: payload.data || {},
        });

    const resourceKey = `Job:${dedupKey}`;
    const existingLog = await this.prisma.auditLog.findFirst({
      where: {
        action: 'JOB_DISPATCHED',
        resource: resourceKey,
        ...(explicitKey
          ? {}
          : { createdAt: { gte: new Date(now - DEDUP_WINDOW_MS) } }),
      },
      orderBy: { createdAt: 'desc' },
    });

    const timeBucket = Math.floor(now / DEDUP_WINDOW_MS);
    const jobId = explicitKey ? dedupKey : `${dedupKey}-${timeBucket}`;

    if (existingLog) {
      this.logger.log(
        `Skipping duplicate SEND_PUSH_NOTIFICATION job recorded in database ("${payload.title}")`,
      );
      return {
        id: (existingLog.after as any)?.jobId || jobId,
        name: 'SEND_PUSH_NOTIFICATION',
        deduplicated: true,
      };
    }

    this.logger.log(
      `Enqueuing SEND_PUSH_NOTIFICATION job ("${payload.title}" to ${uniqueTokens.length} tokens, correlationId=${correlationId})`,
    );
    try {
      const job = await this.queue.add(
        'SEND_PUSH_NOTIFICATION',
        {
          ...payload,
          tokens: uniqueTokens,
          _correlationId: correlationId,
          _sentryTrace: sentryTrace,
          _idempotencyKey: jobId,
        },
        {
          jobId,
          removeOnComplete: true,
          removeOnFail: false,
        },
      );

      await this.prisma.auditLog.create({
        data: {
          action: 'JOB_DISPATCHED',
          resource: resourceKey,
          after: {
            jobId: job.id || jobId,
            name: 'SEND_PUSH_NOTIFICATION',
            title: payload.title,
            tokenCount: uniqueTokens.length,
            dispatchedAt: new Date(now).toISOString(),
          },
        },
      });

      return job;
    } catch (err: any) {
      this.logger.error(
        `Failed to enqueue SEND_PUSH_NOTIFICATION job: ${err.message}`,
      );
      throw err;
    }
  }
}

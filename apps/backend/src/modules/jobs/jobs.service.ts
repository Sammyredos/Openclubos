import * as crypto from 'crypto';
import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { Queue } from 'bullmq';
import { TraceContextService } from '../../common/services/trace-context.service';

const DEDUP_WINDOW_MS = 60_000; // 60-second deduplication window for identical notifications

@Injectable()
export class JobsService implements OnModuleInit {
  private readonly logger = new Logger(JobsService.name);
  private readonly recentDispatches = new Map<
    string,
    { timestamp: number; job: any }
  >();

  constructor(@InjectQueue('background-jobs') private readonly queue: Queue) {}

  private computeDedupHash(prefix: string, payload: unknown): string {
    const serialized = JSON.stringify(payload);
    const digest = crypto.createHash('sha256').update(serialized).digest('hex');
    return `${prefix}-${digest.slice(0, 32)}`;
  }

  private pruneExpiredDispatches(now: number) {
    if (this.recentDispatches.size < 500) return;
    for (const [key, entry] of this.recentDispatches.entries()) {
      if (now - entry.timestamp > DEDUP_WINDOW_MS) {
        this.recentDispatches.delete(key);
      }
    }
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
    this.pruneExpiredDispatches(now);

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

    const recent = this.recentDispatches.get(dedupKey);
    if (recent && now - recent.timestamp < DEDUP_WINDOW_MS) {
      this.logger.log(
        `Skipping duplicate SEND_EMAIL job within deduplication window (template=${template}, to=${to}, dedupKey=${dedupKey})`,
      );
      return recent.job;
    }

    const timeBucket = Math.floor(now / DEDUP_WINDOW_MS);
    const jobId = explicitKey ? dedupKey : `${dedupKey}-${timeBucket}`;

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
      this.recentDispatches.set(dedupKey, { timestamp: now, job });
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
    this.pruneExpiredDispatches(now);
    const timeBucket = Math.floor(now / DEDUP_WINDOW_MS);

    const seenInBatch = new Set<string>();
    const deduplicatedJobs: {
      dedupKey: string;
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

      const recent = this.recentDispatches.get(dedupKey);
      if (recent && now - recent.timestamp < DEDUP_WINDOW_MS) {
        this.logger.log(
          `Skipping duplicate bulk SEND_EMAIL job within deduplication window (template=${j.data.template}, to=${j.data.to})`,
        );
        continue;
      }

      seenInBatch.add(dedupKey);
      const jobId = explicitKey ? dedupKey : `${dedupKey}-${timeBucket}`;

      deduplicatedJobs.push({
        dedupKey,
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

    if (deduplicatedJobs.length === 0) {
      this.logger.log(
        `All ${jobs.length} bulk SEND_EMAIL job(s) were deduplicated as recent duplicates.`,
      );
      return [];
    }

    this.logger.log(
      `Enqueuing ${deduplicatedJobs.length} SEND_EMAIL jobs in bulk (correlationId=${correlationId})`,
    );
    try {
      const bullJobs = deduplicatedJobs.map((item) => item.bullJob);
      const result = await this.queue.addBulk(bullJobs);
      for (const item of deduplicatedJobs) {
        this.recentDispatches.set(item.dedupKey, {
          timestamp: now,
          job: item.bullJob,
        });
      }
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
    this.pruneExpiredDispatches(now);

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

    const recent = this.recentDispatches.get(dedupKey);
    if (recent && now - recent.timestamp < DEDUP_WINDOW_MS) {
      this.logger.log(
        `Skipping duplicate SEND_PUSH_NOTIFICATION job within deduplication window ("${payload.title}")`,
      );
      return recent.job;
    }

    const timeBucket = Math.floor(now / DEDUP_WINDOW_MS);
    const jobId = explicitKey ? dedupKey : `${dedupKey}-${timeBucket}`;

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
      this.recentDispatches.set(dedupKey, { timestamp: now, job });
      return job;
    } catch (err: any) {
      this.logger.error(
        `Failed to enqueue SEND_PUSH_NOTIFICATION job: ${err.message}`,
      );
      throw err;
    }
  }
}

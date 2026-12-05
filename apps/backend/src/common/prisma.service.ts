import * as path from 'path';
import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, UserRole } from '@prisma/client';
import { readReplicas } from '@prisma/extension-read-replicas';
import * as dotenv from 'dotenv';
import pg from 'pg';

// Load .env from root
const envPath = path.join(__dirname, '../../../../.env');
dotenv.config({ path: envPath });

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    if (!process.env.DATABASE_URL || process.env.DATABASE_URL === 'undefined') {
      throw new Error(
        'FATAL ERROR: DATABASE_URL environment variable is not defined.',
      );
    }
    const connectionString = process.env.DATABASE_URL;
    const maxPoolSize = Number(process.env.DB_POOL_MAX || 15);
    const statementTimeoutMs = Number(
      process.env.DB_STATEMENT_TIMEOUT_MS || 10000,
    );
    const pool = new pg.Pool({
      connectionString,
      max: maxPoolSize,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 8000,
      statement_timeout: statementTimeoutMs,
    });
    const adapter = new PrismaPg(pool);
    super({
      adapter,
      log:
        process.env.NODE_ENV !== 'production'
          ? [{ emit: 'event', level: 'query' }]
          : [],
    });

    // Only enable separate read replica extension in production with a distinct replica URL
    const hasDistinctReplica =
      process.env.NODE_ENV === 'production' &&
      process.env.DATABASE_URL_REPLICA &&
      process.env.DATABASE_URL_REPLICA !== connectionString;

    let baseExtension: any = this;
    if (hasDistinctReplica) {
      const replicaUrl = process.env.DATABASE_URL_REPLICA!;
      const replicaPool = new pg.Pool({
        connectionString: replicaUrl,
        max: maxPoolSize,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 8000,
        statement_timeout: statementTimeoutMs,
      });
      const replicaAdapter = new PrismaPg(replicaPool);
      const replicaClient = new PrismaClient({ adapter: replicaAdapter });
      baseExtension = this.$extends(
        readReplicas({ replicas: [replicaClient] }),
      );
    }

    // Build soft-delete query overrides for each model.
    // Respect explicit `deletedAt` filters (e.g., `{ not: null }` for Deleted/Restore views).
    const softDeleteOverride = {
      async findFirst({ args, query }: any) {
        if (args.where?.deletedAt === undefined) {
          args.where = { ...args.where, deletedAt: null };
        }
        return query(args);
      },
      async findMany({ args, query }: any) {
        if (args.where?.deletedAt === undefined) {
          args.where = { ...args.where, deletedAt: null };
        }
        return query(args);
      },
      async findUnique({ args, query }: any) {
        if (args.where?.deletedAt === undefined) {
          args.where = { ...args.where, deletedAt: null };
        }
        return query(args);
      },
    };

    const immutableAuditLogOverride = {
      async update() {
        throw new Error(
          'SECURITY VIOLATION: AuditLog is append-only and immutable. Updates are forbidden.',
        );
      },
      async updateMany() {
        throw new Error(
          'SECURITY VIOLATION: AuditLog is append-only and immutable. Updates are forbidden.',
        );
      },
      async delete() {
        throw new Error(
          'SECURITY VIOLATION: AuditLog is append-only and immutable. Deletions are forbidden.',
        );
      },
      async deleteMany() {
        throw new Error(
          'SECURITY VIOLATION: AuditLog is append-only and immutable. Deletions are forbidden.',
        );
      },
    };

    const extended = baseExtension.$extends({
      query: {
        user: softDeleteOverride,
        club: softDeleteOverride,
        tournament: softDeleteOverride,
        auditLog: immutableAuditLogOverride,
      },
    });

    return new Proxy(this, {
      get: (target, prop) => {
        if (prop in extended) {
          return extended[prop as keyof typeof extended];
        }
        return target[prop as keyof typeof target];
      },
    });
  }

  async onModuleInit() {
    try {
      await this.$connect();
      this.logger.log('Prisma connected');

      await this.user.updateMany({
        where: { role: UserRole.STAFF },
        data: { role: UserRole.PLAYER },
      });

      const markers = await this.user.findMany({
        where: { role: UserRole.MARKER },
        select: { id: true },
      });
      if (markers.length > 0) {
        const markerIds = markers.map((m) => m.id);
        await this.score.deleteMany({
          where: { userId: { in: markerIds } },
        });
        await this.registration.deleteMany({
          where: { userId: { in: markerIds } },
        });
        await this.user.deleteMany({
          where: { id: { in: markerIds } },
        });
        this.logger.log(`Deleted ${markers.length} MARKER users on startup.`);
      }
    } catch (error) {
      const trace =
        error instanceof Error
          ? error.stack
          : typeof error === 'string'
            ? error
            : JSON.stringify(error);
      this.logger.error(
        'Prisma failed to connect. Backend will start but DB-backed endpoints may fail.',
        trace,
      );
    }
  }

  /**
   * Executes a database transaction with transaction-local tenant context.
   * Uses SET LOCAL / set_config(..., is_local = true) to prevent tenant leaks across PgBouncer pooled connections.
   */
  async $tenantTransaction<T>(
    tenantId: string,
    fn: (tx: any) => Promise<T>,
  ): Promise<T> {
    return this.$transaction(async (tx: any) => {
      await tx.$executeRawUnsafe(
        `SELECT set_config('app.current_tenant', $1, true)`,
        tenantId,
      );
      return fn(tx);
    });
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}

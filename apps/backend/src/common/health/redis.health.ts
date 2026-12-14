import { Injectable, OnModuleDestroy } from '@nestjs/common';
import {
  HealthIndicator,
  HealthIndicatorResult,
  HealthCheckError,
} from '@nestjs/terminus';
import { createClient, type RedisClientType } from 'redis';

@Injectable()
export class RedisHealthIndicator extends HealthIndicator implements OnModuleDestroy {
  private client: RedisClientType | null = null;
  private connecting: Promise<RedisClientType> | null = null;

  private async getPersistentClient(): Promise<RedisClientType> {
    if (this.client?.isOpen && this.client?.isReady) {
      return this.client;
    }
    if (this.connecting) {
      return this.connecting;
    }
    const redisUrl =
      process.env.CACHE_REDIS_URL ||
      process.env.REDIS_URL ||
      'redis://127.0.0.1:6379';
    const nextClient = createClient({
      url: redisUrl,
      socket: { connectTimeout: 1500, reconnectStrategy: false },
    }) as RedisClientType;
    nextClient.on('error', () => {
      // Handled gracefully by isHealthy()
    });
    this.connecting = nextClient
      .connect()
      .then(() => {
        this.client = nextClient;
        this.connecting = null;
        return nextClient;
      })
      .catch((err) => {
        this.connecting = null;
        this.client = null;
        throw err;
      });
    return this.connecting;
  }

  async isHealthy(key: string): Promise<HealthIndicatorResult> {
    try {
      const client = await this.getPersistentClient();
      await client.ping();
      return this.getStatus(key, true);
    } catch (error) {
      if (this.client) {
        try {
          await this.client.disconnect();
        } catch {
          // ignore
        }
        this.client = null;
      }
      throw new HealthCheckError(
        'Redis cache health check failed',
        this.getStatus(key, false, { message: (error as Error).message }),
      );
    }
  }

  async onModuleDestroy() {
    if (this.client?.isOpen) {
      try {
        await this.client.disconnect();
      } catch {
        // ignore
      }
    }
  }
}

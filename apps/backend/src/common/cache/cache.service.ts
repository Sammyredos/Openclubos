import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Injectable, Inject } from '@nestjs/common';
import type { Cache } from 'cache-manager';

@Injectable()
export class CacheService {
  constructor(@Inject(CACHE_MANAGER) private cacheManager: Cache) {}

  async get<T>(key: string): Promise<T | null> {
    try {
      const val = await this.cacheManager.get<T>(key);
      return val !== undefined ? val : null;
    } catch (err) {
      console.error(`[CacheService.get] Error reading key "${key}":`, err);
      return null;
    }
  }

  async set<T>(key: string, value: T, ttl?: number): Promise<void> {
    try {
      // Convert TTL from seconds to milliseconds for cache-manager v5 / ioredis-yet
      const ttlMs = ttl ? ttl * 1000 : undefined;
      await this.cacheManager.set(key, value, ttlMs);
    } catch (err) {
      console.error(`[CacheService.set] Error setting key "${key}":`, err);
    }
  }

  async del(key: string): Promise<void> {
    try {
      await this.cacheManager.del(key);
    } catch (err) {
      console.error(`[CacheService.del] Error deleting key "${key}":`, err);
    }
  }

  async reset(): Promise<void> {
    try {
      await this.cacheManager.clear();
    } catch (err) {
      console.error('[CacheService.reset] Error resetting cache:', err);
    }
  }

  async invalidatePattern(pattern: string): Promise<void> {
    try {
      const keyv = this.cacheManager.stores?.[0];
      if (!keyv) return;
      const store = (keyv as any).store || (keyv as any).opts?.store || keyv;
      const client =
        store.client ||
        store.redis ||
        (store.opts && (store.opts.client || store.opts.redis)) ||
        store;

      const keys: string[] = [];

      // Prefer non-blocking cursor-based SCAN over O(N) blocking KEYS
      if (client && typeof client.scanIterator === 'function') {
        for await (const key of client.scanIterator({
          MATCH: pattern,
          COUNT: 100,
        })) {
          if (typeof key === 'string') keys.push(key);
          else if (Array.isArray(key)) keys.push(...key);
        }
      } else if (client && typeof client.scan === 'function') {
        let cursor = '0';
        let guard = 0;
        do {
          const reply = await client.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
          if (Array.isArray(reply)) {
            cursor = String(reply[0] ?? '0');
            if (Array.isArray(reply[1])) keys.push(...reply[1]);
          } else if (reply && typeof reply === 'object') {
            cursor = String(reply.cursor ?? '0');
            if (Array.isArray(reply.keys)) keys.push(...reply.keys);
          } else {
            break;
          }
          guard += 1;
        } while (cursor !== '0' && guard < 500);
      } else if (typeof store.keys === 'function') {
        // In-memory store fallback (not Redis)
        const found = await store.keys(pattern);
        if (Array.isArray(found)) keys.push(...found);
      }

      // Delete in bounded chunks so we never flood the event loop or Redis pipeline
      const CHUNK_SIZE = 50;
      for (let i = 0; i < keys.length; i += CHUNK_SIZE) {
        const batch = keys.slice(i, i + CHUNK_SIZE);
        await Promise.all(batch.map((key) => this.cacheManager.del(key)));
      }
    } catch (err) {
      console.error(
        `[CacheService.invalidatePattern] Error invalidating pattern "${pattern}":`,
        err,
      );
    }
  }
}

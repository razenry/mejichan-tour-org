/**
 * Sliding-window rate limiter for login brute-force protection & sensitive endpoints.
 * Uses Redis when `REDIS_URL` is configured, falling back seamlessly to an in-memory map
 * so single-node or test environments always enforce limits without external setup.
 */

import type Redis from "ioredis";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

interface BucketEntry {
  hits: number[];
}

const globalForRateLimit = globalThis as unknown as {
  __umaRateLimitStore?: Map<string, BucketEntry>;
  __umaRateLimitRedis?: Redis | null;
  __umaRateLimitRedisInit?: boolean;
};

function getMemoryStore(): Map<string, BucketEntry> {
  if (!globalForRateLimit.__umaRateLimitStore) {
    globalForRateLimit.__umaRateLimitStore = new Map();
  }
  return globalForRateLimit.__umaRateLimitStore;
}

async function getRedisClient(): Promise<Redis | null> {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  if (globalForRateLimit.__umaRateLimitRedisInit) {
    return globalForRateLimit.__umaRateLimitRedis ?? null;
  }
  globalForRateLimit.__umaRateLimitRedisInit = true;
  try {
    const { default: IORedis } = await import("ioredis");
    const client = new IORedis(url, {
      maxRetriesPerRequest: 1,
      connectTimeout: 1500,
      lazyConnect: true,
      enableOfflineQueue: false,
    });
    client.on("error", () => {
      // swallow noisy reconnect logs; falls back to memory automatically
    });
    await client.connect();
    globalForRateLimit.__umaRateLimitRedis = client;
    return client;
  } catch {
    globalForRateLimit.__umaRateLimitRedis = null;
    return null;
  }
}

export async function checkRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const now = Date.now();
  const redis = await getRedisClient();

  if (redis && redis.status === "ready") {
    try {
      const rKey = `rl:${key}`;
      const count = await redis.incr(rKey);
      if (count === 1) {
        await redis.pexpire(rKey, windowMs);
      }
      const pttl = Math.max(0, await redis.pttl(rKey));
      if (count > maxAttempts) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSec: Math.max(1, Math.ceil(pttl / 1000)),
        };
      }
      return {
        allowed: true,
        remaining: Math.max(0, maxAttempts - count),
        retryAfterSec: 0,
      };
    } catch {
      // fall through to memory bucket
    }
  }

  const store = getMemoryStore();
  // Periodic pruning to avoid unbounded memory growth
  if (store.size > 5000) {
    for (const [k, b] of store.entries()) {
      if (b.hits.length === 0 || now - b.hits[b.hits.length - 1] > 3600_000) {
        store.delete(k);
      }
    }
  }

  const bucket = store.get(key) ?? { hits: [] };
  const cutoff = now - windowMs;
  bucket.hits = bucket.hits.filter((ts) => ts > cutoff);

  if (bucket.hits.length >= maxAttempts) {
    const oldest = bucket.hits[0];
    const retryMs = Math.max(1000, oldest + windowMs - now);
    store.set(key, bucket);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.ceil(retryMs / 1000),
    };
  }

  bucket.hits.push(now);
  store.set(key, bucket);
  return {
    allowed: true,
    remaining: Math.max(0, maxAttempts - bucket.hits.length),
    retryAfterSec: 0,
  };
}

export async function resetRateLimit(key: string): Promise<void> {
  getMemoryStore().delete(key);
  const redis = await getRedisClient();
  if (redis && redis.status === "ready") {
    try {
      await redis.del(`rl:${key}`);
    } catch {
      // ignore
    }
  }
}

export function getClientIp(headers: Headers): string {
  const xff = headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}

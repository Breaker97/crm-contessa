import { getRedisConnection } from "@/lib/queue/redis";

const MAX_ATTEMPTS = 5;
const WINDOW_SECONDS = 15 * 60; // 15 minutes
const REDIS_OP_TIMEOUT_MS = 350;

interface MemoryEntry {
  count: number;
  expiresAt: number;
}

const memoryStore = new Map<string, MemoryEntry>();

function getKey(identifier: string): string {
  return `contessa:login_rl:${identifier.toLowerCase()}`;
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Redis timeout")), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

export interface RateLimitStatus {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export async function checkLoginRateLimit(
  identifier: string
): Promise<RateLimitStatus> {
  const key = getKey(identifier);

  try {
    const redis = getRedisConnection();
    const raw = await withTimeout(redis.get(key), REDIS_OP_TIMEOUT_MS);
    const count = raw ? Number(raw) : 0;
    if (count >= MAX_ATTEMPTS) {
      const ttl = await withTimeout(redis.ttl(key), REDIS_OP_TIMEOUT_MS);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: ttl > 0 ? ttl : WINDOW_SECONDS,
      };
    }
    return {
      allowed: true,
      remaining: Math.max(0, MAX_ATTEMPTS - count),
      retryAfterSeconds: 0,
    };
  } catch {
    const now = Date.now();
    const entry = memoryStore.get(key);
    if (!entry || entry.expiresAt <= now) {
      return { allowed: true, remaining: MAX_ATTEMPTS, retryAfterSeconds: 0 };
    }
    if (entry.count >= MAX_ATTEMPTS) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil((entry.expiresAt - now) / 1000),
      };
    }
    return {
      allowed: true,
      remaining: Math.max(0, MAX_ATTEMPTS - entry.count),
      retryAfterSeconds: 0,
    };
  }
}

export async function recordFailedLogin(identifier: string): Promise<void> {
  const key = getKey(identifier);

  try {
    const redis = getRedisConnection();
    const count = await withTimeout(redis.incr(key), REDIS_OP_TIMEOUT_MS);
    if (count === 1) {
      await withTimeout(redis.expire(key, WINDOW_SECONDS), REDIS_OP_TIMEOUT_MS);
    }
  } catch {
    const now = Date.now();
    const entry = memoryStore.get(key);
    if (!entry || entry.expiresAt <= now) {
      memoryStore.set(key, {
        count: 1,
        expiresAt: now + WINDOW_SECONDS * 1000,
      });
    } else {
      entry.count += 1;
    }
  }
}

export async function clearLoginRateLimit(identifier: string): Promise<void> {
  const key = getKey(identifier);
  try {
    const redis = getRedisConnection();
    await withTimeout(redis.del(key), REDIS_OP_TIMEOUT_MS);
  } catch {
    memoryStore.delete(key);
  }
}

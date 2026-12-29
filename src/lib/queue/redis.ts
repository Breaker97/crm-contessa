import Redis from "ioredis";
import { getEnv } from "@/lib/env";

const globalForRedis = globalThis as unknown as {
  redisConnection: Redis | undefined;
  redisWarned: boolean | undefined;
};

/**
 * Shared Redis connection configured for BullMQ compatibility.
 * BullMQ requires `maxRetriesPerRequest: null`.
 */
export function getRedisConnection(): Redis {
  if (globalForRedis.redisConnection) {
    return globalForRedis.redisConnection;
  }

  const env = getEnv();
  const isLocalDefault =
    env.REDIS_URL === "redis://localhost:6379" ||
    env.REDIS_URL === "redis://127.0.0.1:6379";

  const client = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    lazyConnect: true,
    enableReadyCheck: false,
    enableOfflineQueue: false,
    connectTimeout: 1000,
    retryStrategy: (times) => {
      if (isLocalDefault && times >= 1) return null;
      if (times > 3) return null;
      return Math.min(times * 3000, 10000);
    },
  });

  client.on("error", (err) => {
    if (process.env.NODE_ENV !== "test" && !globalForRedis.redisWarned) {
      globalForRedis.redisWarned = true;
      console.warn(
        "[Redis] Not connected (rate-limit using in-memory fallback):",
        err.message || "Connection refused"
      );
    }
  });

  client.on("ready", () => {
    globalForRedis.redisWarned = false;
  });

  if (process.env.NODE_ENV !== "production") {
    globalForRedis.redisConnection = client;
  }

  return client;
}

/**
 * Fast, non-retrying Redis health check for /api/health and /settings.
 */
export async function pingRedis(): Promise<boolean> {
  const env = getEnv();
  const probe = new Redis(env.REDIS_URL, {
    lazyConnect: true,
    enableReadyCheck: false,
    connectTimeout: 500,
    maxRetriesPerRequest: 0,
    retryStrategy: () => null,
  });

  probe.on("error", () => {
    // Suppress unhandled error event during health probe
  });

  try {
    await probe.connect();
    const res = await probe.ping();
    return res === "PONG";
  } catch {
    return false;
  } finally {
    probe.disconnect();
  }
}

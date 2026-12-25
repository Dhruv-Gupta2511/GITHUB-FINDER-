import { Redis } from '@upstash/redis';
import {
  UPSTASH_REDIS_REST_URL,
  UPSTASH_REDIS_REST_TOKEN,
  CACHE_TTL_SECONDS,
} from '../config.js';

let redis = null;
const redisConfigured = Boolean(UPSTASH_REDIS_REST_URL && UPSTASH_REDIS_REST_TOKEN);

export function initRedis() {
  if (!redisConfigured) {
    console.log(
      '[redis] Not configured (set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN to enable caching).'
    );
    return;
  }

  try {
    redis = new Redis({
      url: UPSTASH_REDIS_REST_URL,
      token: UPSTASH_REDIS_REST_TOKEN,
    });
    console.log('[redis] Upstash Redis client initialized.');
  } catch (err) {
    console.warn('[redis] Failed to initialize client; continuing without cache:', err.message);
    redis = null;
  }
}

export async function getCachedProfile(username) {
  if (!redis) return null;
  try {
    const data = await redis.get(`github:profile:${username.toLowerCase()}`);
    return data && data.profile ? data : null;
  } catch (err) {
    console.warn('[redis] Cache read failed; fetching from GitHub API:', err.message);
    return null;
  }
}

export async function setCachedProfile(username, payload) {
  if (!redis) return;
  try {
    await redis.set(`github:profile:${username.toLowerCase()}`, payload, {
      ex: CACHE_TTL_SECONDS,
    });
  } catch (err) {
    console.warn('[redis] Cache write failed:', err.message);
  }
}

export function getRedisStatus() {
  return {
    configured: redisConfigured,
    active: Boolean(redis),
  };
}

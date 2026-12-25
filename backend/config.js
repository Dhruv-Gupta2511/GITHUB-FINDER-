// Centralized backend configuration read from environment variables

export const PORT = Number.parseInt(process.env.PORT || '5000', 10);
export const GITHUB_TOKEN = process.env.GITHUB_TOKEN?.trim() || '';
export const MONGODB_URI = process.env.MONGODB_URI?.trim() || '';
export const MONGODB_DB = process.env.MONGODB_DB?.trim() || 'github_finder';
export const UPSTASH_REDIS_REST_URL = process.env.UPSTASH_REDIS_REST_URL?.trim() || '';
export const UPSTASH_REDIS_REST_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN?.trim() || '';
export const CACHE_TTL_SECONDS = Math.max(
  60,
  Number.parseInt(process.env.CACHE_TTL_SECONDS || '600', 10) || 600
);

// Allowed CORS origins (strip trailing slashes to prevent mismatch)
export const CONFIGURED_ORIGINS = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

export const DEFAULT_DEV_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

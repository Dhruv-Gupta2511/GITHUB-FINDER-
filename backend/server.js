import express from 'express';
import cors from 'cors';
import { MongoClient } from 'mongodb';
import { Redis } from '@upstash/redis';

const app = express();
app.set('trust proxy', 1);

// Configuration from environment variables (never hardcoded credentials)
const PORT = Number.parseInt(process.env.PORT || '5000', 10);
const GITHUB_TOKEN = process.env.GITHUB_TOKEN?.trim() || '';
const MONGODB_URI = process.env.MONGODB_URI?.trim() || '';
const MONGODB_DB = process.env.MONGODB_DB?.trim() || 'github_finder';
const UPSTASH_REDIS_REST_URL = process.env.UPSTASH_REDIS_REST_URL?.trim() || '';
const UPSTASH_REDIS_REST_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN?.trim() || '';
const CACHE_TTL_SECONDS = Math.max(
  60,
  Number.parseInt(process.env.CACHE_TTL_SECONDS || '600', 10) || 600
);

// Allowed CORS origins (strip trailing slashes to prevent mismatch)
const configuredOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const defaultDevOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser requests (curl, server-to-server)
      if (!origin) return callback(null, true);
      const normalizedOrigin = origin.replace(/\/+$/, '');
      if (configuredOrigins.length > 0) {
        if (configuredOrigins.includes('*') || configuredOrigins.includes(normalizedOrigin)) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS'));
      }
      if (defaultDevOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    methods: ['GET', 'DELETE', 'OPTIONS'],
  })
);

app.use(express.json());

// GitHub username rules: 1-39 chars, alphanumeric or single internal hyphens
const GITHUB_USERNAME_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;

// Optional Upstash Redis client
let redis = null;
const redisConfigured = Boolean(UPSTASH_REDIS_REST_URL && UPSTASH_REDIS_REST_TOKEN);

if (redisConfigured) {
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

// Optional MongoDB client
let mongoClient = null;
let historyCollection = null;
let mongoConnected = false;

async function connectMongo() {
  if (!MONGODB_URI) return;
  try {
    mongoClient = new MongoClient(MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    await mongoClient.connect();
    const db = mongoClient.db(MONGODB_DB);
    historyCollection = db.collection('search_history');
    await historyCollection.createIndex({ searchedAt: -1 });
    await historyCollection.createIndex({ username: 1 }, { unique: true });
    mongoConnected = true;
    console.log(`[mongodb] Connected to database "${MONGODB_DB}".`);
  } catch (err) {
    mongoConnected = false;
    historyCollection = null;
    console.warn('[mongodb] Unavailable; continuing without search history:', err.message);
  }
}

// Build GitHub REST API headers
function getGitHubHeaders() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'github-finder-app',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${GITHUB_TOKEN}`;
  }
  return headers;
}

// Extract rate limit info from GitHub response headers
function parseRateLimit(headers) {
  const limit = Number.parseInt(headers.get('x-ratelimit-limit') || '', 10);
  const remaining = Number.parseInt(headers.get('x-ratelimit-remaining') || '', 10);
  const reset = Number.parseInt(headers.get('x-ratelimit-reset') || '', 10);

  return {
    limit: Number.isNaN(limit) ? null : limit,
    remaining: Number.isNaN(remaining) ? null : remaining,
    reset: Number.isNaN(reset) ? null : new Date(reset * 1000).toISOString(),
  };
}

// Save a searched username in MongoDB (no extra personal info stored)
async function recordSearchHistory(username) {
  if (!mongoConnected || !historyCollection) return;
  try {
    await historyCollection.updateOne(
      { username: username.toLowerCase() },
      {
        $set: {
          username: username.toLowerCase(),
          searchedAt: new Date(),
        },
      },
      { upsert: true }
    );
  } catch (err) {
    console.warn('[mongodb] Failed to save search history:', err.message);
  }
}

// Normalize GitHub profile response
function formatProfile(data) {
  return {
    id: data.id,
    login: data.login,
    name: data.name || null,
    avatar_url: data.avatar_url || null,
    html_url: data.html_url,
    bio: data.bio || null,
    company: data.company || null,
    location: data.location || null,
    blog: data.blog || null,
    followers: typeof data.followers === 'number' ? data.followers : 0,
    following: typeof data.following === 'number' ? data.following : 0,
    public_repos: typeof data.public_repos === 'number' ? data.public_repos : 0,
    created_at: data.created_at || null,
  };
}

// Normalize GitHub repository response
function formatRepo(repo) {
  return {
    id: repo.id,
    name: repo.name,
    full_name: repo.full_name,
    html_url: repo.html_url,
    description: repo.description || null,
    language: repo.language || null,
    stargazers_count: typeof repo.stargazers_count === 'number' ? repo.stargazers_count : 0,
    forks_count: typeof repo.forks_count === 'number' ? repo.forks_count : 0,
    updated_at: repo.updated_at || repo.pushed_at || null,
    fork: Boolean(repo.fork),
    archived: Boolean(repo.archived),
  };
}

// Root status endpoint (friendly response when visiting the backend URL directly)
app.get('/', (req, res) => {
  res.json({
    service: 'GitHub Finder API',
    status: 'ok',
    health: '/api/health',
  });
});

// GET /api/health
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    services: {
      mongodb: {
        configured: Boolean(MONGODB_URI),
        connected: mongoConnected,
      },
      redis: {
        configured: redisConfigured,
        active: Boolean(redis),
      },
      githubToken: {
        configured: Boolean(GITHUB_TOKEN),
      },
    },
  });
});

// GET /api/github/:username
app.get('/api/github/:username', async (req, res) => {
  const rawUsername = String(req.params.username || '').trim().replace(/^@/, '');

  if (!rawUsername || !GITHUB_USERNAME_REGEX.test(rawUsername)) {
    return res.status(400).json({
      error:
        'Please enter a valid GitHub username (1-39 characters, letters, numbers, or single hyphens).',
    });
  }

  const normalized = rawUsername.toLowerCase();
  const cacheKey = `github:profile:${normalized}`;

  // Attempt cache read when Upstash Redis is configured
  if (redis) {
    try {
      const cachedData = await redis.get(cacheKey);
      if (cachedData && cachedData.profile) {
        recordSearchHistory(cachedData.profile.login || normalized);
        return res.json({
          ...cachedData,
          cached: true,
        });
      }
    } catch (err) {
      console.warn('[redis] Cache read failed; fetching from GitHub API:', err.message);
    }
  }

  try {
    const encoded = encodeURIComponent(rawUsername);
    const headers = getGitHubHeaders();

    const [profileRes, reposRes] = await Promise.all([
      fetch(`https://api.github.com/users/${encoded}`, {
        headers,
        signal: AbortSignal.timeout(12000),
      }),
      fetch(
        `https://api.github.com/users/${encoded}/repos?per_page=100&sort=updated&direction=desc&type=owner`,
        {
          headers,
          signal: AbortSignal.timeout(12000),
        }
      ),
    ]);

    const rateLimit = parseRateLimit(profileRes.headers);

    if (profileRes.status === 404) {
      return res.status(404).json({
        error: `GitHub user "${rawUsername}" was not found.`,
      });
    }

    if (
      profileRes.status === 429 ||
      reposRes.status === 429 ||
      ((profileRes.status === 403 || reposRes.status === 403) && rateLimit.remaining === 0)
    ) {
      return res.status(429).json({
        error:
          'GitHub API rate limit reached. Please try again after the reset window or configure a GITHUB_TOKEN on the server.',
        rateLimit,
      });
    }

    if (!profileRes.ok) {
      const errBody = await profileRes.json().catch(() => ({}));
      return res.status(profileRes.status).json({
        error: errBody.message || 'Unable to fetch GitHub profile right now.',
        rateLimit,
      });
    }

    const profileJson = await profileRes.json();
    let reposJson = [];
    let reposTruncated = false;

    if (reposRes.ok) {
      const parsedRepos = await reposRes.json();
      if (Array.isArray(parsedRepos)) {
        reposJson = parsedRepos.slice(0, 100);
      }
      const linkHeader = reposRes.headers.get('link') || '';
      reposTruncated = linkHeader.includes('rel="next"') || profileJson.public_repos > 100;
    }

    const payload = {
      profile: formatProfile(profileJson),
      repos: reposJson.map(formatRepo),
      reposTruncated,
      rateLimit,
      fetchedAt: new Date().toISOString(),
      cached: false,
    };

    // Persist cache in Upstash Redis (non-blocking failure fallback)
    if (redis) {
      try {
        await redis.set(cacheKey, payload, { ex: CACHE_TTL_SECONDS });
      } catch (err) {
        console.warn('[redis] Cache write failed:', err.message);
      }
    }

    // Persist search in MongoDB if connected
    await recordSearchHistory(payload.profile.login || normalized);

    return res.json(payload);
  } catch (err) {
    if (err.name === 'TimeoutError' || err.name === 'AbortError') {
      return res.status(504).json({
        error: 'The request to GitHub timed out. Please try again.',
      });
    }
    console.error('[github] Request failed:', err.message);
    return res.status(502).json({
      error: 'Could not reach the GitHub API. Please check your connection and try again.',
    });
  }
});

// GET /api/history
app.get('/api/history', async (req, res) => {
  if (!mongoConnected || !historyCollection) {
    return res.json({
      available: false,
      items: [],
    });
  }

  try {
    const items = await historyCollection
      .find({}, { projection: { _id: 0, username: 1, searchedAt: 1 } })
      .sort({ searchedAt: -1 })
      .limit(20)
      .toArray();

    return res.json({
      available: true,
      items,
    });
  } catch (err) {
    console.warn('[mongodb] Failed to read search history:', err.message);
    return res.status(500).json({
      available: false,
      items: [],
      error: 'Unable to load search history.',
    });
  }
});

// DELETE /api/history
app.delete('/api/history', async (req, res) => {
  if (!mongoConnected || !historyCollection) {
    return res.json({
      available: false,
      deletedCount: 0,
      message: 'Search history database is not configured.',
    });
  }

  try {
    const result = await historyCollection.deleteMany({});
    return res.json({
      available: true,
      deletedCount: result.deletedCount || 0,
      message: 'Search history cleared.',
    });
  } catch (err) {
    console.warn('[mongodb] Failed to clear search history:', err.message);
    return res.status(500).json({
      available: false,
      error: 'Unable to clear search history.',
    });
  }
});

// Unknown API route handler
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

// Error handler (including CORS rejections)
app.use((err, req, res, next) => {
  if (err && err.message === 'Origin not allowed by CORS') {
    return res.status(403).json({ error: 'Origin not allowed by CORS policy.' });
  }
  console.error('[server] Unhandled error:', err?.message || err);
  return res.status(500).json({ error: 'Internal server error.' });
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`[server] GitHub Finder API listening on http://0.0.0.0:${PORT}`);
  if (!MONGODB_URI) {
    console.log('[mongodb] Not configured (set MONGODB_URI to enable search history).');
  } else {
    connectMongo();
  }
  if (!redisConfigured) {
    console.log(
      '[redis] Not configured (set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN to enable caching).'
    );
  }
});

// Graceful shutdown
async function shutdown() {
  server.close(async () => {
    if (mongoClient) {
      await mongoClient.close().catch(() => {});
    }
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

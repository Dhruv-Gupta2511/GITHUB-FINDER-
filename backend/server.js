import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PORT,
  GITHUB_TOKEN,
  CONFIGURED_ORIGINS,
  DEFAULT_DEV_ORIGINS,
} from './config.js';
import { connectMongo, getMongoStatus, closeMongo } from './services/mongo.js';
import { initRedis, getRedisStatus } from './services/redis.js';
import githubRoutes from './routes/github.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONTEND_DIST = path.resolve(__dirname, '../frontend/dist');
const HAS_FRONTEND_BUILD = fs.existsSync(path.join(FRONTEND_DIST, 'index.html'));

const app = express();
app.set('trust proxy', 1);

// Allow same-origin requests automatically (critical for DELETE /api/history on Render),
// plus any configured CORS_ORIGIN entries and localhost dev origins.
app.use(
  cors((req, callback) => {
    const rawOrigin = req.headers.origin;
    if (!rawOrigin) {
      return callback(null, { origin: true, methods: ['GET', 'DELETE', 'OPTIONS'] });
    }

    const normalizedOrigin = rawOrigin.replace(/\/+$/, '');
    const host = req.get('host');
    const sameOrigin = host && normalizedOrigin === `${req.protocol}://${host}`;

    if (sameOrigin || DEFAULT_DEV_ORIGINS.includes(normalizedOrigin)) {
      return callback(null, { origin: true, methods: ['GET', 'DELETE', 'OPTIONS'] });
    }

    if (
      CONFIGURED_ORIGINS.length > 0 &&
      (CONFIGURED_ORIGINS.includes('*') || CONFIGURED_ORIGINS.includes(normalizedOrigin))
    ) {
      return callback(null, { origin: true, methods: ['GET', 'DELETE', 'OPTIONS'] });
    }

    return callback(new Error('Origin not allowed by CORS'));
  })
);

app.use(express.json());

// GET /api/health
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    frontendBuilt: HAS_FRONTEND_BUILD,
    services: {
      mongodb: getMongoStatus(),
      redis: getRedisStatus(),
      githubToken: {
        configured: Boolean(GITHUB_TOKEN),
      },
    },
  });
});

// Mount feature API routes
app.use('/api', githubRoutes);

// Unknown API route handler (must stay before SPA fallback)
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

// Serve built React frontend as part of the single dynamic Web Service
if (HAS_FRONTEND_BUILD) {
  app.use(express.static(FRONTEND_DIST));

  // SPA fallback for all non-API GET routes
  app.get('*', (req, res) => {
    res.sendFile(path.join(FRONTEND_DIST, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.json({
      service: 'GitHub Finder API',
      status: 'ok',
      health: '/api/health',
    });
  });
}

// Global error handler (including CORS rejections)
app.use((err, req, res, next) => {
  if (err && err.message === 'Origin not allowed by CORS') {
    return res.status(403).json({ error: 'Origin not allowed by CORS policy.' });
  }
  console.error('[server] Unhandled error:', err?.message || err);
  return res.status(500).json({ error: 'Internal server error.' });
});

// Initialize optional services and start server
initRedis();

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`[server] GitHub Finder running on http://0.0.0.0:${PORT}`);
  if (HAS_FRONTEND_BUILD) {
    console.log(`[server] Serving frontend build from ${FRONTEND_DIST}`);
  }
  connectMongo();
});

// Graceful shutdown
function shutdown() {
  server.close(async () => {
    await closeMongo();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

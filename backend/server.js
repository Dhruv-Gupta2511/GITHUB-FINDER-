import express from 'express';
import cors from 'cors';
import {
  PORT,
  GITHUB_TOKEN,
  CONFIGURED_ORIGINS,
  DEFAULT_DEV_ORIGINS,
} from './config.js';
import { connectMongo, getMongoStatus, closeMongo } from './services/mongo.js';
import { initRedis, getRedisStatus } from './services/redis.js';
import githubRoutes from './routes/github.js';

const app = express();
app.set('trust proxy', 1);

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser requests (curl, server-to-server)
      if (!origin) return callback(null, true);
      const normalizedOrigin = origin.replace(/\/+$/, '');
      if (CONFIGURED_ORIGINS.length > 0) {
        if (
          CONFIGURED_ORIGINS.includes('*') ||
          CONFIGURED_ORIGINS.includes(normalizedOrigin)
        ) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS'));
      }
      if (DEFAULT_DEV_ORIGINS.includes(normalizedOrigin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    methods: ['GET', 'DELETE', 'OPTIONS'],
  })
);

app.use(express.json());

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
      mongodb: getMongoStatus(),
      redis: getRedisStatus(),
      githubToken: {
        configured: Boolean(GITHUB_TOKEN),
      },
    },
  });
});

// Mount feature routes
app.use('/api', githubRoutes);

// Unknown API route handler
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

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
  console.log(`[server] GitHub Finder API listening on http://0.0.0.0:${PORT}`);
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

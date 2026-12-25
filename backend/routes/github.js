import { Router } from 'express';
import { isValidUsername, fetchGitHubUserAndRepos } from '../services/github.js';
import { getCachedProfile, setCachedProfile } from '../services/redis.js';
import {
  recordSearchHistory,
  getSearchHistory,
  clearSearchHistory,
} from '../services/mongo.js';

const router = Router();

// GET /api/github/:username
router.get('/github/:username', async (req, res) => {
  const rawUsername = String(req.params.username || '').trim().replace(/^@/, '');

  if (!isValidUsername(rawUsername)) {
    return res.status(400).json({
      error:
        'Please enter a valid GitHub username (1-39 characters, letters, numbers, or single hyphens).',
    });
  }

  const normalized = rawUsername.toLowerCase();

  // Check optional Upstash Redis cache first
  const cachedData = await getCachedProfile(normalized);
  if (cachedData) {
    recordSearchHistory(cachedData.profile.login || normalized);
    return res.json({ ...cachedData, cached: true });
  }

  try {
    const result = await fetchGitHubUserAndRepos(rawUsername);

    if (result.status !== 200) {
      return res.status(result.status).json(result.body);
    }

    await setCachedProfile(normalized, result.body);
    await recordSearchHistory(result.body.profile.login || normalized);

    return res.json(result.body);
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
router.get('/history', async (req, res) => {
  try {
    const history = await getSearchHistory(20);
    return res.json(history);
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
router.delete('/history', async (req, res) => {
  try {
    const result = await clearSearchHistory();
    return res.json(result);
  } catch (err) {
    console.warn('[mongodb] Failed to clear search history:', err.message);
    return res.status(500).json({
      available: false,
      error: 'Unable to clear search history.',
    });
  }
});

export default router;

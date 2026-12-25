import { GITHUB_TOKEN } from '../config.js';

// GitHub username rules: 1-39 chars, alphanumeric or single internal hyphens
export const GITHUB_USERNAME_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;

export function isValidUsername(username) {
  return Boolean(username && GITHUB_USERNAME_REGEX.test(username));
}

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

export async function fetchGitHubUserAndRepos(rawUsername) {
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
    return {
      status: 404,
      body: { error: `GitHub user "${rawUsername}" was not found.` },
    };
  }

  if (
    profileRes.status === 429 ||
    reposRes.status === 429 ||
    ((profileRes.status === 403 || reposRes.status === 403) && rateLimit.remaining === 0)
  ) {
    return {
      status: 429,
      body: {
        error:
          'GitHub API rate limit reached. Please try again after the reset window or configure a GITHUB_TOKEN on the server.',
        rateLimit,
      },
    };
  }

  if (!profileRes.ok) {
    const errBody = await profileRes.json().catch(() => ({}));
    return {
      status: profileRes.status,
      body: {
        error: errBody.message || 'Unable to fetch GitHub profile right now.',
        rateLimit,
      },
    };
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

  return {
    status: 200,
    body: {
      profile: formatProfile(profileJson),
      repos: reposJson.map(formatRepo),
      reposTruncated,
      rateLimit,
      fetchedAt: new Date().toISOString(),
      cached: false,
    },
  };
}

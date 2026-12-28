import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  Search,
  X,
  Loader2,
  AlertCircle,
  BookOpen,
  ArrowUpDown,
  Clock,
} from 'lucide-react';
import { API_BASE, STORAGE_KEY, DEFAULT_PREFS, USERNAME_REGEX } from './config.js';
import { loadPreferences } from './utils/format.js';
import { useMotionPreference } from './hooks/useMotionPreference.js';
import CursorGlow from './components/CursorGlow.jsx';
import Navbar from './components/Navbar.jsx';
import ProfileCard from './components/ProfileCard.jsx';
import RepoCard from './components/RepoCard.jsx';
import SettingsDrawer from './components/SettingsDrawer.jsx';

const TRY_USERS = ['torvalds', 'gaearon', 'sindresorhus', 'Dhruv-Gupta2511'];
const RECENT_STORAGE_KEY = 'gh_finder_recent_searches';
const MAX_RECENT_SEARCHES = 5;
const SCOPES = [
  { id: 'all', label: 'All' },
  { id: 'users', label: 'Users' },
  { id: 'orgs', label: 'Orgs' },
];

// Deterministic muted contribution-heatmap strip data (52 cols x 7 rows)
const HEATMAP_COLS = 52;
const HEATMAP_ROWS = 7;
const HEATMAP_CELLS = Array.from({ length: HEATMAP_COLS * HEATMAP_ROWS }, (_, i) => {
  const col = Math.floor(i / HEATMAP_ROWS);
  const row = i % HEATMAP_ROWS;
  const seed = Math.sin(col * 12.9898 + row * 78.233) * 43758.5453;
  const frac = seed - Math.floor(seed);
  const level = frac > 0.84 ? 3 : frac > 0.62 ? 2 : frac > 0.36 ? 1 : 0;
  return { col, row, level };
});

function loadRecentSearches() {
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set();
    const cleaned = [];
    for (const item of parsed) {
      const name = String(item || '').trim().replace(/^@/, '');
      if (!name) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      cleaned.push(name);
      if (cleaned.length >= MAX_RECENT_SEARCHES) break;
    }
    return cleaned;
  } catch {
    return [];
  }
}

function saveRecentSearches(items) {
  try {
    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export default function App() {
  const [prefs, setPrefs] = useState(loadPreferences);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [query, setQuery] = useState('');
  const [scope, setScope] = useState('all');
  const [recentSearches, setRecentSearches] = useState(loadRecentSearches);
  const [validationError, setValidationError] = useState('');
  const [apiError, setApiError] = useState('');
  const [loading, setLoading] = useState(false);

  const [result, setResult] = useState(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const [repoSearch, setRepoSearch] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState('All');
  const [sortBy, setSortBy] = useState('stars');

  const [history, setHistory] = useState([]);
  const [clearingHistory, setClearingHistory] = useState(false);
  const [historyStatus, setHistoryStatus] = useState('');
  const [health, setHealth] = useState(null);

  const searchInputRef = useRef(null);
  const abortRef = useRef(null);
  const canAnimate = useMotionPreference();
  const isMac = useMemo(
    () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || ''),
    []
  );

  // Apply palette & display mode to <html> immediately
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-palette', prefs.theme);
    root.setAttribute('data-mode', prefs.mode);
  }, [prefs.theme, prefs.mode]);

  // Persist preferences when "rememberPrefs" is enabled
  useEffect(() => {
    try {
      if (prefs.rememberPrefs) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota or private mode failures
    }
  }, [prefs]);

  const updatePrefs = useCallback((patch) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleMode = useCallback(() => {
    setPrefs((prev) => ({ ...prev, mode: prev.mode === 'dark' ? 'light' : 'dark' }));
  }, []);

  const fetchHistory = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/history`);
      if (!res.ok) return;
      const data = await res.json();
      setHistory(data.available && Array.isArray(data.items) ? data.items : []);
    } catch {
      // Silently ignore when backend is offline during initial render
    }
  }, []);

  const fetchHealth = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/health`);
      if (!res.ok) return;
      const data = await res.json();
      setHealth(data);
    } catch {
      setHealth(null);
    }
  }, []);

  useEffect(() => {
    fetchHealth();
    fetchHistory();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [fetchHealth, fetchHistory]);

  // Focus search input with "/" or Cmd/Ctrl+K when not already typing in a field
  useEffect(() => {
    const handleKeyDown = (e) => {
      const target = e.target;
      const tag = target?.tagName?.toLowerCase();
      const isEditable =
        tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }

      if (e.key === '/' && !isEditable && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const recordRecentSearch = useCallback((username) => {
    const cleaned = String(username || '').trim().replace(/^@/, '');
    if (!cleaned) return;
    setRecentSearches((prev) => {
      const next = [
        cleaned,
        ...prev.filter((item) => item.toLowerCase() !== cleaned.toLowerCase()),
      ].slice(0, MAX_RECENT_SEARCHES);
      saveRecentSearches(next);
      return next;
    });
  }, []);

  const handleClearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    try {
      window.localStorage.removeItem(RECENT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const runSearch = useCallback(
    async (usernameInput, scopeOverride) => {
      const cleaned = String(usernameInput ?? query).trim().replace(/^@/, '');
      const activeScope = scopeOverride || scope;
      setValidationError('');
      setApiError('');

      if (!cleaned) {
        setValidationError('Please enter a GitHub username to search.');
        searchInputRef.current?.focus();
        return;
      }

      if (!USERNAME_REGEX.test(cleaned)) {
        setValidationError(
          'Invalid username format. Use 1–39 letters, numbers, or single internal hyphens.'
        );
        return;
      }

      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setQuery(cleaned);

      try {
        const queryParams = activeScope !== 'all' ? `?scope=${encodeURIComponent(activeScope)}` : '';
        const res = await fetch(
          `${API_BASE}/github/${encodeURIComponent(cleaned)}${queryParams}`,
          { signal: controller.signal }
        );
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          setResult(null);
          if (res.status === 429 && data.rateLimit?.reset) {
            const resetTime = new Date(data.rateLimit.reset).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });
            setApiError(`${data.error} Rate limit resets around ${resetTime}.`);
          } else {
            setApiError(data.error || 'Could not retrieve this GitHub profile.');
          }
          return;
        }

        setResult(data);
        setAvatarFailed(false);
        setRepoSearch('');
        setSelectedLanguage('All');
        setSortBy('stars');
        recordRecentSearch(data.profile?.login || cleaned);
        fetchHistory();
      } catch (err) {
        if (err.name === 'AbortError') return;
        setResult(null);
        setApiError(
          'Unable to connect to the backend server. Ensure the Express API is running on the configured URL.'
        );
      } finally {
        if (abortRef.current === controller) {
          setLoading(false);
        }
      }
    },
    [query, scope, recordRecentSearch, fetchHistory]
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    runSearch(query);
  };

  const handleHome = () => {
    setResult(null);
    setApiError('');
    setValidationError('');
    setQuery('');
    setRepoSearch('');
    setSelectedLanguage('All');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => searchInputRef.current?.focus(), 180);
  };

  const handleClearHistory = async () => {
    setClearingHistory(true);
    setHistoryStatus('');
    try {
      const res = await fetch(`${API_BASE}/history`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setHistoryStatus(data.error || 'Failed to clear history.');
      } else if (!data.available) {
        setHistoryStatus('Search history database is not configured.');
      } else {
        setHistory([]);
        setHistoryStatus('Search history cleared.');
      }
    } catch {
      setHistoryStatus('Could not reach backend server.');
    } finally {
      setClearingHistory(false);
    }
  };

  const handleResetPrefs = () => {
    setPrefs(DEFAULT_PREFS);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setHistoryStatus('Preferences restored to defaults.');
  };

  // Distinct languages from loaded repos
  const languages = useMemo(() => {
    if (!result?.repos) return [];
    const counts = new Map();
    for (const repo of result.repos) {
      if (repo.language) {
        counts.set(repo.language, (counts.get(repo.language) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([lang]) => lang);
  }, [result]);

  // Filtered and sorted repositories
  const filteredRepos = useMemo(() => {
    if (!result?.repos) return [];
    const term = repoSearch.trim().toLowerCase();
    const list = result.repos.filter((repo) => {
      if (selectedLanguage !== 'All' && repo.language !== selectedLanguage) return false;
      if (term) {
        const nameMatch = repo.name.toLowerCase().includes(term);
        const descMatch = (repo.description || '').toLowerCase().includes(term);
        return nameMatch || descMatch;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'stars' && b.stargazers_count !== a.stargazers_count) {
        return b.stargazers_count - a.stargazers_count;
      }
      const timeA = a.updated_at ? new Date(a.updated_at).getTime() : 0;
      const timeB = b.updated_at ? new Date(b.updated_at).getTime() : 0;
      return timeB - timeA;
    });

    return list;
  }, [result, repoSearch, selectedLanguage, sortBy]);

  const profile = result?.profile || null;

  return (
    <div className="surface-bg relative flex min-h-screen flex-col overflow-x-clip">
      {/* Subtle non-interactive background depth layers */}
      <div className="bg-hero-glow" aria-hidden="true" />
      <div className="bg-dot-grid" aria-hidden="true" />
      <div className="bg-heatmap-strip" aria-hidden="true">
        <svg
          viewBox={`0 0 ${HEATMAP_COLS * 14} ${HEATMAP_ROWS * 14}`}
          className="h-auto w-full"
          preserveAspectRatio="xMidYMid meet"
        >
          {HEATMAP_CELLS.map(({ col, row, level }) => (
            <rect
              key={`${col}-${row}`}
              x={col * 14 + 2}
              y={row * 14 + 2}
              width="10"
              height="10"
              rx="2.5"
              fill={
                level === 0
                  ? 'var(--line-subtle)'
                  : `rgba(var(--hero-glow-rgb), ${level === 1 ? 0.3 : level === 2 ? 0.58 : 0.9})`
              }
            />
          ))}
        </svg>
      </div>
      <div className="bg-vignette" aria-hidden="true" />

      <CursorGlow enabled={canAnimate} />

      <Navbar
        customName={prefs.customName}
        mode={prefs.mode}
        onHome={handleHome}
        onToggleMode={toggleMode}
        onOpenSettings={() => {
          setHistoryStatus('');
          setSettingsOpen(true);
          fetchHealth();
        }}
      />

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 lg:px-8">
        {/* Search Hero */}
        <section
          className={`mx-auto max-w-2xl text-center transition-all duration-300 ${
            profile ? 'pt-8 pb-6 sm:pt-10' : 'pt-14 pb-10 sm:pt-20 sm:pb-12'
          }`}
        >
          <h1 className="text-3xl font-semibold tracking-tight text-main sm:text-[2.35rem]">
            Find Any GitHub Profile
          </h1>
          <p className="mt-2.5 text-[15px] leading-relaxed text-muted sm:text-base">
            Discover developers and explore their work.
          </p>

          <form onSubmit={handleSubmit} className="mt-6" noValidate>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Search
                  size={17}
                  className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    if (validationError) setValidationError('');
                  }}
                  placeholder="Enter a GitHub username (e.g. torvalds)"
                  autoComplete="off"
                  spellCheck="false"
                  aria-label="GitHub username"
                  aria-invalid={Boolean(validationError)}
                  className="input-theme h-12 w-full rounded-xl pr-24 pl-11 text-[15px]"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setValidationError('');
                      searchInputRef.current?.focus();
                    }}
                    className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer rounded-md p-1 text-muted transition-colors hover:text-main"
                    aria-label="Clear search input"
                  >
                    <X size={15} />
                  </button>
                ) : (
                  <span
                    className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 items-center gap-1 sm:inline-flex"
                    aria-hidden="true"
                  >
                    <kbd className="kbd-hint rounded-md px-1.5 py-0.5 font-mono text-[11px] leading-none">
                      /
                    </kbd>
                    <kbd className="kbd-hint rounded-md px-1.5 py-0.5 font-mono text-[11px] leading-none">
                      {isMac ? '⌘K' : 'Ctrl K'}
                    </kbd>
                  </span>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-accent-primary inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold"
              >
                {loading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Searching</span>
                  </>
                ) : (
                  <>
                    <Search size={16} />
                    <span>Search</span>
                  </>
                )}
              </button>
            </div>

            {validationError && (
              <p
                role="alert"
                className="mt-2.5 flex items-center justify-center gap-1.5 text-sm text-accent-light"
              >
                <AlertCircle size={15} aria-hidden="true" />
                {validationError}
              </p>
            )}
          </form>

          {/* Try chips + Scope pills */}
          <div className="mt-4 flex flex-col items-center gap-3">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="text-xs font-medium text-muted">Try:</span>
              {TRY_USERS.map((user) => (
                <button
                  key={user}
                  type="button"
                  onClick={() => runSearch(user)}
                  disabled={loading}
                  className="chip-pill cursor-pointer rounded-full px-3 py-1 font-mono text-xs disabled:opacity-60"
                >
                  {user}
                </button>
              ))}
            </div>

            <div
              className="inline-flex items-center gap-1 rounded-full border border-theme p-1"
              style={{ backgroundColor: 'color-mix(in srgb, var(--bg-secondary) 85%, transparent)' }}
              role="group"
              aria-label="Search scope"
            >
              {SCOPES.map((item) => {
                const active = scope === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setScope(item.id);
                      if (query.trim() && USERNAME_REGEX.test(query.trim().replace(/^@/, ''))) {
                        runSearch(query, item.id);
                      }
                    }}
                    className={`scope-pill cursor-pointer rounded-full px-3 py-1 text-xs font-medium ${
                      active ? 'scope-pill-active' : ''
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {/* Recent searches strip (persisted in localStorage) */}
            {recentSearches.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-xs text-muted">
                  <Clock size={12} aria-hidden="true" />
                  Recent:
                </span>
                {recentSearches.map((username) => (
                  <button
                    key={username}
                    type="button"
                    onClick={() => runSearch(username)}
                    className="btn-theme-outline cursor-pointer rounded-full px-2.5 py-0.5 font-mono text-[11px] text-muted"
                  >
                    {username}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleClearRecentSearches}
                  className="ml-1 cursor-pointer text-[11px] font-medium text-muted underline-offset-2 transition-colors hover:text-[var(--accent-light)] hover:underline"
                >
                  Clear
                </button>
              </div>
            )}

            {/* Compact status line (no extra blocking fetches) */}
            <p className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11.5px] text-muted">
              <span>Scope: {SCOPES.find((s) => s.id === scope)?.label}</span>
              <span aria-hidden="true">·</span>
              <span>{recentSearches.length}/5 recent saved</span>
              {result?.rateLimit?.remaining != null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {result.cached ? 'Cached response' : 'Live response'}
                    {result.rateLimit.limit != null
                      ? ` · ${result.rateLimit.remaining}/${result.rateLimit.limit} API calls left`
                      : ` · ${result.rateLimit.remaining} API calls left`}
                  </span>
                </>
              )}
              {result?.rateLimit?.remaining == null && history.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{history.length} in DB history</span>
                </>
              )}
            </p>
          </div>
        </section>

        {/* Loading State */}
        {loading && (
          <div className="mx-auto max-w-4xl space-y-6 pb-16" aria-busy="true" aria-live="polite">
            <div className="surface-card flex flex-col gap-6 rounded-2xl p-6 sm:flex-row sm:items-center sm:p-8">
              <div
                className="h-24 w-24 shrink-0 animate-pulse rounded-2xl"
                style={{ backgroundColor: 'var(--line-subtle)' }}
              />
              <div className="flex-1 space-y-3">
                <div
                  className="h-6 w-48 animate-pulse rounded-md"
                  style={{ backgroundColor: 'var(--line-subtle)' }}
                />
                <div
                  className="h-4 w-32 animate-pulse rounded-md"
                  style={{ backgroundColor: 'var(--line-subtle)' }}
                />
                <div
                  className="h-4 w-full max-w-md animate-pulse rounded-md"
                  style={{ backgroundColor: 'var(--line-subtle)' }}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="surface-card h-36 animate-pulse rounded-xl" />
              ))}
            </div>
          </div>
        )}

        {/* API Error State */}
        {!loading && apiError && (
          <div
            role="alert"
            className="animate-fade-rise surface-card mx-auto mb-16 flex max-w-2xl items-start gap-3.5 rounded-2xl p-5"
          >
            <AlertCircle size={19} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold text-main">Unable to load profile</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">{apiError}</p>
            </div>
          </div>
        )}

        {/* Profile Dashboard & Repositories */}
        {!loading && profile && (
          <div className="animate-fade-rise space-y-10 pb-20">
            <ProfileCard
              profile={profile}
              cached={result.cached}
              showAvatar={prefs.showAvatar}
              avatarFailed={avatarFailed}
              onAvatarError={() => setAvatarFailed(true)}
            />

            <section aria-label="Public repositories">
              <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <div>
                  <h2 className="text-xl font-semibold tracking-tight text-main">Repositories</h2>
                  <p className="mt-1 text-xs text-muted">
                    Showing {filteredRepos.length} of {result.repos.length} loaded public
                    repositories
                    {result.reposTruncated ? ' (latest 100 fetched)' : ''}
                  </p>
                </div>

                {result.repos.length > 0 && (
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                    <div className="relative">
                      <Search
                        size={14}
                        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={repoSearch}
                        onChange={(e) => setRepoSearch(e.target.value)}
                        placeholder="Filter repositories..."
                        aria-label="Filter repositories by name"
                        className="input-theme h-9 w-full rounded-lg pr-8 pl-9 text-sm sm:w-52"
                      />
                      {repoSearch && (
                        <button
                          type="button"
                          onClick={() => setRepoSearch('')}
                          className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-muted hover:text-main"
                          aria-label="Clear repository filter"
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>

                    <select
                      value={selectedLanguage}
                      onChange={(e) => setSelectedLanguage(e.target.value)}
                      aria-label="Filter by programming language"
                      className="input-theme h-9 cursor-pointer rounded-lg px-3 text-sm"
                    >
                      <option value="All">All languages</option>
                      {languages.map((lang) => (
                        <option key={lang} value={lang}>
                          {lang}
                        </option>
                      ))}
                    </select>

                    <div className="relative inline-flex items-center">
                      <ArrowUpDown
                        size={13}
                        className="pointer-events-none absolute left-3 text-muted"
                        aria-hidden="true"
                      />
                      <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        aria-label="Sort repositories"
                        className="input-theme h-9 w-full cursor-pointer rounded-lg pr-3 pl-8 text-sm sm:w-auto"
                      >
                        <option value="stars">Most stars</option>
                        <option value="updated">Recently updated</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {result.repos.length === 0 ? (
                <div className="surface-card mt-5 rounded-2xl p-10 text-center">
                  <BookOpen size={24} className="mx-auto text-muted" aria-hidden="true" />
                  <p className="mt-3 text-sm font-medium text-main">No public repositories yet</p>
                  <p className="mt-1 text-xs text-muted">
                    @{profile.login} does not have any public repositories to display.
                  </p>
                </div>
              ) : filteredRepos.length === 0 ? (
                <div className="surface-card mt-5 rounded-2xl p-10 text-center">
                  <p className="text-sm font-medium text-main">No matching repositories</p>
                  <p className="mt-1 text-xs text-muted">
                    Try adjusting your repository search or language filter.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setRepoSearch('');
                      setSelectedLanguage('All');
                    }}
                    className="btn-theme-outline mt-4 cursor-pointer rounded-lg px-4 py-1.5 text-xs font-medium"
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {filteredRepos.map((repo) => (
                    <RepoCard key={repo.id} repo={repo} tiltEnabled={canAnimate} />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <footer className="relative z-10 border-t border-theme-subtle">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-muted sm:flex-row sm:px-6 lg:px-8">
          <p>GitHub Finder — Built with React, Express &amp; the GitHub REST API</p>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor: health?.status === 'ok' ? 'var(--accent)' : 'var(--line)',
              }}
              aria-hidden="true"
            />
            {health?.status === 'ok' ? 'API Connected' : 'API Offline'}
          </span>
        </div>
      </footer>

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        prefs={prefs}
        onUpdatePrefs={updatePrefs}
        onClearHistory={handleClearHistory}
        clearingHistory={clearingHistory}
        historyStatus={historyStatus}
        onResetPrefs={handleResetPrefs}
        health={health}
      />
    </div>
  );
}

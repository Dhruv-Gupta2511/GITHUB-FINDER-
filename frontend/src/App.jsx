import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  Search,
  Github,
  Sun,
  Moon,
  Settings,
  Home,
  ExternalLink,
  MapPin,
  Building2,
  Calendar,
  Users,
  BookOpen,
  Star,
  GitFork,
  X,
  RotateCcw,
  Trash2,
  Check,
  Loader2,
  AlertCircle,
  SlidersHorizontal,
  ArrowUpDown,
  Clock,
  Globe,
  Info,
  Database,
  Zap,
} from 'lucide-react';

// Configurable backend API base URL
const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(
  /\/+$/,
  ''
);

const STORAGE_KEY = 'github_finder_preferences_v1';

const THEMES = [
  {
    id: 'champagne',
    name: 'Champagne Gold',
    description: 'Obsidian & warm gold',
    darkSwatch: '#D6AD60',
    darkBg: '#090909',
    lightSwatch: '#9E7428',
    lightBg: '#FAF8F3',
  },
  {
    id: 'emerald',
    name: 'Emerald',
    description: 'Obsidian & forest emerald',
    darkSwatch: '#4BA87C',
    darkBg: '#080A09',
    lightSwatch: '#22734E',
    lightBg: '#F6F9F7',
  },
  {
    id: 'sapphire',
    name: 'Sapphire',
    description: 'Obsidian & deep sapphire',
    darkSwatch: '#6390E0',
    darkBg: '#080A0F',
    lightSwatch: '#2A57A8',
    lightBg: '#F5F7FB',
  },
  {
    id: 'platinum',
    name: 'Platinum',
    description: 'Graphite & brushed silver',
    darkSwatch: '#C7CBD3',
    darkBg: '#09090A',
    lightSwatch: '#3F444E',
    lightBg: '#F7F7F8',
  },
];

const DEFAULT_PREFS = {
  theme: 'champagne',
  mode: 'dark',
  customName: '',
  showAvatar: true,
  rememberPrefs: true,
};

const LANGUAGE_COLORS = {
  JavaScript: '#D9BC62',
  TypeScript: '#5B92CC',
  Python: '#5C8EB3',
  Java: '#B87B58',
  Go: '#55A8B8',
  Rust: '#C48164',
  C: '#8E97A4',
  'C++': '#B86E8C',
  'C#': '#5E9C76',
  HTML: '#C9755A',
  CSS: '#7C74B8',
  SCSS: '#B86C94',
  Ruby: '#B85A60',
  PHP: '#7E82B8',
  Swift: '#CF7E5A',
  Kotlin: '#8F7AC4',
  Shell: '#6DA878',
  Vue: '#5AA886',
  Svelte: '#CC7152',
  Dart: '#5AA2C4',
  Jupyter: '#C98552',
};

const USERNAME_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;

function loadPreferences() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    const validTheme = THEMES.some((t) => t.id === parsed.theme) ? parsed.theme : 'champagne';
    const validMode = parsed.mode === 'light' ? 'light' : 'dark';
    return {
      theme: validTheme,
      mode: validMode,
      customName: typeof parsed.customName === 'string' ? parsed.customName.slice(0, 40) : '',
      showAvatar: typeof parsed.showAvatar === 'boolean' ? parsed.showAvatar : true,
      rememberPrefs: typeof parsed.rememberPrefs === 'boolean' ? parsed.rememberPrefs : true,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function formatNumber(num) {
  if (typeof num !== 'number' || Number.isNaN(num)) return '0';
  return new Intl.NumberFormat('en-US', { notation: num >= 10000 ? 'compact' : 'standard' }).format(
    num
  );
}

function formatJoinDate(isoString) {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

function formatUpdatedDate(isoString) {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  const diffDays = Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 30) return `${diffDays}d ago`;
  if (diffDays < 365) {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function safeHttpUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

function useFinePointerAndMotion() {
  const [canAnimate, setCanAnimate] = useState(false);

  useEffect(() => {
    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');

    const update = () => {
      setCanAnimate(!reducedQuery.matches && pointerQuery.matches);
    };
    update();

    reducedQuery.addEventListener('change', update);
    pointerQuery.addEventListener('change', update);
    return () => {
      reducedQuery.removeEventListener('change', update);
      pointerQuery.removeEventListener('change', update);
    };
  }, []);

  return canAnimate;
}

/* Subtle cursor-following ambient light (disabled on touch devices & reduced motion) */
function CursorGlow({ enabled }) {
  const glowRef = useRef(null);

  useEffect(() => {
    if (!enabled || !glowRef.current) return;

    const el = glowRef.current;
    const target = { x: window.innerWidth / 2, y: window.innerHeight / 3 };
    const current = { x: target.x, y: target.y };
    let visible = false;
    let rafId = null;

    const tick = () => {
      current.x += (target.x - current.x) * 0.085;
      current.y += (target.y - current.y) * 0.085;
      el.style.transform = `translate3d(${current.x - 260}px, ${current.y - 260}px, 0)`;
      if (visible) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const handleMove = (e) => {
      target.x = e.clientX;
      target.y = e.clientY;
      if (!visible) {
        visible = true;
        el.style.opacity = '1';
      }
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleLeave = () => {
      visible = false;
      el.style.opacity = '0';
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    document.addEventListener('pointerleave', handleLeave);

    return () => {
      window.removeEventListener('pointermove', handleMove);
      document.removeEventListener('pointerleave', handleLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [enabled]);

  if (!enabled) return null;
  return <div ref={glowRef} className="cursor-glow" aria-hidden="true" />;
}

/* Repository card with subtle 3D tilt and slight elevation on hover */
function RepoCard({ repo, tiltEnabled }) {
  const cardRef = useRef(null);

  const handleMouseMove = (e) => {
    if (!tiltEnabled || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const rotateX = (0.5 - y) * 5;
    const rotateY = (x - 0.5) * 5;
    cardRef.current.style.transform = `perspective(900px) rotateX(${rotateX.toFixed(
      2
    )}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-3px)`;
  };

  const handleMouseLeave = () => {
    if (!cardRef.current) return;
    cardRef.current.style.transform = '';
  };

  const updatedLabel = formatUpdatedDate(repo.updated_at);
  const langColor = repo.language ? LANGUAGE_COLORS[repo.language] || 'var(--accent)' : null;

  return (
    <a
      ref={cardRef}
      href={repo.html_url}
      target="_blank"
      rel="noreferrer noopener"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="repo-card group flex flex-col justify-between rounded-xl p-5 focus:outline-none focus-visible:ring-2"
      style={{ '--tw-ring-color': 'var(--accent)' }}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[15px] font-semibold tracking-tight text-main transition-colors group-hover:text-[var(--accent-light)]">
              {repo.name}
            </h3>
            {repo.fork && (
              <span className="mt-1 inline-block text-[11px] font-medium uppercase tracking-wider text-muted">
                Fork
              </span>
            )}
          </div>
          <ExternalLink
            size={15}
            className="mt-0.5 shrink-0 text-muted transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent)]"
            aria-hidden="true"
          />
        </div>

        <p className="mt-2.5 line-clamp-2 min-h-[2.6rem] text-[13.5px] leading-relaxed text-muted">
          {repo.description || 'No description provided.'}
        </p>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-theme-subtle pt-3.5 text-xs text-muted">
        <div className="flex flex-wrap items-center gap-3.5">
          {repo.language && (
            <span className="inline-flex items-center gap-1.5 font-medium text-main">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: langColor }}
                aria-hidden="true"
              />
              {repo.language}
            </span>
          )}
          <span className="inline-flex items-center gap-1" title="Stars">
            <Star size={13} className="text-accent" aria-hidden="true" />
            {formatNumber(repo.stargazers_count)}
          </span>
          <span className="inline-flex items-center gap-1" title="Forks">
            <GitFork size={13} aria-hidden="true" />
            {formatNumber(repo.forks_count)}
          </span>
        </div>

        {updatedLabel && (
          <span className="inline-flex items-center gap-1 whitespace-nowrap" title="Last updated">
            <Clock size={12} aria-hidden="true" />
            {updatedLabel}
          </span>
        )}
      </div>
    </a>
  );
}

/* Settings Drawer */
function SettingsDrawer({
  open,
  onClose,
  prefs,
  onUpdatePrefs,
  onClearHistory,
  clearingHistory,
  historyStatus,
  onResetPrefs,
  health,
}) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close settings"
        onClick={onClose}
        className="absolute inset-0 cursor-pointer bg-black/55 backdrop-blur-[2px] transition-opacity"
      />

      {/* Drawer panel */}
      <aside
        ref={panelRef}
        className="surface-bg relative z-10 flex h-full w-full max-w-md flex-col border-l border-theme shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-theme px-6 py-4">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal size={18} className="text-accent" />
            <h2 id="settings-title" className="text-base font-semibold tracking-tight text-main">
              Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-theme-ghost inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg"
            aria-label="Close settings menu"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-7 overflow-y-auto px-6 py-6">
          {/* A. Appearance settings */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              Appearance
            </h3>
            <p className="mt-1 text-xs text-muted">
              Select a color theme. All themes adapt to both light and dark modes.
            </p>
            <div className="mt-3.5 grid grid-cols-2 gap-2.5">
              {THEMES.map((theme) => {
                const active = prefs.theme === theme.id;
                const swatch = prefs.mode === 'dark' ? theme.darkSwatch : theme.lightSwatch;
                const bg = prefs.mode === 'dark' ? theme.darkBg : theme.lightBg;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => onUpdatePrefs({ theme: theme.id })}
                    className="group relative flex cursor-pointer flex-col items-start rounded-xl border p-3.5 text-left transition-all"
                    style={{
                      backgroundColor: active ? 'rgba(var(--accent-rgb), 0.08)' : 'var(--card)',
                      borderColor: active ? 'var(--accent)' : 'var(--line)',
                    }}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <span
                          className="h-4 w-4 rounded-full border border-white/15"
                          style={{ backgroundColor: bg }}
                        />
                        <span
                          className="h-4 w-4 rounded-full border border-black/15"
                          style={{ backgroundColor: swatch }}
                        />
                      </span>
                      {active && <Check size={14} className="text-accent" />}
                    </div>
                    <span className="mt-3 text-sm font-medium text-main">{theme.name}</span>
                    <span className="mt-0.5 text-[11px] text-muted">{theme.description}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* B. Display mode */}
          <section className="border-t border-theme-subtle pt-6">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              Display Mode
            </h3>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onUpdatePrefs({ mode: 'dark' })}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-all"
                style={{
                  backgroundColor:
                    prefs.mode === 'dark' ? 'rgba(var(--accent-rgb), 0.1)' : 'var(--card)',
                  borderColor: prefs.mode === 'dark' ? 'var(--accent)' : 'var(--line)',
                  color: prefs.mode === 'dark' ? 'var(--accent-light)' : 'var(--text-secondary)',
                }}
              >
                <Moon size={15} />
                Dark
              </button>
              <button
                type="button"
                onClick={() => onUpdatePrefs({ mode: 'light' })}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-all"
                style={{
                  backgroundColor:
                    prefs.mode === 'light' ? 'rgba(var(--accent-rgb), 0.1)' : 'var(--card)',
                  borderColor: prefs.mode === 'light' ? 'var(--accent)' : 'var(--line)',
                  color: prefs.mode === 'light' ? 'var(--accent-light)' : 'var(--text-secondary)',
                }}
              >
                <Sun size={15} />
                Light
              </button>
            </div>
          </section>

          {/* C. Profile preferences */}
          <section className="border-t border-theme-subtle pt-6">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              Profile Preferences
            </h3>

            <div className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="custom-display-name"
                  className="mb-1.5 block text-sm font-medium text-main"
                >
                  Custom display name
                </label>
                <input
                  id="custom-display-name"
                  type="text"
                  maxLength={40}
                  value={prefs.customName}
                  onChange={(e) => onUpdatePrefs({ customName: e.target.value })}
                  placeholder="Optional label shown in navbar"
                  className="input-theme w-full rounded-lg px-3.5 py-2 text-sm"
                />
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-theme p-3.5">
                <div>
                  <span className="block text-sm font-medium text-main">Show profile avatars</span>
                  <span className="block text-xs text-muted">
                    Display GitHub avatar images on profiles
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.showAvatar}
                  onChange={(e) => onUpdatePrefs({ showAvatar: e.target.checked })}
                  className="toggle toggle-sm"
                  style={{
                    accentColor: 'var(--accent)',
                  }}
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-theme p-3.5">
                <div>
                  <span className="block text-sm font-medium text-main">Remember preferences</span>
                  <span className="block text-xs text-muted">
                    Save theme and settings in this browser
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.rememberPrefs}
                  onChange={(e) => onUpdatePrefs({ rememberPrefs: e.target.checked })}
                  className="toggle toggle-sm"
                  style={{
                    accentColor: 'var(--accent)',
                  }}
                />
              </label>
            </div>
          </section>

          {/* D. Data & About */}
          <section className="border-t border-theme-subtle pt-6">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              Data &amp; Reset
            </h3>
            <div className="mt-3 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onClearHistory}
                disabled={clearingHistory}
                className="btn-theme-outline flex cursor-pointer items-center justify-between rounded-xl px-4 py-2.5 text-sm font-medium"
              >
                <span className="inline-flex items-center gap-2">
                  <Trash2 size={15} className="text-accent" />
                  Clear search history
                </span>
                {clearingHistory && <Loader2 size={14} className="animate-spin text-muted" />}
              </button>
              {historyStatus && (
                <p className="px-1 text-xs text-muted" role="status">
                  {historyStatus}
                </p>
              )}

              <button
                type="button"
                onClick={onResetPrefs}
                className="btn-theme-outline flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium"
              >
                <RotateCcw size={15} className="text-accent" />
                Reset preferences
              </button>
            </div>
          </section>

          <section className="border-t border-theme-subtle pt-6">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              <Info size={13} />
              About Application
            </h3>
            <div className="mt-3 space-y-2.5 rounded-xl border border-theme p-4 text-xs text-muted">
              <p className="leading-relaxed text-main">
                GitHub Finder is a minimal developer profile explorer powered by the official GitHub
                REST API, Express, and React.
              </p>
              <div className="space-y-1.5 border-t border-theme-subtle pt-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <Database size={12} />
                    MongoDB History
                  </span>
                  <span className="font-medium text-main">
                    {health
                      ? health.services?.mongodb?.connected
                        ? 'Connected'
                        : 'Optional / Off'
                      : 'Checking…'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <Zap size={12} />
                    Upstash Redis Cache
                  </span>
                  <span className="font-medium text-main">
                    {health
                      ? health.services?.redis?.active
                        ? 'Active'
                        : 'Optional / Off'
                      : 'Checking…'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Version</span>
                  <span className="font-mono text-main">1.0.0</span>
                </div>
              </div>
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}

export default function App() {
  const [prefs, setPrefs] = useState(loadPreferences);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [query, setQuery] = useState('');
  const [validationError, setValidationError] = useState('');
  const [apiError, setApiError] = useState('');
  const [loading, setLoading] = useState(false);

  const [result, setResult] = useState(null); // { profile, repos, reposTruncated, cached, fetchedAt, rateLimit }
  const [avatarFailed, setAvatarFailed] = useState(false);

  const [repoSearch, setRepoSearch] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState('All');
  const [sortBy, setSortBy] = useState('stars'); // 'stars' | 'updated'

  const [history, setHistory] = useState([]);
  const [clearingHistory, setClearingHistory] = useState(false);
  const [historyStatus, setHistoryStatus] = useState('');
  const [health, setHealth] = useState(null);

  const searchInputRef = useRef(null);
  const abortRef = useRef(null);
  const canAnimate = useFinePointerAndMotion();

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
      if (data.available && Array.isArray(data.items)) {
        setHistory(data.items);
      } else {
        setHistory([]);
      }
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

  const runSearch = useCallback(
    async (usernameInput) => {
      const cleaned = String(usernameInput ?? query).trim().replace(/^@/, '');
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
        const res = await fetch(`${API_BASE}/github/${encodeURIComponent(cleaned)}`, {
          signal: controller.signal,
        });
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
    [query, fetchHistory]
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
      if (sortBy === 'stars') {
        if (b.stargazers_count !== a.stargazers_count) {
          return b.stargazers_count - a.stargazers_count;
        }
      }
      const timeA = a.updated_at ? new Date(a.updated_at).getTime() : 0;
      const timeB = b.updated_at ? new Date(b.updated_at).getTime() : 0;
      return timeB - timeA;
    });

    return list;
  }, [result, repoSearch, selectedLanguage, sortBy]);

  const profile = result?.profile || null;
  const websiteUrl = profile ? safeHttpUrl(profile.blog) : null;
  const joinDate = profile ? formatJoinDate(profile.created_at) : null;
  const initials = profile
    ? (profile.name || profile.login || '?').trim().slice(0, 2).toUpperCase()
    : '';

  return (
    <div className="surface-bg relative flex min-h-screen flex-col">
      <CursorGlow enabled={canAnimate} />

      {/* Minimal Premium Navbar */}
      <header className="navbar-surface sticky top-0 z-30">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={handleHome}
            className="flex cursor-pointer items-center gap-2.5 text-left focus:outline-none"
          >
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg border"
              style={{
                borderColor: 'rgba(var(--accent-rgb), 0.45)',
                backgroundColor: 'rgba(var(--accent-rgb), 0.08)',
              }}
            >
              <Github size={17} className="text-accent" aria-hidden="true" />
            </span>
            <span className="text-[15px] font-semibold tracking-tight text-main">
              GitHub <span className="text-accent">Finder</span>
            </span>
            {prefs.customName.trim() && (
              <span className="hidden border-l border-theme pl-2.5 text-xs text-muted md:inline">
                {prefs.customName.trim()}
              </span>
            )}
          </button>

          <nav className="flex items-center gap-1 sm:gap-1.5" aria-label="Main navigation">
            <button
              type="button"
              onClick={handleHome}
              className="btn-theme-ghost inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium sm:px-3"
              aria-label="Home"
            >
              <Home size={15} />
              <span className="hidden sm:inline">Home</span>
            </button>

            <a
              href="https://github.com/explore"
              target="_blank"
              rel="noreferrer noopener"
              className="btn-theme-ghost inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium sm:px-3"
              aria-label="Explore GitHub"
            >
              <ExternalLink size={15} />
              <span className="hidden md:inline">Explore GitHub</span>
            </a>

            <button
              type="button"
              onClick={() => {
                setHistoryStatus('');
                setSettingsOpen(true);
                fetchHealth();
              }}
              className="btn-theme-ghost inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium sm:px-3"
              aria-label="Open settings"
            >
              <Settings size={15} />
              <span className="hidden sm:inline">Settings</span>
            </button>

            {/* Always visible Light/Dark mode toggle */}
            <button
              type="button"
              onClick={toggleMode}
              className="btn-theme-outline ml-1 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg"
              aria-label={prefs.mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={prefs.mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {prefs.mode === 'dark' ? (
                <Sun size={16} className="text-accent" />
              ) : (
                <Moon size={16} className="text-accent" />
              )}
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 lg:px-8">
        {/* Search Hero */}
        <section
          className={`mx-auto max-w-2xl text-center transition-all duration-300 ${
            profile ? 'pt-10 pb-8 sm:pt-12' : 'pt-20 pb-14 sm:pt-28 sm:pb-20'
          }`}
        >
          <h1 className="text-3xl font-semibold tracking-tight text-main sm:text-[2.35rem]">
            Find Any GitHub Profile
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-muted sm:text-base">
            Discover developers and explore their work.
          </p>

          <form onSubmit={handleSubmit} className="mt-8" noValidate>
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
                  className="input-theme h-12 w-full rounded-xl pr-10 pl-11 text-[15px]"
                />
                {query && (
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
                className="mt-3 flex items-center justify-center gap-1.5 text-sm text-accent-light"
              >
                <AlertCircle size={15} aria-hidden="true" />
                {validationError}
              </p>
            )}
          </form>

          {/* Optional MongoDB Recent Search History */}
          {history.length > 0 && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs text-muted">
                <Clock size={12} aria-hidden="true" />
                Recent:
              </span>
              {history.slice(0, 8).map((item) => (
                <button
                  key={item.username}
                  type="button"
                  onClick={() => runSearch(item.username)}
                  className="btn-theme-outline cursor-pointer rounded-full px-3 py-1 font-mono text-xs text-muted"
                >
                  {item.username}
                </button>
              ))}
            </div>
          )}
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
            {/* Profile Dashboard Card */}
            <section
              aria-label="GitHub profile overview"
              className="surface-card rounded-2xl p-6 sm:p-8"
            >
              <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                  {prefs.showAvatar && profile.avatar_url && !avatarFailed ? (
                    <img
                      src={profile.avatar_url}
                      alt={`${profile.login}'s GitHub avatar`}
                      onError={() => setAvatarFailed(true)}
                      className="h-24 w-24 shrink-0 rounded-2xl border border-theme object-cover sm:h-28 sm:w-28"
                    />
                  ) : (
                    <div
                      className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-theme text-2xl font-semibold tracking-wider text-accent sm:h-28 sm:w-28"
                      style={{ backgroundColor: 'var(--bg-secondary)' }}
                      aria-hidden="true"
                    >
                      {initials}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-2xl font-semibold tracking-tight text-main">
                        {profile.name || profile.login}
                      </h2>
                      {result.cached && (
                        <span
                          className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium text-accent"
                          style={{
                            borderColor: 'rgba(var(--accent-rgb), 0.35)',
                            backgroundColor: 'rgba(var(--accent-rgb), 0.08)',
                          }}
                          title="Served from Upstash Redis cache"
                        >
                          Cached
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-mono text-sm text-accent">@{profile.login}</p>

                    {profile.bio && (
                      <p className="mt-3 max-w-2xl text-[14.5px] leading-relaxed text-main/90">
                        {profile.bio}
                      </p>
                    )}

                    {/* Graceful metadata row (hides unavailable items) */}
                    {(profile.location || profile.company || joinDate || websiteUrl) && (
                      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-muted">
                        {profile.location && (
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin size={14} className="text-accent" aria-hidden="true" />
                            {profile.location}
                          </span>
                        )}
                        {profile.company && (
                          <span className="inline-flex items-center gap-1.5">
                            <Building2 size={14} className="text-accent" aria-hidden="true" />
                            {profile.company}
                          </span>
                        )}
                        {joinDate && (
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar size={14} className="text-accent" aria-hidden="true" />
                            Joined {joinDate}
                          </span>
                        )}
                        {websiteUrl && (
                          <a
                            href={websiteUrl}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--accent-light)]"
                          >
                            <Globe size={14} className="text-accent" aria-hidden="true" />
                            <span className="max-w-[220px] truncate">
                              {websiteUrl.replace(/^https?:\/\/(www\.)?/, '')}
                            </span>
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <a
                  href={profile.html_url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="btn-accent-primary inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
                >
                  <span>View GitHub Profile</span>
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
              </div>

              {/* Metrics Row */}
              <div className="mt-7 grid grid-cols-3 gap-3 border-t border-theme-subtle pt-6 sm:gap-4">
                <div
                  className="rounded-xl border border-theme-subtle p-4"
                  style={{ backgroundColor: 'var(--bg-secondary)' }}
                >
                  <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
                    <Users size={13} className="text-accent" aria-hidden="true" />
                    Followers
                  </div>
                  <p className="mt-1.5 text-xl font-semibold tracking-tight text-main sm:text-2xl">
                    {formatNumber(profile.followers)}
                  </p>
                </div>

                <div
                  className="rounded-xl border border-theme-subtle p-4"
                  style={{ backgroundColor: 'var(--bg-secondary)' }}
                >
                  <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
                    <Users size={13} className="text-accent" aria-hidden="true" />
                    Following
                  </div>
                  <p className="mt-1.5 text-xl font-semibold tracking-tight text-main sm:text-2xl">
                    {formatNumber(profile.following)}
                  </p>
                </div>

                <div
                  className="rounded-xl border border-theme-subtle p-4"
                  style={{ backgroundColor: 'var(--bg-secondary)' }}
                >
                  <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
                    <BookOpen size={13} className="text-accent" aria-hidden="true" />
                    Public Repos
                  </div>
                  <p className="mt-1.5 text-xl font-semibold tracking-tight text-main sm:text-2xl">
                    {formatNumber(profile.public_repos)}
                  </p>
                </div>
              </div>
            </section>

            {/* Repositories Section */}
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

                {/* Repository filters */}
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

              {/* Repository Grid or Empty State */}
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

      {/* Minimal Footer */}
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

      {/* Settings Drawer */}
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

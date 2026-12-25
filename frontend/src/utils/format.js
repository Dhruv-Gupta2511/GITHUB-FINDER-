import { STORAGE_KEY, THEMES, DEFAULT_PREFS } from '../config.js';

export function loadPreferences() {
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

export function formatNumber(num) {
  if (typeof num !== 'number' || Number.isNaN(num)) return '0';
  return new Intl.NumberFormat('en-US', {
    notation: num >= 10000 ? 'compact' : 'standard',
  }).format(num);
}

export function formatJoinDate(isoString) {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function formatUpdatedDate(isoString) {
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

export function safeHttpUrl(url) {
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

import React, { useEffect, useRef } from 'react';
import {
  SlidersHorizontal,
  X,
  Check,
  Moon,
  Sun,
  Trash2,
  RotateCcw,
  Loader2,
  Info,
  Database,
  Zap,
} from 'lucide-react';
import { THEMES } from '../config.js';

export default function SettingsDrawer({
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
                  style={{ accentColor: 'var(--accent)' }}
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
                  style={{ accentColor: 'var(--accent)' }}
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

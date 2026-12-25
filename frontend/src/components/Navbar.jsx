import React from 'react';
import { Github, Home, ExternalLink, Settings, Sun, Moon } from 'lucide-react';

export default function Navbar({ customName, mode, onHome, onOpenSettings, onToggleMode }) {
  return (
    <header className="navbar-surface sticky top-0 z-30">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onHome}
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
          {customName.trim() && (
            <span className="hidden border-l border-theme pl-2.5 text-xs text-muted md:inline">
              {customName.trim()}
            </span>
          )}
        </button>

        <nav className="flex items-center gap-1 sm:gap-1.5" aria-label="Main navigation">
          <button
            type="button"
            onClick={onHome}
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
            onClick={onOpenSettings}
            className="btn-theme-ghost inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium sm:px-3"
            aria-label="Open settings"
          >
            <Settings size={15} />
            <span className="hidden sm:inline">Settings</span>
          </button>

          {/* Always visible Light/Dark mode toggle */}
          <button
            type="button"
            onClick={onToggleMode}
            className="btn-theme-outline ml-1 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg"
            aria-label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {mode === 'dark' ? (
              <Sun size={16} className="text-accent" />
            ) : (
              <Moon size={16} className="text-accent" />
            )}
          </button>
        </nav>
      </div>
    </header>
  );
}

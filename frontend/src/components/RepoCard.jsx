import React, { useRef } from 'react';
import { ExternalLink, Star, GitFork, Clock } from 'lucide-react';
import { LANGUAGE_COLORS } from '../config.js';
import { formatNumber, formatUpdatedDate } from '../utils/format.js';

// Repository card with subtle 3D tilt and slight elevation on hover
export default function RepoCard({ repo, tiltEnabled }) {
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

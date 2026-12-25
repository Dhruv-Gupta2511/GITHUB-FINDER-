import React from 'react';
import {
  MapPin,
  Building2,
  Calendar,
  Globe,
  ExternalLink,
  Users,
  BookOpen,
} from 'lucide-react';
import { formatNumber, formatJoinDate, safeHttpUrl } from '../utils/format.js';

export default function ProfileCard({
  profile,
  cached,
  showAvatar,
  avatarFailed,
  onAvatarError,
}) {
  const websiteUrl = safeHttpUrl(profile.blog);
  const joinDate = formatJoinDate(profile.created_at);
  const initials = (profile.name || profile.login || '?').trim().slice(0, 2).toUpperCase();

  return (
    <section
      aria-label="GitHub profile overview"
      className="surface-card rounded-2xl p-6 sm:p-8"
    >
      <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          {showAvatar && profile.avatar_url && !avatarFailed ? (
            <img
              src={profile.avatar_url}
              alt={`${profile.login}'s GitHub avatar`}
              onError={onAvatarError}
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
              {cached && (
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
  );
}

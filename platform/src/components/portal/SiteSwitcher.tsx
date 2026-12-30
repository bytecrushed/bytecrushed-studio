'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export function SiteSwitcher({
  slug,
  name,
  sites
}: {
  slug: string;
  name: string;
  sites: Array<{ slug: string; name: string }>;
}) {
  const router = useRouter();
  const options = sites.some((site) => site.slug === slug) ? sites : [{ slug, name }, ...sites];

  useEffect(() => {
    document.cookie = `workspace-site=${encodeURIComponent(slug)}; path=/workspace; max-age=31536000; samesite=lax`;
  }, [slug]);

  if (options.length < 2) {
    return <span className="font-mono-label text-xs text-[var(--accent-text)]">/{slug}</span>;
  }

  return (
    <label className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
      <span>Website</span>
      <select
        aria-label="Switch website"
        value={slug}
        onChange={(event) => router.push(`/workspace/${encodeURIComponent(event.target.value)}`)}
        className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[var(--ink)]"
      >
        {options.map((site) => (
          <option key={site.slug} value={site.slug}>{site.name}</option>
        ))}
      </select>
    </label>
  );
}

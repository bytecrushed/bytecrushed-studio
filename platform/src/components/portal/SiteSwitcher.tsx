'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

function formatOrderBadge(status: string): string {
  if (status === 'paid') return 'In design';
  if (status === 'pending_quote') return 'Quote';
  return 'Reserved';
}

export function SiteSwitcher({
  slug,
  name,
  sites,
  pendingOrders = [],
  selectedOrderId = null,
  onSelectOrder
}: {
  slug: string;
  name: string;
  sites: Array<{ slug: string; name: string }>;
  pendingOrders?: Array<{ id: string; businessName: string; paymentStatus: string }>;
  selectedOrderId?: string | null;
  onSelectOrder?: (orderId: string | null) => void;
}) {
  const router = useRouter();
  const options = sites.some((site) => site.slug === slug) ? sites : [{ slug, name }, ...sites];

  useEffect(() => {
    document.cookie = `workspace-site=${encodeURIComponent(slug)}; path=/workspace; max-age=31536000; samesite=lax`;
  }, [slug]);

  if (options.length + pendingOrders.length < 2) {
    return <span className="font-mono-label text-xs text-[var(--accent-text)]">/{slug}</span>;
  }

  const currentValue = selectedOrderId ? `order:${selectedOrderId}` : `site:${slug}`;

  return (
    <label className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
      <span>Website</span>
      <select
        aria-label="Switch website"
        value={currentValue}
        onChange={(event) => {
          const val = event.target.value;
          if (val === '__new__') {
            router.push('/workspace/new');
            return;
          }
          if (val.startsWith('order:')) {
            onSelectOrder?.(val.slice('order:'.length));
            return;
          }
          if (val.startsWith('site:')) {
            const nextSlug = val.slice('site:'.length);
            onSelectOrder?.(null);
            if (nextSlug !== slug) {
              router.push(`/workspace/${encodeURIComponent(nextSlug)}`);
            }
          }
        }}
        className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[var(--ink)]"
      >
        <optgroup label="Websites">
          {options.map((site) => (
            <option key={site.slug} value={`site:${site.slug}`}>
              {site.name}
            </option>
          ))}
        </optgroup>
        {pendingOrders.length > 0 ? (
          <optgroup label="Builds in progress">
            {pendingOrders.map((ord) => (
              <option key={ord.id} value={`order:${ord.id}`}>
                {ord.businessName} · {formatOrderBadge(ord.paymentStatus)}
              </option>
            ))}
          </optgroup>
        ) : null}
        <option value="__new__">+ Order a New Website</option>
      </select>
    </label>
  );
}

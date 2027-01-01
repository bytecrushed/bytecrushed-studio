'use client';

import { useCallback, useEffect, useState } from 'react';

type Payload = {
  all: string[];
  enabled: string[];
  sources: Record<string, 'auto' | 'override'>;
  projectKind: 'builder' | 'custom';
  appUrl: string | null;
};

export default function AdminSiteCapabilities({ slug }: { slug: string }) {
  const [data, setData] = useState<Payload | null>(null);
  const [appUrl, setAppUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const base = `/api/admin/sites/${encodeURIComponent(slug)}/capabilities`;

  const apply = (next: Payload) => {
    setData(next);
    setAppUrl(next.appUrl || '');
  };

  const load = useCallback(async () => {
    const res = await fetch(base);
    const json = await res.json().catch(() => null);
    if (res.ok && json) apply(json);
    else setError(json?.error || 'Could not load capabilities');
  }, [base]);

  useEffect(() => {
    setData(null);
    setError('');
    void load();
  }, [load]);

  async function save(body: Record<string, unknown>) {
    setBusy(true);
    setError('');
    const res = await fetch(base, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => null);
    setBusy(false);
    if (res.ok && json) apply(json);
    else setError(json?.error || 'Save failed');
  }

  if (!data) return <div className="bc-surface rounded-2xl p-5 text-xs text-[var(--ink-muted)]">{error || 'Loading capabilities…'}</div>;

  const overrides: Record<string, boolean> = {};
  for (const id of data.all) if (data.sources[id] === 'override') overrides[id] = data.enabled.includes(id);

  const toggle = (id: string) => {
    const on = data.enabled.includes(id);
    save({ overrides: { ...overrides, [id]: !on } });
  };
  const reset = (id: string) => {
    const { [id]: _removed, ...rest } = overrides;
    save({ overrides: rest });
  };

  return (
    <div className="bc-surface space-y-3 rounded-2xl p-5">
      <div className="text-xs font-semibold text-[var(--ink)]">Workspace features</div>
      <p className="text-[11px] text-[var(--ink-muted)]">
        Features follow what the customer bought. Override any of them here; the customer portal hides the rest.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="text-[11px] font-medium text-[var(--ink-muted)]">Project type</span>
          <select
            value={data.projectKind}
            disabled={busy}
            onChange={(e) => save({ projectKind: e.target.value })}
            className="bc-input !py-1.5 !text-xs"
          >
            <option value="builder">Website (builder)</option>
            <option value="custom">Custom app</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-[11px] font-medium text-[var(--ink-muted)]">App URL (custom apps)</span>
          <input
            value={appUrl}
            onChange={(e) => setAppUrl(e.target.value)}
            onBlur={() => appUrl !== (data.appUrl || '') && save({ appUrl })}
            placeholder="https://app.example.com"
            className="bc-input !py-1.5 !text-xs"
          />
        </label>
      </div>

      <ul className="grid gap-1.5 sm:grid-cols-2">
        {data.all.map((id) => {
          const on = data.enabled.includes(id);
          const overridden = data.sources[id] === 'override';
          return (
            <li key={id} className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={on} disabled={busy} onChange={() => toggle(id)} className="h-3.5 w-3.5 rounded accent-[var(--accent)]" />
                <span>{id.replace('_', ' ')}</span>
              </label>
              {overridden ? (
                <button type="button" disabled={busy} onClick={() => reset(id)} className="text-[10px] underline">
                  override · reset
                </button>
              ) : (
                <span className="text-[10px] opacity-60">auto</span>
              )}
            </li>
          );
        })}
      </ul>
      {error ? <p className="text-[11px] text-red-500">{error}</p> : null}
    </div>
  );
}

'use client';

import { useCallback, useEffect, useState } from 'react';

type Billing = {
  kind: 'builder' | 'custom';
  planName: string;
  monthlyGbp: number;
  buyoutGbp: number;
  setupGbp: number;
  configured: boolean;
  lines: Array<{ label: string; monthlyGbp: number }>;
};

type AddonsPayload = {
  projectKind: 'builder' | 'custom';
  catalogue: Array<{ id: string; name: string; monthlyGbp: number; buyoutGbp: number }>;
  addons: string[];
  requests: Array<{ id: string; addonId: string; note: string; createdAt: string }>;
  billing: Billing;
};

type CustomPayload = {
  custom: { monthlyPence: number | null; setupPence: number | null; buyoutPence: number | null; note: string | null };
};

const gbp = (pence: number | null | undefined) => (pence == null ? '' : String(pence / 100));

export default function AdminSitePlan({ slug }: { slug: string }) {
  const [data, setData] = useState<AddonsPayload | null>(null);
  const [monthly, setMonthly] = useState('');
  const [setup, setSetup] = useState('');
  const [buyout, setBuyout] = useState('');
  const [note, setNote] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const base = `/api/admin/sites/${encodeURIComponent(slug)}`;

  const load = useCallback(async () => {
    const res = await fetch(`${base}/addons`);
    const json = await res.json().catch(() => null);
    if (!res.ok || !json) {
      setError(json?.error || 'Could not load plan');
      return;
    }
    setData(json);
    if (json.projectKind === 'custom') {
      const b = await fetch(`${base}/billing`);
      const bj: CustomPayload | null = await b.json().catch(() => null);
      if (bj) {
        setMonthly(gbp(bj.custom.monthlyPence));
        setSetup(gbp(bj.custom.setupPence));
        setBuyout(gbp(bj.custom.buyoutPence));
        setNote(bj.custom.note || '');
      }
    }
  }, [base]);

  useEffect(() => {
    setData(null);
    setError('');
    setMessage('');
    setConfirm('');
    void load();
  }, [load]);

  async function send(url: string, method: string, body: unknown, done: string) {
    setBusy(true);
    setError('');
    setMessage('');
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) {
      setError(json?.error || 'Request failed');
      return false;
    }
    setMessage(json?.pagesAdded ? `${done} — ${json.pagesAdded} page(s) added to the site` : done);
    if (json?.pageError) setError(`Add-on enabled, but pages could not be added: ${json.pageError}`);
    await load();
    return true;
  }

  if (!data) return <div className="bc-surface rounded-2xl p-5 text-xs text-[var(--ink-muted)]">{error || 'Loading plan…'}</div>;

  const custom = data.projectKind === 'custom';
  const requested = new Set(data.requests.map((r) => r.addonId));

  return (
    <div className="bc-surface space-y-3 rounded-2xl p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-semibold text-[var(--ink)]">Plan &amp; billing</div>
        <span className="rounded-full border border-[var(--border)] px-2 py-0.5 text-[10px] text-[var(--ink-muted)]">
          {custom ? 'Custom · staff priced' : 'Builder · computed'}
        </span>
      </div>

      <div className="rounded-lg border border-[var(--border)] p-3 text-xs">
        <div className="font-medium text-[var(--ink)]">
          {custom && !data.billing.configured ? 'No price set yet' : `£${data.billing.monthlyGbp}/month`}
          {' · '}
          <span className="text-[var(--ink-muted)]">buyout {data.billing.buyoutGbp > 0 ? `£${data.billing.buyoutGbp}` : 'not set'}</span>
        </div>
        <ul className="mt-1 space-y-0.5 text-[var(--ink-muted)]">
          {data.billing.lines.map((l) => (
            <li key={l.label} className="flex justify-between gap-2">
              <span>{l.label}</span>
              <span>£{l.monthlyGbp}</span>
            </li>
          ))}
        </ul>
      </div>

      {!custom ? (
        <>
          <p className="text-[11px] text-[var(--ink-muted)]">
            Only Bytecrushed staff change add-ons. The price and plan update automatically.
          </p>
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {data.catalogue.map((a) => {
              const on = data.addons.includes(a.id);
              return (
                <li key={a.id} className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={busy}
                      onChange={() =>
                        send(`${base}/addons`, 'PUT', on ? { remove: [a.id] } : { add: [a.id] }, `${a.name} ${on ? 'removed' : 'added'}`)
                      }
                      className="h-3.5 w-3.5 rounded accent-[var(--accent)]"
                    />
                    <span>
                      {a.name} <span className="opacity-60">+£{a.monthlyGbp}/mo</span>
                    </span>
                  </label>
                  {requested.has(a.id) ? <span className="text-[10px] font-medium text-amber-600">requested</span> : null}
                </li>
              );
            })}
          </ul>

          <details className="rounded-lg border border-[var(--border)] p-3 text-xs">
            <summary className="cursor-pointer font-medium text-[var(--ink)]">Convert to custom project</summary>
            <p className="mt-2 text-[11px] text-[var(--ink-muted)]">
              One-way. The builder runtime stops, the project becomes a custom app, and its price and features become
              staff-controlled. Files, data, domains and the owner account are kept.
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              <input value={monthly} onChange={(e) => setMonthly(e.target.value)} placeholder="Monthly £" className="bc-input !py-1.5 !text-xs" />
              <input value={setup} onChange={(e) => setSetup(e.target.value)} placeholder="Setup £ (optional)" className="bc-input !py-1.5 !text-xs" />
              <input value={buyout} onChange={(e) => setBuyout(e.target.value)} placeholder="Buyout £" className="bc-input !py-1.5 !text-xs" />
            </div>
            <div className="mt-2 flex gap-2">
              <input value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder={`Type ${slug} to confirm`} className="bc-input !py-1.5 !text-xs" />
              <button
                type="button"
                disabled={busy || confirm !== slug || !monthly}
                onClick={() => send(`${base}/convert`, 'POST', { confirm, monthlyGbp: monthly, setupGbp: setup, buyoutGbp: buyout }, 'Converted to a custom project')}
                className="bc-btn-primary !px-3 !py-1.5 !text-xs"
              >
                Convert
              </button>
            </div>
          </details>
        </>
      ) : (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            void send(`${base}/billing`, 'PUT', { monthlyGbp: monthly, setupGbp: setup, buyoutGbp: buyout, note }, 'Pricing saved');
          }}
        >
          <div className="grid gap-2 sm:grid-cols-3">
            <label className="space-y-1 text-[11px] text-[var(--ink-muted)]">
              Monthly £
              <input value={monthly} onChange={(e) => setMonthly(e.target.value)} className="bc-input !py-1.5 !text-xs" />
            </label>
            <label className="space-y-1 text-[11px] text-[var(--ink-muted)]">
              Setup £
              <input value={setup} onChange={(e) => setSetup(e.target.value)} className="bc-input !py-1.5 !text-xs" />
            </label>
            <label className="space-y-1 text-[11px] text-[var(--ink-muted)]">
              Buyout £
              <input value={buyout} onChange={(e) => setBuyout(e.target.value)} className="bc-input !py-1.5 !text-xs" />
            </label>
          </div>
          <label className="block space-y-1 text-[11px] text-[var(--ink-muted)]">
            Note shown to the customer
            <input value={note} onChange={(e) => setNote(e.target.value)} className="bc-input !py-1.5 !text-xs" />
          </label>
          <button type="submit" disabled={busy} className="bc-btn-primary !px-3 !py-1.5 !text-xs">
            Save pricing
          </button>
        </form>
      )}

      {message ? <p className="text-[11px] text-emerald-600">{message}</p> : null}
      {error ? <p className="text-[11px] text-red-500">{error}</p> : null}
    </div>
  );
}

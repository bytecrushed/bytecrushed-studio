'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, CheckCircle2, Copy, Mail, Send, Trash2, Webhook } from 'lucide-react';
import { toast } from 'sonner';

const ALL_EVENTS = [
  'order.paid',
  'order.return_requested',
  'booking.created',
  'contact.submitted',
  'newsletter.subscribed',
  'user.registered',
  'job.applied'
];

export function IntegrationsWebhooksTab({ slug, isOwner }: { slug: string; isOwner: boolean }) {
  const qc = useQueryClient();
  const [targetUrl, setTargetUrl] = useState('');
  const [selectedEvents, setSelectedEvents] = useState<string[]>(ALL_EVENTS);
  const [latestSecret, setLatestSecret] = useState('');
  const [resendAudienceId, setResendAudienceId] = useState('');
  const [calcomApiKey, setCalcomApiKey] = useState('');
  const [googleCalId, setGoogleCalId] = useState('');
  const [busy, setBusy] = useState(false);

  const { data } = useQuery({
    queryKey: ['portal-webhooks', slug],
    queryFn: async () => (await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/webhooks`)).json()
  });

  function toggleEvent(ev: string) {
    setSelectedEvents((prev) => (prev.includes(ev) ? prev.filter((x) => x !== ev) : [...prev, ev]));
  }

  async function handleCreateWebhook(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/webhooks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create-webhook', targetUrl, events: selectedEvents })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not create webhook');
      setLatestSecret(out.signingSecret);
      setTargetUrl('');
      toast.success('Signed outbound webhook created!');
      qc.invalidateQueries({ queryKey: ['portal-webhooks', slug] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleTestPing(webhookId: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/webhooks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test-webhook', webhookId })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Ping failed');
      toast.success(`Test ping delivered (HTTP ${out.statusCode || 'network'})`);
      qc.invalidateQueries({ queryKey: ['portal-webhooks', slug] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveIntegrations(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/webhooks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save-integrations',
          resendAudienceId: resendAudienceId || undefined,
          calcomApiKey: calcomApiKey || undefined,
          googleCalendarId: googleCalId || undefined
        })
      });
      if (!res.ok) throw new Error('Could not save integration credentials');
      setResendAudienceId('');
      setCalcomApiKey('');
      setGoogleCalId('');
      toast.success('Integration credentials encrypted & saved in Vault');
      qc.invalidateQueries({ queryKey: ['portal-webhooks', slug] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  const webhooks = data?.webhooks || [];
  const deliveries = data?.deliveries || [];
  const integrations = data?.integrations || {};

  return (
    <div className="space-y-6">
      {/* Module API Integrations (Resend Audiences + Calendar Sync) */}
      <div className="bc-surface rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
          <Calendar className="h-4 w-4 text-[var(--accent-text)]" />
          Newsletter &amp; Calendar API Integrations
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {[
            { label: 'Resend Audiences', ok: integrations.resendAudienceConfigured },
            { label: 'Cal.com Sync', ok: integrations.calcomConfigured },
            { label: 'Google Calendar', ok: integrations.googleCalendarConfigured },
            { label: 'Cloudflare Turnstile', ok: integrations.turnstileConfigured }
          ].map((item) => (
            <span
              key={item.label}
              className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] ${
                item.ok
                  ? 'border-emerald-600/25 bg-emerald-50 dark:border-emerald-500/35 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-[var(--border)] text-[var(--ink-subtle)]'
              }`}
            >
              {item.ok ? <CheckCircle2 className="h-3 w-3" /> : <Mail className="h-3 w-3 opacity-50" />}
              {item.label}
            </span>
          ))}
        </div>

        {isOwner ? (
          <form onSubmit={handleSaveIntegrations} className="grid gap-3 sm:grid-cols-3">
            <input
              value={resendAudienceId}
              onChange={(e) => setResendAudienceId(e.target.value)}
              placeholder="Resend Audience ID (double opt-in)"
              className="bc-input !text-xs"
            />
            <input
              type="password"
              value={calcomApiKey}
              onChange={(e) => setCalcomApiKey(e.target.value)}
              placeholder="Cal.com API Key (encrypted)"
              className="bc-input !text-xs"
            />
            <div className="flex gap-2">
              <input
                value={googleCalId}
                onChange={(e) => setGoogleCalId(e.target.value)}
                placeholder="Google Calendar ID"
                className="bc-input flex-1 !text-xs"
              />
              <button type="submit" disabled={busy} className="bc-btn-primary !px-3 !text-xs">
                Save
              </button>
            </div>
          </form>
        ) : null}
      </div>

      {/* Cross-Module Signed Outbound Webhooks */}
      <div className="bc-surface rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
          <Webhook className="h-4 w-4 text-[var(--accent-text)]" />
          Signed Outbound Webhooks (Zapier · Make · Slack · CRMs)
        </div>
        <p className="text-xs text-[var(--ink-muted)]">
          Every webhook is signed with HMAC-SHA256 (`x-bytecrushed-signature`), retried up to 3 times on 5xx errors, and
          logged below.
        </p>

        {isOwner ? (
          <form onSubmit={handleCreateWebhook} className="space-y-3">
            <input
              type="url"
              required
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://hooks.zapier.com/hooks/catch/..."
              className="bc-input"
            />
            <div className="flex flex-wrap gap-2">
              {ALL_EVENTS.map((ev) => (
                <label
                  key={ev}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-[11px]"
                >
                  <input
                    type="checkbox"
                    checked={selectedEvents.includes(ev)}
                    onChange={() => toggleEvent(ev)}
                  />
                  <span className="font-mono-label">{ev}</span>
                </label>
              ))}
            </div>
            <button type="submit" disabled={busy} className="bc-btn-accent !text-xs">
              Create Signed Webhook
            </button>
          </form>
        ) : null}

        {latestSecret ? (
          <div className="flex items-center gap-2 rounded-lg border border-[var(--accent-border)] bg-[var(--bg)] p-3 text-xs">
            <span className="text-[var(--ink-muted)]">Signing Secret (save now):</span>
            <code className="font-mono-label flex-1 truncate text-[var(--accent-text)]">{latestSecret}</code>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(latestSecret);
                toast.success('Copied signing secret');
              }}
              className="bc-btn-outline !px-2 !py-1 !text-xs"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        <div className="divide-y divide-[var(--border)]">
          {webhooks.map((wh: any) => (
            <div key={wh.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
              <div className="min-w-0 flex-1">
                <div className="font-mono-label truncate font-semibold text-[var(--ink)]">{wh.targetUrl}</div>
                <div className="mt-1 text-[11px] text-[var(--ink-subtle)]">
                  Secret: {wh.signingSecretPreview} · Events: {wh.events.join(', ')}
                </div>
              </div>
              {isOwner ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleTestPing(wh.id)}
                    className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
                  >
                    <Send className="h-3 w-3" />
                    Test Ping
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/webhooks?id=${encodeURIComponent(wh.id)}`, {
                        method: 'DELETE'
                      });
                      toast.success('Webhook deleted');
                      qc.invalidateQueries({ queryKey: ['portal-webhooks', slug] });
                    }}
                    className="text-[var(--ink-subtle)] hover:text-[var(--danger)] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </div>

      {/* Delivery Log */}
      <div className="bc-surface rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[var(--ink)]">Recent Webhook Deliveries ({deliveries.length})</h3>
        {deliveries.length === 0 ? (
          <p className="text-xs text-[var(--ink-subtle)]">No outbound webhook deliveries recorded yet.</p>
        ) : (
          <div className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--bg)] text-xs">
            {deliveries.slice(0, 20).map((d: any) => (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                <div>
                  <span className="font-mono-label font-semibold text-[var(--accent-text)]">{d.event_name}</span>
                  <span className="ml-2 text-[var(--ink-subtle)]">{d.response_body || 'OK'}</span>
                </div>
                <span
                  className={`font-mono-label rounded border px-2 py-0.5 text-[10px] ${
                    d.status_code >= 200 && d.status_code < 300
                      ? 'border-emerald-600/30 bg-emerald-50 text-emerald-700 dark:text-emerald-300 dark:border-emerald-500/35 dark:bg-emerald-500/10 dark:text-emerald-300'
                      : 'border-[var(--danger)]/40 text-[var(--danger)]'
                  }`}
                >
                  HTTP {d.status_code || 'ERR'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

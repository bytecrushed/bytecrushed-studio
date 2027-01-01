'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  LineChart
} from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from './ConfirmDialog';

export function BillingBuyoutTab({ slug, isOwner }: { slug: string; isOwner: boolean }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [buyoutConfirmOpen, setBuyoutConfirmOpen] = useState(false);
  const [keepEmailOnBuyout, setKeepEmailOnBuyout] = useState(false);
  const [buyoutResult, setBuyoutResult] = useState<{
    buyoutDownloadUrl: string;
    buyoutGraceEndsAt: string;
    sizeBytes: number;
    filesCount: number;
  } | null>(null);

  const { data } = useQuery({
    queryKey: ['portal-billing', slug],
    queryFn: async () => (await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/billing`)).json()
  });

  const billing = data?.billing || {};
  const emailBilling = billing?.email || null;
  const analytics = data?.analytics || {};

  async function runBillingAction(payload: Record<string, any>) {
    setBusy(true);
    try {
      const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/billing`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Billing action failed');
      return out;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed');
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function handleOpenStripePortal() {
    const out = await runBillingAction({ action: 'open-billing-portal' });
    if (out?.url) {
      window.open(out.url, '_blank', 'noopener,noreferrer');
    }
  }

  async function handleActivatePlan() {
    const out = await runBillingAction({ action: 'activate-subscription' });
    if (out) {
      toast.success('Your plan is active again');
      qc.invalidateQueries({ queryKey: ['portal-billing', slug] });
      qc.invalidateQueries({ queryKey: ['portal-overview', slug] });
    }
  }

  async function handleRequestAddon(addonId: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/addons`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ addonId })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not send the request');
      toast.success('Request sent to Bytecrushed');
      qc.invalidateQueries({ queryKey: ['portal-billing', slug] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmBuyout() {
    setBuyoutConfirmOpen(false);
    const out = await runBillingAction({ action: 'complete-buyout', keepEmail: keepEmailOnBuyout });
    if (out?.buyoutDownloadUrl) {
      setBuyoutResult(out);
      toast.success('Full-code standalone buyout zip generated! Workspace access has closed cleanly.');
    }
  }

  return (
    <div className="space-y-6">
      {billing.status === 'past_due' || billing.status === 'suspended' ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-50 dark:border-amber-400/35 dark:bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
          <div>
            <strong className="block text-sm">
              {billing.status === 'suspended'
                ? 'Hosting Subscription Suspended'
                : 'Payment Past Due — 14-Day Grace Period Active'}
            </strong>
            <p className="mt-1">
              {billing.status === 'suspended'
                ? 'Workspace edits are paused and visitors see a polite holding page until payment is updated. Inbound business email continues flowing during the 30-day retention window.'
                : `Your website stays live during the 14-day grace period (ends ${billing.graceEndsAt ? new Date(billing.graceEndsAt).toLocaleDateString('en-GB') : 'soon'}). Update your card to prevent interruption.`}
            </p>
          </div>
        </div>
      ) : null}

      {/* Managed Hosting Plan */}
      <div className="bc-surface rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-[var(--accent-text)]">
              <CreditCard className="h-4 w-4" />
              <span className="font-mono-label">Managed Hosting &amp; Billing</span>
            </div>
            <h3 className="mt-1 text-lg font-semibold text-[var(--ink)]">
              {billing.planName || 'Bytecrushed Website'}
              {billing.priceConfigured === false ? ' — price being set by Bytecrushed' : ` — £${billing.monthlyGbp}/month`}
              {emailBilling && emailBilling.emailMonthlyGbp > 0
                ? ` + £${emailBilling.emailMonthlyGbp}/mo email`
                : ''}
            </h3>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Status: <span className="font-mono-label text-[var(--ink)]">{billing.status || 'active'}</span>{' '}
              · Includes always-on hosting, Cloudflare SSL, 30-day R2 backups, and bytecrushed workspace updates.
            </p>
            {emailBilling ? (
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                Business Email ({emailBilling.domain}): {emailBilling.standardSeats} Standard · {emailBilling.proSeats} Pro (£{emailBilling.emailMonthlyGbp}/mo)
              </p>
            ) : null}
          </div>

          {isOwner ? (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={handleOpenStripePortal} disabled={busy} className="bc-btn-outline !text-xs">
                Stripe Billing Portal
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
              {billing.status !== 'active' ? (
                <button
                  type="button"
                  onClick={handleActivatePlan}
                  disabled={busy}
                  className="bc-btn-accent !text-xs"
                >
                  Restore Active Plan
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {/* Read-only plan breakdown. Only Bytecrushed staff change add-ons; the price follows automatically. */}
      <div className="bc-surface rounded-xl p-6 space-y-3">
        <div className="font-mono-label text-xs text-[var(--accent-text)]">Your plan</div>
        <ul className="space-y-1 text-xs text-[var(--ink-muted)]">
          {(billing.lines || []).map((line: { label: string; monthlyGbp: number }) => (
            <li key={line.label} className="flex justify-between gap-3">
              <span>{line.label}</span>
              <span className="text-[var(--ink)]">£{line.monthlyGbp}/mo</span>
            </li>
          ))}
        </ul>
        {billing.note ? <p className="text-xs text-[var(--ink-muted)]">{billing.note}</p> : null}
        {billing.projectKind === 'custom' ? (
          <p className="text-xs text-[var(--ink-muted)]">Your plan is set up by Bytecrushed. Message us in chat to change it.</p>
        ) : (billing.availableAddons || []).length ? (
          <div className="space-y-2 border-t border-[var(--border)] pt-3">
            <p className="text-xs text-[var(--ink-muted)]">Want more? Request an add-on and Bytecrushed will switch it on. Your price updates automatically.</p>
            <div className="flex flex-wrap gap-2">
              {billing.availableAddons.map((a: { id: string; name: string; monthlyGbp: number }) => {
                const pending = (billing.pendingAddonRequests || []).includes(a.id);
                return (
                  <button
                    key={a.id}
                    type="button"
                    disabled={!isOwner || pending || busy}
                    onClick={() => handleRequestAddon(a.id)}
                    className="bc-btn-outline !text-xs"
                  >
                    {pending ? `${a.name} requested` : `Request ${a.name} (+£${a.monthlyGbp}/mo)`}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>

      {/* Embedded Privacy-First Web Analytics & Automatic SEO */}
      <div className="bc-surface rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-xs text-[var(--accent-text)]">
          <LineChart className="h-4 w-4" />
          <span className="font-mono-label">Web Analytics &amp; Technical SEO</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3.5">
            <div className="font-semibold text-[var(--ink)]">Cloudflare Web Analytics</div>
            <p className="mt-1 text-[var(--ink-muted)]">
              {analytics.cloudflareAnalyticsTag
                ? `Active beacon (${analytics.cloudflareAnalyticsTag.slice(0, 12)}…)`
                : 'Auto-enabled when custom domain NS is verified.'}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3.5">
            <div className="font-semibold text-[var(--ink)]">Plausible / Umami</div>
            <p className="mt-1 text-[var(--ink-muted)]">
              {analytics.plausibleDomain || analytics.umamiWebsiteId
                ? `Connected (${analytics.plausibleDomain || analytics.umamiWebsiteId})`
                : 'Supported automatically via site env config.'}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3.5">
            <div className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Automatic Technical SEO
            </div>
            <p className="mt-1 text-[var(--ink-muted)]">
              Dynamic <code>/sitemap.xml</code>, <code>/robots.txt</code>, and Schema.org JSON-LD enabled.
            </p>
          </div>
        </div>
      </div>

      {/* One-Click Full-Code Zip Buyout. Custom projects need a staff-set buyout price first. */}
      {isOwner && (billing.projectKind !== 'custom' || billing.buyoutGbp > 0) ? (
        <div className="bc-surface rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs text-[var(--accent-text)]">
            <Archive className="h-4 w-4" />
            <span className="font-mono-label">One-Click Full-Code Zip Buyout</span>
          </div>
          <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
            Want to self-host independently? Complete a one-time buyout (£{billing.buyoutGbp}) to download{' '}
            {billing.projectKind === 'custom' ? (
              <>
                your application source, <code>data/</code> folder and an environment template listing the settings to
                configure (secrets are never included).
              </>
            ) : (
              <>
                a 100% standalone plain-JavaScript Next.js archive containing your full website, SQLite{' '}
                <code>data/site.db</code>, all R2 images localised into <code>public/uploads/</code>, and a handover{' '}
                <code>README.md</code> &amp; <code>.env.example</code>.
              </>
            )}{' '}
            Workspace editing closes immediately while your live site stays online for a{' '}
            <strong>14-day migration grace period</strong>.
          </p>

          {emailBilling ? (
            <label className="flex items-start gap-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 text-xs text-[var(--ink-muted)] cursor-pointer">
              <input
                type="checkbox"
                checked={keepEmailOnBuyout}
                onChange={(e) => setKeepEmailOnBuyout(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                <strong className="text-[var(--ink)]">Keep bytecrushed Business Email active</strong> (£{emailBilling.emailMonthlyGbp}/mo recurring subscription). Leave unchecked to migrate your mailboxes off within a 30-day email grace window.
              </span>
            </label>
          ) : null}

          {buyoutResult ? (
            <div className="rounded-xl border border-emerald-600/25 bg-emerald-50 dark:border-emerald-500/35 dark:bg-emerald-500/10 p-4 space-y-3 text-xs">
              <div className="font-semibold text-emerald-700 dark:text-emerald-300">
                Buyout Complete — {buyoutResult.filesCount} files bundled ({(buyoutResult.sizeBytes / 1024).toFixed(1)} KB)
              </div>
              <p className="text-[var(--ink-muted)]">
                Your live website remains hosted until{' '}
                {new Date(buyoutResult.buyoutGraceEndsAt).toLocaleDateString('en-GB')}. Download your standalone zip now:
              </p>
              <a href={buyoutResult.buyoutDownloadUrl} className="bc-btn-accent inline-flex !text-xs">
                <Download className="h-3.5 w-3.5" />
                Download Standalone Next.js ZIP
              </a>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setBuyoutConfirmOpen(true)}
              disabled={busy}
              className="bc-btn-outline !text-xs"
            >
              <Archive className="h-3.5 w-3.5" />
              Complete One-Click Code Buyout (£{billing.buyoutGbp})
            </button>
          )}
        </div>
      ) : null}

      <ConfirmDialog
        open={buyoutConfirmOpen}
        onOpenChange={setBuyoutConfirmOpen}
        title="Complete One-Click Full-Code Buyout?"
        description={
          emailBilling
            ? keepEmailOnBuyout
              ? 'This generates your standalone Next.js zip, closes workspace editing immediately, starts a 14-day website grace period, and keeps your Business Email subscription active.'
              : 'This generates your standalone Next.js zip, closes workspace editing immediately, starts a 14-day website grace period, and starts a 30-day email migration grace period.'
            : 'This generates your standalone Next.js zip with all images localised, closes bytecrushed workspace editing access immediately, and starts your 14-day live hosting migration grace period.'
        }
        confirmLabel="Confirm Buyout & Generate ZIP"
        destructive={false}
        onConfirm={handleConfirmBuyout}
      />
    </div>
  );
}

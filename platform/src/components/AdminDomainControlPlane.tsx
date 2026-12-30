'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Cloud,
  Copy,
  ExternalLink,
  Globe,
  HardDriveUpload,
  Lock,
  MailCheck,
  RotateCcw,
  ShieldCheck
} from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/portal/ConfirmDialog';

export function AdminDomainControlPlane({
  slug,
  siteName,
  embedded = false
}: {
  slug: string;
  siteName: string;
  embedded?: boolean;
}) {
  const [data, setData] = useState<any>(null);
  const [domainInput, setDomainInput] = useState('');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState<{ id: string; filename: string } | null>(null);

  async function refresh() {
    const res = await fetch(`/api/admin/sites/${encodeURIComponent(slug)}/domain`);
    const out = await res.json();
    if (res.ok) {
      setData(out);
      setDomainInput(out.domain?.domain || '');
    }
  }

  useEffect(() => {
    setData(null);
    setDomainInput('');
    refresh();
  }, [slug]);

  async function runAction(payload: Record<string, any>, successMsg: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/sites/${encodeURIComponent(slug)}/domain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const out = await res.json();
      if (!res.ok || out.ok === false) {
        throw new Error(out.error || out.message || 'Operation failed');
      }
      toast.success(successMsg);
      await refresh();
      return out;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
      return null;
    } finally {
      setBusy(false);
    }
  }

  const domain = data?.domain;
  const site = data?.site;
  const offsiteBackups = data?.offsiteBackups || [];

  return (
    <div className={embedded ? 'text-[var(--ink)]' : 'min-h-screen bg-[var(--bg)] text-[var(--ink)]'}>
      {!embedded ? (
        <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)] px-5 py-3.5">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Link href="/admin" className="bc-btn-outline !px-2.5 !py-1.5 !text-xs">
                <ArrowLeft className="h-3.5 w-3.5" />
                Admin
              </Link>
              <div>
                <h1 className="text-sm font-semibold">Cloudflare Control Plane, R2 &amp; Staging · {siteName}</h1>
                <p className="font-mono-label text-[11px] text-[var(--ink-subtle)]">
                  /{slug} · Cloudflare: {data?.modes?.cloudflareLive ? 'Live API' : 'Simulated Dev'} · R2:{' '}
                  {data?.modes?.r2Live ? 'Live Bucket' : 'Local Mirror'}
                </p>
              </div>
            </div>

            <Link href={`/admin/builder/${slug}`} className="bc-btn-outline !px-3 !py-1.5 !text-xs">
              Open Builder
            </Link>
          </div>
        </header>
      ) : (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--surface)] px-5 py-3.5 shadow-xs">
          <div>
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              Domains, Cloudflare SSL &amp; Offsite Backups · {siteName}
            </h2>
            <p className="font-mono-label text-[11px] text-[var(--ink-subtle)]">
              /{slug} · Cloudflare: {data?.modes?.cloudflareLive ? 'Live API' : 'Simulated Dev'} · R2:{' '}
              {data?.modes?.r2Live ? 'Live Bucket' : 'Local Mirror'}
            </p>
          </div>
        </div>
      )}

      <main className={embedded ? 'grid gap-6 lg:grid-cols-12' : 'mx-auto grid max-w-6xl gap-6 px-5 py-8 lg:grid-cols-12'}>
        {/* Left: Cloudflare Nameserver Control Plane + Resend + Turnstile + Analytics */}
        <section className="space-y-6 lg:col-span-7">
          <div className="bc-surface rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs text-[var(--accent-text)]">
              <Globe className="h-4 w-4" />
              <span className="font-mono-label">
                Cloudflare Nameserver Control Plane
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
              Create a Zone, send the client 2 nameservers, and click Verify &amp; Provision to automate HTTPS Strict,
              Tunnel ingress, WAF, branded Resend DKIM/SPF/DMARC, Turnstile, and Web Analytics. Cloudflare Email
              Routing is strictly skipped so existing Google Workspace / Microsoft 365 MX records stay safe.
            </p>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await runAction(
                  { action: 'create-zone', domain: domainInput },
                  `Cloudflare Zone created for ${domainInput}`
                );
              }}
              className="flex flex-wrap gap-2"
            >
              <input
                type="text"
                required
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                placeholder="clientbusiness.co.uk"
                className="bc-input flex-1"
              />
              <button type="submit" disabled={busy} className="bc-btn-primary !text-xs">
                <Cloud className="h-3.5 w-3.5" />
                {domain ? 'Update Zone' : 'Create Cloudflare Zone'}
              </button>
            </form>

            {domain ? (
              <div className="space-y-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{domain.domain}</p>
                    <p className="font-mono-label text-[11px] text-[var(--ink-subtle)]">Zone ID: {domain.zoneId}</p>
                  </div>
                  {domain.nsVerifiedAt ? (
                    <span className="inline-flex items-center gap-1 rounded border border-emerald-600/25 bg-emerald-50 dark:border-emerald-500/35 dark:bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Delegated &amp; Provisioned
                    </span>
                  ) : (
                    <span className="font-mono-label rounded border border-[var(--accent-border)] px-2.5 py-1 text-[10px] text-[var(--accent-text)]">
                      Awaiting NS Delegation
                    </span>
                  )}
                </div>

                <div>
                  <p className="font-mono-label text-[10px] text-[var(--ink-subtle)]">
                    Give These 2 Nameservers To Your Client
                  </p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {(domain.nameservers || []).map((ns: string) => (
                      <div
                        key={ns}
                        className="flex items-center justify-between rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs"
                      >
                        <code className="font-mono-label text-[var(--accent-text)]">{ns}</code>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(ns);
                            toast.success(`Copied ${ns}`);
                          }}
                          className="text-[var(--ink-subtle)] hover:text-[var(--ink)] cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      { action: 'verify-and-provision' },
                      'Verified NS & provisioned HTTPS, Tunnel, Resend DKIM/SPF/DMARC, Turnstile & Web Analytics!'
                    )
                  }
                  className="bc-btn-accent w-full !text-xs"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Verify Nameservers &amp; Auto-Provision Live Edge Stack
                </button>

                {domain.nsVerifiedAt ? (
                  <div className="grid gap-2 border-t border-[var(--border)] pt-3 text-xs sm:grid-cols-2">
                    <div className="rounded border border-[var(--border)] bg-[var(--surface)] p-2.5">
                      <div className="flex items-center gap-1.5 font-medium text-[var(--ink)]">
                        <MailCheck className="h-3.5 w-3.5 text-emerald-400" />
                        Resend Branded Email
                      </div>
                      <p className="font-mono-label mt-1 truncate text-[10px] text-[var(--ink-muted)]">
                        ID: {domain.resendDomainId || 'Verified'} · Client MX Untouched
                      </p>
                    </div>
                    <div className="rounded border border-[var(--border)] bg-[var(--surface)] p-2.5">
                      <div className="font-medium text-[var(--ink)]">Turnstile &amp; Analytics</div>
                      <p className="font-mono-label mt-1 truncate text-[10px] text-[var(--ink-muted)]">
                        TS: {domain.turnstileSiteKey?.slice(0, 16)}… · RUM: {domain.analyticsSiteTag?.slice(0, 12)}…
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Cloudflare R2 30-Day Off-Site Backups */}
          <div className="bc-surface rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs text-[var(--accent-text)]">
                  <HardDriveUpload className="h-4 w-4" />
                  <span className="font-mono-label">
                    Cloudflare R2 30-Day Off-Site Backups
                  </span>
                </div>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  Encrypted off-site SQLite snapshots stored privately in R2 with 30-day retention and 1-click restore.
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction({ action: 'backup-r2' }, 'Uploaded 30-day off-site R2 SQLite backup!')}
                className="bc-btn-primary shrink-0 !px-3 !py-1.5 !text-xs"
              >
                Run R2 Backup
              </button>
            </div>

            {offsiteBackups.length === 0 ? (
              <p className="text-xs text-[var(--ink-subtle)]">No off-site R2 snapshots uploaded yet.</p>
            ) : (
              <div className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--bg)]">
                {offsiteBackups.map((b: any) => (
                  <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                    <div>
                      <div className="font-mono-label text-[var(--ink)]">{b.filename}</div>
                      <div className="text-[11px] text-[var(--ink-subtle)]">
                        {(b.sizeBytes / 1024).toFixed(1)} KB · {b.source} ·{' '}
                        {new Date(b.createdAt).toLocaleString('en-GB')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRestoreTarget({ id: b.id, filename: b.filename })}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right: Passcode-Protected Client Staging & Launch Approval */}
        <aside className="space-y-6 lg:col-span-5">
          <div className="bc-surface rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs text-[var(--accent-text)]">
              <Lock className="h-4 w-4" />
              <span className="font-mono-label">
                Passcode-Protected Client Staging
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
              Share a private staging preview URL (`preview.bytecrushed.com/{slug}`) protected by a passcode. Clients
              can click through every page and press <strong>Approve for Launch</strong> in one click.
            </p>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await runAction(
                  { action: 'set-staging-passcode', passcode: passcodeInput },
                  'Staging passcode saved! Preview link is ready to share.'
                );
                setPasscodeInput('');
              }}
              className="space-y-3"
            >
              <input
                type="text"
                required
                minLength={4}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="Set or rotate staging passcode (e.g. alder2027)"
                className="bc-input"
              />
              <button type="submit" disabled={busy} className="bc-btn-primary w-full !text-xs">
                Save Staging Passcode
              </button>
            </form>

            {site?.hasStagingPasscode ? (
              <div className="space-y-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--ink-muted)]">Staging URL</span>
                  <Link
                    href={site.previewPath}
                    target="_blank"
                    className="inline-flex items-center gap-1 font-medium text-[var(--accent-text)] hover:underline"
                  >
                    Open Preview
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
                <code className="font-mono-label block truncate rounded bg-[var(--surface)] px-2.5 py-1.5 text-[11px] text-[var(--ink)]">
                  {site.previewUrl}
                </code>

                <div className="border-t border-[var(--border)] pt-3">
                  {site.approvedForLaunchAt ? (
                    <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold">
                      <CheckCircle2 className="h-4 w-4" />
                      Client Approved for Launch on {new Date(site.approvedForLaunchAt).toLocaleString('en-GB')}
                    </div>
                  ) : (
                    <p className="text-[var(--ink-subtle)]">Awaiting client click on &ldquo;Approve for Launch&rdquo;.</p>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </aside>
      </main>

      <ConfirmDialog
        open={Boolean(restoreTarget)}
        onOpenChange={(o) => !o && setRestoreTarget(null)}
        title="Restore off-site R2 backup?"
        description={`Restore "${restoreTarget?.filename}" from R2 onto live site.db? A fresh pre-restore snapshot will be uploaded to R2 automatically first.`}
        confirmLabel="Restore from R2"
        destructive={false}
        onConfirm={async () => {
          if (!restoreTarget) return;
          await runAction(
            { action: 'restore-r2', backupId: restoreTarget.id },
            'Restored database cleanly from R2 backup!'
          );
          setRestoreTarget(null);
        }}
      />
    </div>
  );
}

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
        <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)] px-5 py-3">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Link href="/workspace" className="bc-btn-outline !px-2.5 !py-1.5 !text-xs">
                <ArrowLeft className="h-3.5 w-3.5" />
                Admin
              </Link>
              <span className="text-sm font-semibold">{siteName}</span>
              <span className="font-mono-label text-[11px] text-[var(--ink-subtle)]">/{slug}</span>
            </div>

            <Link href={`/admin/builder/${slug}`} className="bc-btn-outline !px-3 !py-1.5 !text-xs">
              Builder
            </Link>
          </div>
        </header>
      ) : null}

      <main className={embedded ? 'grid gap-4 lg:grid-cols-12' : 'mx-auto grid max-w-6xl gap-5 px-5 py-6 lg:grid-cols-12'}>
        {/* Left: Cloudflare Domain + R2 Backups */}
        <section className="space-y-4 lg:col-span-7">
          <div className="bc-surface space-y-3.5 rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                <Globe className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span>Domain &amp; Edge</span>
              </div>
              <span className="font-mono-label text-[10px] text-[var(--ink-subtle)]">
                CF {data?.modes?.cloudflareLive ? 'Live' : 'Dev'} · R2 {data?.modes?.r2Live ? 'Live' : 'Local'}
              </span>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await runAction(
                  { action: 'create-zone', domain: domainInput },
                  `Zone created for ${domainInput}`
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
                className="bc-input flex-1 !py-1.5 !text-xs"
              />
              <button type="submit" disabled={busy} className="bc-btn-primary !px-3.5 !py-1.5 !text-xs">
                <Cloud className="h-3.5 w-3.5" />
                {domain ? 'Update' : 'Add Zone'}
              </button>
            </form>

            {domain ? (
              <div className="space-y-3 rounded-xl bg-[var(--bg)] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">{domain.domain}</span>
                    <span className="font-mono-label text-[10px] text-[var(--ink-subtle)]">
                      {domain.zoneId}
                    </span>
                  </div>
                  {domain.nsVerifiedAt ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                      <CheckCircle2 className="h-3 w-3" />
                      Active
                    </span>
                  ) : (
                    <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-[10px] font-medium text-[var(--accent-text)]">
                      Pending NS
                    </span>
                  )}
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  {(domain.nameservers || []).map((ns: string) => (
                    <div
                      key={ns}
                      className="flex items-center justify-between rounded-lg bg-[var(--surface)] px-3 py-1.5 text-xs"
                    >
                      <code className="font-mono-label text-[var(--accent-text)]">{ns}</code>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(ns);
                          toast.success(`Copied ${ns}`);
                        }}
                        title="Copy"
                        className="cursor-pointer text-[var(--ink-subtle)] hover:text-[var(--ink)]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      { action: 'verify-and-provision' },
                      'Verified NS & provisioned edge stack'
                    )
                  }
                  className="bc-btn-accent w-full !py-1.5 !text-xs"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Verify &amp; Provision
                </button>

                {domain.nsVerifiedAt ? (
                  <div className="flex flex-wrap gap-1.5 border-t border-[var(--border)] pt-2.5 text-[11px]">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-[var(--ink)]">
                      <MailCheck className="h-3 w-3 text-[var(--success)]" />
                      Resend (send.*)
                    </span>
                    <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-[var(--ink)]">
                      Turnstile
                    </span>
                    <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-[var(--ink)]">
                      Analytics
                    </span>
                    <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-[var(--accent-text)]">
                      Email: {data?.emailDomain?.status || (domain.externalMxOverride ? 'external_override' : 'pending')}
                    </span>
                  </div>
                ) : null}

                {/* Super-Admin Rare Exception & Rollback Controls */}
                <details className="border-t border-[var(--border)] pt-2.5 text-xs">
                  <summary className="cursor-pointer font-mono-label text-[10px] text-[var(--ink-subtle)] hover:text-[var(--ink)]">
                    Advanced Email Controls (Super-Admin)
                  </summary>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const res = await fetch('/api/admin/email', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              action: 'set-external-mx-override',
                              slug,
                              enabled: !domain.externalMxOverride
                            })
                          });
                          const out = await res.json();
                          if (!res.ok) throw new Error(out.error || 'Failed');
                          toast.success(`External MX override ${out.externalMxOverride ? 'enabled' : 'disabled'}`);
                          await refresh();
                        } catch (err) {
                          toast.error(err instanceof Error ? err.message : 'Failed');
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
                    >
                      {domain.externalMxOverride ? 'Disable External MX Override' : 'Preserve External MX Override'}
                    </button>

                    {data?.emailDomain?.mxCutoverAt ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            const res = await fetch('/api/admin/email', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ action: 'revert-mx', slug })
                            });
                            const out = await res.json();
                            if (!res.ok) throw new Error(out.error || 'Revert failed');
                            toast.warning(out.warning || 'MX records reverted to snapshot.');
                            await refresh();
                          } catch (err) {
                            toast.error(err instanceof Error ? err.message : 'Revert failed');
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="bc-btn-outline !px-2.5 !py-1 !text-[11px] text-amber-700 dark:text-amber-300"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Revert MX to Snapshot
                      </button>
                    ) : null}
                  </div>
                </details>
              </div>
            ) : null}
          </div>

          {/* R2 Backups */}
          <div className="bc-surface space-y-3 rounded-2xl p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                <HardDriveUpload className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span>R2 Backups ({offsiteBackups.length})</span>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction({ action: 'backup-r2' }, 'Uploaded R2 backup')}
                className="bc-btn-primary shrink-0 !px-3 !py-1.5 !text-xs"
              >
                Backup
              </button>
            </div>

            {offsiteBackups.length === 0 ? (
              <p className="text-[11px] text-[var(--ink-subtle)]">No backups yet.</p>
            ) : (
              <div className="divide-y divide-[var(--border)] rounded-xl bg-[var(--bg)]">
                {offsiteBackups.map((b: any) => (
                  <div key={b.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-mono-label truncate text-[11px] text-[var(--ink)]">
                        {b.filename}
                      </div>
                      <div className="text-[10px] text-[var(--ink-subtle)]">
                        {(b.sizeBytes / 1024).toFixed(1)} KB · {new Date(b.createdAt).toLocaleDateString('en-GB')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRestoreTarget({ id: b.id, filename: b.filename })}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-xs font-medium text-[var(--accent-text)] hover:underline"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right: Staging Passcode */}
        <aside className="lg:col-span-5">
          <div className="bc-surface space-y-3.5 rounded-2xl p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
              <Lock className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              <span>Staging Passcode</span>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await runAction(
                  { action: 'set-staging-passcode', passcode: passcodeInput },
                  'Staging passcode saved'
                );
                setPasscodeInput('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                required
                minLength={4}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="Passcode..."
                className="bc-input flex-1 !py-1.5 !text-xs"
              />
              <button type="submit" disabled={busy} className="bc-btn-primary !px-3.5 !py-1.5 !text-xs">
                Save
              </button>
            </form>

            {site?.hasStagingPasscode ? (
              <div className="space-y-2.5 rounded-xl bg-[var(--bg)] p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <code className="font-mono-label truncate text-[11px] text-[var(--ink)]">
                    {site.previewUrl}
                  </code>
                  <Link
                    href={site.previewPath}
                    target="_blank"
                    title="Open preview"
                    className="inline-flex shrink-0 items-center gap-1 font-medium text-[var(--accent-text)] hover:underline"
                  >
                    Open
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>

                <div className="border-t border-[var(--border)] pt-2">
                  {site.approvedForLaunchAt ? (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--success)]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approved · {new Date(site.approvedForLaunchAt).toLocaleDateString('en-GB')}
                    </span>
                  ) : (
                    <span className="text-[11px] text-[var(--ink-subtle)]">Awaiting approval</span>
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

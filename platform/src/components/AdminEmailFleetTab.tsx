'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Mail, RefreshCw, RotateCcw, ShieldOff } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/portal/ConfirmDialog';

export function AdminEmailFleetTab() {
  const qc = useQueryClient();
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [lifecycleBusy, setLifecycleBusy] = useState(false);
  const [revertTarget, setRevertTarget] = useState<{ slug: string; domain: string } | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['admin-email-fleet'],
    queryFn: async () => {
      const res = await fetch('/api/admin/email');
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not load email fleet');
      return out;
    }
  });

  async function runAdminAction(payload: Record<string, any>, successMsg?: string) {
    setBusySlug(payload.slug || '__global__');
    try {
      const res = await fetch('/api/admin/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Operation failed');
      if (out.warning) {
        toast.warning(`${successMsg || 'Updated'} — ${out.warning}`);
      } else if (successMsg) {
        toast.success(successMsg);
      }
      await qc.invalidateQueries({ queryKey: ['admin-email-fleet'] });
      return out;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
      return null;
    } finally {
      setBusySlug(null);
    }
  }

  async function handleRunLifecycle() {
    setLifecycleBusy(true);
    try {
      const res = await fetch('/api/admin/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'run-lifecycle' })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Lifecycle tick failed');
      toast.success(
        `Lifecycle evaluated: ${out.suspendedSlugs?.length || 0} suspended, ${out.emailDeletedMailboxes?.length || 0} mailboxes removed`
      );
      refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Lifecycle failed');
    } finally {
      setLifecycleBusy(false);
    }
  }

  const fleet: Array<any> = data?.fleet || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-[var(--ink)]">Business Email Fleet</h2>
          <p className="text-xs text-[var(--ink-muted)]">
            Monitor client email domains, mailbox counts, IMAP migrations, external-MX overrides, and MX rollbacks.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={lifecycleBusy}
            onClick={handleRunLifecycle}
            className="bc-btn-outline !py-1.5 !text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${lifecycleBusy ? 'animate-spin' : ''}`} />
            Run Lifecycle Tick
          </button>
          <button
            type="button"
            onClick={() => refetch()}
            className="bc-btn-outline !py-1.5 !text-xs"
          >
            Refresh
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="bc-surface rounded-2xl p-8 text-center text-xs text-[var(--ink-muted)]">
          Loading email fleet…
        </div>
      ) : fleet.length === 0 ? (
        <div className="bc-surface rounded-2xl p-10 text-center text-xs text-[var(--ink-subtle)]">
          <Mail className="mx-auto mb-2 h-5 w-5 opacity-60" />
          No business email domains provisioned yet.
        </div>
      ) : (
        <div className="space-y-3">
          {fleet.map((row) => (
            <div key={row.id} className="bc-surface rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--ink)]">{row.domain}</span>
                    <span className="font-mono-label text-[10px] text-[var(--ink-subtle)]">
                      /{row.siteSlug}
                    </span>
                    <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono-label text-[10px] text-[var(--accent-text)]">
                      {row.status}
                    </span>
                    {row.externalMxOverride ? (
                      <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 font-mono-label text-[10px] text-amber-700 dark:text-amber-300">
                        External MX Override
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    {row.siteName} · {row.provider} (cluster {row.cluster.toUpperCase()}) · {row.mailboxCount} mailboxes
                    ({row.standardCount} std, {row.proCount} pro
                    {row.suspendedCount > 0 ? `, ${row.suspendedCount} suspended` : ''}) · Previous:{' '}
                    <span className="capitalize">{String(row.detectedProvider || 'none').replace('_', ' ')}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busySlug === row.siteSlug}
                    onClick={() =>
                      runAdminAction(
                        {
                          action: 'set-external-mx-override',
                          slug: row.siteSlug,
                          enabled: !row.externalMxOverride
                        },
                        `External MX override ${row.externalMxOverride ? 'disabled' : 'enabled'} for ${row.domain}`
                      )
                    }
                    className="bc-btn-outline !px-3 !py-1.5 !text-xs"
                  >
                    <ShieldOff className="h-3.5 w-3.5" />
                    {row.externalMxOverride ? 'Disable MX Override' : 'External MX Override'}
                  </button>
                  {row.mxCutoverAt ? (
                    <button
                      type="button"
                      disabled={busySlug === row.siteSlug}
                      onClick={() => setRevertTarget({ slug: row.siteSlug, domain: row.domain })}
                      className="bc-btn-outline !px-3 !py-1.5 !text-xs text-amber-700 dark:text-amber-300"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Revert MX
                    </button>
                  ) : null}
                </div>
              </div>

              {row.failedMigrationCount > 0 ? (
                <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-50 dark:bg-red-500/10 p-3 text-xs text-red-800 dark:text-red-200">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <div>
                    <strong>{row.failedMigrationCount} failed migration(s)</strong>
                    {row.recentErrors?.length ? `: ${row.recentErrors.join(' · ')}` : ''}
                  </div>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(revertTarget)}
        onOpenChange={(open) => {
          if (!open) setRevertTarget(null);
        }}
        title="Revert MX records to pre-cutover snapshot?"
        description={
          revertTarget
            ? `This restores the snapshotted MX/SPF records for ${revertTarget.domain} and cancels queued delta syncs. Warning: any email delivered to bytecrushed after cutover stays in bytecrushed mailboxes and may need a reverse sync.`
            : ''
        }
        confirmLabel="Revert MX Records"
        destructive
        onConfirm={async () => {
          if (!revertTarget) return;
          const target = revertTarget;
          setRevertTarget(null);
          await runAdminAction({ action: 'revert-mx', slug: target.slug }, `MX reverted for ${target.domain}`);
        }}
      />
    </div>
  );
}

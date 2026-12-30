'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Copy, Download, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { PORTAL_PERMISSION_OPTIONS } from '@/lib/portal-permissions';
import { ConfirmDialog } from './ConfirmDialog';

const STAFF_PERM_CHOICES = PORTAL_PERMISSION_OPTIONS.filter((p) => p.id !== 'team');

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function PushAlertsCard({ slug }: { slug: string }) {
  const [busy, setBusy] = useState(false);

  const { data: pushInfo, refetch } = useQuery({
    queryKey: ['portal-push-status'],
    queryFn: async () => (await fetch('/api/portal/push')).json()
  });

  async function enablePush() {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      toast.error('Web Push is not supported in this browser.');
      return;
    }
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        throw new Error('Notification permission was declined.');
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(pushInfo.vapidPublicKey)
      });
      const json = sub.toJSON();
      const res = await fetch('/api/portal/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys })
      });
      if (!res.ok) throw new Error('Could not save push subscription');
      toast.success('Instant phone & browser push alerts enabled!');
      refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Push setup failed');
    } finally {
      setBusy(false);
    }
  }

  async function sendTestAlert() {
    setBusy(true);
    try {
      const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/notify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Test Order & Enquiry Alert',
          body: 'Your bytecrushed workspace push and email alerts are working smoothly.'
        })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not send alert');
      toast.success(`Alert sent (${out.result.pushSent} push, email: ${out.result.emailProvider})`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bc-surface rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
            <Bell className="h-4 w-4 text-[var(--accent-text)]" />
            Free Phone Push &amp; Email Alerts
          </div>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Instant alerts when customers place orders, request bookings, or send enquiries.{' '}
            {pushInfo?.subscribedCount > 0
              ? `(${pushInfo.subscribedCount} device connected)`
              : '(Not yet enabled on this device)'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={enablePush} disabled={busy} className="bc-btn-accent !px-3 !py-1.5 !text-xs">
            Enable Push Alerts
          </button>
          <button type="button" onClick={sendTestAlert} disabled={busy} className="bc-btn-outline !px-3 !py-1.5 !text-xs">
            Send Test Alert
          </button>
        </div>
      </div>
    </div>
  );
}

export function TeamPermissionsTab({ slug, isOwner }: { slug: string; isOwner: boolean }) {
  const qc = useQueryClient();
  const [email, setEmail] = useState('');
  const [selectedPerms, setSelectedPerms] = useState<string[]>(['content', 'blog', 'contact']);
  const [latestInviteUrl, setLatestInviteUrl] = useState('');
  const [revokeTarget, setRevokeTarget] = useState<{ id: string; name: string } | null>(null);

  const { data } = useQuery({
    queryKey: ['portal-team', slug],
    queryFn: async () => (await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/team`)).json()
  });

  function togglePerm(permId: string) {
    setSelectedPerms((prev) =>
      prev.includes(permId) ? prev.filter((p) => p !== permId) : [...prev, permId]
    );
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, permissions: selectedPerms })
    });
    const out = await res.json();
    if (!res.ok) return toast.error(out.error || 'Could not invite staff');
    setLatestInviteUrl(out.inviteUrl);
    setEmail('');
    toast.success('Staff invite link created & emailed!');
    qc.invalidateQueries({ queryKey: ['portal-team', slug] });
  }

  async function handleRevoke() {
    if (!revokeTarget) return;
    await fetch(
      `/api/portal/sites/${encodeURIComponent(slug)}/team?membershipId=${encodeURIComponent(revokeTarget.id)}`,
      { method: 'DELETE' }
    );
    toast.success(`Removed ${revokeTarget.name}`);
    setRevokeTarget(null);
    qc.invalidateQueries({ queryKey: ['portal-team', slug] });
  }

  return (
    <div className="space-y-6">
      {isOwner ? (
        <div className="bc-surface rounded-xl p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
            <UserPlus className="h-4 w-4 text-[var(--accent-text)]" />
            Invite Staff with Exact Module Permissions
          </div>
          <form onSubmit={handleInvite} className="mt-4 space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="staff@yourbusiness.co.uk"
              className="bc-input max-w-md"
            />
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {STAFF_PERM_CHOICES.map((p) => (
                <label
                  key={p.id}
                  className="flex cursor-pointer items-start gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2.5 text-xs"
                >
                  <input
                    type="checkbox"
                    checked={selectedPerms.includes(p.id)}
                    onChange={() => togglePerm(p.id)}
                    className="mt-0.5"
                  />
                  <span>
                    <strong className="block text-[var(--ink)]">{p.label}</strong>
                    <span className="text-[11px] text-[var(--ink-subtle)]">{p.description}</span>
                  </span>
                </label>
              ))}
            </div>
            <button type="submit" className="bc-btn-primary !text-xs">
              Generate Granular Staff Invite
            </button>
          </form>

          {latestInviteUrl ? (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] p-3 text-xs">
              <code className="flex-1 truncate text-[var(--accent-text)]">{latestInviteUrl}</code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(latestInviteUrl);
                  toast.success('Copied invite link');
                }}
                className="bc-btn-outline !px-2.5 !py-1 !text-xs"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="bc-surface rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[var(--ink)]">
          Team Members ({data?.members?.length || 0})
        </h3>
        <div className="divide-y divide-[var(--border)]">
          {(data?.members || []).map((m: any) => (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
              <div>
                <div className="font-semibold text-[var(--ink)]">
                  {m.name}{' '}
                  <span className="font-mono-label ml-1 text-[var(--accent-text)]">({m.role})</span>
                </div>
                <div className="text-[var(--ink-muted)]">{m.email}</div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {m.permissions.map((perm: string) => (
                    <span
                      key={perm}
                      className="font-mono-label rounded border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.5 text-[10px] text-[var(--ink-muted)]"
                    >
                      {perm === '*' ? 'all-modules' : perm}
                    </span>
                  ))}
                </div>
              </div>
              {isOwner && m.role !== 'owner' ? (
                <button
                  type="button"
                  onClick={() => setRevokeTarget({ id: m.id, name: m.name })}
                  className="text-[var(--ink-subtle)] hover:text-[var(--danger)] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ) : null}
            </div>
          ))}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        onOpenChange={(o) => !o && setRevokeTarget(null)}
        title="Remove team member?"
        description={`Immediately revoke ${revokeTarget?.name}'s portal access to this website?`}
        confirmLabel="Remove Access"
        onConfirm={handleRevoke}
      />
    </div>
  );
}

export function ExportsBackupsTab({
  slug,
  backups
}: {
  slug: string;
  backups: Array<{ id: string; filename: string; sizeBytes: number; source: string; createdAt: string }>;
}) {
  const datasets = [
    { id: 'orders', label: 'Orders' },
    { id: 'products', label: 'Products' },
    { id: 'bookings', label: 'Appointments & Bookings' },
    { id: 'enquiries', label: 'Customer Enquiries' },
    { id: 'subscribers', label: 'Newsletter Subscribers' },
    { id: 'blog', label: 'Blog Articles' }
  ];

  return (
    <div className="space-y-6">
      <div className="bc-surface rounded-xl p-5">
        <h3 className="text-sm font-semibold text-[var(--ink)]">Safe CSV &amp; JSON Exports</h3>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">
          Download clean spreadsheets or JSON backups for your UK accounting, CRM, or mailing tools.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {datasets.map((ds) => (
            <div
              key={ds.id}
              className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3.5 text-xs"
            >
              <span className="font-medium text-[var(--ink)]">{ds.label}</span>
              <div className="flex items-center gap-1.5">
                <a
                  href={`/api/portal/sites/${encodeURIComponent(slug)}/export?dataset=${ds.id}&format=csv`}
                  className="bc-btn-outline !px-2 !py-1 !text-[11px]"
                >
                  <Download className="h-3 w-3" />
                  CSV
                </a>
                <a
                  href={`/api/portal/sites/${encodeURIComponent(slug)}/export?dataset=${ds.id}&format=json`}
                  className="bc-btn-outline !px-2 !py-1 !text-[11px]"
                >
                  JSON
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bc-surface rounded-xl p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
          <ShieldCheck className="h-4 w-4 text-[var(--success)]" />
          Database Backup Status
        </div>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">
          bytecrushed stores full SQLite snapshots of your website and can restore any snapshot in one click.
        </p>
        {backups.length === 0 ? (
          <p className="mt-4 text-xs text-[var(--ink-subtle)]">
            No manual snapshots recorded yet — automated backups run as part of managed hosting.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--border)] text-xs">
            {backups.map((b) => (
              <li key={b.id} className="flex items-center justify-between py-2.5">
                <span className="font-mono-label text-[var(--ink)]">{b.filename}</span>
                <span className="text-[var(--ink-muted)]">
                  {(b.sizeBytes / 1024).toFixed(1)} KB · {new Date(b.createdAt).toLocaleString('en-GB')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

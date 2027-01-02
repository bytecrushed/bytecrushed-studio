'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Loader2,
  RefreshCw,
  RotateCw,
  Search,
  Server,
  Shield,
  Square
} from 'lucide-react';
import { toast } from 'sonner';
import { AdvancedDisclosure, Field, ToggleRow } from '@/components/GlobalSettingsShared';

interface AuditRow {
  id: string;
  action: string;
  actorEmail: string | null;
  siteId: string | null;
  siteSlug: string | null;
  siteName: string | null;
  metadata: Record<string, any>;
  createdAt: string;
}

export function GlobalSystemPanel({
  values,
  meta,
  onValue,
  onFleetRefresh
}: {
  values: Record<string, string>;
  meta: { hasMasterKey: boolean; hasAuthSecret: boolean; nodeEnv: string };
  onValue: (k: string, v: string) => void;
  onFleetRefresh?: () => void;
}) {
  const [fleetBusy, setFleetBusy] = useState<string | null>(null);
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [actions, setActions] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadAudit = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (actionFilter) params.set('action', actionFilter);
      params.set('limit', '100');
      const res = await fetch(`/api/admin/audit?${params.toString()}`);
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Audit load failed');
      setLogs(out.logs || []);
      setActions(out.actions || []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Audit load failed');
    } finally {
      setLoadingLogs(false);
    }
  }, [query, actionFilter]);

  useEffect(() => {
    loadAudit();
  }, [loadAudit]);

  async function runFleetAction(action: 'fleet-stop-all' | 'fleet-restart-running') {
    setFleetBusy(action);
    try {
      const res = await fetch('/api/admin/settings/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Fleet action failed');
      toast.success(
        action === 'fleet-stop-all'
          ? 'Stopped all hosted sites'
          : `Restarted ${out.result.restarted.length} running site(s)`
      );
      onFleetRefresh?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Fleet action failed');
    } finally {
      setFleetBusy(null);
    }
  }

  const portStart = values['hosting.portRangeStart'] || '4100';
  const portEnd = values['hosting.portRangeEnd'] || '4900';
  const idleMins = values['hosting.idleTimeoutMins'] || '15';
  const showZeroTrustFields =
    values['security.cfAccessRequired'] === 'true' ||
    Boolean(values['security.cfAccessTeamDomain']?.trim()) ||
    Boolean(values['security.cfAccessAud']?.trim()) ||
    Boolean(values['security.cfAccessAllowedEmails']?.trim());

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Hosting Runtime */}
        <div className="bc-surface space-y-3.5 rounded-2xl p-5 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
              <Server className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              <span>Hosting Runtime</span>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={Boolean(fleetBusy)}
                onClick={() => runFleetAction('fleet-restart-running')}
                className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
              >
                {fleetBusy === 'fleet-restart-running' ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <RotateCw className="h-3 w-3" />
                )}
                Restart Live
              </button>
              <button
                type="button"
                disabled={Boolean(fleetBusy)}
                onClick={() => runFleetAction('fleet-stop-all')}
                className="bc-btn-outline !px-2.5 !py-1 !text-[11px] text-[var(--danger)]"
              >
                {fleetBusy === 'fleet-stop-all' ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Square className="h-3 w-3" />
                )}
                Stop All
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="rounded-md bg-[var(--bg)] px-2 py-0.5 font-mono-label text-[var(--ink-muted)]">
              Ports {portStart}–{portEnd} · {idleMins}m idle
            </span>
            <span className="rounded-md bg-[var(--bg)] px-2 py-0.5 font-mono-label text-[var(--ink-muted)]">
              ENV: {meta.nodeEnv}
            </span>
            <span className={`rounded-md bg-[var(--bg)] px-2 py-0.5 font-mono-label ${meta.hasMasterKey ? 'text-[var(--success)]' : 'text-[var(--warning)]'}`}>
              Master Key: {meta.hasMasterKey ? 'set' : 'dev'}
            </span>
            <span className={`rounded-md bg-[var(--bg)] px-2 py-0.5 font-mono-label ${meta.hasAuthSecret ? 'text-[var(--success)]' : 'text-[var(--warning)]'}`}>
              Auth Secret: {meta.hasAuthSecret ? 'set' : 'dev'}
            </span>
          </div>

          <AdvancedDisclosure
            title="Advanced Runtime"
            summary={`${portStart}–${portEnd} · ${values['hosting.alwaysOnStatuses'] || 'active,buyout_grace'}`}
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Port Start">
                <input
                  type="number"
                  value={portStart}
                  onChange={(e) => onValue('hosting.portRangeStart', e.target.value)}
                  className="bc-input !py-1.5 !text-xs"
                />
              </Field>
              <Field label="Port End">
                <input
                  type="number"
                  value={portEnd}
                  onChange={(e) => onValue('hosting.portRangeEnd', e.target.value)}
                  className="bc-input !py-1.5 !text-xs"
                />
              </Field>
              <Field label="Idle Sleep (mins)">
                <input
                  type="number"
                  value={idleMins}
                  onChange={(e) => onValue('hosting.idleTimeoutMins', e.target.value)}
                  className="bc-input !py-1.5 !text-xs"
                />
              </Field>
            </div>

            <Field label="Custom Apps Folder" hint="where custom projects live; blank = ./projects">
              <input
                value={values['hosting.customAppsRoot'] || ''}
                onChange={(e) => onValue('hosting.customAppsRoot', e.target.value)}
                placeholder="/srv/bytecrushed/projects"
                className="bc-input !py-1.5 font-mono-label !text-xs"
              />
            </Field>

            <Field label="Always-On Statuses" hint="comma-separated">
              <input
                value={values['hosting.alwaysOnStatuses'] || 'active,buyout_grace'}
                onChange={(e) => onValue('hosting.alwaysOnStatuses', e.target.value)}
                className="bc-input !py-1.5 font-mono-label !text-xs"
              />
            </Field>
          </AdvancedDisclosure>
        </div>

        {/* Security & Zero Trust */}
        <div className="bc-surface space-y-3 rounded-2xl p-5 lg:col-span-6">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
            <Shield className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            <span>Security &amp; Zero Trust</span>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <ToggleRow
              label="Require Admin 2FA"
              checked={values['security.requireAdmin2fa'] === 'true'}
              onChange={(v) => onValue('security.requireAdmin2fa', v ? 'true' : 'false')}
            />
            <ToggleRow
              label="Verify Emails"
              checked={values['security.requireEmailVerification'] === 'true'}
              onChange={(v) => onValue('security.requireEmailVerification', v ? 'true' : 'false')}
            />
          </div>

          <ToggleRow
            label="Enforce Cloudflare Zero Trust Access"
            checked={values['security.cfAccessRequired'] === 'true'}
            onChange={(v) => onValue('security.cfAccessRequired', v ? 'true' : 'false')}
          />

          {showZeroTrustFields ? (
            <div className="space-y-3 pt-1">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="CF Access Team Domain">
                  <input
                    value={values['security.cfAccessTeamDomain'] || ''}
                    onChange={(e) => onValue('security.cfAccessTeamDomain', e.target.value)}
                    placeholder="team.cloudflareaccess.com"
                    className="bc-input !py-1.5 font-mono-label !text-xs"
                  />
                </Field>
                <Field label="CF Access AUD">
                  <input
                    value={values['security.cfAccessAud'] || ''}
                    onChange={(e) => onValue('security.cfAccessAud', e.target.value)}
                    className="bc-input !py-1.5 font-mono-label !text-xs"
                  />
                </Field>
              </div>

              <Field label="Allowed Emails" hint="comma-separated">
                <input
                  value={values['security.cfAccessAllowedEmails'] || ''}
                  onChange={(e) => onValue('security.cfAccessAllowedEmails', e.target.value)}
                  placeholder="admin@bytecrushed.com"
                  className="bc-input !py-1.5 font-mono-label !text-xs"
                />
              </Field>
            </div>
          ) : null}

          <AdvancedDisclosure
            title="Auth URL Override"
            summary={values['security.betterAuthUrl'] || 'Auto-follows Primary Domain'}
          >
            <Field label="Better Auth URL" hint="optional">
              <input
                value={values['security.betterAuthUrl'] || ''}
                onChange={(e) => onValue('security.betterAuthUrl', e.target.value)}
                placeholder={values['site.appUrl'] || 'https://bytecrushed.com'}
                className="bc-input !py-1.5 font-mono-label !text-xs"
              />
            </Field>
          </AdvancedDisclosure>
        </div>
      </div>

      {/* Audit Log */}
      <div className="bc-surface space-y-3 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--ink)]">Audit Log ({logs.length})</span>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-subtle)]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search..."
                className="bc-input w-40 !py-1.5 !pl-8 !text-xs sm:w-52"
              />
            </div>
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="bc-input w-44 !py-1.5 !text-xs"
            >
              <option value="">All actions</option>
              {actions.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            <button type="button" onClick={loadAudit} className="bc-btn-outline !p-1.5" title="Refresh">
              <RefreshCw className={`h-3.5 w-3.5 ${loadingLogs ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="max-h-[380px] overflow-auto">
          {logs.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--ink-subtle)]">No audit events.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="text-[10px] text-[var(--ink-subtle)]">
                <tr className="border-b border-[var(--border)]">
                  <th className="py-1.5 pr-3">Time</th>
                  <th className="py-1.5 pr-3">Action</th>
                  <th className="py-1.5 pr-3">Actor</th>
                  <th className="py-1.5">Site</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {logs.map((row) => {
                  const open = expandedId === row.id;
                  return (
                    <tr
                      key={row.id}
                      onClick={() => setExpandedId(open ? null : row.id)}
                      className="cursor-pointer hover:bg-[var(--surface-elevated)]/50"
                    >
                      <td className="whitespace-nowrap py-2 pr-3 font-mono-label text-[10px] text-[var(--ink-subtle)]">
                        {new Date(row.createdAt).toLocaleString('en-GB', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </td>
                      <td className="py-2 pr-3">
                        <div className="font-mono-label text-[11px] text-[var(--ink)]">{row.action}</div>
                        {open ? (
                          <pre className="mt-1.5 max-w-xl overflow-auto rounded-lg bg-[var(--bg)] p-2 text-[10px] text-[var(--ink-muted)]">
                            {JSON.stringify(row.metadata, null, 2)}
                          </pre>
                        ) : null}
                      </td>
                      <td className="py-2 pr-3 text-[11px] text-[var(--ink-muted)]">
                        {row.actorEmail || 'system'}
                      </td>
                      <td className="py-2 font-mono-label text-[11px] text-[var(--accent-text)]">
                        {row.siteSlug ? `/${row.siteSlug}` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

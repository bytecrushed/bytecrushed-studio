'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  Globe,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  RotateCw,
  Square,
  Terminal,
  Trash2,
  Zap
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AdvancedDisclosure,
  Field,
  SecretField,
  ToggleRow,
  type CloudflaredStatus,
  type SecretStatus,
  type SettingsSnapshot
} from '@/components/GlobalSettingsShared';

interface IngressRule {
  hostname: string;
  service: string;
  path?: string;
}

interface CfZone {
  id: string;
  name: string;
  status: string;
  nameservers: string[];
  isPlatform: boolean;
  linkedSite: { slug: string; name: string } | null;
}

interface CfAccount {
  id: string;
  name: string;
}

interface CfTunnelSummary {
  id: string;
  name: string;
  status: string;
  connections: number;
}

interface DnsRecord {
  id: string;
  type: string;
  name: string;
  content: string;
  ttl: number;
  proxied: boolean;
  priority?: number | null;
}

export function GlobalCloudflarePanel({
  values,
  secretInputs,
  secrets,
  clearSecrets,
  cloudflared,
  onValue,
  onSecret,
  onToggleClear,
  onCloudflaredChange,
  onApplySnapshot
}: {
  values: Record<string, string>;
  secretInputs: Record<string, string>;
  secrets: Record<string, SecretStatus>;
  clearSecrets: Set<string>;
  cloudflared: CloudflaredStatus;
  onValue: (k: string, v: string) => void;
  onSecret: (k: string, v: string) => void;
  onToggleClear: (k: string) => void;
  onCloudflaredChange: (next: CloudflaredStatus) => void;
  onApplySnapshot: (snapshot: SettingsSnapshot, opts?: { clearSecretInputKeys?: string[] }) => void;
}) {
  const [testing, setTesting] = useState(false);
  const [autoSettingUp, setAutoSettingUp] = useState(false);
  const [daemonBusy, setDaemonBusy] = useState<string | null>(null);
  const [ingressLoading, setIngressLoading] = useState(false);
  const [ingressSaving, setIngressSaving] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const [pendingAccounts, setPendingAccounts] = useState<CfAccount[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [tunnels, setTunnels] = useState<CfTunnelSummary[]>([]);
  const [loadingTunnels, setLoadingTunnels] = useState(false);
  const [selectingTunnel, setSelectingTunnel] = useState(false);
  const [tunnelMeta, setTunnelMeta] = useState<{ mode: string; status: string; name: string | null }>({
    mode: 'simulated',
    status: 'unconfigured',
    name: null
  });
  const [ingress, setIngress] = useState<IngressRule[]>([]);

  const loadTunnel = useCallback(async () => {
    setIngressLoading(true);
    try {
      const res = await fetch('/api/admin/cloudflare/tunnel');
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Failed to load tunnel');
      setTunnelMeta({
        mode: out.tunnel.mode,
        status: out.tunnel.status,
        name: out.tunnel.name
      });
      const rules = (out.tunnel.ingress || [])
        .filter((r: any) => r.hostname || r.path)
        .map((r: any) => ({
          hostname: r.hostname || '',
          service: r.service || '',
          path: r.path || ''
        }));
      setIngress(rules);
      if (out.cloudflared) onCloudflaredChange(out.cloudflared);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Tunnel load failed');
    } finally {
      setIngressLoading(false);
    }
  }, [onCloudflaredChange]);

  useEffect(() => {
    loadTunnel();
  }, [loadTunnel]);

  async function runAutoSetup(explicitAccountId?: string) {
    setAutoSettingUp(true);
    try {
      const res = await fetch('/api/admin/settings/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'cloudflare-auto-setup',
          apiToken: secretInputs['cloudflare.apiToken'] || undefined,
          accountId: explicitAccountId || values['cloudflare.accountId'] || undefined
        })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Cloudflare auto-setup failed');
      if (out.snapshot) {
        onApplySnapshot(out.snapshot, { clearSecretInputKeys: ['cloudflare.apiToken', 'cloudflare.tunnelToken'] });
      }
      if (out.cloudflared) onCloudflaredChange(out.cloudflared);

      if (out.needsAccountSelection && Array.isArray(out.accounts)) {
        setPendingAccounts(out.accounts);
        setSelectedAccountId(out.accounts[0]?.id || '');
        toast.info('Select which Cloudflare account to use.');
        return;
      }

      setPendingAccounts([]);
      if (Array.isArray(out.tunnels)) setTunnels(out.tunnels);
      if (out.installWarning) {
        toast.warning(`Tunnel ready (${out.tunnel?.name || out.tunnel?.id}). Note: ${out.installWarning}`);
      } else {
        toast.success(
          `Cloudflare connected · ${out.created ? 'Created' : 'Linked'} tunnel ${out.tunnel?.name || ''}`
        );
      }
      loadTunnel();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Auto-setup failed');
    } finally {
      setAutoSettingUp(false);
    }
  }

  async function listAvailableTunnels() {
    setLoadingTunnels(true);
    try {
      const res = await fetch('/api/admin/settings/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cloudflare-list-tunnels' })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not list tunnels');
      setTunnels(out.tunnels || []);
      if ((out.tunnels || []).length === 0) toast.info('No tunnels found on this account.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not list tunnels');
    } finally {
      setLoadingTunnels(false);
    }
  }

  async function selectTunnel(tunnelId: string) {
    if (!tunnelId) return;
    setSelectingTunnel(true);
    try {
      const res = await fetch('/api/admin/settings/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cloudflare-select-tunnel', tunnelId })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not switch tunnel');
      if (out.snapshot) onApplySnapshot(out.snapshot, { clearSecretInputKeys: ['cloudflare.tunnelToken'] });
      if (out.cloudflared) onCloudflaredChange(out.cloudflared);
      toast.success('Updated active tunnel & run token');
      loadTunnel();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Switch failed');
    } finally {
      setSelectingTunnel(false);
    }
  }

  async function runAction(action: string) {
    if (action === 'test-cloudflare') setTesting(true);
    else setDaemonBusy(action);
    try {
      const res = await fetch('/api/admin/settings/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          ...(action === 'test-cloudflare' && secretInputs['cloudflare.apiToken']
            ? { apiToken: secretInputs['cloudflare.apiToken'] }
            : {})
        })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Action failed');
      if (out.cloudflared) onCloudflaredChange(out.cloudflared);
      if (out.snapshot && action === 'test-cloudflare') {
        onApplySnapshot(out.snapshot, {
          clearSecretInputKeys: secretInputs['cloudflare.apiToken'] ? ['cloudflare.apiToken'] : []
        });
      }
      if (action === 'test-cloudflare') {
        const r = out.result;
        if (r.mode === 'simulated') toast.info('Cloudflare API token not set yet');
        else if (r.ok) toast.success(`Cloudflare active${r.accountName ? ` · ${r.accountName}` : ''}`);
        else toast.error(`Token status: ${r.tokenStatus}`);
      } else if (action === 'cloudflare-install-binary') {
        toast.success(`Installed ${out.cloudflared?.version || 'cloudflared'}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setTesting(false);
      setDaemonBusy(null);
    }
  }

  async function saveIngress() {
    setIngressSaving(true);
    try {
      const res = await fetch('/api/admin/cloudflare/tunnel', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ingress })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not save ingress');
      toast.success(`Ingress saved (${out.mode})`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setIngressSaving(false);
    }
  }

  async function syncAllSites() {
    setSyncingAll(true);
    try {
      const res = await fetch('/api/admin/cloudflare/tunnel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync-all' })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Sync failed');
      const rules = (out.ingress || [])
        .filter((r: any) => r.hostname || r.path)
        .map((r: any) => ({ hostname: r.hostname || '', service: r.service || '', path: r.path || '' }));
      setIngress(rules);
      toast.success(`Synced ${out.syncedHosts.length} host(s) (${out.mode})`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      setSyncingAll(false);
    }
  }

  const running = cloudflared.state === 'running';
  const hasApiToken = Boolean(secrets['cloudflare.apiToken']?.configured || secretInputs['cloudflare.apiToken']?.trim());
  const detectedPort = cloudflared.detectedPort || Number(values['cloudflare.platformPort'] || 3000);
  const autoStartOn = values['cloudflare.tunnelAutoStart'] !== 'false';

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {/* Credentials */}
      <div className="bc-surface space-y-3.5 rounded-2xl p-5 lg:col-span-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
            <Cloud className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            <span>Cloudflare Connection</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={testing}
              onClick={() => runAction('test-cloudflare')}
              className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
            >
              {testing ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
              Test
            </button>
            <button
              type="button"
              disabled={autoSettingUp || !hasApiToken}
              onClick={() => runAutoSetup()}
              className="bc-btn-primary !px-2.5 !py-1 !text-[11px]"
            >
              {autoSettingUp ? <Loader2 className="h-3 w-3 animate-spin" /> : <Zap className="h-3 w-3" />}
              Connect &amp; Setup
            </button>
          </div>
        </div>

        <SecretField
          label="API Token"
          settingKey="cloudflare.apiToken"
          value={secretInputs['cloudflare.apiToken'] || ''}
          status={secrets['cloudflare.apiToken']}
          markedClear={clearSecrets.has('cloudflare.apiToken')}
          placeholder="Paste token with Account, Zone, DNS & Tunnel Edit..."
          onChange={(v) => onSecret('cloudflare.apiToken', v)}
          onToggleClear={onToggleClear}
        />

        {pendingAccounts.length > 1 ? (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[var(--accent-soft)] p-3">
            <select
              value={selectedAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
              className="bc-input flex-1 !py-1.5 !text-xs"
            >
              {pendingAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.id.slice(0, 8)}…)
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={autoSettingUp || !selectedAccountId}
              onClick={() => runAutoSetup(selectedAccountId)}
              className="bc-btn-primary !px-3 !py-1.5 !text-xs"
            >
              Continue
            </button>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="rounded-md bg-[var(--bg)] px-2 py-0.5 font-mono-label text-[var(--ink-muted)]">
            Account: {values['cloudflare.accountId'] ? `${values['cloudflare.accountId'].slice(0, 8)}…` : 'auto'}
          </span>
          <span className="rounded-md bg-[var(--bg)] px-2 py-0.5 font-mono-label text-[var(--ink-muted)]">
            Tunnel: {tunnelMeta.name || (values['cloudflare.tunnelId'] ? `${values['cloudflare.tunnelId'].slice(0, 8)}…` : 'auto')}
          </span>
          <span
            className={`rounded-md bg-[var(--bg)] px-2 py-0.5 font-mono-label ${
              cloudflared.hasToken ? 'text-[var(--success)]' : 'text-[var(--ink-subtle)]'
            }`}
          >
            Token: {cloudflared.hasToken ? 'auto-managed' : 'pending'}
          </span>
          <span className="rounded-md bg-[var(--bg)] px-2 py-0.5 font-mono-label text-[var(--ink-muted)]">
            Port: {detectedPort}
          </span>
          <span className="rounded-md bg-[var(--bg)] px-2 py-0.5 font-mono-label text-[var(--ink-muted)]">
            Boot: {autoStartOn ? 'auto-start' : 'manual'}
          </span>
        </div>

        <AdvancedDisclosure
          title="Advanced / Manual Overrides"
          summary={cloudflared.binarySource && cloudflared.binarySource !== 'missing' ? cloudflared.binarySource : undefined}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Account ID">
              <input
                value={values['cloudflare.accountId'] || ''}
                onChange={(e) => onValue('cloudflare.accountId', e.target.value)}
                placeholder="Auto-detected"
                className="bc-input !py-1.5 font-mono-label !text-xs"
              />
            </Field>
            <Field label="Tunnel ID">
              <input
                value={values['cloudflare.tunnelId'] || ''}
                onChange={(e) => onValue('cloudflare.tunnelId', e.target.value)}
                placeholder="Auto-created"
                className="bc-input !py-1.5 font-mono-label !text-xs"
              />
            </Field>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={values['cloudflare.tunnelId'] || ''}
              onChange={(e) => selectTunnel(e.target.value)}
              disabled={selectingTunnel || tunnels.length === 0}
              className="bc-input flex-1 !py-1.5 font-mono-label !text-xs"
            >
              <option value="">{tunnels.length === 0 ? 'Load tunnels to pick...' : 'Select a tunnel...'}</option>
              {tunnels.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.status}, {t.connections} conn)
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={loadingTunnels || !hasApiToken}
              onClick={listAvailableTunnels}
              className="bc-btn-outline shrink-0 !px-2.5 !py-1.5 !text-xs"
            >
              <RefreshCw className={`h-3 w-3 ${loadingTunnels ? 'animate-spin' : ''}`} />
              Load Tunnels
            </button>
          </div>

          <SecretField
            label="Tunnel Run Token"
            settingKey="cloudflare.tunnelToken"
            value={secretInputs['cloudflare.tunnelToken'] || ''}
            status={secrets['cloudflare.tunnelToken']}
            markedClear={clearSecrets.has('cloudflare.tunnelToken')}
            placeholder="Auto-fetched by Connect & Setup"
            onChange={(v) => onSecret('cloudflare.tunnelToken', v)}
            onToggleClear={onToggleClear}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="cloudflared Binary">
              <input
                value={values['cloudflare.cloudflaredPath'] || 'cloudflared'}
                onChange={(e) => onValue('cloudflare.cloudflaredPath', e.target.value)}
                className="bc-input !py-1.5 font-mono-label !text-xs"
              />
            </Field>
            <Field label="Platform Port">
              <input
                type="number"
                value={values['cloudflare.platformPort'] || String(detectedPort)}
                onChange={(e) => onValue('cloudflare.platformPort', e.target.value)}
                className="bc-input !py-1.5 !text-xs"
              />
            </Field>
          </div>

          <ToggleRow
            label="Auto-start daemon on boot"
            checked={autoStartOn}
            onChange={(v) => onValue('cloudflare.tunnelAutoStart', v ? 'true' : 'false')}
          />
        </AdvancedDisclosure>
      </div>

      {/* Local cloudflared daemon */}
      <div className="bc-surface flex flex-col space-y-3 rounded-2xl p-5 lg:col-span-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
            <Terminal className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            <span>cloudflared Daemon</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                running
                  ? 'bg-[var(--accent-soft)] text-[var(--success)]'
                  : cloudflared.installed
                    ? 'bg-[var(--bg)] text-[var(--ink-muted)]'
                    : 'bg-[var(--bg)] text-[var(--warning)]'
              }`}
            >
              {!cloudflared.installed ? 'Not installed' : running ? `PID ${cloudflared.pid}` : cloudflared.state}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => runAction('cloudflared-status')}
              disabled={Boolean(daemonBusy)}
              title="Refresh status"
              className="bc-btn-outline !p-1.5"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${daemonBusy === 'cloudflared-status' ? 'animate-spin' : ''}`} />
            </button>
            {!cloudflared.installed ? (
              <button
                type="button"
                onClick={() => runAction('cloudflare-install-binary')}
                disabled={Boolean(daemonBusy)}
                className="bc-btn-primary !px-2.5 !py-1.5 !text-xs"
              >
                {daemonBusy === 'cloudflare-install-binary' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                Install
              </button>
            ) : running ? (
              <>
                <button
                  type="button"
                  onClick={() => runAction('cloudflared-restart')}
                  disabled={Boolean(daemonBusy)}
                  title="Restart"
                  className="bc-btn-outline !p-1.5"
                >
                  <RotateCw className={`h-3.5 w-3.5 ${daemonBusy === 'cloudflared-restart' ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => runAction('cloudflared-stop')}
                  disabled={Boolean(daemonBusy)}
                  title="Stop"
                  className="bc-btn-outline !p-1.5 text-[var(--danger)]"
                >
                  <Square className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => runAction('cloudflared-start')}
                disabled={Boolean(daemonBusy)}
                className="bc-btn-primary !px-2.5 !py-1.5 !text-xs"
              >
                {daemonBusy === 'cloudflared-start' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                Start
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-subtle)]">
          <span className="font-mono-label">{cloudflared.version || cloudflared.binary}</span>
          <span>·</span>
          <span>Token: {cloudflared.hasToken ? 'set' : 'unset'}</span>
          {cloudflared.lastError ? (
            <span className="text-[var(--danger)]">· {cloudflared.lastError}</span>
          ) : null}
        </div>

        <div className="flex-1 overflow-auto rounded-xl bg-[var(--bg)] p-3 font-mono text-[11px] leading-relaxed text-[var(--ink-muted)] min-h-[170px] max-h-[260px]">
          {cloudflared.logs.length === 0 ? (
            <span className="text-[var(--ink-subtle)]">No daemon logs yet.</span>
          ) : (
            cloudflared.logs.map((line, i) => (
              <div key={i} className="whitespace-pre-wrap break-all">
                {line}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Tunnel Ingress Editor */}
      <div className="bc-surface space-y-3.5 rounded-2xl p-5 lg:col-span-12">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
            <span>Ingress Rules</span>
            <span className="font-mono-label rounded-md bg-[var(--bg)] px-2 py-0.5 text-[10px] text-[var(--ink-subtle)]">
              {tunnelMeta.mode} · {tunnelMeta.status}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={loadTunnel}
              disabled={ingressLoading}
              className="bc-btn-outline !px-2.5 !py-1.5 !text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${ingressLoading ? 'animate-spin' : ''}`} />
              Pull
            </button>
            <button
              type="button"
              onClick={syncAllSites}
              disabled={syncingAll}
              className="bc-btn-outline !px-2.5 !py-1.5 !text-xs"
            >
              {syncingAll ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
              Sync All
            </button>
            <button
              type="button"
              onClick={() => setIngress((prev) => [...prev, { hostname: '', service: 'http://127.0.0.1:3000' }])}
              className="bc-btn-outline !px-2.5 !py-1.5 !text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Rule
            </button>
            <button
              type="button"
              onClick={saveIngress}
              disabled={ingressSaving}
              className="bc-btn-primary !px-3 !py-1.5 !text-xs"
            >
              {ingressSaving ? 'Saving' : 'Save Ingress'}
            </button>
          </div>
        </div>

        {ingress.length === 0 ? (
          <p className="rounded-xl bg-[var(--bg)] px-4 py-6 text-center text-xs text-[var(--ink-subtle)]">
            No ingress rules. Catch-all `http_status:404` is appended automatically.
          </p>
        ) : (
          <div className="space-y-2">
            {ingress.map((rule, idx) => (
              <div key={idx} className="grid gap-2 sm:grid-cols-12 sm:items-center">
                <input
                  value={rule.hostname}
                  onChange={(e) =>
                    setIngress((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, hostname: e.target.value } : r))
                    )
                  }
                  placeholder="app.bytecrushed.com"
                  className="bc-input !py-1.5 font-mono-label !text-xs sm:col-span-5"
                />
                <input
                  value={rule.service}
                  onChange={(e) =>
                    setIngress((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, service: e.target.value } : r))
                    )
                  }
                  placeholder="http://127.0.0.1:3000"
                  className="bc-input !py-1.5 font-mono-label !text-xs sm:col-span-4"
                />
                <input
                  value={rule.path || ''}
                  onChange={(e) =>
                    setIngress((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, path: e.target.value } : r))
                    )
                  }
                  placeholder="Path (optional)"
                  className="bc-input !py-1.5 font-mono-label !text-xs sm:col-span-2"
                />
                <button
                  type="button"
                  onClick={() => setIngress((prev) => prev.filter((_, i) => i !== idx))}
                  title="Remove rule"
                  className="bc-btn-outline justify-center !p-1.5 text-[var(--danger)] sm:col-span-1"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function GlobalDomainsPanel({
  values,
  onValue,
  onApplySnapshot
}: {
  values: Record<string, string>;
  onValue: (k: string, v: string) => void;
  onApplySnapshot?: (snapshot: SettingsSnapshot) => void;
}) {
  const [zones, setZones] = useState<CfZone[]>([]);
  const [zoneMode, setZoneMode] = useState('simulated');
  const [loadingZones, setLoadingZones] = useState(false);
  const [selectedZoneId, setSelectedZoneId] = useState<string>('');
  const [records, setRecords] = useState<DnsRecord[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [provisioning, setProvisioning] = useState(false);
  const [manualDomainMode, setManualDomainMode] = useState(false);
  const [pickerDomain, setPickerDomain] = useState(values['site.canonicalDomain'] || '');
  const [newRec, setNewRec] = useState({ type: 'CNAME', name: '', content: '', proxied: true, ttl: '1' });

  useEffect(() => {
    if (values['site.canonicalDomain']) {
      setPickerDomain(values['site.canonicalDomain']);
    }
  }, [values['site.canonicalDomain']]);

  const loadZones = useCallback(async () => {
    setLoadingZones(true);
    try {
      const res = await fetch('/api/admin/cloudflare/zones');
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not load zones');
      const loaded: CfZone[] = out.zones || [];
      setZoneMode(out.mode || 'simulated');
      setZones(loaded);
      if (!selectedZoneId && loaded[0]?.id) {
        const preferred =
          loaded.find((z) => z.isPlatform) ||
          loaded.find((z) => z.status === 'active') ||
          loaded[0];
        setSelectedZoneId(preferred.id);
      }
      if (!values['site.canonicalDomain'] && loaded.length > 0) {
        const best = loaded.find((z) => z.status === 'active') || loaded[0];
        setPickerDomain((prev) => prev || best.name);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Zones load failed');
    } finally {
      setLoadingZones(false);
    }
  }, [selectedZoneId, values['site.canonicalDomain']]);

  const loadRecords = useCallback(async (zoneId: string) => {
    if (!zoneId) return;
    setLoadingRecords(true);
    try {
      const res = await fetch(`/api/admin/cloudflare/zones?zoneId=${encodeURIComponent(zoneId)}`);
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not load DNS records');
      setRecords(out.records || []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'DNS load failed');
    } finally {
      setLoadingRecords(false);
    }
  }, []);

  useEffect(() => {
    loadZones();
  }, [loadZones]);

  useEffect(() => {
    if (selectedZoneId) loadRecords(selectedZoneId);
  }, [selectedZoneId, loadRecords]);

  async function provisionPlatformDomain(overrideDomain?: string) {
    const targetDomain = (overrideDomain ?? pickerDomain ?? values['site.canonicalDomain'] ?? '').trim();
    if (!targetDomain) {
      toast.error('Select or enter a domain first');
      return;
    }
    setProvisioning(true);
    try {
      onValue('site.canonicalDomain', targetDomain);
      const res = await fetch('/api/admin/cloudflare/zones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'provision-platform-domain',
          domain: targetDomain
        })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Provision failed');
      if (out.snapshot && onApplySnapshot) onApplySnapshot(out.snapshot);
      toast.success(`Set ${out.zone.domain} & synced DNS, SSL, Tunnel (${out.edge.mode})`);
      loadZones();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Provision failed');
    } finally {
      setProvisioning(false);
    }
  }

  async function handleAddRecord(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedZoneId) return;
    try {
      const res = await fetch('/api/admin/cloudflare/zones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create-record',
          zoneId: selectedZoneId,
          record: {
            type: newRec.type,
            name: newRec.name,
            content: newRec.content,
            proxied: newRec.proxied,
            ttl: Number(newRec.ttl || 1)
          }
        })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Create failed');
      toast.success(`Added ${newRec.type} record`);
      setNewRec({ type: 'CNAME', name: '', content: '', proxied: true, ttl: '1' });
      loadRecords(selectedZoneId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Create failed');
    }
  }

  async function handleDeleteRecord(recordId: string) {
    if (!selectedZoneId) return;
    const res = await fetch(
      `/api/admin/cloudflare/zones?zoneId=${encodeURIComponent(selectedZoneId)}&recordId=${encodeURIComponent(recordId)}`,
      { method: 'DELETE' }
    );
    const out = await res.json();
    if (!res.ok) {
      toast.error(out.error || 'Delete failed');
      return;
    }
    toast.success('Deleted record');
    loadRecords(selectedZoneId);
  }

  async function toggleProxy(rec: DnsRecord) {
    if (!selectedZoneId) return;
    const res = await fetch('/api/admin/cloudflare/zones', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        zoneId: selectedZoneId,
        recordId: rec.id,
        record: {
          type: rec.type,
          name: rec.name,
          content: rec.content,
          ttl: rec.ttl,
          proxied: !rec.proxied
        }
      })
    });
    if (res.ok) {
      loadRecords(selectedZoneId);
    }
  }

  const selectedZone = zones.find((z) => z.id === selectedZoneId) || null;
  const activePickerZone =
    zones.find((z) => z.name.toLowerCase() === pickerDomain.trim().toLowerCase()) || selectedZone;
  const showPicker = zones.length > 0 && !manualDomainMode;

  return (
    <div className="space-y-4">
      {/* Platform Domain */}
      <div className="bc-surface space-y-3.5 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
            <Globe className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            <span>Platform Domain</span>
            <span className="font-mono-label rounded bg-[var(--bg)] px-1.5 py-0.5 text-[10px] text-[var(--ink-subtle)]">
              {zoneMode}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {zones.length > 0 ? (
              <button
                type="button"
                onClick={() => setManualDomainMode((v) => !v)}
                className="cursor-pointer text-[11px] font-medium text-[var(--ink-muted)] hover:text-[var(--accent-text)]"
              >
                {manualDomainMode ? 'Pick from Cloudflare' : 'Type another'}
              </button>
            ) : null}
            <button
              type="button"
              onClick={loadZones}
              className="bc-btn-outline !p-1.5"
              title="Refresh Cloudflare zones"
            >
              <RefreshCw className={`h-3 w-3 ${loadingZones ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-12 sm:items-end">
          <Field
            label={showPicker ? 'Cloudflare Domain' : 'Domain Name'}
            hint={values['site.canonicalDomain'] ? `active: ${values['site.canonicalDomain']}` : 'auto-syncs @, www, SSL, Turnstile & Resend'}
            className="sm:col-span-6"
          >
            {showPicker ? (
              <select
                value={pickerDomain}
                onChange={(e) => {
                  const next = e.target.value;
                  setPickerDomain(next);
                  const match = zones.find((z) => z.name === next);
                  if (match) setSelectedZoneId(match.id);
                }}
                className="bc-input !py-1.5 font-mono-label !text-xs"
              >
                {zones.map((z) => (
                  <option key={z.id} value={z.name}>
                    {z.name} ({z.status})
                  </option>
                ))}
              </select>
            ) : (
              <input
                value={pickerDomain}
                onChange={(e) => setPickerDomain(e.target.value)}
                placeholder="bytecrushed.com"
                className="bc-input !py-1.5 font-mono-label !text-xs"
              />
            )}
          </Field>
          <div className="sm:col-span-3">
            <ToggleRow
              label="Include www."
              checked={values['site.wwwRedirect'] === 'true'}
              onChange={(v) => onValue('site.wwwRedirect', v ? 'true' : 'false')}
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="button"
              disabled={provisioning || !pickerDomain.trim()}
              onClick={() => provisionPlatformDomain(pickerDomain)}
              className="bc-btn-primary w-full !py-2 !text-xs"
            >
              {provisioning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
              Set &amp; Sync All Records
            </button>
          </div>
        </div>

        {activePickerZone && activePickerZone.status !== 'active' && activePickerZone.nameservers?.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--warning)]/30 bg-[var(--warning)]/10 px-3.5 py-2.5 text-xs">
            <div className="space-y-0.5">
              <p className="font-semibold text-[var(--warning)]">
                Zone &ldquo;{activePickerZone.name}&rdquo; is {activePickerZone.status}
              </p>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Point your registrar nameservers to:{' '}
                <span className="font-mono-label text-[var(--ink)]">
                  {activePickerZone.nameservers.join(', ')}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(activePickerZone.nameservers.join('\n'));
                toast.success('Copied nameservers');
              }}
              className="bc-btn-outline shrink-0 !px-2.5 !py-1 !text-[11px]"
            >
              <Copy className="h-3 w-3" />
              Copy NS
            </button>
          </div>
        ) : null}

        {zones.length === 0 && !loadingZones ? (
          <p className="text-[11px] text-[var(--ink-subtle)]">
            {zoneMode === 'simulated'
              ? 'Connect your Cloudflare API Token first to pick from your domains automatically.'
              : 'No zones found on this Cloudflare account yet. Type a domain above to add it.'}
          </p>
        ) : null}
      </div>

      {/* Zones & Manual DNS Records (collapsed by default) */}
      <AdvancedDisclosure
        title="Manual DNS Records"
        summary={`${zones.length} zone(s)${records.length ? ` · ${records.length} record(s)` : ''}`}
      >
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--ink)]">
                Zones ({zones.length})
              </span>
              <button type="button" onClick={loadZones} className="bc-btn-outline !p-1.5" title="Refresh zones">
                <RefreshCw className={`h-3 w-3 ${loadingZones ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {zones.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--ink-subtle)]">
                {zoneMode === 'simulated' ? 'Add Cloudflare API credentials first.' : 'No zones found.'}
              </p>
            ) : (
              <div className="space-y-1.5">
                {zones.map((z) => {
                  const active = z.id === selectedZoneId;
                  return (
                    <div
                      key={z.id}
                      onClick={() => setSelectedZoneId(z.id)}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors ${
                        active ? 'bg-[var(--accent-soft)]' : 'bg-[var(--surface)] hover:bg-[var(--surface-elevated)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-xs font-semibold text-[var(--ink)]">{z.name}</span>
                          <span className={`text-[10px] font-medium ${z.status === 'active' ? 'text-[var(--success)]' : 'text-[var(--warning)]'}`}>
                            {z.status}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-[10px] text-[var(--ink-subtle)]">
                          {z.isPlatform ? 'Platform' : z.linkedSite ? `/${z.linkedSite.slug}` : 'Unlinked'}
                        </div>
                      </div>
                      {!z.isPlatform ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPickerDomain(z.name);
                            provisionPlatformDomain(z.name);
                          }}
                          className="bc-btn-outline shrink-0 !px-2 !py-0.5 !text-[10px]"
                        >
                          Use
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-3 lg:col-span-8">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--ink)]">
                DNS Records {selectedZone ? `· ${selectedZone.name}` : ''}
              </span>
              {selectedZoneId ? (
                <button type="button" onClick={() => loadRecords(selectedZoneId)} className="bc-btn-outline !p-1.5" title="Refresh records">
                  <RefreshCw className={`h-3 w-3 ${loadingRecords ? 'animate-spin' : ''}`} />
                </button>
              ) : null}
            </div>

            {selectedZoneId ? (
              <form onSubmit={handleAddRecord} className="grid gap-2 sm:grid-cols-12">
                <select
                  value={newRec.type}
                  onChange={(e) => setNewRec((p) => ({ ...p, type: e.target.value }))}
                  className="bc-input !py-1.5 !text-xs sm:col-span-2"
                >
                  <option value="A">A</option>
                  <option value="AAAA">AAAA</option>
                  <option value="CNAME">CNAME</option>
                  <option value="TXT">TXT</option>
                  <option value="MX">MX</option>
                </select>
                <input
                  required
                  value={newRec.name}
                  onChange={(e) => setNewRec((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Name (@, www)"
                  className="bc-input !py-1.5 font-mono-label !text-xs sm:col-span-3"
                />
                <input
                  required
                  value={newRec.content}
                  onChange={(e) => setNewRec((p) => ({ ...p, content: e.target.value }))}
                  placeholder="Target / Value"
                  className="bc-input !py-1.5 font-mono-label !text-xs sm:col-span-4"
                />
                <label className="flex items-center justify-center gap-1.5 text-[11px] text-[var(--ink-muted)] sm:col-span-1">
                  <input
                    type="checkbox"
                    checked={newRec.proxied}
                    onChange={(e) => setNewRec((p) => ({ ...p, proxied: e.target.checked }))}
                    className="accent-[var(--accent)]"
                  />
                  CF
                </label>
                <button type="submit" className="bc-btn-primary !py-1.5 !text-xs sm:col-span-2">
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </form>
            ) : null}

            <div className="max-h-[340px] overflow-auto">
              {records.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--ink-subtle)]">
                  {selectedZoneId ? 'No DNS records loaded.' : 'Select a zone.'}
                </p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] text-[var(--ink-subtle)]">
                    <tr className="border-b border-[var(--border)]">
                      <th className="py-1.5 pr-2">Type</th>
                      <th className="py-1.5 pr-2">Name</th>
                      <th className="py-1.5 pr-2">Content</th>
                      <th className="py-1.5 pr-2">Proxy</th>
                      <th className="py-1.5 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {records.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2 pr-2 font-mono-label text-[11px] text-[var(--accent-text)]">{r.type}</td>
                        <td className="py-2 pr-2 font-mono-label text-[11px] text-[var(--ink)]">{r.name}</td>
                        <td className="max-w-[220px] truncate py-2 pr-2 font-mono-label text-[11px] text-[var(--ink-muted)]" title={r.content}>
                          {r.content}
                        </td>
                        <td className="py-2 pr-2">
                          <button
                            type="button"
                            onClick={() => toggleProxy(r)}
                            className={`cursor-pointer rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                              r.proxied ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]' : 'bg-[var(--bg)] text-[var(--ink-subtle)]'
                            }`}
                          >
                            {r.proxied ? 'Proxied' : 'DNS'}
                          </button>
                        </td>
                        <td className="py-2 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteRecord(r.id)}
                            className="cursor-pointer text-[var(--ink-subtle)] hover:text-[var(--danger)]"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </AdvancedDisclosure>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import {
  Activity,
  Archive,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  ExternalLink,
  Globe,
  Play,
  RefreshCw,
  Rocket,
  RotateCcw,
  Server,
  Settings,
  Square,
  Wand2
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api } from '@/lib/api';

export function HostingDialog({ open, onClose, project, onOpenGlobalSettings }) {
  const activeProject = project;
  const [hosting, setHosting] = useState(null);
  const [additionalDomainsText, setAdditionalDomainsText] = useState('');
  const [dnsRecords, setDnsRecords] = useState([]);
  const [dnsCheck, setDnsCheck] = useState(null);
  const [providerSummary, setProviderSummary] = useState(null);
  const [proc, setProc] = useState({ running: false });
  const [deployments, setDeployments] = useState([]);
  const [configs, setConfigs] = useState({ systemd: '', cloudflareYaml: '' });
  const [backups, setBackups] = useState([]);
  const [logsData, setLogsData] = useState(null);

  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const [busy, setBusy] = useState(false);

  const flash = (msg) => {
    setErrorMsg('');
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 4500);
  };

  const flashError = (err) => {
    setStatusMsg('');
    setErrorMsg(err?.message || String(err));
  };

  const copyText = (text, key) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1800);
  };

  const refreshHosting = async () => {
    if (!activeProject?.slug) return;
    const [hRes, cfgRes, bkpRes, logRes] = await Promise.all([
      api.getHosting(activeProject.slug),
      api.getHostingConfigs(activeProject.slug),
      api.getBackups(activeProject.slug),
      api.getHostingLogs(activeProject.slug)
    ]);
    setHosting(hRes.hosting);
    setAdditionalDomainsText((hRes.hosting?.additionalDomains || []).join(', '));
    setDnsRecords(hRes.dnsRecords || []);
    setProviderSummary(hRes.providerSummary || null);
    setProc(hRes.process || { running: false });
    setDeployments(hRes.deployments || []);
    setConfigs(cfgRes);
    setBackups(bkpRes.backups || []);
    setLogsData(logRes);
  };

  useEffect(() => {
    if (!open || !activeProject?.slug) return;
    setDnsCheck(null);
    setStatusMsg('');
    setErrorMsg('');
    refreshHosting().catch(console.error);
  }, [open, activeProject?.slug]);

  if (!activeProject) return null;

  const handleSaveHosting = async (e, syncAfter = false) => {
    if (e) e.preventDefault();
    if (!hosting) return;
    setBusy(true);
    try {
      await api.updateHosting(activeProject.slug, {
        ...hosting,
        additionalDomains: additionalDomainsText
      });
      if (syncAfter && providerSummary?.tunnelId && providerSummary?.hasApiToken) {
        const res = await api.syncProjectTunnel(activeProject.slug);
        await refreshHosting();
        flash(`Saved domain config and synced ${res.sync?.routeCount || 0} tunnel route(s).`);
      } else {
        await refreshHosting();
        flash('Hosting & domain configuration saved.');
      }
    } catch (err) {
      flashError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleCheckDns = async () => {
    setBusy(true);
    try {
      const res = await api.checkHostingDns(activeProject.slug);
      setDnsCheck(res);
      flash(
        res.status === 'connected'
          ? 'DNS records verified live!'
          : 'DNS check complete — awaiting propagation or records.'
      );
    } catch (err) {
      flashError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleAutoCreateDns = async () => {
    setBusy(true);
    try {
      const res = await api.autoConfigureHostingDns(activeProject.slug);
      await refreshHosting();
      flash(`Configured ${res.records?.length || 0} proxied CNAME record(s) in Cloudflare DNS.`);
    } catch (err) {
      flashError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleStartSite = async () => {
    setBusy(true);
    try {
      const res = await api.startHostedSite(activeProject.slug);
      await refreshHosting();
      flash(`Site started on port ${res.process.port} (PID ${res.process.pid}).`);
    } catch (err) {
      flashError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleStopSite = async () => {
    setBusy(true);
    try {
      await api.stopHostedSite(activeProject.slug);
      await refreshHosting();
      flash('Site stopped.');
    } finally {
      setBusy(false);
    }
  };

  const handleRestartSite = async () => {
    setBusy(true);
    try {
      const res = await api.restartHostedSite(activeProject.slug);
      await refreshHosting();
      flash(`Site restarted (PID ${res.process.pid}).`);
    } catch (err) {
      flashError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleDeploy = async () => {
    setBusy(true);
    try {
      const res = await api.deployProject(activeProject.slug);
      await refreshHosting();
      flash(`Deployed release ${res.deployment.releaseId}.`);
    } catch (err) {
      flashError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleRollback = async (releaseId) => {
    setBusy(true);
    try {
      await api.rollbackProject(activeProject.slug, releaseId);
      await refreshHosting();
      flash(`Rolled back to ${releaseId}.`);
    } catch (err) {
      flashError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleBackup = async () => {
    setBusy(true);
    try {
      const res = await api.createBackup(activeProject.slug);
      await refreshHosting();
      flash(`Created backup ${res.backup.fileName}.`);
    } catch (err) {
      flashError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async (fileName) => {
    setBusy(true);
    try {
      await api.restoreBackup(activeProject.slug, fileName);
      await refreshHosting();
      flash(`Restored ${fileName}.`);
    } catch (err) {
      flashError(err);
    } finally {
      setBusy(false);
    }
  };

  const buildClientDnsSnippet = () => {
    const lines = [
      `DNS Setup Instructions for ${hosting?.domain || activeProject.name}`,
      'Please add the following DNS record(s) at your domain provider:',
      '',
      ...dnsRecords.map((r) => `- Type: ${r.type} | Name: ${r.name} | Target: ${r.target}`),
      '',
      'Once saved, your website will come online automatically (usually within a few minutes).'
    ];
    return lines.join('\n');
  };

  const activeDnsRows = dnsCheck?.records?.length ? dnsCheck.records : dnsRecords;

  const overallConnectionBadge = (() => {
    if (!hosting) {
      return { label: 'Loading...', variant: 'outline' };
    }
    if (!providerSummary?.tunnelId) {
      return { label: 'Global Tunnel Not Set Up', variant: 'outline' };
    }
    if (!providerSummary?.tunnelRunning) {
      return { label: 'Global Tunnel Stopped', variant: 'outline' };
    }
    if (dnsCheck?.status === 'connected') {
      return { label: 'Connected & Live', variant: 'default' };
    }
    if (dnsRecords.length === 0) {
      return { label: 'Enter Public Domain', variant: 'outline' };
    }
    return { label: 'Awaiting DNS configuration', variant: 'secondary' };
  })();

  return (
    <Dialog open={open} onOpenChange={(next) => (!next ? onClose() : null)}>
      <DialogContent className="flex max-h-[90vh] w-[calc(100vw-24px)] max-w-[1140px] flex-col gap-0 overflow-hidden p-0">
        <div className="border-b px-6 pb-4 pt-6 pr-12">
          <DialogHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <DialogTitle className="flex items-center gap-2 text-lg">
                  <Server className="h-5 w-5 text-primary" />
                  Hosting &amp; Domains — {activeProject.name}
                </DialogTitle>
                <DialogDescription className="mt-1">
                  Connect custom domains via Cloudflare Tunnel, deploy releases, and manage backups.
                </DialogDescription>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onOpenGlobalSettings && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      onClose();
                      onOpenGlobalSettings();
                    }}
                  >
                    <Settings className="h-3.5 w-3.5" /> Global Tunnel &amp; Email
                  </Button>
                )}
                {proc.running ? (
                  <>
                    <Badge>
                      App :{proc.port} (PID {proc.pid})
                    </Badge>
                    <Button size="sm" variant="outline" disabled={busy} onClick={handleRestartSite}>
                      <RefreshCw className="h-3.5 w-3.5" /> Restart
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={busy}
                      onClick={handleStopSite}
                    >
                      <Square className="h-3.5 w-3.5" /> Stop
                    </Button>
                  </>
                ) : (
                  <Button size="sm" variant="outline" disabled={busy} onClick={handleStartSite}>
                    <Play className="h-3.5 w-3.5" /> Start Site
                  </Button>
                )}
                <Button size="sm" disabled={busy} onClick={handleDeploy}>
                  <Rocket className="h-3.5 w-3.5" /> {busy ? 'Working...' : 'Deploy Release'}
                </Button>
              </div>
            </div>
          </DialogHeader>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
          {statusMsg && (
            <div className="flex items-center gap-2 rounded-md border border-primary/40 bg-primary/10 px-4 py-2 text-sm font-medium text-primary">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-2 text-sm text-destructive">
              {errorMsg}
            </div>
          )}

          <Tabs defaultValue="managed">
            <TabsList className="flex-wrap">
              <TabsTrigger value="managed">Domain &amp; DNS</TabsTrigger>
              <TabsTrigger value="releases">Releases &amp; Rollback</TabsTrigger>
              <TabsTrigger value="backups">Backups</TabsTrigger>
              <TabsTrigger value="logs">Monitoring &amp; Logs</TabsTrigger>
              <TabsTrigger value="configs">Cloudflare &amp; Systemd</TabsTrigger>
            </TabsList>

            {hosting && (
              <TabsContent value="managed" className="space-y-4">
                <Card className="border-primary/30 bg-primary/5">
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <CardTitle className="flex items-center gap-2 text-base">
                          <Globe className="h-4 w-4 text-primary" />
                          Step 1: Built-In Client Preview &amp; Staging URL
                        </CardTitle>
                        <CardDescription>
                          Hosted automatically on ByteCrushed Studio — share this link with your
                          client for review before adding their custom domain below.
                        </CardDescription>
                      </div>
                      <Badge>Live Automatically</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-0">
                    <code className="rounded border bg-background px-3 py-1.5 font-mono text-xs">
                      {typeof window !== 'undefined'
                        ? `${window.location.origin}/${activeProject.slug}/`
                        : `/${activeProject.slug}/`}
                    </code>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          copyText(`${window.location.origin}/${activeProject.slug}/`, 'preview-url')
                        }
                      >
                        {copiedKey === 'preview-url' ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        {copiedKey === 'preview-url' ? 'Copied' : 'Copy Client Link'}
                      </Button>
                      <a
                        href={`/${encodeURIComponent(activeProject.slug)}/`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90"
                      >
                        Open Live Site <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </CardContent>
                </Card>

                <div className="grid gap-4 lg:grid-cols-2">
                  <Card>
                    <CardHeader>
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="flex items-center gap-2 text-base">
                          <Cloud className="h-4 w-4 text-primary" />
                          Step 2: Custom Domain (Cloudflare Tunnel)
                        </CardTitle>
                        <Badge variant={overallConnectionBadge.variant}>
                          {overallConnectionBadge.label}
                        </Badge>
                      </div>
                      <CardDescription>
                        Routes directly through your global Cloudflare Tunnel.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-2 gap-2 rounded-md border bg-muted/30 p-3 text-xs">
                        <div>
                          <div className="text-muted-foreground">Website domain</div>
                          <div className="mt-0.5 font-semibold">
                            {hosting.domain || `${activeProject.slug}.local`}
                          </div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">Hosting server</div>
                          <div className="mt-0.5 font-semibold">
                            {providerSummary?.serverName || 'Local Server'}
                          </div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">Connection</div>
                          <div className="mt-0.5 font-semibold">Cloudflare Tunnel</div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">Local app status</div>
                          <div className="mt-0.5 font-semibold">
                            {proc.running
                              ? `Running on :${proc.port}`
                              : `Stopped (port ${hosting.port})`}
                          </div>
                        </div>
                      </div>

                      <form onSubmit={(e) => handleSaveHosting(e, true)} className="space-y-3">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-1.5">
                            <Label>Primary Domain</Label>
                            <Input
                              value={hosting.domain}
                              onChange={(e) => setHosting({ ...hosting, domain: e.target.value })}
                              placeholder="example-business.co.uk"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label>Local App Port</Label>
                            <Input
                              type="number"
                              value={hosting.port}
                              onChange={(e) =>
                                setHosting({ ...hosting, port: Number(e.target.value) })
                              }
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <Label>Additional Domains (optional)</Label>
                          <Input
                            value={additionalDomainsText}
                            onChange={(e) => setAdditionalDomainsText(e.target.value)}
                            placeholder="shop.example.co.uk, alt-domain.com"
                          />
                        </div>

                        <label className="flex items-center gap-2 text-xs">
                          <input
                            type="checkbox"
                            checked={hosting.includeWww !== false}
                            onChange={(e) =>
                              setHosting({ ...hosting, includeWww: e.target.checked })
                            }
                          />
                          <span>
                            Also route <code>www.</code> subdomain automatically
                          </span>
                        </label>

                        <div className="flex flex-wrap gap-2 pt-1">
                          <Button type="submit" disabled={busy}>
                            <Cloud className="h-4 w-4" />
                            {providerSummary?.tunnelId && providerSummary?.hasApiToken
                              ? 'Save & Sync Tunnel Route'
                              : 'Save Domain Config'}
                          </Button>
                          {!providerSummary?.tunnelId && onOpenGlobalSettings && (
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => {
                                onClose();
                                onOpenGlobalSettings();
                              }}
                            >
                              Setup Global Cloudflare Tunnel →
                            </Button>
                          )}
                        </div>
                      </form>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-base">DNS Configuration</CardTitle>
                        {dnsCheck && (
                          <Badge variant={dnsCheck.status === 'connected' ? 'default' : 'secondary'}>
                            {dnsCheck.status === 'connected' ? 'DNS Verified' : 'Awaiting DNS'}
                          </Badge>
                        )}
                      </div>
                      <CardDescription>
                        Records to add at the client&apos;s DNS provider — or auto-create in your
                        Cloudflare account.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {activeDnsRows.length === 0 ? (
                        <div className="rounded-md border border-dashed p-6 text-center text-xs text-muted-foreground">
                          Enter a public client domain (e.g. <code>example-business.co.uk</code>) on
                          the left to generate exact DNS records.
                        </div>
                      ) : (
                        <>
                          <div className="overflow-x-auto rounded-md border">
                            <table className="w-full text-left text-xs">
                              <thead className="border-b bg-muted/50">
                                <tr>
                                  <th className="px-2.5 py-2 font-medium">Type</th>
                                  <th className="px-2.5 py-2 font-medium">Name</th>
                                  <th className="px-2.5 py-2 font-medium">Target</th>
                                  <th className="px-2.5 py-2 font-medium">Status</th>
                                  <th className="px-2.5 py-2 text-right font-medium">Copy</th>
                                </tr>
                              </thead>
                              <tbody>
                                {activeDnsRows.map((rec) => (
                                  <tr key={rec.fqdn} className="border-b last:border-0">
                                    <td className="px-2.5 py-2 font-mono font-semibold">
                                      {rec.type}
                                    </td>
                                    <td className="px-2.5 py-2 font-mono">{rec.name}</td>
                                    <td
                                      className="max-w-[200px] truncate px-2.5 py-2 font-mono text-muted-foreground"
                                      title={rec.target}
                                    >
                                      {rec.target}
                                    </td>
                                    <td className="px-2.5 py-2">
                                      <Badge
                                        variant={rec.status === 'verified' ? 'default' : 'outline'}
                                        className="text-[10px]"
                                      >
                                        {rec.status === 'verified' ? 'Verified' : 'Awaiting DNS'}
                                      </Badge>
                                    </td>
                                    <td className="px-2.5 py-2 text-right">
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        className="h-6 px-2 text-[11px]"
                                        onClick={() => copyText(rec.target, rec.fqdn)}
                                      >
                                        {copiedKey === rec.fqdn ? (
                                          <Check className="h-3 w-3" />
                                        ) : (
                                          <Copy className="h-3 w-3" />
                                        )}
                                      </Button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={handleCheckDns}
                            >
                              <RefreshCw className="h-3.5 w-3.5" /> Check DNS Now
                            </Button>
                            {providerSummary?.hasApiToken && providerSummary?.tunnelId && (
                              <Button size="sm" disabled={busy} onClick={handleAutoCreateDns}>
                                <Wand2 className="h-3.5 w-3.5" /> Auto-Create in Cloudflare DNS
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              className="ml-auto"
                              onClick={() => copyText(buildClientDnsSnippet(), 'client-snippet')}
                            >
                              {copiedKey === 'client-snippet' ? (
                                <>
                                  <Check className="h-3.5 w-3.5" /> Copied!
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" /> Copy Client Instructions
                                </>
                              )}
                            </Button>
                          </div>
                        </>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>
            )}

            <TabsContent value="releases">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Release History &amp; Rollback</CardTitle>
                  <CardDescription>
                    Immutable snapshots under <code>projects/{activeProject.slug}/releases/</code>{' '}
                    with persistent <code>data/</code>.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {deployments.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No releases yet. Click &quot;Deploy Release&quot; above.
                    </p>
                  ) : (
                    deployments.map((d) => (
                      <div
                        key={d.releaseId}
                        className="flex items-center justify-between rounded-md border p-3 text-sm"
                      >
                        <div>
                          <div className="flex items-center gap-2 font-medium">
                            <code>{d.releaseId}</code>
                            <Badge variant={d.status === 'active' ? 'default' : 'secondary'}>
                              {d.status}
                            </Badge>
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {d.domain}:{d.port} &bull; {new Date(d.createdAt).toLocaleString()}
                          </div>
                        </div>
                        {d.status !== 'active' && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => handleRollback(d.releaseId)}
                          >
                            <RotateCcw className="h-3.5 w-3.5" /> Rollback
                          </Button>
                        )}
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="backups">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-base">Backups &amp; Restores</CardTitle>
                    <CardDescription>
                      Snapshots <code>project.json</code>, JSON module data, and SQLite{' '}
                      <code>site.db</code>.
                    </CardDescription>
                  </div>
                  <Button size="sm" disabled={busy} onClick={handleBackup}>
                    <Archive className="h-4 w-4" /> Create Backup
                  </Button>
                </CardHeader>
                <CardContent className="space-y-2">
                  {backups.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No backups created yet.</p>
                  ) : (
                    backups.map((b) => (
                      <div
                        key={b.fileName}
                        className="flex items-center justify-between rounded-md border p-3 text-sm"
                      >
                        <div>
                          <div className="font-mono font-medium">{b.fileName}</div>
                          <div className="text-xs text-muted-foreground">
                            {(b.size / 1024).toFixed(1)} KB &bull;{' '}
                            {new Date(b.createdAt).toLocaleString()}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => handleRestore(b.fileName)}
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Restore
                        </Button>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="logs">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Activity className="h-4 w-4" /> Monitoring &amp; Live Logs
                  </CardTitle>
                  <Button size="sm" variant="outline" onClick={refreshHosting}>
                    <RefreshCw className="h-3.5 w-3.5" /> Refresh
                  </Button>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  <div className="grid gap-3 sm:grid-cols-4">
                    <div className="rounded-md border p-3">
                      <div className="text-xs text-muted-foreground">App Process</div>
                      <div className="mt-1 font-semibold">
                        {logsData?.health?.reachable ? `Online (:${hosting?.port})` : 'Stopped'}
                      </div>
                    </div>
                    <div className="rounded-md border p-3">
                      <div className="text-xs text-muted-foreground">Global Tunnel</div>
                      <div className="mt-1 font-semibold">
                        {providerSummary?.tunnelConnected
                          ? 'Connected'
                          : providerSummary?.tunnelRunning
                            ? 'Connecting'
                            : 'Stopped'}
                      </div>
                    </div>
                    <div className="rounded-md border p-3">
                      <div className="text-xs text-muted-foreground">Data Footprint</div>
                      <div className="mt-1 font-semibold">
                        {((logsData?.dataBytes || 0) / 1024).toFixed(1)} KB
                      </div>
                    </div>
                    <div className="rounded-md border p-3">
                      <div className="text-xs text-muted-foreground">Active Release</div>
                      <div className="mt-1 font-mono font-semibold">
                        {logsData?.activeRelease?.releaseId || 'None'}
                      </div>
                    </div>
                  </div>
                  <pre className="max-h-60 overflow-auto rounded-md bg-muted p-4 font-mono text-xs">
                    {(logsData?.recentLogs || []).length
                      ? logsData.recentLogs.join('\n')
                      : 'No app logs yet.'}
                  </pre>
                </CardContent>
              </Card>
            </TabsContent>

            {hosting && (
              <TabsContent value="configs" className="grid gap-4 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Cloudflare Tunnel Ingress YAML</CardTitle>
                    <CardDescription>
                      Auto-synced via API to your shared global Cloudflare Tunnel.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <pre className="max-h-64 overflow-auto rounded-md bg-muted p-4 font-mono text-xs">
                      {configs.cloudflareYaml}
                    </pre>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Systemd Service Unit</CardTitle>
                    <CardDescription>
                      <code>/etc/systemd/system/bytecrushed-{activeProject.slug}.service</code>
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <pre className="max-h-64 overflow-auto rounded-md bg-muted p-4 font-mono text-xs">
                      {configs.systemd}
                    </pre>
                  </CardContent>
                </Card>
              </TabsContent>
            )}
          </Tabs>
        </div>

        <div className="flex justify-end border-t bg-muted/20 px-6 py-3">
          <Button type="button" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

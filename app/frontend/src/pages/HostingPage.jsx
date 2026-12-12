import React, { useEffect, useState } from 'react';
import {
  Activity,
  Archive,
  CheckCircle2,
  Play,
  RefreshCw,
  Rocket,
  RotateCcw,
  Shield,
  Square
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api } from '@/lib/api';

export function HostingPage({ activeProject, onNavigate }) {
  const [hosting, setHosting] = useState(null);
  const [proc, setProc] = useState({ running: false });
  const [deployments, setDeployments] = useState([]);
  const [configs, setConfigs] = useState({ nginx: '', systemd: '', certbotCommand: null });
  const [backups, setBackups] = useState([]);
  const [logsData, setLogsData] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const refreshHosting = async () => {
    if (!activeProject) return;
    const [hRes, cfgRes, bkpRes, logRes] = await Promise.all([
      api.getHosting(activeProject.slug),
      api.getHostingConfigs(activeProject.slug),
      api.getBackups(activeProject.slug),
      api.getHostingLogs(activeProject.slug)
    ]);
    setHosting(hRes.hosting);
    setProc(hRes.process || { running: false });
    setDeployments(hRes.deployments || []);
    setConfigs(cfgRes);
    setBackups(bkpRes.backups || []);
    setLogsData(logRes);
  };

  useEffect(() => {
    refreshHosting().catch(console.error);
  }, [activeProject]);

  if (!activeProject) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-12 text-center">
          <p className="text-sm text-muted-foreground">Select a project to manage local hosting, domains, backups, and logs.</p>
          <Button className="mt-4" onClick={() => onNavigate('projects')}>
            Go to Projects
          </Button>
        </CardContent>
      </Card>
    );
  }

  const flash = (msg) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3500);
  };

  const handleSaveHosting = async (e) => {
    e.preventDefault();
    if (!hosting) return;
    setBusy(true);
    try {
      await api.updateHosting(activeProject.slug, hosting);
      await refreshHosting();
      flash('Hosting configuration saved.');
    } finally {
      setBusy(false);
    }
  };

  const handleStart = async () => {
    setBusy(true);
    try {
      const res = await api.startHostedSite(activeProject.slug);
      await refreshHosting();
      flash(`Site started on port ${res.process.port} (PID ${res.process.pid})`);
    } catch (err) {
      flash(`Start failed: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleStop = async () => {
    setBusy(true);
    try {
      await api.stopHostedSite(activeProject.slug);
      await refreshHosting();
      flash('Site stopped.');
    } finally {
      setBusy(false);
    }
  };

  const handleRestart = async () => {
    setBusy(true);
    try {
      const res = await api.restartHostedSite(activeProject.slug);
      await refreshHosting();
      flash(`Site restarted (PID ${res.process.pid})`);
    } finally {
      setBusy(false);
    }
  };

  const handleDeploy = async () => {
    setBusy(true);
    try {
      const res = await api.deployProject(activeProject.slug);
      await refreshHosting();
      flash(`Deployed local release ${res.deployment.releaseId}`);
    } catch (err) {
      flash(`Deploy failed: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleRollback = async (releaseId) => {
    setBusy(true);
    try {
      await api.rollbackProject(activeProject.slug, releaseId);
      await refreshHosting();
      flash(`Rolled back to ${releaseId}`);
    } finally {
      setBusy(false);
    }
  };

  const handleBackup = async () => {
    setBusy(true);
    try {
      const res = await api.createBackup(activeProject.slug);
      await refreshHosting();
      flash(`Created backup ${res.backup.fileName}`);
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async (fileName) => {
    setBusy(true);
    try {
      await api.restoreBackup(activeProject.slug, fileName);
      await refreshHosting();
      flash(`Restored ${fileName}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Local Hosting — {activeProject.name}</h1>
          <p className="text-sm text-muted-foreground">
            Host and manage this website locally on this server (process, releases, Nginx, SSL, backups, and logs).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {proc.running ? (
            <>
              <Badge>Running :{proc.port} (PID {proc.pid})</Badge>
              <Button size="sm" variant="outline" disabled={busy} onClick={handleRestart}>
                <RefreshCw className="h-3.5 w-3.5" /> Restart
              </Button>
              <Button size="sm" variant="destructive" disabled={busy} onClick={handleStop}>
                <Square className="h-3.5 w-3.5" /> Stop
              </Button>
            </>
          ) : (
            <Button size="sm" variant="outline" disabled={busy} onClick={handleStart}>
              <Play className="h-3.5 w-3.5" /> Start Site
            </Button>
          )}
          <Button size="sm" disabled={busy} onClick={handleDeploy}>
            <Rocket className="h-3.5 w-3.5" /> {busy ? 'Working...' : 'Deploy Release'}
          </Button>
        </div>
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 rounded-md border border-primary/40 bg-primary/10 px-4 py-2 text-sm font-medium text-primary">
          <CheckCircle2 className="h-4 w-4" />
          {statusMsg}
        </div>
      )}

      <Tabs defaultValue="deploy">
        <TabsList>
          <TabsTrigger value="deploy">Process, Releases & Rollback</TabsTrigger>
          <TabsTrigger value="configs">Nginx, Systemd & SSL</TabsTrigger>
          <TabsTrigger value="backups">Backups & Restore</TabsTrigger>
          <TabsTrigger value="logs">Monitoring & Logs</TabsTrigger>
        </TabsList>

        {hosting && (
          <TabsContent value="deploy" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Local Domain, Port & SSL</CardTitle>
                <CardDescription>Configure the local port and reverse-proxy domain for <code>{activeProject.slug}</code>.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveHosting} className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Domain Name</Label>
                    <Input
                      value={hosting.domain}
                      onChange={(e) => setHosting({ ...hosting, domain: e.target.value })}
                      placeholder="clientdomain.com"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Local App Port</Label>
                    <Input
                      type="number"
                      value={hosting.port}
                      onChange={(e) => setHosting({ ...hosting, port: Number(e.target.value) })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>SSL Email (Certbot)</Label>
                    <Input
                      type="email"
                      value={hosting.sslEmail || ''}
                      onChange={(e) => setHosting({ ...hosting, sslEmail: e.target.value })}
                      placeholder="admin@clientdomain.com"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-sm md:col-span-3">
                    <input
                      type="checkbox"
                      checked={Boolean(hosting.sslEnabled)}
                      onChange={(e) => setHosting({ ...hosting, sslEnabled: e.target.checked })}
                    />
                    <Shield className="h-4 w-4 text-primary" /> Enable HTTPS / Let's Encrypt SSL redirect
                  </label>
                  <div>
                    <Button type="submit" disabled={busy}>Save Hosting Config</Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Local Release History & Rollback</CardTitle>
                <CardDescription>Immutable snapshots under <code>projects/{activeProject.slug}/releases/</code> with persistent <code>data/</code>.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {deployments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No releases yet. Click "Deploy Release" above.</p>
                ) : (
                  deployments.map((d) => (
                    <div key={d.releaseId} className="flex items-center justify-between rounded-md border p-3 text-sm">
                      <div>
                        <div className="flex items-center gap-2 font-medium">
                          <code>{d.releaseId}</code>
                          <Badge variant={d.status === 'active' ? 'default' : 'secondary'}>{d.status}</Badge>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {d.domain}:{d.port} • {new Date(d.createdAt).toLocaleString()}
                        </div>
                      </div>
                      {d.status !== 'active' && (
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => handleRollback(d.releaseId)}>
                          <RotateCcw className="h-3.5 w-3.5" /> Rollback
                        </Button>
                      )}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        <TabsContent value="configs" className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Nginx Reverse Proxy Config</CardTitle>
              <CardDescription><code>/etc/nginx/sites-available/{activeProject.slug}.conf</code></CardDescription>
            </CardHeader>
            <CardContent>
              <pre className="max-h-96 overflow-auto rounded-md bg-muted p-4 font-mono text-xs">{configs.nginx}</pre>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Systemd Service Unit</CardTitle>
              <CardDescription><code>/etc/systemd/system/bytecrushed-{activeProject.slug}.service</code></CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <pre className="max-h-72 overflow-auto rounded-md bg-muted p-4 font-mono text-xs">{configs.systemd}</pre>
              {configs.certbotCommand && (
                <div className="rounded-md border p-3 text-xs">
                  <div className="font-semibold">SSL Provisioning Command:</div>
                  <code className="mt-1 block break-all">{configs.certbotCommand}</code>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="backups">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Backups & Restores</CardTitle>
                <CardDescription>Snapshots <code>project.json</code>, JSON module data, and SQLite <code>site.db</code>.</CardDescription>
              </div>
              <Button disabled={busy} onClick={handleBackup}>
                <Archive className="h-4 w-4" /> Create Backup
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {backups.length === 0 ? (
                <p className="text-sm text-muted-foreground">No backups created yet.</p>
              ) : (
                backups.map((b) => (
                  <div key={b.fileName} className="flex items-center justify-between rounded-md border p-3 text-sm">
                    <div>
                      <div className="font-mono font-medium">{b.fileName}</div>
                      <div className="text-xs text-muted-foreground">
                        {(b.size / 1024).toFixed(1)} KB • {new Date(b.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => handleRestore(b.fileName)}>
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
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4 w-4" /> Monitoring & Live Logs
              </CardTitle>
              <Button size="sm" variant="outline" onClick={refreshHosting}>
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </Button>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-md border p-3">
                  <div className="text-xs text-muted-foreground">Process & Health</div>
                  <div className="mt-1 font-semibold">
                    {logsData?.health?.reachable ? `Online (:${hosting?.port})` : 'Stopped'}
                  </div>
                </div>
                <div className="rounded-md border p-3">
                  <div className="text-xs text-muted-foreground">Data Footprint</div>
                  <div className="mt-1 font-semibold">{((logsData?.dataBytes || 0) / 1024).toFixed(1)} KB</div>
                </div>
                <div className="rounded-md border p-3">
                  <div className="text-xs text-muted-foreground">Active Release</div>
                  <div className="mt-1 font-mono font-semibold">{logsData?.activeRelease?.releaseId || 'None'}</div>
                </div>
              </div>
              <pre className="max-h-64 overflow-auto rounded-md bg-muted p-4 font-mono text-xs">
                {(logsData?.recentLogs || []).length ? logsData.recentLogs.join('\n') : 'No logs yet.'}
              </pre>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

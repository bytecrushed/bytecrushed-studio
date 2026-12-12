import React, { useEffect, useState } from 'react';
import {
  Activity,
  Archive,
  CheckCircle2,
  Plus,
  Rocket,
  RotateCcw,
  Server,
  Shield,
  Trash2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api } from '@/lib/api';

export function HostingPage({ activeProject, onNavigate }) {
  const [servers, setServers] = useState([]);
  const [hosting, setHosting] = useState(null);
  const [deployments, setDeployments] = useState([]);
  const [configs, setConfigs] = useState({ nginx: '', systemd: '', certbotCommand: null });
  const [backups, setBackups] = useState([]);
  const [logsData, setLogsData] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [busy, setBusy] = useState(false);

  // New VPS server form
  const [srvName, setSrvName] = useState('');
  const [srvHost, setSrvHost] = useState('');
  const [srvUser, setSrvUser] = useState('ubuntu');
  const [srvPort, setSrvPort] = useState(22);
  const [srvKey, setSrvKey] = useState('');
  const [srvOs, setSrvOs] = useState('ubuntu');

  const refreshHosting = async () => {
    const srvRes = await api.getServers();
    setServers(srvRes.servers || []);
    if (!activeProject) return;
    const [hRes, cfgRes, bkpRes, logRes] = await Promise.all([
      api.getHosting(activeProject.slug),
      api.getHostingConfigs(activeProject.slug),
      api.getBackups(activeProject.slug),
      api.getHostingLogs(activeProject.slug)
    ]);
    setHosting(hRes.hosting);
    setDeployments(hRes.deployments || []);
    setConfigs(cfgRes);
    setBackups(bkpRes.backups || []);
    setLogsData(logRes);
  };

  useEffect(() => {
    refreshHosting().catch(console.error);
  }, [activeProject]);

  const flash = (msg) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3500);
  };

  const handleSaveHosting = async (e) => {
    e.preventDefault();
    if (!activeProject || !hosting) return;
    setBusy(true);
    try {
      await api.updateHosting(activeProject.slug, hosting);
      await refreshHosting();
      flash('Hosting configuration saved.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeploy = async () => {
    if (!activeProject) return;
    setBusy(true);
    try {
      const res = await api.deployProject(activeProject.slug);
      await refreshHosting();
      flash(`Deployed release ${res.deployment.releaseId}`);
    } catch (err) {
      flash(`Deploy failed: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleRollback = async (releaseId) => {
    if (!activeProject) return;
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
    if (!activeProject) return;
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
    if (!activeProject) return;
    setBusy(true);
    try {
      await api.restoreBackup(activeProject.slug, fileName);
      await refreshHosting();
      flash(`Restored ${fileName}`);
    } finally {
      setBusy(false);
    }
  };

  const handleAddServer = async (e) => {
    e.preventDefault();
    await api.saveServer({
      name: srvName,
      host: srvHost,
      user: srvUser,
      port: Number(srvPort),
      sshKeyPath: srvKey,
      os: srvOs,
      authType: 'ssh-key'
    });
    setSrvName('');
    setSrvHost('');
    setSrvKey('');
    await refreshHosting();
    flash('Server target added.');
  };

  const handleTestServer = async (id) => {
    const res = await api.testServer(id);
    flash(res.ok ? `Connected (${res.mode}): ${res.message}` : `Connection failed: ${res.error}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Hosting & Deployment {activeProject ? `— ${activeProject.name}` : ''}
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage VPS targets, domains, SSL, Nginx & systemd configs, releases, backups, and monitoring.
          </p>
        </div>
        {activeProject && (
          <Button disabled={busy} onClick={handleDeploy}>
            <Rocket className="h-4 w-4" /> {busy ? 'Working...' : 'Deploy Release'}
          </Button>
        )}
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 rounded-md border border-primary/40 bg-primary/10 px-4 py-2 text-sm font-medium text-primary">
          <CheckCircle2 className="h-4 w-4" />
          {statusMsg}
        </div>
      )}

      <Tabs defaultValue={activeProject ? 'deploy' : 'servers'}>
        <TabsList>
          {activeProject && <TabsTrigger value="deploy">Deploy & Rollback</TabsTrigger>}
          {activeProject && <TabsTrigger value="configs">Nginx, Systemd & SSL</TabsTrigger>}
          {activeProject && <TabsTrigger value="backups">Backups & Restore</TabsTrigger>}
          {activeProject && <TabsTrigger value="logs">Monitoring & Logs</TabsTrigger>}
          <TabsTrigger value="servers">VPS Servers ({servers.length})</TabsTrigger>
        </TabsList>

        {activeProject && hosting && (
          <TabsContent value="deploy" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Domain, Target & Process Settings</CardTitle>
                <CardDescription>Configure where and how <code>{activeProject.slug}</code> runs.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveHosting} className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Target Server</Label>
                    <select
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                      value={hosting.serverId}
                      onChange={(e) => setHosting({ ...hosting, serverId: e.target.value })}
                    >
                      {servers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.host})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Domain Name</Label>
                    <Input
                      value={hosting.domain}
                      onChange={(e) => setHosting({ ...hosting, domain: e.target.value })}
                      placeholder="clientdomain.com"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>App Port</Label>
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
                  <label className="flex items-center gap-2 text-sm md:col-span-2">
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
                <CardTitle>Deployment History & Rollback</CardTitle>
                <CardDescription>Immutable release snapshots stored in <code>releases/</code>.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {deployments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No deployments yet. Click "Deploy Release" above.</p>
                ) : (
                  deployments.map((d) => (
                    <div key={d.releaseId} className="flex items-center justify-between rounded-md border p-3 text-sm">
                      <div>
                        <div className="flex items-center gap-2 font-medium">
                          <code>{d.releaseId}</code>
                          <Badge variant={d.status === 'active' ? 'default' : 'secondary'}>{d.status}</Badge>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {d.serverName} • {d.domain}:{d.port} • {new Date(d.createdAt).toLocaleString()}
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

        {activeProject && (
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
        )}

        {activeProject && (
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
        )}

        {activeProject && (
          <TabsContent value="logs">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-4 w-4" /> Monitoring & Logs
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-md border p-3">
                    <div className="text-xs text-muted-foreground">Endpoint Health</div>
                    <div className="mt-1 font-semibold">
                      {logsData?.health?.reachable ? 'Online (200 OK)' : 'Offline on configured port'}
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
                  {(logsData?.recentLogs || []).length ? logsData.recentLogs.join('\n') : 'No deployment logs yet.'}
                </pre>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        <TabsContent value="servers" className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Registered VPS Targets</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {servers.map((s) => (
                <div key={s.id} className="flex items-center justify-between rounded-md border p-3 text-sm">
                  <div>
                    <div className="flex items-center gap-2 font-medium">
                      <Server className="h-4 w-4" /> {s.name}
                      <Badge variant="outline">{s.os}</Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {s.user}@{s.host}:{s.port} ({s.authType})
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => handleTestServer(s.id)}>Test</Button>
                    {!s.builtIn && (
                      <Button size="sm" variant="ghost" className="text-destructive" onClick={() => api.deleteServer(s.id).then(refreshHosting)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Add VPS Server (SSH Key)</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddServer} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1"><Label>Name</Label><Input value={srvName} onChange={(e) => setSrvName(e.target.value)} placeholder="Production VPS 1" required /></div>
                  <div className="space-y-1"><Label>Host / IP</Label><Input value={srvHost} onChange={(e) => setSrvHost(e.target.value)} placeholder="203.0.113.10" required /></div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1"><Label>SSH User</Label><Input value={srvUser} onChange={(e) => setSrvUser(e.target.value)} required /></div>
                  <div className="space-y-1"><Label>SSH Port</Label><Input type="number" value={srvPort} onChange={(e) => setSrvPort(e.target.value)} required /></div>
                  <div className="space-y-1">
                    <Label>OS</Label>
                    <select className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm" value={srvOs} onChange={(e) => setSrvOs(e.target.value)}>
                      <option value="ubuntu">Ubuntu</option>
                      <option value="arch">Arch Linux</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-1"><Label>SSH Private Key Path (optional)</Label><Input value={srvKey} onChange={(e) => setSrvKey(e.target.value)} placeholder="~/.ssh/id_ed25519" /></div>
                <Button type="submit"><Plus className="h-4 w-4" /> Add Server</Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

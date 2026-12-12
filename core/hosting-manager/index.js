import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  CONFIG_DIR,
  ROOT_DIR,
  ensureDir,
  logInfo,
  readJson,
  writeJson
} from '../configuration/index.js';
import { getProjectDir } from '../project-manager/index.js';
import { generateWebsite } from '../website-generator/index.js';

const execFileAsync = promisify(execFile);
const SERVERS_FILE = path.join(CONFIG_DIR, 'servers.json');
const BACKUPS_DIR = path.join(ROOT_DIR, 'backups');

// --- Server / VPS Target Management ---

export function listServers() {
  const cfg = readJson(SERVERS_FILE, { servers: {} });
  return Object.values(cfg.servers || {});
}

export function saveServer(serverInput) {
  if (!serverInput?.name || !serverInput?.host) {
    throw new Error('Server name and host are required');
  }
  const cfg = readJson(SERVERS_FILE, { servers: {} });
  const id =
    serverInput.id ||
    String(serverInput.name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  cfg.servers[id] = {
    id,
    name: String(serverInput.name).trim(),
    host: String(serverInput.host).trim(),
    port: Number(serverInput.port || 22),
    user: String(serverInput.user || 'ubuntu').trim(),
    authType: serverInput.authType === 'local' ? 'local' : 'ssh-key',
    sshKeyPath: String(serverInput.sshKeyPath || '').trim(),
    deployPath: String(serverInput.deployPath || '/var/www/bytecrushed').trim(),
    os: serverInput.os === 'arch' ? 'arch' : 'ubuntu',
    builtIn: Boolean(cfg.servers[id]?.builtIn)
  };

  writeJson(SERVERS_FILE, cfg);
  return cfg.servers[id];
}

export function deleteServer(id) {
  const cfg = readJson(SERVERS_FILE, { servers: {} });
  if (!cfg.servers?.[id]) throw new Error(`Server "${id}" not found`);
  if (cfg.servers[id].builtIn) throw new Error('Cannot delete built-in local server');
  delete cfg.servers[id];
  writeJson(SERVERS_FILE, cfg);
  return { deleted: id };
}

function buildSshArgs(server) {
  const args = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=6', '-p', String(server.port || 22)];
  if (server.sshKeyPath) {
    args.push('-i', server.sshKeyPath);
  }
  args.push(`${server.user}@${server.host}`);
  return args;
}

export async function testServerConnection(serverId) {
  const cfg = readJson(SERVERS_FILE, { servers: {} });
  const server = cfg.servers?.[serverId];
  if (!server) throw new Error(`Server "${serverId}" not found`);

  if (server.authType === 'local') {
    return { ok: true, mode: 'local', message: 'Local host is reachable' };
  }

  try {
    const { stdout } = await execFileAsync('ssh', [...buildSshArgs(server), 'uname -a']);
    return { ok: true, mode: 'ssh', message: stdout.trim() };
  } catch (err) {
    return { ok: false, mode: 'ssh', error: err.stderr?.trim() || err.message };
  }
}

// --- Per-Project Hosting Config & Generators ---

export function getProjectHosting(slug) {
  const projectDir = getProjectDir(slug);
  const project = readJson(path.join(projectDir, 'project.json'));
  if (!project) throw new Error(`Project "${slug}" not found`);

  const hosting = project.hosting || {
    serverId: 'local',
    domain: `${slug}.local`,
    port: 4300,
    sslEnabled: false,
    sslEmail: ''
  };
  const deployments = readJson(path.join(projectDir, 'deployments.json'), { releases: [] });
  return { hosting, deployments: deployments.releases || [] };
}

export function updateProjectHosting(slug, updates = {}) {
  const projectDir = getProjectDir(slug);
  const projectFile = path.join(projectDir, 'project.json');
  const project = readJson(projectFile);
  if (!project) throw new Error(`Project "${slug}" not found`);

  project.hosting = {
    serverId: updates.serverId ?? project.hosting?.serverId ?? 'local',
    domain: updates.domain ?? project.hosting?.domain ?? `${slug}.local`,
    port: Number(updates.port ?? project.hosting?.port ?? 4300),
    sslEnabled: updates.sslEnabled !== undefined ? Boolean(updates.sslEnabled) : Boolean(project.hosting?.sslEnabled),
    sslEmail: updates.sslEmail ?? project.hosting?.sslEmail ?? ''
  };
  project.updatedAt = new Date().toISOString();
  writeJson(projectFile, project);
  return getProjectHosting(slug);
}

export function generateNginxConfig({ slug, domain, port, sslEnabled }) {
  const safeDomain = domain || `${slug}.local`;
  const appPort = Number(port || 4300);

  if (sslEnabled) {
    return `server {
    listen 80;
    server_name ${safeDomain};
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name ${safeDomain};

    ssl_certificate /etc/letsencrypt/live/${safeDomain}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/${safeDomain}/privkey.pem;

    client_max_body_size 20M;

    location / {
        proxy_pass http://127.0.0.1:${appPort};
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
`;
  }

  return `server {
    listen 80;
    server_name ${safeDomain};

    client_max_body_size 20M;

    location / {
        proxy_pass http://127.0.0.1:${appPort};
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
`;
}

export function generateSystemdUnit({ slug, deployPath, port }) {
  const appDir = path.posix.join(deployPath || '/var/www/bytecrushed', slug, 'current');
  const appPort = Number(port || 4300);
  return `[Unit]
Description=ByteCrushed Site (${slug})
After=network.target

[Service]
Type=simple
WorkingDirectory=${appDir}
Environment=NODE_ENV=production
Environment=PORT=${appPort}
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
`;
}

export function getGeneratedHostingConfigs(slug) {
  const { hosting } = getProjectHosting(slug);
  const servers = listServers();
  const server = servers.find((s) => s.id === hosting.serverId) || servers[0];
  return {
    nginx: generateNginxConfig({
      slug,
      domain: hosting.domain,
      port: hosting.port,
      sslEnabled: hosting.sslEnabled
    }),
    systemd: generateSystemdUnit({
      slug,
      deployPath: server?.deployPath || '/var/www/bytecrushed',
      port: hosting.port
    }),
    certbotCommand: hosting.sslEnabled
      ? `sudo certbot --nginx -d ${hosting.domain} --non-interactive --agree-tos -m ${hosting.sslEmail || 'admin@' + hosting.domain}`
      : null
  };
}

// --- Deployment & Rollback ---

function copyProjectSnapshot(srcDir, destDir) {
  ensureDir(destDir);
  const items = ['server.js', 'package.json', 'project.json', 'modules', 'public'];
  for (const item of items) {
    const src = path.join(srcDir, item);
    if (fs.existsSync(src)) {
      fs.cpSync(src, path.join(destDir, item), { recursive: true });
    }
  }
}

export async function deployProject(slug) {
  const projectDir = getProjectDir(slug);
  if (!fs.existsSync(path.join(projectDir, 'project.json'))) {
    throw new Error(`Project "${slug}" not found`);
  }

  // Ensure latest website files are generated before packaging release
  generateWebsite(slug);

  const { hosting } = getProjectHosting(slug);
  const servers = listServers();
  const server = servers.find((s) => s.id === hosting.serverId) || servers[0];
  if (!server) throw new Error('Target server not found');

  const releaseId = `rel-${Date.now()}`;
  const releasesDir = path.join(projectDir, 'releases');
  const releasePath = path.join(releasesDir, releaseId);
  copyProjectSnapshot(projectDir, releasePath);

  const logs = [];
  logs.push(`Packaged release ${releaseId}`);

  if (server.authType === 'ssh-key') {
    const remoteBase = path.posix.join(server.deployPath, slug);
    const remoteRel = path.posix.join(remoteBase, 'releases', releaseId);
    const sshArgs = buildSshArgs(server);

    await execFileAsync('ssh', [...sshArgs, `mkdir -p ${remoteRel} ${remoteBase}/data`]);
    await execFileAsync('scp', [
      '-P',
      String(server.port || 22),
      ...(server.sshKeyPath ? ['-i', server.sshKeyPath] : []),
      '-r',
      `${releasePath}/.`,
      `${server.user}@${server.host}:${remoteRel}/`
    ]);
    await execFileAsync('ssh', [
      ...sshArgs,
      `ln -sfn ${remoteBase}/data ${remoteRel}/data && ln -sfn ${remoteRel} ${remoteBase}/current`
    ]);
    logs.push(`Synced release to ${server.host}:${remoteRel}`);
  } else {
    // Local control-host deployment symlink
    const currentLink = path.join(projectDir, 'current');
    if (fs.existsSync(currentLink)) fs.rmSync(currentLink, { recursive: true, force: true });
    fs.symlinkSync(releasePath, currentLink);
    logs.push(`Updated local current release -> ${releaseId}`);
  }

  const deploymentsFile = path.join(projectDir, 'deployments.json');
  const history = readJson(deploymentsFile, { releases: [] });
  const record = {
    releaseId,
    serverId: server.id,
    serverName: server.name,
    domain: hosting.domain,
    port: hosting.port,
    status: 'active',
    createdAt: new Date().toISOString(),
    logs
  };

  for (const r of history.releases) {
    if (r.status === 'active') r.status = 'previous';
  }
  history.releases.unshift(record);
  writeJson(deploymentsFile, history);
  logInfo(`Deployed "${slug}" release ${releaseId} to ${server.name}`);

  return record;
}

export async function rollbackProject(slug, releaseId) {
  const projectDir = getProjectDir(slug);
  const deploymentsFile = path.join(projectDir, 'deployments.json');
  const history = readJson(deploymentsFile, { releases: [] });
  const target = history.releases.find((r) => r.releaseId === releaseId);
  if (!target) throw new Error(`Release "${releaseId}" not found`);

  const releasePath = path.join(projectDir, 'releases', releaseId);
  if (!fs.existsSync(releasePath)) {
    throw new Error(`Release snapshot directory missing for "${releaseId}"`);
  }

  const currentLink = path.join(projectDir, 'current');
  if (fs.existsSync(currentLink)) fs.rmSync(currentLink, { recursive: true, force: true });
  fs.symlinkSync(releasePath, currentLink);

  for (const r of history.releases) {
    r.status = r.releaseId === releaseId ? 'active' : 'previous';
  }
  writeJson(deploymentsFile, history);
  logInfo(`Rolled back "${slug}" to ${releaseId}`);
  return { rolledBackTo: releaseId, releases: history.releases };
}

// --- Backups & Restores ---

export async function createBackup(slug) {
  const projectDir = getProjectDir(slug);
  if (!fs.existsSync(path.join(projectDir, 'project.json'))) {
    throw new Error(`Project "${slug}" not found`);
  }
  const siteBackupsDir = path.join(BACKUPS_DIR, slug);
  ensureDir(siteBackupsDir);

  const fileName = `backup-${new Date().toISOString().replace(/[:.]/g, '-')}.tar.gz`;
  const outPath = path.join(siteBackupsDir, fileName);

  const include = ['project.json'];
  if (fs.existsSync(path.join(projectDir, 'data'))) include.push('data');

  await execFileAsync('tar', ['-czf', outPath, '-C', projectDir, ...include]);
  const stat = fs.statSync(outPath);
  return { fileName, size: stat.size, createdAt: stat.mtime.toISOString() };
}

export function listBackups(slug) {
  const siteBackupsDir = path.join(BACKUPS_DIR, slug);
  if (!fs.existsSync(siteBackupsDir)) return [];
  return fs
    .readdirSync(siteBackupsDir)
    .filter((f) => f.endsWith('.tar.gz'))
    .map((fileName) => {
      const stat = fs.statSync(path.join(siteBackupsDir, fileName));
      return { fileName, size: stat.size, createdAt: stat.mtime.toISOString() };
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export async function restoreBackup(slug, fileName) {
  const safeName = path.basename(String(fileName || ''));
  if (!safeName.endsWith('.tar.gz')) throw new Error('Invalid backup filename');
  const projectDir = getProjectDir(slug);
  const backupPath = path.join(BACKUPS_DIR, slug, safeName);
  if (!fs.existsSync(backupPath)) throw new Error(`Backup "${safeName}" not found`);

  await execFileAsync('tar', ['-xzf', backupPath, '-C', projectDir]);
  logInfo(`Restored backup "${safeName}" for "${slug}"`);
  return { restored: safeName };
}

// --- Monitoring & Logs ---

export async function getHostingLogs(slug) {
  const projectDir = getProjectDir(slug);
  const { hosting, deployments } = getProjectHosting(slug);
  const dataDir = path.join(projectDir, 'data');

  let dataBytes = 0;
  if (fs.existsSync(dataDir)) {
    for (const f of fs.readdirSync(dataDir)) {
      const st = fs.statSync(path.join(dataDir, f));
      if (st.isFile()) dataBytes += st.size;
    }
  }

  let health = { reachable: false };
  try {
    const res = await fetch(`http://127.0.0.1:${hosting.port}/health`);
    if (res.ok) health = { reachable: true, ...(await res.json()) };
  } catch {
    // not running on hosting port
  }

  return {
    slug,
    health,
    dataBytes,
    activeRelease: deployments.find((d) => d.status === 'active') || null,
    recentLogs: deployments.slice(0, 5).flatMap((d) => d.logs || [])
  };
}

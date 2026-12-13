import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  ROOT_DIR,
  ensureDir,
  logError,
  logInfo,
  readJson,
  writeJson
} from '../configuration/index.js';
import { getProjectDir, listProjects } from '../project-manager/index.js';
import { generateWebsite } from '../website-generator/index.js';
import {
  autoConfigureCloudflareDns,
  checkDnsRecordsStatus,
  checkStudioDnsStatus,
  cleanDomain,
  configureAndConnectCloudflare,
  ensureCloudflareTunnelOnBoot,
  generateDnsRecordsForHosting,
  getCloudflareProviderStatus,
  getGlobalResendEnv,
  getGlobalStripeEnv,
  getProjectHostnames,
  getRawProviderConfig,
  getTunnelProcessStatus,
  installCloudflaredBinary,
  provisionCloudflareTunnel,
  sanitizeProviderConfig,
  selectCloudflareTunnel,
  sendTestResendEmail,
  startCloudflareTunnel,
  stopCloudflareTunnel,
  syncCloudflareTunnelIngress,
  updateProviderConfig,
  verifyCloudflareCredentials,
  verifyStripeCredentials
} from './cloudflare.js';

export {
  autoConfigureCloudflareDns,
  checkDnsRecordsStatus,
  checkStudioDnsStatus,
  configureAndConnectCloudflare,
  ensureCloudflareTunnelOnBoot,
  getCloudflareProviderStatus,
  getGlobalResendEnv,
  getGlobalStripeEnv,
  installCloudflaredBinary,
  provisionCloudflareTunnel,
  selectCloudflareTunnel,
  sendTestResendEmail,
  startCloudflareTunnel,
  stopCloudflareTunnel,
  syncCloudflareTunnelIngress,
  updateProviderConfig,
  verifyCloudflareCredentials,
  verifyStripeCredentials
};

const execFileAsync = promisify(execFile);
const BACKUPS_DIR = path.join(ROOT_DIR, 'backups');
const hostedProcesses = new Map(); // slug -> { slug, port, pid, startedAt, process, logs }

// --- Per-Project Local Hosting Config ---

function pickDefaultPort(slug) {
  const used = new Set();
  for (const p of listProjects()) {
    if (p.slug === slug) continue;
    if (p.hosting?.port) used.add(Number(p.hosting.port));
  }
  let candidate = 4300;
  while (used.has(candidate)) candidate += 1;
  return candidate;
}

export function getProjectHosting(slug) {
  const projectDir = getProjectDir(slug);
  const project = readJson(path.join(projectDir, 'project.json'));
  if (!project) throw new Error(`Project "${slug}" not found`);

  const stored = project.hosting || {};
  const hosting = {
    domain: stored.domain ?? `${slug}.local`,
    additionalDomains: Array.isArray(stored.additionalDomains) ? stored.additionalDomains : [],
    includeWww: stored.includeWww !== undefined ? Boolean(stored.includeWww) : true,
    port: Number(stored.port ?? pickDefaultPort(slug)),
    connectionMethod: stored.connectionMethod === 'nginx' ? 'nginx' : 'cloudflare-tunnel',
    sslEnabled: Boolean(stored.sslEnabled),
    sslEmail: stored.sslEmail || ''
  };
  const deployments = readJson(path.join(projectDir, 'deployments.json'), { releases: [] });
  const proc = hostedProcesses.get(slug);
  const providerCfg = sanitizeProviderConfig(getRawProviderConfig());
  const tunnelProc = getTunnelProcessStatus();
  const tunnelId = providerCfg.cloudflare.tunnelId;
  const dnsRecords = generateDnsRecordsForHosting(hosting, tunnelId);
  const hostnames = getProjectHostnames(hosting);

  return {
    hosting,
    hostnames,
    dnsRecords,
    providerSummary: {
      serverName: providerCfg.serverName,
      tunnelId,
      tunnelName: providerCfg.cloudflare.tunnelName,
      tunnelTarget: providerCfg.cloudflare.tunnelTarget,
      hasApiToken: providerCfg.cloudflare.hasApiToken,
      hasTunnelToken: providerCfg.cloudflare.hasTunnelToken,
      tunnelRunning: tunnelProc.running,
      tunnelConnected: tunnelProc.connected
    },
    deployments: deployments.releases || [],
    process: proc && !proc.process.killed
      ? { running: true, pid: proc.pid, port: proc.port, startedAt: proc.startedAt }
      : { running: false }
  };
}

export function updateProjectHosting(slug, updates = {}) {
  const projectDir = getProjectDir(slug);
  const projectFile = path.join(projectDir, 'project.json');
  const project = readJson(projectFile);
  if (!project) throw new Error(`Project "${slug}" not found`);

  const current = project.hosting || {};
  const rawAdditional =
    updates.additionalDomains !== undefined
      ? Array.isArray(updates.additionalDomains)
        ? updates.additionalDomains
        : String(updates.additionalDomains || '')
            .split(/[\n,]+/)
            .map((d) => cleanDomain(d))
            .filter(Boolean)
      : Array.isArray(current.additionalDomains)
        ? current.additionalDomains
        : [];

  project.hosting = {
    domain:
      updates.domain !== undefined
        ? cleanDomain(updates.domain) || `${slug}.local`
        : current.domain ?? `${slug}.local`,
    additionalDomains: Array.from(new Set(rawAdditional.map((d) => cleanDomain(d)).filter(Boolean))),
    includeWww:
      updates.includeWww !== undefined
        ? Boolean(updates.includeWww)
        : current.includeWww !== undefined
          ? Boolean(current.includeWww)
          : true,
    port: Number(updates.port ?? current.port ?? pickDefaultPort(slug)),
    connectionMethod:
      updates.connectionMethod === 'nginx'
        ? 'nginx'
        : updates.connectionMethod === 'cloudflare-tunnel'
          ? 'cloudflare-tunnel'
          : current.connectionMethod || 'cloudflare-tunnel',
    sslEnabled: updates.sslEnabled !== undefined ? Boolean(updates.sslEnabled) : Boolean(current.sslEnabled),
    sslEmail: updates.sslEmail ?? current.sslEmail ?? ''
  };
  project.updatedAt = new Date().toISOString();
  writeJson(projectFile, project);

  const rawProvider = getRawProviderConfig();
  if (
    rawProvider.cloudflare?.accountId &&
    rawProvider.cloudflare?.apiToken &&
    rawProvider.cloudflare?.tunnelId
  ) {
    syncCloudflareTunnelIngress().catch((err) => {
      logError(`Automatic Cloudflare Tunnel route sync failed after updating "${slug}"`, err);
    });
  }

  return getProjectHosting(slug);
}

// --- Local Nginx & Systemd Config Generators ---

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

export function generateSystemdUnit({ slug, appDir, port }) {
  const appPort = Number(port || 4300);
  const resendEnv = getGlobalResendEnv();
  const stripeEnv = getGlobalStripeEnv();
  const extraEnvLines = [
    resendEnv.RESEND_FROM_EMAIL ? `Environment=RESEND_FROM_EMAIL=${resendEnv.RESEND_FROM_EMAIL}` : '',
    resendEnv.RESEND_API_URL ? `Environment=RESEND_API_URL=${resendEnv.RESEND_API_URL}` : '',
    stripeEnv.STRIPE_CURRENCY ? `Environment=STRIPE_CURRENCY=${stripeEnv.STRIPE_CURRENCY}` : '',
    stripeEnv.STRIPE_API_URL ? `Environment=STRIPE_API_URL=${stripeEnv.STRIPE_API_URL}` : ''
  ]
    .filter(Boolean)
    .join('\n');
  return `[Unit]
Description=ByteCrushed Site (${slug})
After=network.target

[Service]
Type=simple
WorkingDirectory=${appDir}
Environment=NODE_ENV=production
Environment=PORT=${appPort}
${extraEnvLines ? `${extraEnvLines}\n` : ''}ExecStart=${process.execPath} server.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
`;
}

export function getGeneratedHostingConfigs(slug) {
  const projectDir = getProjectDir(slug);
  const { hosting, hostnames, dnsRecords, providerSummary } = getProjectHosting(slug);
  const tunnelLines = (hostnames.length ? hostnames : [hosting.domain || `${slug}.local`])
    .map((h) => `  - hostname: ${h}\n    service: http://127.0.0.1:${hosting.port}`)
    .join('\n');
  const cloudflareYaml = `tunnel: ${providerSummary.tunnelId || '<tunnel-id>'}\ningress:\n${tunnelLines}\n  - service: http_status:404\n`;

  return {
    nginx: generateNginxConfig({
      slug,
      domain: hosting.domain,
      port: hosting.port,
      sslEnabled: hosting.sslEnabled
    }),
    systemd: generateSystemdUnit({
      slug,
      appDir: path.join(projectDir, 'current'),
      port: hosting.port
    }),
    cloudflareYaml,
    dnsRecords,
    certbotCommand: hosting.sslEnabled
      ? `sudo certbot --nginx -d ${hosting.domain} --non-interactive --agree-tos -m ${hosting.sslEmail || 'admin@' + hosting.domain}`
      : null
  };
}

// --- Local Process Lifecycle (Start / Stop / Restart) ---

async function waitForHealth(port, timeoutMs = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/health`);
      if (res.ok) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}

export async function startHostedSite(slug) {
  const existing = hostedProcesses.get(slug);
  if (existing && !existing.process.killed) {
    return { running: true, pid: existing.pid, port: existing.port, startedAt: existing.startedAt };
  }

  const projectDir = getProjectDir(slug);
  const project = readJson(path.join(projectDir, 'project.json'));
  if (!project) throw new Error(`Project "${slug}" not found`);

  const currentDir = path.join(projectDir, 'current');
  if (!fs.existsSync(path.join(currentDir, 'server.js'))) {
    await deployProject(slug);
  }

  const { hosting } = getProjectHosting(slug);
  const port = Number(hosting.port || 4300);
  const logsDir = path.join(projectDir, 'logs');
  ensureDir(logsDir);
  const logFile = path.join(logsDir, 'app.log');
  const logs = [];

  const env = {
    ...process.env,
    ...getGlobalResendEnv(),
    ...getGlobalStripeEnv(),
    NODE_ENV: 'production',
    PORT: String(port)
  };

  const child = spawn(process.execPath, ['server.js'], {
    cwd: currentDir,
    env,
    stdio: ['ignore', 'pipe', 'pipe']
  });

  const appendLog = (chunk) => {
    const text = chunk.toString();
    logs.push(text);
    if (logs.length > 200) logs.shift();
    fs.appendFileSync(logFile, text);
  };

  child.stdout.on('data', appendLog);
  child.stderr.on('data', (chunk) => {
    appendLog(chunk);
    logError(`[Hosted:${slug}] ${chunk.toString().trim()}`);
  });
  child.on('exit', (code) => {
    logInfo(`Hosted site "${slug}" exited with code ${code}`);
    hostedProcesses.delete(slug);
  });

  const entry = {
    slug,
    port,
    pid: child.pid,
    startedAt: new Date().toISOString(),
    process: child,
    logs
  };
  hostedProcesses.set(slug, entry);

  const healthy = await waitForHealth(port);
  if (!healthy) {
    stopHostedSite(slug);
    throw new Error(`Hosted site "${slug}" failed health check on port ${port}. Logs: ${logs.join('')}`);
  }

  logInfo(`Started hosted site "${slug}" on port ${port} (PID ${child.pid})`);
  return { running: true, pid: entry.pid, port: entry.port, startedAt: entry.startedAt };
}

export function stopHostedSite(slug) {
  const entry = hostedProcesses.get(slug);
  if (!entry) return { running: false, stopped: false };
  try {
    entry.process.kill('SIGTERM');
  } catch {
    // ignore
  }
  hostedProcesses.delete(slug);
  return { running: false, stopped: true };
}

export async function restartHostedSite(slug) {
  stopHostedSite(slug);
  await new Promise((r) => setTimeout(r, 150));
  return startHostedSite(slug);
}

export function stopAllHostedSites() {
  for (const slug of hostedProcesses.keys()) {
    stopHostedSite(slug);
  }
  stopCloudflareTunnel();
}

// --- Local Release Packaging, Deployment & Rollback ---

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

  generateWebsite(slug);
  const { hosting } = getProjectHosting(slug);

  const releaseId = `rel-${Date.now()}`;
  const releasesDir = path.join(projectDir, 'releases');
  const releasePath = path.join(releasesDir, releaseId);
  copyProjectSnapshot(projectDir, releasePath);

  // Share persistent data/ across releases via symlink
  ensureDir(path.join(projectDir, 'data'));
  fs.symlinkSync(path.join(projectDir, 'data'), path.join(releasePath, 'data'));

  const currentLink = path.join(projectDir, 'current');
  if (fs.existsSync(currentLink) || fs.lstatSync(currentLink, { throwIfNoEntry: false })) {
    fs.rmSync(currentLink, { recursive: true, force: true });
  }
  fs.symlinkSync(releasePath, currentLink);

  const logs = [`Packaged release ${releaseId}`, `Updated local current symlink -> ${releaseId}`];

  const deploymentsFile = path.join(projectDir, 'deployments.json');
  const history = readJson(deploymentsFile, { releases: [] });
  const record = {
    releaseId,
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

  if (hostedProcesses.has(slug)) {
    await restartHostedSite(slug);
    logs.push('Restarted local process on new release');
  }

  logInfo(`Deployed "${slug}" locally as release ${releaseId}`);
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
  if (fs.existsSync(currentLink) || fs.lstatSync(currentLink, { throwIfNoEntry: false })) {
    fs.rmSync(currentLink, { recursive: true, force: true });
  }
  fs.symlinkSync(releasePath, currentLink);

  for (const r of history.releases) {
    r.status = r.releaseId === releaseId ? 'active' : 'previous';
  }
  writeJson(deploymentsFile, history);

  if (hostedProcesses.has(slug)) {
    await restartHostedSite(slug);
  }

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
  const { hosting, deployments, process: procStatus } = getProjectHosting(slug);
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

  const logFile = path.join(projectDir, 'logs', 'app.log');
  const fileLogs = fs.existsSync(logFile)
    ? fs.readFileSync(logFile, 'utf-8').split('\n').filter(Boolean).slice(-60)
    : [];

  return {
    slug,
    process: procStatus,
    health,
    dataBytes,
    activeRelease: deployments.find((d) => d.status === 'active') || null,
    recentLogs: fileLogs.length ? fileLogs : deployments.slice(0, 5).flatMap((d) => d.logs || [])
  };
}

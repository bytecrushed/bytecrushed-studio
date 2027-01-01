import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function findStudioRoot() {
  if (process.env.BYTECRUSHED_STUDIO_ROOT) {
    return path.resolve(process.env.BYTECRUSHED_STUDIO_ROOT);
  }
  const candidates = [
    path.resolve(__dirname, '..', '..', '..'),
    process.cwd(),
    path.resolve(process.cwd(), '..')
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'node_modules', '.bin', 'next'))) {
      return dir;
    }
  }
  return path.resolve(__dirname, '..', '..', '..');
}

const STUDIO_ROOT = findStudioRoot();

export const DEFAULT_IDLE_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes for draft/staging/demo sites

export function getHostingDefaults() {
  if (!globalThis.__bytecrushedHostingDefaults) {
    globalThis.__bytecrushedHostingDefaults = {
      portRangeStart: 4100,
      portRangeEnd: 4900,
      idleTimeoutMs: DEFAULT_IDLE_TIMEOUT_MS,
      alwaysOnStatuses: ['active', 'buyout_grace']
    };
  }
  return globalThis.__bytecrushedHostingDefaults;
}

export function setHostingDefaults(patch = {}) {
  const current = getHostingDefaults();
  if (Number.isFinite(Number(patch.portRangeStart))) {
    current.portRangeStart = Math.max(1025, Math.min(65000, Math.round(Number(patch.portRangeStart))));
  }
  if (Number.isFinite(Number(patch.portRangeEnd))) {
    current.portRangeEnd = Math.max(current.portRangeStart + 1, Math.min(65534, Math.round(Number(patch.portRangeEnd))));
  }
  if (Number.isFinite(Number(patch.idleTimeoutMs))) {
    current.idleTimeoutMs = Math.max(60 * 1000, Math.round(Number(patch.idleTimeoutMs)));
  }
  if (Array.isArray(patch.alwaysOnStatuses) && patch.alwaysOnStatuses.length > 0) {
    current.alwaysOnStatuses = patch.alwaysOnStatuses.map(String).map((s) => s.trim()).filter(Boolean);
  }
  return { ...current };
}

export function isAlwaysOnStatus(status) {
  return getHostingDefaults().alwaysOnStatuses.includes(status);
}

function getRegistry() {
  if (!globalThis.__bytecrushedHostingRegistry) {
    globalThis.__bytecrushedHostingRegistry = new Map();
  }
  return globalThis.__bytecrushedHostingRegistry;
}

function isPortAvailable(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.unref();
    server.on('error', () => resolve(false));
    server.listen({ host: '127.0.0.1', port }, () => {
      server.close(() => resolve(true));
    });
  });
}

export async function allocatePort(preferredPort = null) {
  if (preferredPort && preferredPort > 1024 && preferredPort < 65535) {
    if (await isPortAvailable(preferredPort)) return preferredPort;
  }
  const { portRangeStart, portRangeEnd } = getHostingDefaults();
  const used = new Set(Array.from(getRegistry().values()).map((r) => r.port));
  for (let p = portRangeStart; p < portRangeEnd; p += 1) {
    if (used.has(p)) continue;
    if (await isPortAvailable(p)) return p;
  }
  // Ephemeral fallback
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      server.close(() => resolve(addr.port));
    });
    server.on('error', reject);
  });
}

async function waitForHealth(port, timeoutMs = 20000, healthPath = '/api/health') {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}${healthPath}`);
      if (res.ok) return true;
    } catch {
      // retry until ready
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Hosted site on port ${port} did not become healthy within ${timeoutMs}ms`);
}

function terminateChild(child) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null || child.killed) {
      resolve();
      return;
    }
    const forceTimer = setTimeout(() => {
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore
      }
      resolve();
    }, 3000);
    forceTimer.unref?.();

    child.once('exit', () => {
      clearTimeout(forceTimer);
      resolve();
    });
    try {
      child.kill('SIGTERM');
    } catch {
      clearTimeout(forceTimer);
      resolve();
    }
  });
}

function scheduleIdleCheck(entry) {
  if (entry.idleTimer) {
    clearInterval(entry.idleTimer);
    entry.idleTimer = null;
  }
  if (entry.alwaysOn) return;

  const checkInterval = Math.max(50, Math.min(entry.idleTimeoutMs / 2, 15000));
  entry.idleTimer = setInterval(async () => {
    if (entry.state !== 'running' || entry.alwaysOn) {
      clearInterval(entry.idleTimer);
      entry.idleTimer = null;
      return;
    }
    if (Date.now() - entry.lastActivityAt >= entry.idleTimeoutMs) {
      clearInterval(entry.idleTimer);
      entry.idleTimer = null;
      entry.state = 'sleeping';
      const child = entry.child;
      entry.child = null;
      entry.pid = null;
      await terminateChild(child);
    }
  }, checkInterval);
  entry.idleTimer.unref?.();
}

function serializeEntry(entry) {
  if (!entry) return null;
  return {
    slug: entry.slug,
    projectDir: entry.projectDir,
    status: entry.status,
    alwaysOn: entry.alwaysOn,
    state: entry.state,
    port: entry.port,
    pid: entry.pid,
    url: entry.port ? `http://127.0.0.1:${entry.port}` : null,
    startedAt: entry.startedAt,
    lastActivityAt: entry.lastActivityAt,
    idleTimeoutMs: entry.idleTimeoutMs,
    restarts: entry.restarts ?? 0
  };
}

export async function startHostedSite(
  slug,
  {
    projectDir,
    status = 'draft',
    port = null,
    idleTimeoutMs = getHostingDefaults().idleTimeoutMs,
    rootNodeModulesDir = null,
    readyTimeoutMs = 20000,
    // Custom apps: a validated runtime spec (see validateRuntimeSpec) replaces the built-in `next start`.
    runtime = null,
    env = {},
    alwaysOn = undefined
  } = {}
) {
  const registry = getRegistry();
  const existing = registry.get(slug);
  if (existing && existing.state === 'running' && existing.child && existing.child.exitCode === null) {
    existing.status = status;
    existing.alwaysOn = alwaysOn ?? (runtime ? true : isAlwaysOnStatus(status));
    existing.idleTimeoutMs = idleTimeoutMs;
    existing.lastActivityAt = Date.now();
    scheduleIdleCheck(existing);
    return serializeEntry(existing);
  }

  const absDir = path.resolve(projectDir || existing?.projectDir || '');
  if (!absDir || !fs.existsSync(absDir)) {
    throw new Error(`Project directory not found for ${slug}: ${absDir}`);
  }

  if (!runtime) {
    const nodeModulesPath = path.join(absDir, 'node_modules');
    if (!fs.existsSync(nodeModulesPath)) {
      const srcNm = rootNodeModulesDir ? path.resolve(rootNodeModulesDir) : path.join(STUDIO_ROOT, 'node_modules');
      if (fs.existsSync(srcNm)) {
        fs.symlinkSync(srcNm, nodeModulesPath, 'dir');
      }
    }
  }

  const assignedPort = await allocatePort(port || runtime?.port || existing?.port || null);
  const entry = {
    slug,
    projectDir: absDir,
    status,
    // Custom apps are long-running services, so they are always-on unless the caller says otherwise.
    alwaysOn: alwaysOn ?? (runtime ? true : isAlwaysOnStatus(status)),
    state: 'starting',
    port: assignedPort,
    pid: null,
    child: null,
    startedAt: Date.now(),
    lastActivityAt: Date.now(),
    idleTimeoutMs,
    idleTimer: null,
    runtime,
    env,
    restarts: 0,
    restartTimes: [],
    stopping: false,
    stderr: ''
  };
  registry.set(slug, entry);

  try {
    await launch(entry);
    await waitForHealth(assignedPort, readyTimeoutMs, runtime?.healthPath);
    entry.state = 'running';
    entry.lastActivityAt = Date.now();
    scheduleIdleCheck(entry);
    return serializeEntry(entry);
  } catch (err) {
    entry.state = 'errored';
    entry.stopping = true;
    await terminateChild(entry.child);
    throw new Error(`${err.message}\n${entry.stderr}`);
  }
}

function launch(entry) {
  const argv = entry.runtime ? entry.runtime.startArgv : [path.join(entry.projectDir, 'node_modules', '.bin', 'next'), 'start', '-H', '127.0.0.1', '-p', String(entry.port)];
  const child = spawn(argv[0], argv.slice(1), {
    cwd: entry.projectDir,
    env: { ...process.env, ...entry.env, NODE_ENV: 'production', PORT: String(entry.port), HOSTNAME: '127.0.0.1', NEXT_TELEMETRY_DISABLED: '1' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  entry.child = child;
  entry.pid = child.pid ?? null;
  child.stdout.resume();
  child.stderr.on('data', (chunk) => {
    entry.stderr = (entry.stderr + chunk.toString()).slice(-4000);
  });
  child.once('error', (err) => {
    entry.stderr += String(err.message);
  });
  child.once('exit', () => onChildExit(entry, child));
  return Promise.resolve();
}

/** Always-on apps are restarted after a crash, at most restartBurst times per restartWindowSec; then they are marked failed. */
function onChildExit(entry, child) {
  if (entry.child !== child) return; // an old process we already replaced or put to sleep
  entry.child = null;
  entry.pid = null;
  if (entry.stopping || entry.state !== 'running') {
    if (entry.state === 'running') entry.state = 'stopped';
    return;
  }
  if (!entry.alwaysOn) {
    entry.state = 'stopped';
    return;
  }
  const windowMs = (entry.runtime?.restartWindowSec ?? 300) * 1000;
  const burst = entry.runtime?.restartBurst ?? 5;
  const now = Date.now();
  entry.restartTimes = entry.restartTimes.filter((t) => now - t < windowMs);
  if (entry.restartTimes.length >= burst) {
    entry.state = 'failed';
    return;
  }
  entry.restartTimes.push(now);
  entry.restarts += 1;
  entry.state = 'restarting';
  const delay = Math.min(30000, 500 * 2 ** (entry.restartTimes.length - 1));
  const timer = setTimeout(async () => {
    if (entry.stopping) return;
    try {
      await launch(entry);
      await waitForHealth(entry.port, 20000, entry.runtime?.healthPath);
      if (!entry.stopping) entry.state = 'running';
    } catch {
      if (!entry.stopping) {
        await terminateChild(entry.child);
        entry.state = 'failed';
      }
    }
  }, delay);
  timer.unref?.();
}

export function touchHostedSite(slug) {
  const entry = getRegistry().get(slug);
  if (!entry) return null;
  entry.lastActivityAt = Date.now();
  return serializeEntry(entry);
}

export async function ensureHostedSiteRunning(slug, opts = {}) {
  const entry = getRegistry().get(slug);
  if (entry && entry.state === 'running' && entry.child && entry.child.exitCode === null) {
    entry.lastActivityAt = Date.now();
    return serializeEntry(entry);
  }
  return startHostedSite(slug, {
    projectDir: opts.projectDir || entry?.projectDir,
    status: opts.status || entry?.status || 'draft',
    port: opts.port || entry?.port || null,
    idleTimeoutMs: opts.idleTimeoutMs ?? entry?.idleTimeoutMs ?? DEFAULT_IDLE_TIMEOUT_MS,
    rootNodeModulesDir: opts.rootNodeModulesDir || null,
    runtime: opts.runtime ?? entry?.runtime ?? null,
    env: opts.env ?? entry?.env ?? {},
    alwaysOn: opts.alwaysOn ?? (entry?.runtime ? entry.alwaysOn : undefined)
  });
}

export async function stopHostedSite(slug) {
  const registry = getRegistry();
  const entry = registry.get(slug);
  if (!entry) return { stopped: false };
  if (entry.idleTimer) {
    clearInterval(entry.idleTimer);
    entry.idleTimer = null;
  }
  entry.stopping = true;
  const child = entry.child;
  entry.child = null;
  entry.pid = null;
  entry.state = 'stopped';
  await terminateChild(child);
  return { stopped: true, slug };
}

export function getHostedSiteStatus(slug) {
  return serializeEntry(getRegistry().get(slug));
}

export function listHostedSites() {
  return Array.from(getRegistry().values()).map(serializeEntry);
}

export async function stopAllHostedSites() {
  const slugs = Array.from(getRegistry().keys());
  for (const slug of slugs) {
    await stopHostedSite(slug);
  }
}

export { DEFAULT_RUNTIME, validateRuntimeSpec, planCustomAppRegistration } from './runtime-spec.js';
export { unitName, projectUser, renderUnit, healthUrl } from './systemd.js';
export { reconcile } from './reconcile.js';
export { verifyGithubSignature, evaluateDeploy, createDeliveryDeduper } from './deploy-gate.js';
export { planBackup, snapshotSqlite } from './backup.js';
export { isInside, prepareCustomApp, startOptionsForApp } from './custom-app.js';
export { normalizePrivateKey, createAppJwt, getInstallationToken, isValidRepo, parsePushEvent } from './github-app.js';

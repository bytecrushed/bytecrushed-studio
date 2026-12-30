import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { getTunnelConfiguration } from '@bytecrushed/cloudflare';
import { resolvePlatformDbPath } from '@/db';
import {
  getBoolSetting,
  getNumberSetting,
  getRuntimeEnvOverlay,
  getSetting
} from '@/lib/platform-settings';

interface CloudflaredDaemonState {
  child: ChildProcess | null;
  state: 'stopped' | 'running' | 'errored';
  pid: number | null;
  startedAt: number | null;
  lastError: string | null;
  logs: string[];
}

export type CloudflaredBinarySource = 'managed' | 'system' | 'custom' | 'missing';

const MAX_LOG_LINES = 120;

function getDaemon(): CloudflaredDaemonState {
  const g = globalThis as unknown as { __bcCloudflaredDaemon?: CloudflaredDaemonState };
  if (!g.__bcCloudflaredDaemon) {
    g.__bcCloudflaredDaemon = {
      child: null,
      state: 'stopped',
      pid: null,
      startedAt: null,
      lastError: null,
      logs: []
    };
  }
  return g.__bcCloudflaredDaemon;
}

function redactToken(text: string, token: string): string {
  if (!token) return text;
  return text.split(token).join('[REDACTED_TOKEN]');
}

function pushLog(daemon: CloudflaredDaemonState, chunk: string, token = '') {
  const lines = redactToken(chunk, token)
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter(Boolean);
  for (const line of lines) {
    daemon.logs.push(line);
  }
  if (daemon.logs.length > MAX_LOG_LINES) {
    daemon.logs.splice(0, daemon.logs.length - MAX_LOG_LINES);
  }
}

export function resolveManagedCloudflaredPath(): string {
  const dataDir = path.dirname(resolvePlatformDbPath());
  return path.join(dataDir, 'bin', process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared');
}

export function getPlatformPort(): number {
  const envPort = Number(process.env.PORT || 3000);
  const fallback = Number.isFinite(envPort) && envPort >= 80 && envPort <= 65535 ? envPort : 3000;
  return Math.max(80, Math.min(65535, Math.round(getNumberSetting('cloudflare.platformPort', fallback))));
}

function probeBinary(binary: string): string | null {
  try {
    const out = execFileSync(binary, ['--version'], {
      timeout: 3000,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe']
    }).trim();
    return out.split('\n')[0] || 'installed';
  } catch {
    return null;
  }
}

export function checkCloudflaredBinary(binPath?: string): {
  installed: boolean;
  version: string | null;
  binary: string;
  source: CloudflaredBinarySource;
} {
  const explicit = (binPath || '').trim();
  const configured = (getSetting('cloudflare.cloudflaredPath') || '').trim();
  const candidates: Array<{ binary: string; source: CloudflaredBinarySource }> = [];

  if (explicit && explicit !== 'cloudflared') {
    candidates.push({ binary: explicit, source: 'custom' });
  } else if (configured && configured !== 'cloudflared') {
    candidates.push({ binary: configured, source: 'custom' });
  }

  const managed = resolveManagedCloudflaredPath();
  if (fs.existsSync(managed)) {
    candidates.push({ binary: managed, source: 'managed' });
  }

  candidates.push(
    { binary: 'cloudflared', source: 'system' },
    { binary: '/usr/local/bin/cloudflared', source: 'system' },
    { binary: '/usr/bin/cloudflared', source: 'system' },
    { binary: '/opt/homebrew/bin/cloudflared', source: 'system' }
  );

  for (const candidate of candidates) {
    const version = probeBinary(candidate.binary);
    if (version) {
      return {
        installed: true,
        version,
        binary: candidate.binary,
        source: candidate.source
      };
    }
  }

  return {
    installed: false,
    version: null,
    binary: explicit || configured || 'cloudflared',
    source: 'missing'
  };
}

function resolveCloudflaredDownloadUrl(): { url: string; isTgz: boolean } {
  const base = 'https://github.com/cloudflare/cloudflared/releases/latest/download';
  const { platform, arch } = process;

  if (platform === 'linux') {
    if (arch === 'x64') return { url: `${base}/cloudflared-linux-amd64`, isTgz: false };
    if (arch === 'arm64') return { url: `${base}/cloudflared-linux-arm64`, isTgz: false };
    if (arch === 'arm') return { url: `${base}/cloudflared-linux-arm`, isTgz: false };
  }
  if (platform === 'darwin') {
    if (arch === 'arm64') return { url: `${base}/cloudflared-darwin-arm64.tgz`, isTgz: true };
    if (arch === 'x64') return { url: `${base}/cloudflared-darwin-amd64.tgz`, isTgz: true };
  }
  throw new Error(`Automatic cloudflared download is not supported on ${platform}/${arch}.`);
}

export async function installCloudflaredBinary() {
  if (checkCloudflaredBinary().installed) {
    return getCloudflaredStatus();
  }

  const daemon = getDaemon();
  const { url, isTgz } = resolveCloudflaredDownloadUrl();
  const targetPath = resolveManagedCloudflaredPath();
  const binDir = path.dirname(targetPath);
  fs.mkdirSync(binDir, { recursive: true });

  pushLog(daemon, `[install] Downloading cloudflared from ${url}...`);
  const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!res.ok) {
    throw new Error(`Failed to download cloudflared (HTTP ${res.status}).`);
  }

  const buf = Buffer.from(await res.arrayBuffer());
  const tmpSuffix = `${Date.now()}-${process.pid}`;

  if (isTgz) {
    const archivePath = path.join(binDir, `cloudflared-${tmpSuffix}.tgz`);
    const extractDir = path.join(binDir, `extract-${tmpSuffix}`);
    fs.mkdirSync(extractDir, { recursive: true });
    try {
      fs.writeFileSync(archivePath, buf);
      execFileSync('tar', ['-xzf', archivePath, '-C', extractDir], { timeout: 30000 });
      const extracted = path.join(extractDir, 'cloudflared');
      if (!fs.existsSync(extracted)) {
        throw new Error('Downloaded archive did not contain cloudflared binary.');
      }
      fs.chmodSync(extracted, 0o755);
      fs.renameSync(extracted, targetPath);
    } finally {
      fs.rmSync(archivePath, { force: true });
      fs.rmSync(extractDir, { recursive: true, force: true });
    }
  } else {
    const tmpPath = `${targetPath}.tmp-${tmpSuffix}`;
    try {
      fs.writeFileSync(tmpPath, buf);
      fs.chmodSync(tmpPath, 0o755);
      fs.renameSync(tmpPath, targetPath);
    } catch (err) {
      fs.rmSync(tmpPath, { force: true });
      throw err;
    }
  }

  const verify = checkCloudflaredBinary(targetPath);
  if (!verify.installed) {
    throw new Error('cloudflared was downloaded but failed version verification.');
  }

  pushLog(daemon, `[install] Installed ${verify.version} at ${verify.binary}`);
  return getCloudflaredStatus();
}

export function getCloudflaredStatus() {
  const daemon = getDaemon();
  const bin = checkCloudflaredBinary();
  const hasToken = Boolean(getSetting('cloudflare.tunnelToken'));
  return {
    installed: bin.installed,
    version: bin.version,
    binary: bin.binary,
    binarySource: bin.source,
    detectedPort: getPlatformPort(),
    hasToken,
    state: daemon.state,
    pid: daemon.pid,
    startedAt: daemon.startedAt,
    lastError: daemon.lastError,
    logs: [...daemon.logs]
  };
}

export function startCloudflared() {
  const daemon = getDaemon();
  if (daemon.state === 'running' && daemon.child && daemon.child.exitCode === null) {
    return getCloudflaredStatus();
  }

  const token = getSetting('cloudflare.tunnelToken');
  if (!token) {
    throw new Error('Tunnel token is required to start cloudflared.');
  }

  const bin = checkCloudflaredBinary();
  if (!bin.installed) {
    throw new Error(`cloudflared binary "${bin.binary}" is not installed on this host.`);
  }

  daemon.lastError = null;
  daemon.logs = [];
  const child = spawn(bin.binary, ['tunnel', '--no-autoupdate', 'run', '--token', token], {
    stdio: ['ignore', 'pipe', 'pipe']
  });

  daemon.child = child;
  daemon.pid = child.pid ?? null;
  daemon.startedAt = Date.now();
  daemon.state = 'running';

  child.stdout?.on('data', (chunk) => pushLog(daemon, String(chunk), token));
  child.stderr?.on('data', (chunk) => pushLog(daemon, String(chunk), token));

  child.once('error', (err) => {
    daemon.state = 'errored';
    daemon.lastError = redactToken(err.message, token);
    daemon.child = null;
    daemon.pid = null;
  });

  child.once('exit', (code, signal) => {
    if (daemon.child === child) {
      daemon.child = null;
      daemon.pid = null;
      if (daemon.state === 'running') {
        daemon.state = code === 0 || signal === 'SIGTERM' ? 'stopped' : 'errored';
        if (code && code !== 0) {
          daemon.lastError = `Exited with code ${code}`;
        }
      }
    }
  });

  return getCloudflaredStatus();
}

export async function stopCloudflared() {
  const daemon = getDaemon();
  const child = daemon.child;
  daemon.state = 'stopped';
  daemon.child = null;
  daemon.pid = null;

  if (!child || child.exitCode !== null || child.killed) {
    return getCloudflaredStatus();
  }

  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore
      }
      resolve();
    }, 3000);
    timer.unref?.();
    child.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
    try {
      child.kill('SIGTERM');
    } catch {
      clearTimeout(timer);
      resolve();
    }
  });

  return getCloudflaredStatus();
}

export async function restartCloudflared() {
  await stopCloudflared();
  return startCloudflared();
}

export async function maybeAutoStartCloudflared() {
  const g = globalThis as unknown as { __bcCloudflaredBootAttempted?: boolean };
  if (g.__bcCloudflaredBootAttempted) {
    return;
  }
  g.__bcCloudflaredBootAttempted = true;

  if (
    process.env.NEXT_PHASE === 'phase-production-build' ||
    process.env.NODE_ENV === 'test' ||
    process.env.BC_DISABLE_AUTO_TUNNEL === 'true'
  ) {
    return;
  }

  if (!getBoolSetting('cloudflare.tunnelAutoStart')) {
    return;
  }

  const token = getSetting('cloudflare.tunnelToken');
  if (!token) {
    return;
  }

  const daemon = getDaemon();
  const bin = checkCloudflaredBinary();
  if (!bin.installed) {
    pushLog(daemon, '[auto-start] cloudflared binary not installed yet; skipping boot start.');
    return;
  }

  const config = await getTunnelConfiguration({ env: getRuntimeEnvOverlay() }).catch(() => null);
  if (config && Number(config.connections || 0) > 0) {
    pushLog(
      daemon,
      `[auto-start] Tunnel already has ${config.connections} active connection(s); skipping duplicate local daemon.`
    );
    return;
  }

  try {
    startCloudflared();
  } catch (err) {
    daemon.lastError = err instanceof Error ? err.message : 'Auto-start failed';
    pushLog(daemon, `[auto-start] Failed: ${daemon.lastError}`);
  }
}

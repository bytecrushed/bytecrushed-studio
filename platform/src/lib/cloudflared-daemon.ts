import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { getSetting } from '@/lib/platform-settings';

interface CloudflaredDaemonState {
  child: ChildProcess | null;
  state: 'stopped' | 'running' | 'errored';
  pid: number | null;
  startedAt: number | null;
  lastError: string | null;
  logs: string[];
}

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

function pushLog(daemon: CloudflaredDaemonState, chunk: string, token: string) {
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

export function checkCloudflaredBinary(binPath?: string): {
  installed: boolean;
  version: string | null;
  binary: string;
} {
  const binary = (binPath || getSetting('cloudflare.cloudflaredPath') || 'cloudflared').trim();
  try {
    const out = execFileSync(binary, ['--version'], {
      timeout: 3000,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe']
    }).trim();
    return { installed: true, version: out.split('\n')[0] || 'installed', binary };
  } catch {
    return { installed: false, version: null, binary };
  }
}

export function getCloudflaredStatus() {
  const daemon = getDaemon();
  const bin = checkCloudflaredBinary();
  const hasToken = Boolean(getSetting('cloudflare.tunnelToken'));
  return {
    installed: bin.installed,
    version: bin.version,
    binary: bin.binary,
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

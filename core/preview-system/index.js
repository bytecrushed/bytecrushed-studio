import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { getStudioConfig, logError, logInfo } from '../configuration/index.js';
import { getGlobalResendEnv, getGlobalStripeEnv } from '../hosting-manager/index.js';
import { getProjectDir } from '../project-manager/index.js';
import { generateWebsite } from '../website-generator/index.js';

const runningPreviews = new Map(); // slug -> { slug, port, url, process, startedAt, logs }
const startingPromises = new Map(); // slug -> Promise<status>

function isPortFree(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', () => resolve(false));
    srv.once('listening', () => srv.close(() => resolve(true)));
    srv.listen(port);
  });
}

async function findAvailablePort() {
  const config = getStudioConfig();
  const start = config.previewPortRange?.start || 4200;
  const end = config.previewPortRange?.end || 4299;
  const used = new Set(Array.from(runningPreviews.values()).map((p) => p.port));

  for (let port = start; port <= end; port++) {
    if (!used.has(port) && (await isPortFree(port))) return port;
  }
  throw new Error('No available preview ports in configured range');
}

async function waitForHealth(url, timeoutMs = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/health`);
      if (res.ok) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}

function formatStatus(entry) {
  return {
    slug: entry.slug,
    port: entry.port,
    url: entry.url,
    ownerUrl: `${entry.url}/manage`,
    previewPath: `/${entry.slug}/`,
    ownerPath: `/${entry.slug}/manage`,
    startedAt: entry.startedAt,
    running: true
  };
}

export async function startPreview(slug) {
  const existing = runningPreviews.get(slug);
  if (existing && !existing.process.killed) {
    return formatStatus(existing);
  }

  // Deduplicate concurrent auto-start requests (e.g. HTML + CSS + JS arriving together)
  if (startingPromises.has(slug)) {
    return startingPromises.get(slug);
  }

  const startPromise = (async () => {
    const projectDir = getProjectDir(slug);
    if (!fs.existsSync(path.join(projectDir, 'project.json'))) {
      throw new Error(`Project "${slug}" not found`);
    }

    // Ensure website is generated before starting
    if (!fs.existsSync(path.join(projectDir, 'server.js'))) {
      generateWebsite(slug);
    }

    const port = await findAvailablePort();
    const url = `http://localhost:${port}`;
    const logs = [];

    const child = spawn(process.execPath, ['server.js'], {
      cwd: projectDir,
      env: { ...process.env, ...getGlobalResendEnv(), ...getGlobalStripeEnv(), PORT: String(port) },
      stdio: ['ignore', 'pipe', 'pipe']
    });

    child.stdout.on('data', (chunk) => {
      logs.push(chunk.toString());
      if (logs.length > 100) logs.shift();
    });

    child.stderr.on('data', (chunk) => {
      const text = chunk.toString();
      logs.push(text);
      if (logs.length > 100) logs.shift();
      logError(`[Preview:${slug}] ${text.trim()}`);
    });

    child.on('exit', (code) => {
      logInfo(`Preview server for "${slug}" exited with code ${code}`);
      const cur = runningPreviews.get(slug);
      if (cur && cur.process === child) {
        runningPreviews.delete(slug);
      }
    });

    const entry = {
      slug,
      port,
      url,
      process: child,
      startedAt: new Date().toISOString(),
      logs
    };
    runningPreviews.set(slug, entry);

    const healthy = await waitForHealth(url);
    if (!healthy) {
      stopPreview(slug);
      throw new Error(`Preview server for "${slug}" failed to become healthy. Logs: ${logs.join('')}`);
    }

    logInfo(`Started preview for "${slug}" at ${url} (unified host: /${slug}/)`);
    return formatStatus(entry);
  })();

  startingPromises.set(slug, startPromise);
  try {
    return await startPromise;
  } finally {
    startingPromises.delete(slug);
  }
}

export async function ensureSiteRunning(slug) {
  return startPreview(slug);
}

export async function restartPreview(slug) {
  stopPreview(slug);
  await new Promise((r) => setTimeout(r, 150));
  return startPreview(slug);
}

export function stopPreview(slug) {
  const entry = runningPreviews.get(slug);
  if (!entry) return { slug, stopped: false };
  try {
    entry.process.kill('SIGTERM');
  } catch {
    // ignore
  }
  runningPreviews.delete(slug);
  return { slug, stopped: true };
}

export function getPreviewStatus(slug) {
  const entry = runningPreviews.get(slug);
  if (!entry) {
    return {
      slug,
      running: false,
      previewPath: `/${slug}/`,
      ownerPath: `/${slug}/manage`
    };
  }
  return {
    ...formatStatus(entry),
    logs: entry.logs.slice(-20)
  };
}

export function listRunningPreviews() {
  return Array.from(runningPreviews.values()).map((entry) => formatStatus(entry));
}

export function stopAllPreviews() {
  for (const slug of runningPreviews.keys()) {
    stopPreview(slug);
  }
}

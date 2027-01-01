import fs from 'node:fs';
import path from 'node:path';

const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;
const SHELL_META_RE = /[;&|`$<>(){}\\\n\r"'*?!#~]/;

export const DEFAULT_RUNTIME = {
  nodeVersion: process.versions.node.split('.')[0],
  buildCommand: 'npm run build',
  startCommand: 'npm start',
  healthPath: '/api/health',
  restartBurst: 5,
  restartWindowSec: 300,
  memoryMaxMb: 1024,
  cpuQuotaPercent: 100,
  tasksMax: 256
};

function parseCommand(label, value, errors) {
  const text = String(value ?? '').trim();
  if (!text) {
    errors.push(`${label} is required`);
    return null;
  }
  if (SHELL_META_RE.test(text)) {
    errors.push(`${label} must be a plain command with no shell operators or quoting`);
    return null;
  }
  return text.split(/\s+/);
}

function intInRange(label, value, min, max, errors) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    errors.push(`${label} must be an integer between ${min} and ${max}`);
    return null;
  }
  return n;
}

/**
 * Validates a framework-neutral Node project runtime spec.
 * Port contract: the app must listen on 127.0.0.1 at the PORT environment variable.
 */
export function validateRuntimeSpec(input = {}, { availableNodeMajors = [Number(process.versions.node.split('.')[0])] } = {}) {
  const errors = [];
  const spec = { ...DEFAULT_RUNTIME, ...input };

  const slug = String(spec.slug ?? '');
  if (!SLUG_RE.test(slug)) errors.push('slug must be 1-40 chars of lowercase letters, digits and hyphens');

  const nodeMajor = Number(String(spec.nodeVersion).split('.')[0]);
  if (!Number.isInteger(nodeMajor) || nodeMajor < 1) {
    errors.push('nodeVersion must be a Node.js major version such as 22');
  } else if (!availableNodeMajors.includes(nodeMajor)) {
    errors.push(`Node.js ${nodeMajor} is not installed on this host (available: ${availableNodeMajors.join(', ') || 'none'})`);
  }

  const buildArgv = spec.buildCommand ? parseCommand('buildCommand', spec.buildCommand, errors) : null;
  const startArgv = parseCommand('startCommand', spec.startCommand, errors);

  const healthPath = String(spec.healthPath ?? '');
  if (!/^\/[A-Za-z0-9._~\-/]*$/.test(healthPath)) errors.push('healthPath must be an absolute URL path such as /api/health');

  const restartBurst = intInRange('restartBurst', spec.restartBurst, 1, 50, errors);
  const restartWindowSec = intInRange('restartWindowSec', spec.restartWindowSec, 10, 3600, errors);
  const memoryMaxMb = intInRange('memoryMaxMb', spec.memoryMaxMb, 64, 65536, errors);
  const cpuQuotaPercent = intInRange('cpuQuotaPercent', spec.cpuQuotaPercent, 5, 800, errors);
  const tasksMax = intInRange('tasksMax', spec.tasksMax, 16, 8192, errors);

  let port = null;
  if (spec.port !== undefined && spec.port !== null) {
    port = intInRange('port', spec.port, 1025, 65534, errors);
  }

  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    spec: {
      slug,
      nodeMajor,
      buildArgv,
      startArgv,
      healthPath,
      restartBurst,
      restartWindowSec,
      memoryMaxMb,
      cpuQuotaPercent,
      tasksMax,
      port
    }
  };
}

/**
 * Plans registration of an existing custom app. Read-only: never scaffolds, installs or overwrites.
 * Conflicts (missing dir, no package.json, no lockfile warning) are reported rather than fixed.
 */
export function planCustomAppRegistration({ slug, projectDir, existingSlugs = [] }) {
  const errors = [];
  const warnings = [];
  if (!SLUG_RE.test(String(slug ?? ''))) errors.push('invalid slug');
  if (existingSlugs.includes(slug)) errors.push(`slug "${slug}" is already registered`);

  const dir = path.resolve(String(projectDir ?? ''));
  if (!projectDir || !fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    errors.push(`project directory not found: ${dir}`);
    return { ok: false, errors, warnings };
  }
  if (!fs.existsSync(path.join(dir, 'package.json'))) errors.push('package.json not found; only Node.js projects are supported');
  const hasLock = ['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock'].some((f) => fs.existsSync(path.join(dir, f)));
  if (!hasLock) warnings.push('no lockfile found; dependency installs will not be reproducible');
  if (!fs.existsSync(path.join(dir, 'data'))) warnings.push('data/ will be created on first start; existing data is never overwritten');

  return errors.length
    ? { ok: false, errors, warnings }
    : { ok: true, slug, projectDir: dir, dataDir: path.join(dir, 'data'), warnings };
}

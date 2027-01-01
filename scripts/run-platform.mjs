import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import {
  DEFAULT_ROOT_DIR,
  loadWorkspaceEnv,
  validateProductionSecrets
} from './load-env.mjs';

const [binName, ...rawArgs] = process.argv.slice(2);
if (!binName) {
  console.error('Usage: node scripts/run-platform.mjs <bin> [...args]');
  process.exit(1);
}

const rootDir = DEFAULT_ROOT_DIR;
const platformDir = path.join(rootDir, 'platform');

loadWorkspaceEnv({ rootDir, platformDir });

const args = [...rawArgs];

if (binName === 'next' && args[0] === 'start') {
  const { ok, errors } = validateProductionSecrets(process.env);
  if (!ok) {
    console.error('\n[bytecrushed] Cannot start in production: missing or invalid secrets.\n');
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    console.error(
      '\nChecked: process.env, platform/.env.local, platform/.env, .env.local, .env'
    );
    console.error(
      'Run `npm run env:init` to generate .env automatically, or set BETTER_AUTH_SECRET and PLATFORM_MASTER_KEY in .env.\n'
    );
    process.exit(1);
  }
}

if (binName === 'next' && (args[0] === 'start' || args[0] === 'dev')) {
  const hasPortFlag = args.some(
    (arg) =>
      arg === '-p' ||
      arg === '--port' ||
      arg.startsWith('-p=') ||
      arg.startsWith('--port=')
  );
  if (!hasPortFlag) {
    args.push('-p', process.env.PORT?.trim() || '3000');
  }
}

function resolveBin(name) {
  const exe = process.platform === 'win32' ? `${name}.cmd` : name;
  const candidates = [
    path.join(platformDir, 'node_modules', '.bin', exe),
    path.join(rootDir, 'node_modules', '.bin', exe)
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

const binPath = resolveBin(binName);
if (!binPath) {
  console.error(
    `[bytecrushed] Could not find "${binName}" in node_modules/.bin. Run \`npm install\` first.`
  );
  process.exit(1);
}

const child = spawn(binPath, args, {
  cwd: platformDir,
  env: process.env,
  stdio: 'inherit'
});

const forwardSignal = (signal) => {
  if (!child.killed) {
    child.kill(signal);
  }
};

process.on('SIGINT', () => forwardSignal('SIGINT'));
process.on('SIGTERM', () => forwardSignal('SIGTERM'));

child.on('error', (err) => {
  console.error(`[bytecrushed] Failed to launch ${binName}:`, err.message);
  process.exit(1);
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 1);
});

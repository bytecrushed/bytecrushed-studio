import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { DEFAULT_ROOT_DIR, isValidMasterKey } from './load-env.mjs';

const MINIMAL_TEMPLATE = [
  '# bytecrushed studios V2.0 — Platform Environment',
  'BETTER_AUTH_SECRET=',
  'PLATFORM_MASTER_KEY=',
  ''
].join('\n');

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function upsertEnvKey(content, key, value) {
  const pattern = new RegExp(`^([ \\t]*(?:export[ \\t]+)?${escapeRegExp(key)}[ \\t]*=).*$`, 'm');
  if (pattern.test(content)) {
    return content.replace(pattern, `$1${value}`);
  }
  const prefix = content.length > 0 && !content.endsWith('\n') ? '\n' : '';
  return `${content}${prefix}${key}=${value}\n`;
}

/**
 * Ensures `<rootDir>/.env` exists and has valid BETTER_AUTH_SECRET and
 * PLATFORM_MASTER_KEY values without ever overwriting existing non-empty values.
 */
export function ensureEnvFile({ rootDir = DEFAULT_ROOT_DIR, quiet = false } = {}) {
  const envPath = path.join(rootDir, '.env');
  const examplePath = path.join(rootDir, '.env.example');

  let created = false;
  let content;
  if (fs.existsSync(envPath)) {
    content = fs.readFileSync(envPath, 'utf8');
  } else {
    content = fs.existsSync(examplePath)
      ? fs.readFileSync(examplePath, 'utf8')
      : MINIMAL_TEMPLATE;
    created = true;
  }

  const parsed = parseEnv(content);
  const generated = [];
  const warnings = [];

  const existingAuthSecret = String(parsed.BETTER_AUTH_SECRET ?? '').trim();
  if (!existingAuthSecret) {
    content = upsertEnvKey(content, 'BETTER_AUTH_SECRET', crypto.randomBytes(32).toString('hex'));
    generated.push('BETTER_AUTH_SECRET');
  } else if (existingAuthSecret.length < 32) {
    warnings.push(
      `BETTER_AUTH_SECRET is already set but too short (${existingAuthSecret.length} chars; min 32). Leaving it unchanged — update it manually.`
    );
  }

  const existingMasterKey = String(parsed.PLATFORM_MASTER_KEY ?? '').trim();
  if (!existingMasterKey) {
    content = upsertEnvKey(content, 'PLATFORM_MASTER_KEY', crypto.randomBytes(32).toString('hex'));
    generated.push('PLATFORM_MASTER_KEY');
  } else if (!isValidMasterKey(existingMasterKey)) {
    warnings.push(
      'PLATFORM_MASTER_KEY is already set but invalid (expected 64-char hex or 32-byte base64). Leaving it unchanged — update it manually.'
    );
  }

  if (created || generated.length > 0) {
    fs.writeFileSync(envPath, content, { encoding: 'utf8', mode: 0o600 });
    if (process.platform !== 'win32') {
      fs.chmodSync(envPath, 0o600);
    }
  }

  if (!quiet) {
    if (created) {
      console.log(`[bytecrushed env] Created ${envPath}`);
    }
    if (generated.length > 0) {
      console.log(`[bytecrushed env] Generated: ${generated.join(', ')}`);
    } else if (!created) {
      console.log(`[bytecrushed env] ${envPath} already has required secrets configured.`);
    }
    for (const warning of warnings) {
      console.warn(`[bytecrushed env] Warning: ${warning}`);
    }
  }

  return { envPath, created, generated, warnings };
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  ensureEnvFile();
}

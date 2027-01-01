import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

export const DEFAULT_ROOT_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
);

/**
 * Loads workspace .env files in priority order (highest to lowest):
 *   1. Already-set non-empty variables in `env` (process.env)
 *   2. platform/.env.local
 *   3. platform/.env
 *   4. <root>/.env.local
 *   5. <root>/.env
 *
 * By default skips NODE_ENV so Next.js manages dev/build/start modes cleanly.
 */
export function loadWorkspaceEnv({
  rootDir = DEFAULT_ROOT_DIR,
  platformDir = path.join(rootDir, 'platform'),
  env = process.env,
  skipKeys = ['NODE_ENV']
} = {}) {
  const preExistingNonEmpty = new Set(
    Object.keys(env).filter((k) => env[k] !== undefined && env[k] !== '')
  );
  const skipSet = new Set(skipKeys);

  const candidates = [
    path.join(platformDir, '.env.local'),
    path.join(platformDir, '.env'),
    path.join(rootDir, '.env.local'),
    path.join(rootDir, '.env')
  ];

  const loadedFiles = [];

  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = parseEnv(raw);
    for (const [key, val] of Object.entries(parsed)) {
      if (skipSet.has(key) || preExistingNonEmpty.has(key)) continue;
      if (env[key] !== undefined && env[key] !== '') continue;
      if (val !== '' || env[key] === undefined) {
        env[key] = val;
      }
    }
    loadedFiles.push(filePath);
  }

  return { loadedFiles };
}

/**
 * Validates that raw key matches platform/src/lib/vault.ts requirements:
 * a 64-character hex string (32 bytes) or a 32-byte base64-encoded key.
 */
export function isValidMasterKey(raw) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return false;
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) return true;
  return Buffer.from(trimmed, 'base64').length === 32;
}

/**
 * Validates required production secrets before booting `next start`.
 */
export function validateProductionSecrets(env = process.env) {
  const errors = [];

  const authSecret = String(env.BETTER_AUTH_SECRET ?? '').trim();
  if (!authSecret) {
    errors.push('BETTER_AUTH_SECRET is missing (minimum 32 characters required).');
  } else if (authSecret.length < 32) {
    errors.push(
      `BETTER_AUTH_SECRET is too short (${authSecret.length} chars; minimum 32 characters required).`
    );
  }

  const masterKey = String(env.PLATFORM_MASTER_KEY ?? '').trim();
  if (!masterKey) {
    errors.push(
      'PLATFORM_MASTER_KEY is missing (64-character hex string or 32-byte base64 key required).'
    );
  } else if (!isValidMasterKey(masterKey)) {
    errors.push(
      'PLATFORM_MASTER_KEY is invalid (must be a 64-character hex string or 32-byte base64 key).'
    );
  }

  return {
    ok: errors.length === 0,
    errors
  };
}

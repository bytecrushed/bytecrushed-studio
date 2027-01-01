import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { parseEnv } from 'node:util';
import {
  DEFAULT_ROOT_DIR,
  isValidMasterKey,
  loadWorkspaceEnv,
  validateProductionSecrets
} from '../scripts/load-env.mjs';
import { ensureEnvFile } from '../scripts/env-init.mjs';

function makeTempWorkspace(t) {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bc-env-test-'));
  const platformDir = path.join(rootDir, 'platform');
  fs.mkdirSync(platformDir, { recursive: true });
  t.after(() => fs.rmSync(rootDir, { recursive: true, force: true }));
  return { rootDir, platformDir };
}

test('loadWorkspaceEnv loads root .env when platform/.env* does not exist', (t) => {
  const { rootDir, platformDir } = makeTempWorkspace(t);
  fs.writeFileSync(
    path.join(rootDir, '.env'),
    'BETTER_AUTH_SECRET=root-secret-value\nPORT=4123\n',
    'utf8'
  );

  const env = {};
  const result = loadWorkspaceEnv({ rootDir, platformDir, env });

  assert.equal(env.BETTER_AUTH_SECRET, 'root-secret-value');
  assert.equal(env.PORT, '4123');
  assert.equal(result.loadedFiles.length, 1);
  assert.equal(result.loadedFiles[0], path.join(rootDir, '.env'));
});

test('loadWorkspaceEnv respects priority order: process.env > platform/.env.local > platform/.env > .env.local > .env', (t) => {
  const { rootDir, platformDir } = makeTempWorkspace(t);
  fs.writeFileSync(
    path.join(rootDir, '.env'),
    [
      'A=root-env',
      'B=root-env',
      'C=root-env',
      'D=root-env',
      'E=root-env'
    ].join('\n'),
    'utf8'
  );
  fs.writeFileSync(
    path.join(rootDir, '.env.local'),
    [
      'B=root-local',
      'C=root-local',
      'D=root-local',
      'E=root-local'
    ].join('\n'),
    'utf8'
  );
  fs.writeFileSync(
    path.join(platformDir, '.env'),
    [
      'C=platform-env',
      'D=platform-env',
      'E=platform-env'
    ].join('\n'),
    'utf8'
  );
  fs.writeFileSync(
    path.join(platformDir, '.env.local'),
    [
      'D=platform-local',
      'E=platform-local'
    ].join('\n'),
    'utf8'
  );

  const env = { E: 'from-process' };
  loadWorkspaceEnv({ rootDir, platformDir, env });

  assert.equal(env.A, 'root-env');
  assert.equal(env.B, 'root-local');
  assert.equal(env.C, 'platform-env');
  assert.equal(env.D, 'platform-local');
  assert.equal(env.E, 'from-process');
});

test('loadWorkspaceEnv skips NODE_ENV by default', (t) => {
  const { rootDir, platformDir } = makeTempWorkspace(t);
  fs.writeFileSync(
    path.join(rootDir, '.env'),
    'NODE_ENV=development\nOTHER=ok\n',
    'utf8'
  );

  const env = { NODE_ENV: 'production' };
  loadWorkspaceEnv({ rootDir, platformDir, env });
  assert.equal(env.NODE_ENV, 'production');
  assert.equal(env.OTHER, 'ok');

  const emptyEnv = {};
  loadWorkspaceEnv({ rootDir, platformDir, env: emptyEnv });
  assert.equal(emptyEnv.NODE_ENV, undefined);
  assert.equal(emptyEnv.OTHER, 'ok');
});

test('loadWorkspaceEnv falls through empty values in higher-priority .env files', (t) => {
  const { rootDir, platformDir } = makeTempWorkspace(t);
  fs.writeFileSync(path.join(platformDir, '.env.local'), 'BETTER_AUTH_SECRET=\nEMPTY_ONLY=\n', 'utf8');
  fs.writeFileSync(
    path.join(rootDir, '.env'),
    'BETTER_AUTH_SECRET=fallback-from-root\nEMPTY_ONLY=\n',
    'utf8'
  );

  const env = { PLATFORM_MASTER_KEY: '' };
  fs.appendFileSync(path.join(rootDir, '.env'), 'PLATFORM_MASTER_KEY=root-key\n', 'utf8');
  loadWorkspaceEnv({ rootDir, platformDir, env });

  assert.equal(env.BETTER_AUTH_SECRET, 'fallback-from-root');
  assert.equal(env.PLATFORM_MASTER_KEY, 'root-key');
  assert.equal(env.EMPTY_ONLY, '');
});

test('ensureEnvFile creates .env from .env.example with valid secrets and mode 0600', (t) => {
  const { rootDir } = makeTempWorkspace(t);
  fs.writeFileSync(
    path.join(rootDir, '.env.example'),
    [
      '# Example comment',
      'PORT=3000',
      'BETTER_AUTH_SECRET=',
      'PLATFORM_MASTER_KEY=',
      ''
    ].join('\n'),
    'utf8'
  );

  const first = ensureEnvFile({ rootDir, quiet: true });
  assert.equal(first.created, true);
  assert.deepEqual(first.generated, ['BETTER_AUTH_SECRET', 'PLATFORM_MASTER_KEY']);
  assert.deepEqual(first.warnings, []);

  const content = fs.readFileSync(first.envPath, 'utf8');
  assert.ok(content.includes('# Example comment'));
  assert.ok(content.includes('PORT=3000'));

  const parsed = parseEnv(content);
  assert.ok(parsed.BETTER_AUTH_SECRET.length >= 32);
  assert.match(parsed.PLATFORM_MASTER_KEY, /^[0-9a-f]{64}$/);
  assert.equal(isValidMasterKey(parsed.PLATFORM_MASTER_KEY), true);

  if (process.platform !== 'win32') {
    const mode = fs.statSync(first.envPath).mode & 0o777;
    assert.equal(mode, 0o600);
  }

  // Second run must be idempotent and preserve existing secrets
  const second = ensureEnvFile({ rootDir, quiet: true });
  assert.equal(second.created, false);
  assert.deepEqual(second.generated, []);
  assert.deepEqual(second.warnings, []);

  const parsedAfter = parseEnv(fs.readFileSync(second.envPath, 'utf8'));
  assert.equal(parsedAfter.BETTER_AUTH_SECRET, parsed.BETTER_AUTH_SECRET);
  assert.equal(parsedAfter.PLATFORM_MASTER_KEY, parsed.PLATFORM_MASTER_KEY);
});

test('ensureEnvFile warns without overwriting non-empty invalid secrets', (t) => {
  const { rootDir } = makeTempWorkspace(t);
  const envPath = path.join(rootDir, '.env');
  fs.writeFileSync(
    envPath,
    'BETTER_AUTH_SECRET=too-short\nPLATFORM_MASTER_KEY=not-a-valid-key\n',
    'utf8'
  );

  const result = ensureEnvFile({ rootDir, quiet: true });
  assert.equal(result.created, false);
  assert.deepEqual(result.generated, []);
  assert.equal(result.warnings.length, 2);

  const parsed = parseEnv(fs.readFileSync(envPath, 'utf8'));
  assert.equal(parsed.BETTER_AUTH_SECRET, 'too-short');
  assert.equal(parsed.PLATFORM_MASTER_KEY, 'not-a-valid-key');
});

test('validateProductionSecrets checks length and key format', () => {
  const validHex = crypto.randomBytes(32).toString('hex');
  const validBase64 = crypto.randomBytes(32).toString('base64');
  const validAuth = crypto.randomBytes(24).toString('hex');

  assert.equal(
    validateProductionSecrets({ BETTER_AUTH_SECRET: validAuth, PLATFORM_MASTER_KEY: validHex }).ok,
    true
  );
  assert.equal(
    validateProductionSecrets({ BETTER_AUTH_SECRET: validAuth, PLATFORM_MASTER_KEY: validBase64 }).ok,
    true
  );

  const missing = validateProductionSecrets({});
  assert.equal(missing.ok, false);
  assert.equal(missing.errors.length, 2);

  const invalid = validateProductionSecrets({
    BETTER_AUTH_SECRET: 'short',
    PLATFORM_MASTER_KEY: 'invalid'
  });
  assert.equal(invalid.ok, false);
  assert.equal(invalid.errors.length, 2);
});

test('scripts/run-platform.mjs next start fails fast with actionable error when secrets are missing', () => {
  const runnerPath = path.join(DEFAULT_ROOT_DIR, 'scripts', 'run-platform.mjs');
  const res = spawnSync(process.execPath, [runnerPath, 'next', 'start'], {
    cwd: DEFAULT_ROOT_DIR,
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      BETTER_AUTH_SECRET: '',
      PLATFORM_MASTER_KEY: ''
    },
    encoding: 'utf8'
  });

  // Guard: if the repo happens to have a local .env with secrets, this check is skipped
  const hasAnyEnvFile = [
    path.join(DEFAULT_ROOT_DIR, 'platform', '.env.local'),
    path.join(DEFAULT_ROOT_DIR, 'platform', '.env'),
    path.join(DEFAULT_ROOT_DIR, '.env.local'),
    path.join(DEFAULT_ROOT_DIR, '.env')
  ].some((p) => fs.existsSync(p));

  if (!hasAnyEnvFile) {
    assert.equal(res.status, 1);
    assert.match(res.stderr, /BETTER_AUTH_SECRET/);
    assert.match(res.stderr, /PLATFORM_MASTER_KEY/);
    assert.match(res.stderr, /npm run env:init/);
  }
});

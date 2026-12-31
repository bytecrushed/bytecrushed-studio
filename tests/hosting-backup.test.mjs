import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { planBackup, snapshotSqlite } from '../core/hosting/src/backup.js';

test('backup plan is argv-only, validates input and never embeds credentials', () => {
  const base = { slug: 'melcombe', dataDir: '/srv/melcombe/data', stagingDir: '/var/tmp/bk', bucket: 'studio-backups', endpoint: 'https://acct.r2.cloudflarestorage.com' };
  const plan = planBackup(base);
  assert.ok(plan.ok);
  assert.equal(plan.repo, 's3:https://acct.r2.cloudflarestorage.com/studio-backups/melcombe');
  assert.ok(plan.steps.every((s) => s.type !== 'restic' || Array.isArray(s.argv)));
  assert.deepEqual(plan.requiredEnv, ['RESTIC_PASSWORD', 'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY']);
  assert.ok(!JSON.stringify(plan).includes('SECRET_VALUE'));
  assert.equal(planBackup({ ...base, slug: '../x', endpoint: 'http://insecure' }).ok, false);
  assert.deepEqual(plan.restoreArgv('/tmp/r').slice(-2), ['--target', '/tmp/r']);
});

test('sqlite snapshot is consistent and does not overwrite', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bk-'));
  const src = path.join(dir, 'app.db');
  const db = new DatabaseSync(src);
  db.exec('PRAGMA journal_mode = WAL; CREATE TABLE t (v TEXT); INSERT INTO t VALUES (\'a\');');
  const out = snapshotSqlite(src, path.join(dir, 'snap', 'app.db'));
  assert.equal(new DatabaseSync(out, { readOnly: true }).prepare('SELECT v FROM t').get().v, 'a');
  assert.throws(() => snapshotSqlite(src, out), /already exists/);
  db.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

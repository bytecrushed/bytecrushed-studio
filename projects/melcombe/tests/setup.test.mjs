import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { issueSetupCode, inspectInstallation } from '../src/lib/data-dir.ts';
import { completeSetup } from '../src/lib/setup.ts';
import { openDatabase } from '../src/lib/db/index.ts';
import { getSessionUser } from '../src/lib/auth/sessions.ts';

test('setup needs the console code, creates admin + key, and cannot run twice', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'setup-'));
  const code = issueSetupCode(dir);
  const good = { email: 'Admin@Example.com', password: 'a-long-password-1' };
  assert.equal(completeSetup(dir, { ...good, code: 'nope' }).status, 403);
  assert.equal(completeSetup(dir, { ...good, code, password: 'short' }).status, 400);
  assert.equal(inspectInstallation(dir).status, 'uninitialized');

  const r = completeSetup(dir, { ...good, code });
  assert.equal(r.ok, true);
  assert.equal(inspectInstallation(dir).status, 'ready');
  assert.ok(fs.existsSync(path.join(dir, 'secrets', 'encryption.key')));
  const db = openDatabase(path.join(dir, 'app.db'));
  assert.equal(getSessionUser(db, r.token)?.email, 'admin@example.com');

  assert.equal(completeSetup(dir, { ...good, code }).status, 404);
});

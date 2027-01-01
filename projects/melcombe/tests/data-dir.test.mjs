import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  inspectInstallation,
  issueSetupCode,
  verifySetupCode,
  initializeInstallation
} from '../src/lib/data-dir.ts';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mel-'));

test('empty data dir is uninitialised; setup code works once, then setup is unavailable', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, '.gitkeep'), '');
  assert.equal(inspectInstallation(dir).status, 'uninitialized');
  const code = issueSetupCode(dir);
  assert.ok(code);
  assert.equal(verifySetupCode('WRONG', dir), false);
  assert.equal(verifySetupCode(code.toLowerCase(), dir), true);
  initializeInstallation(dir);
  assert.equal(inspectInstallation(dir).status, 'ready');
  assert.equal(issueSetupCode(dir), null);
  assert.equal(verifySetupCode(code, dir), false);
  assert.throws(() => initializeInstallation(dir));
});

test('foreign, malformed or newer data is reported, never initialised over', () => {
  const foreign = tmp();
  fs.writeFileSync(path.join(foreign, 'site.db'), 'x');
  assert.equal(inspectInstallation(foreign).status, 'invalid');
  assert.equal(issueSetupCode(foreign), null);

  const newer = tmp();
  fs.writeFileSync(path.join(newer, 'installation.json'), JSON.stringify({ installId: 'a', schemaVersion: 99 }));
  assert.match(inspectInstallation(newer).reason, /newer/);

  const bad = tmp();
  fs.writeFileSync(path.join(bad, 'installation.json'), '{');
  assert.equal(inspectInstallation(bad).status, 'invalid');
});

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { prepareCustomApp, startOptionsForApp, isInside } from '../core/hosting/src/index.js';

function makeRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bc-apps-'));
  const app = path.join(root, 'melcombe');
  fs.mkdirSync(app);
  fs.writeFileSync(path.join(app, 'package.json'), '{}');
  return { root, app };
}

const base = { slug: 'melcombe', projectDir: 'melcombe', startCommand: 'npm start', healthPath: '/api/health' };

test('prepareCustomApp returns a persistable row for a valid app', () => {
  const { root, app } = makeRoot();
  const result = prepareCustomApp({ ...base, name: 'Melcombe', port: 4200 }, { appsRoot: root });
  assert.equal(result.ok, true);
  assert.equal(result.row.projectDir, fs.realpathSync(app) === app ? app : path.resolve(app));
  assert.equal(result.row.port, 4200);
  assert.equal(result.row.name, 'Melcombe');
});

test('prepareCustomApp rejects escapes, duplicates and unsafe commands', () => {
  const { root } = makeRoot();
  const escape = prepareCustomApp({ ...base, projectDir: '../etc' }, { appsRoot: root });
  assert.equal(escape.ok, false);
  assert.match(escape.errors[0], /inside/);

  const rootItself = prepareCustomApp({ ...base, projectDir: '.' }, { appsRoot: root });
  assert.equal(rootItself.ok, false);

  const dup = prepareCustomApp(base, { appsRoot: root, existingSlugs: ['melcombe'] });
  assert.equal(dup.ok, false);
  assert.match(dup.errors.join(), /already registered/);

  const unsafe = prepareCustomApp({ ...base, startCommand: 'node a.js && rm -rf /' }, { appsRoot: root });
  assert.equal(unsafe.ok, false);
});

test('startOptionsForApp revalidates rows and enforces the apps root', () => {
  const { root, app } = makeRoot();
  const row = { ...base, projectDir: app, port: null, buildCommand: null, nodeVersion: null, restartBurst: 5, restartWindowSec: 300 };
  const ok = startOptionsForApp(row, { appsRoot: root });
  assert.equal(ok.ok, true);
  assert.equal(ok.options.alwaysOn, true);
  assert.deepEqual(ok.options.runtime.startArgv, ['npm', 'start']);

  assert.equal(startOptionsForApp({ ...row, startCommand: 'npm start; id' }, { appsRoot: root }).ok, false);
  assert.equal(startOptionsForApp({ ...row, projectDir: os.tmpdir() }, { appsRoot: root }).ok, false);
  assert.equal(isInside(root, path.join(root, '..')), false);
});

test('prepareCustomApp validates the optional GitHub link', () => {
  const { root } = makeRoot();
  const ok = prepareCustomApp({ ...base, repo: 'bytecrushed/melcombe', branch: 'release', autoDeploy: true }, { appsRoot: root });
  assert.equal(ok.ok, true);
  assert.deepEqual([ok.row.repo, ok.row.branch, ok.row.autoDeploy], ['bytecrushed/melcombe', 'release', true]);
  assert.equal(prepareCustomApp({ ...base, repo: 'not a repo' }, { appsRoot: root }).ok, false);
  assert.equal(prepareCustomApp({ ...base, branch: '--upload-pack=x' }, { appsRoot: root }).ok, false);
  assert.equal(prepareCustomApp({ ...base, autoDeploy: true }, { appsRoot: root }).ok, false);
});

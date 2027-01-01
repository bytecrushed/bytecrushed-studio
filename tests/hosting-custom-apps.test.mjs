import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  validateRuntimeSpec,
  planCustomAppRegistration,
  renderUnit,
  unitName,
  projectUser,
  healthUrl
} from '../core/hosting/src/index.js';

const major = Number(process.versions.node.split('.')[0]);

test('runtime spec accepts framework-neutral config and rejects unsafe input', () => {
  const ok = validateRuntimeSpec({ slug: 'melcombe', startCommand: 'node server.js', healthPath: '/healthz', port: 4200 });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.spec.startArgv, ['node', 'server.js']);

  const bad = validateRuntimeSpec(
    { slug: 'Bad Slug', startCommand: 'npm start; rm -rf /', healthPath: 'health', nodeVersion: String(major + 50) },
    {}
  );
  assert.equal(bad.ok, false);
  assert.equal(bad.errors.length, 4);
});

test('registering an existing app is read-only and reports conflicts', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bc-app-'));
  fs.writeFileSync(path.join(dir, 'package.json'), '{}');
  fs.mkdirSync(path.join(dir, 'data'));
  fs.writeFileSync(path.join(dir, 'data', 'site.db'), 'keep');
  const before = fs.readdirSync(dir).sort();

  const plan = planCustomAppRegistration({ slug: 'melcombe', projectDir: dir });
  assert.equal(plan.ok, true);
  assert.ok(plan.warnings.some((w) => w.includes('lockfile')));
  assert.deepEqual(fs.readdirSync(dir).sort(), before);
  assert.equal(fs.readFileSync(path.join(dir, 'data', 'site.db'), 'utf8'), 'keep');

  assert.equal(planCustomAppRegistration({ slug: 'melcombe', projectDir: dir, existingSlugs: ['melcombe'] }).ok, false);
  assert.equal(planCustomAppRegistration({ slug: 'x', projectDir: path.join(dir, 'nope') }).ok, false);
});

test('systemd unit is hardened, always-on, and keeps secrets outside the project', () => {
  const { spec } = validateRuntimeSpec({ slug: 'melcombe', port: 4200 });
  const unit = renderUnit(spec, { projectDir: '/srv/projects/melcombe', nodeBinDir: '/opt/node22/bin' });
  assert.equal(unitName('melcombe'), 'bytecrushed-project-melcombe.service');
  assert.equal(projectUser('melcombe'), 'bcp-melcombe');
  for (const line of [
    'User=bcp-melcombe',
    'WantedBy=multi-user.target',
    'NoNewPrivileges=true',
    'ProtectSystem=strict',
    'ReadWritePaths=/srv/projects/melcombe/data',
    'EnvironmentFile=-/etc/bytecrushed/projects/melcombe.env',
    'StartLimitBurst=5',
    'Environment=PORT=4200'
  ]) {
    assert.ok(unit.includes(line), line);
  }
  assert.equal(healthUrl(spec), 'http://127.0.0.1:4200/api/health');
});

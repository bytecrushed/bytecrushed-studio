import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { getHostedSiteStatus, startHostedSite, stopHostedSite, validateRuntimeSpec } from '../core/hosting/src/index.js';

const wait = async (cond, ms = 15000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (cond()) return true; await new Promise((r) => setTimeout(r, 100)); }
  return false;
};

test('custom app runs always-on, is restarted after a crash, and fails after a crash loop', { timeout: 60000 }, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'host-app-'));
  fs.writeFileSync(path.join(dir, 'server.js'), `require('http').createServer((q, r) => { r.end(process.env.GREETING || 'ok'); }).listen(process.env.PORT, process.env.HOSTNAME);`);
  t.after(async () => { await stopHostedSite('crashy'); fs.rmSync(dir, { recursive: true, force: true }); });

  const v = validateRuntimeSpec({ slug: 'crashy', startCommand: 'node server.js', healthPath: '/', restartBurst: 2, restartWindowSec: 60 });
  assert.ok(v.ok);
  const runtime = { ...v.spec, startArgv: [process.execPath, 'server.js'] };

  const site = await startHostedSite('crashy', { projectDir: dir, runtime, idleTimeoutMs: 60000, env: { GREETING: 'hi' } });
  assert.equal(site.alwaysOn, true);
  assert.equal(site.state, 'running');
  assert.equal(await (await fetch(site.url)).text(), 'hi');

  process.kill(site.pid, 'SIGKILL');
  assert.ok(await wait(() => getHostedSiteStatus('crashy')?.state === 'running' && getHostedSiteStatus('crashy').restarts === 1), 'restarted after first crash');
  assert.equal(await (await fetch(site.url)).text(), 'hi');

  process.kill(getHostedSiteStatus('crashy').pid, 'SIGKILL');
  assert.ok(await wait(() => getHostedSiteStatus('crashy')?.restarts === 2 && getHostedSiteStatus('crashy').state === 'running'));
  process.kill(getHostedSiteStatus('crashy').pid, 'SIGKILL');
  assert.ok(await wait(() => getHostedSiteStatus('crashy')?.state === 'failed'), 'gives up after restartBurst crashes in the window');
});

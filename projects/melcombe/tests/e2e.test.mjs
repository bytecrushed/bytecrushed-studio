import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

// Requires `npm run build` first. Boots the real server against a throwaway data/ directory.
const freePort = () => new Promise((res) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });

test('setup -> login -> admin API -> staff API over HTTP', { timeout: 90000 }, async (t) => {
  const port = await freePort();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mel-e2e-'));
  const child = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', String(port)], {
    env: { ...process.env, MELCOMBE_DATA_DIR: dir, NODE_ENV: 'production' }, stdio: ['ignore', 'pipe', 'pipe']
  });
  let log = '';
  child.stdout.on('data', (d) => (log += d));
  t.after(() => { child.kill('SIGTERM'); fs.rmSync(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 100 && !/setup code (\w+)/.test(log); i++) await new Promise((r) => setTimeout(r, 300));
  const code = /setup code (\w+)/.exec(log)?.[1];
  assert.ok(code, 'setup code printed');

  const call = (p, method = 'GET', body, cookie) => fetch(base + p, {
    method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined
  });
  assert.equal((await call('/api/admin/staff')).status === 401 || (await call('/api/admin/staff')).status === 500, true); // not ready/unauthenticated
  const setup = await call('/api/setup', 'POST', { code, email: 'admin@x.com', password: 'a-very-long-pass' });
  assert.equal(setup.status, 200);
  const cookie = setup.headers.get('set-cookie').split(';')[0];

  assert.equal((await call('/api/setup', 'POST', { code, email: 'b@x.com', password: 'a-very-long-pass' })).status, 404);
  assert.equal((await call('/api/auth/login', 'POST', { email: 'admin@x.com', password: 'wrong-password!' })).status, 401);
  assert.equal((await call('/api/admin/staff')).status, 401);

  const inv = await call('/api/admin/staff', 'POST', { email: 's@x.com', fullName: 'Sam' }, cookie);
  assert.equal(inv.status, 201);
  const list = await (await call('/api/admin/staff', 'GET', null, cookie)).json();
  assert.equal(list.staff[0].fullName, 'Sam');
  assert.equal((await call(`/api/admin/staff/${list.staff[0].id}`, 'PATCH', { status: 'active' }, cookie)).status, 409);
  assert.equal((await call('/api/admin/rotas', 'POST', { weekStart: '2026-01-06' }, cookie)).status, 400);
  assert.equal((await call('/api/admin/rotas', 'POST', { weekStart: '2026-01-05' }, cookie)).status, 201);

  const rota = await (await call('/api/admin/rotas?weekStart=2026-01-05', 'GET', null, cookie)).json();
  assert.equal(rota.rota.published, 0);
  assert.equal((await call('/api/admin/rotas?weekStart=2026-01-05')).status, 401);
  assert.equal((await call('/api/events')).status, 401);
  assert.equal((await call('/api/admin/config', 'PUT', { appUrl: 'javascript:alert(1)' }, cookie)).status, 400);
  assert.equal((await call('/api/admin/config', 'PUT', { appUrl: 'https://rota.example.com/', from: 'a@x.com', resendApiKey: 're_secret' }, cookie)).status, 200);
  const cfg = await (await call('/api/admin/config', 'GET', null, cookie)).json();
  assert.deepEqual(cfg, { from: 'a@x.com', appUrl: 'https://rota.example.com', hasApiKey: true });
  const home = await fetch(base + '/', { redirect: 'manual', headers: { cookie } });
  assert.match(home.headers.get('location') ?? '', /\/admin$/);
  const sse = await fetch(base + '/api/events', { headers: { cookie } });
  assert.equal(sse.headers.get('content-type'), 'text/event-stream');
  await sse.body.cancel();
});

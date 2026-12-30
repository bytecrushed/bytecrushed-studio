import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import test from 'node:test';
import Database from 'better-sqlite3';

test('workspace opens an accessible site and retains account and onboarding views', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bc-workspace-'));
  const dbPath = path.join(tmp, 'platform.db');
  const server = net.createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  const base = `http://127.0.0.1:${port}`;
  const logs = [];
  const child = spawn(path.join(process.cwd(), 'node_modules/.bin/next'), ['start', '-H', '127.0.0.1', '-p', String(port)], {
    cwd: path.join(process.cwd(), 'platform'),
    env: {
      ...process.env,
      NODE_ENV: 'production',
      NEXT_PUBLIC_APP_URL: base,
      BETTER_AUTH_URL: base,
      BETTER_AUTH_SECRET: crypto.randomBytes(32).toString('hex'),
      PLATFORM_MASTER_KEY: crypto.randomBytes(32).toString('hex'),
      PLATFORM_DB_PATH: dbPath,
      BYTECRUSHED_PROJECTS_DIR: path.join(tmp, 'projects'),
      CF_ACCESS_REQUIRED: 'false'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.stdout.on('data', (data) => logs.push(data.toString()));
  child.stderr.on('data', (data) => logs.push(data.toString()));

  let db;
  try {
    let healthy = false;
    for (let i = 0; i < 100 && !healthy; i++) {
      try {
        healthy = (await fetch(`${base}/api/health`)).ok;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    }
    assert.ok(healthy, `Server failed to start: ${logs.join('')}`);
    const signup = await fetch(`${base}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: base },
      body: JSON.stringify({ name: 'Workspace User', email: 'workspace@example.com', password: 'WorkspacePassword123!' })
    });
    assert.equal(signup.status, 200);
    const cookie = signup.headers.getSetCookie().map((value) => value.split(';')[0]).join('; ');
    const request = (url, selected = '') => fetch(`${base}${url}`, {
      headers: { Cookie: `${cookie}${selected ? `; workspace-site=${selected}` : ''}` },
      redirect: 'manual'
    });

    let response = await request('/workspace');
    assert.equal(response.status, 200);
    assert.match(await response.text(), /No websites linked to your account yet/);

    db = new Database(dbPath);
    const user = db.prepare('SELECT id FROM user WHERE email = ?').get('workspace@example.com');
    const now = Date.now();
    const addSite = (slug, withMembership = true) => {
      db.prepare('INSERT INTO sites (id, slug, name, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(slug, slug, `Site ${slug}`, 'active', now, now);
      if (withMembership) {
        db.prepare('INSERT INTO site_memberships (id, site_id, user_id, created_at) VALUES (?, ?, ?, ?)')
          .run(`member-${slug}`, slug, user.id, now);
      }
    };
    addSite('first', false);
    db.prepare(`INSERT INTO project_orders
      (id, site_id, customer_name, customer_email, business_name, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run('order-first', 'first', 'Workspace User', 'workspace@example.com', 'First order', now, now);
    response = await request('/workspace');
    assert.equal(response.status, 307);
    assert.equal(response.headers.get('location'), '/workspace/first');

    response = await request('/workspace/first');
    let html = await response.text();
    assert.equal(response.status, 200);
    assert.match(html, /Site first/);
    assert.doesNotMatch(html, /All Websites|Switch website/);
    assert.match(html, /Preview site/);

    addSite('second');
    response = await request('/workspace/first');
    html = await response.text();
    assert.match(html, /Switch website/);
    assert.match(html, /Site second/);
    response = await request('/workspace', 'second');
    assert.equal(response.headers.get('location'), '/workspace/second');

    db.prepare('DELETE FROM site_memberships WHERE site_id = ? AND user_id = ?').run('second', user.id);
    response = await request('/workspace', 'second');
    assert.equal(response.headers.get('location'), '/workspace/first');
    response = await request('/workspace/second');
    assert.match(await response.text(), /Access Restricted/);

    response = await request('/workspace?view=account');
    html = await response.text();
    assert.equal(response.status, 200);
    assert.match(html, /Account Summary/);
    assert.match(html, /First order/);
    assert.doesNotMatch(html, /Your Websites \(/);

    db.prepare("UPDATE user SET role = 'super_admin', two_factor_enabled = 1 WHERE id = ?").run(user.id);
    response = await request('/workspace');
    assert.equal(response.status, 200);
    assert.match(await response.text(), /aria-label="Studio"/);
    response = await request('/workspace?view=mine');
    assert.equal(response.headers.get('location'), '/workspace/first');
    response = await request('/workspace?view=account');
    assert.match(await response.text(), /Account Summary/);
  } finally {
    db?.close();
    if (child.exitCode === null) {
      child.kill('SIGTERM');
      await new Promise((resolve) => child.once('exit', resolve));
    }
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

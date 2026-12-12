import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { discoverModules, resolveModules } from '../core/module-engine/index.js';
import { startPreview, stopPreview } from '../core/preview-system/index.js';
import {
  createProject,
  deleteProject,
  getProjectDir,
  updateProjectModuleConfig,
  writeProjectFile
} from '../core/project-manager/index.js';
import { generateWebsite, renderModuleLayoutPreviewHtml } from '../core/website-generator/index.js';
import {
  createBackup,
  deployProject,
  getGeneratedHostingConfigs,
  getHostingLogs,
  listBackups,
  restoreBackup,
  rollbackProject,
  startHostedSite,
  stopHostedSite,
  updateProjectHosting
} from '../core/hosting-manager/index.js';

const TEST_SLUG = 'test-e2e-site';

const BASIC_IDS = [
  'base',
  'home',
  'contact',
  'hero',
  'about',
  'features',
  'media-split',
  'testimonials',
  'stats',
  'cta-banner',
  'faq',
  'team',
  'pricing'
];

const FUNCTIONAL_IDS = [
  'gallery',
  'blog',
  'booking',
  'store',
  'events',
  'quotes',
  'jobs',
  'newsletter',
  'login'
];

test('Module library discovers all basic & functional modules with layouts and no stock URLs', () => {
  const { modules, invalid } = discoverModules();
  assert.equal(invalid.length, 0, `Invalid manifests: ${JSON.stringify(invalid)}`);
  const byId = new Map(modules.map((m) => [m.id, m]));

  for (const id of BASIC_IDS) {
    assert.ok(byId.has(id), `Missing basic module ${id}`);
    assert.equal(byId.get(id).moduleType, 'basic', `${id} should be basic`);
  }
  for (const id of FUNCTIONAL_IDS) {
    assert.ok(byId.has(id), `Missing functional module ${id}`);
    assert.equal(byId.get(id).moduleType, 'functional', `${id} should be functional`);
  }

  for (const mod of modules) {
    assert.ok(Array.isArray(mod.layouts) && mod.layouts.length >= 3, `${mod.id} should define at least 3 layouts`);
    const defaultsStr = JSON.stringify(mod.defaultConfig || {});
    assert.ok(!defaultsStr.includes('unsplash.com'), `${mod.id} defaults must not contain random stock URLs`);
  }

  const resolved = resolveModules(['login', 'booking']);
  assert.ok(resolved.moduleIds.includes('base'));
  assert.ok(resolved.moduleIds.includes('login'));
  assert.ok(resolved.moduleIds.includes('booking'));
});

test('End-to-end section composition, SQLite login module, and functional workflows', async () => {
  const dir = getProjectDir(TEST_SLUG);
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });

  try {
    createProject({
      name: 'Test E2E Site',
      slug: TEST_SLUG,
      description: 'Automated verification site',
      modules: [...BASIC_IDS.filter((id) => id !== 'home'), ...FUNCTIONAL_IDS],
      ownerEmail: 'owner@test.local',
      ownerPassword: 'secret-password-123'
    });

    const gen1 = generateWebsite(TEST_SLUG);
    assert.ok(gen1.written.includes('server.js'));

    // Layout preview works for section-only basic modules too
    const featPreview = await renderModuleLayoutPreviewHtml({
      slug: TEST_SLUG,
      moduleId: 'features',
      layoutId: 'numbered-rows'
    });
    assert.ok(featPreview.includes('Capabilities'));

    writeProjectFile(TEST_SLUG, 'public/site.css', '/* custom developer edit */\n');
    const gen2 = generateWebsite(TEST_SLUG);
    assert.ok(gen2.preserved.includes('public/site.css'));

    const preview = await startPreview(TEST_SLUG);
    assert.equal(preview.running, true);

    // Homepage composes all installed basic section modules
    const homeHtml = await (await fetch(`${preview.url}/`)).text();
    assert.ok(homeHtml.includes('bc-site-header'));
    assert.ok(homeHtml.includes('bc-site-footer'));
    assert.ok(homeHtml.includes('Capabilities'));
    assert.ok(homeHtml.includes('Testimonials'));

    // SQLite-backed login/register + Resend email verification workflow
    const regRes = await fetch(`${preview.url}/api/public/login/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test User', email: 'member@example.com', password: 'password123' })
    });
    assert.equal(regRes.status, 201);
    const regData = await regRes.json();
    assert.equal(regData.requiresVerification, true);
    assert.ok(fs.existsSync(path.join(dir, 'data', 'site.db')), 'SQLite database site.db must be created');

    // Unverified user is blocked from signing in
    const unverifiedLogin = await fetch(`${preview.url}/api/public/login/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'member@example.com', password: 'password123' })
    });
    assert.equal(unverifiedLogin.status, 401);
    assert.equal((await unverifiedLogin.json()).code, 'EMAIL_UNVERIFIED');

    // Read verification_token from SQLite and verify via /api/public/login/verify
    const { DatabaseSync } = await import('node:sqlite');
    const siteDb = new DatabaseSync(path.join(dir, 'data', 'site.db'));
    const userRow = siteDb.prepare('SELECT verification_token FROM users WHERE email = ?').get('member@example.com');
    siteDb.close();
    assert.ok(userRow?.verification_token);

    const verifyRes = await fetch(`${preview.url}/api/public/login/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: userRow.verification_token })
    });
    assert.equal(verifyRes.status, 200);
    const userCookie = verifyRes.headers.get('set-cookie').split(';')[0];

    const meRes = await fetch(`${preview.url}/api/public/login/me`, { headers: { Cookie: userCookie } });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.user.email, 'member@example.com');
    assert.equal(meData.user.email_verified, 1);

    // Booking conflict prevention
    assert.equal(
      (await fetch(`${preview.url}/api/public/booking/book`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serviceId: 'srv-1', date: '2027-05-10', time: '09:00', name: 'Bob', email: 'bob@example.com' })
      })).status,
      201
    );
    assert.equal(
      (await fetch(`${preview.url}/api/public/booking/book`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serviceId: 'srv-1', date: '2027-05-10', time: '09:00', name: 'Jane', email: 'jane@example.com' })
      })).status,
      400
    );

    // Layout switching preserves content
    updateProjectModuleConfig(TEST_SLUG, 'pricing', { layout: 'comparison-rows' });
    const pricingHtml = await (await fetch(`${preview.url}/pricing`)).text();
    assert.ok(pricingHtml.includes('Professional'));

    // Local Hosting: Nginx, systemd, deploy, rollback, start/stop process, backup & restore
    updateProjectHosting(TEST_SLUG, { domain: 'client.example.com', port: 4321, sslEnabled: true, sslEmail: 'ops@example.com' });
    const hConfigs = getGeneratedHostingConfigs(TEST_SLUG);
    assert.ok(hConfigs.nginx.includes('server_name client.example.com;'));
    assert.ok(hConfigs.nginx.includes('proxy_pass http://127.0.0.1:4321;'));
    assert.ok(hConfigs.systemd.includes('Environment=PORT=4321'));

    const rel1 = await deployProject(TEST_SLUG);
    await new Promise((r) => setTimeout(r, 15));
    const rel2 = await deployProject(TEST_SLUG);
    assert.notEqual(rel1.releaseId, rel2.releaseId);
    const rb = await rollbackProject(TEST_SLUG, rel1.releaseId);
    assert.equal(rb.rolledBackTo, rel1.releaseId);

    const hosted = await startHostedSite(TEST_SLUG);
    assert.equal(hosted.running, true);
    assert.equal(hosted.port, 4321);
    const logs = await getHostingLogs(TEST_SLUG);
    assert.equal(logs.health.reachable, true);
    stopHostedSite(TEST_SLUG);

    const bkp = await createBackup(TEST_SLUG);
    assert.ok(listBackups(TEST_SLUG).some((b) => b.fileName === bkp.fileName));
    const restored = await restoreBackup(TEST_SLUG, bkp.fileName);
    assert.equal(restored.restored, bkp.fileName);
  } finally {
    stopPreview(TEST_SLUG);
    stopHostedSite(TEST_SLUG);
    if (fs.existsSync(dir)) deleteProject(TEST_SLUG);
    const bkpDir = path.join(process.cwd(), 'backups', TEST_SLUG);
    if (fs.existsSync(bkpDir)) fs.rmSync(bkpDir, { recursive: true, force: true });
  }
});

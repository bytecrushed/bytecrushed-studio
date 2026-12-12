import assert from 'node:assert/strict';
import fs from 'node:fs';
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

const TEST_SLUG = 'test-e2e-site';

test('Module library discovers basic & functional modules with layouts and no stock URLs', () => {
  const { modules, invalid } = discoverModules();
  assert.equal(invalid.length, 0, `Invalid manifests: ${JSON.stringify(invalid)}`);
  const byId = new Map(modules.map((m) => [m.id, m]));

  for (const id of ['base', 'home', 'contact', 'blog', 'gallery']) {
    assert.ok(byId.has(id), `Missing basic module ${id}`);
    assert.equal(byId.get(id).moduleType, 'basic');
  }
  for (const id of ['booking', 'store', 'events', 'quotes', 'jobs', 'newsletter']) {
    assert.ok(byId.has(id), `Missing functional module ${id}`);
    assert.equal(byId.get(id).moduleType, 'functional');
  }
  assert.ok(!byId.has('pages'));

  for (const mod of modules) {
    assert.ok(Array.isArray(mod.layouts) && mod.layouts.length >= 3, `${mod.id} should define at least 3 layouts`);
    const defaultsStr = JSON.stringify(mod.defaultConfig || {});
    assert.ok(!defaultsStr.includes('unsplash.com'), `${mod.id} defaults must not contain random stock URLs`);
  }

  const resolved = resolveModules(['booking', 'store']);
  assert.ok(resolved.moduleIds.includes('base'));
  assert.ok(resolved.moduleIds.includes('booking'));
  assert.ok(resolved.moduleIds.includes('store'));
});

test('End-to-end generation, layout switching, and functional module workflows', async () => {
  const dir = getProjectDir(TEST_SLUG);
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });

  try {
    createProject({
      name: 'Test E2E Site',
      slug: TEST_SLUG,
      description: 'Automated verification site',
      modules: ['base', 'home', 'contact', 'blog', 'gallery', 'booking', 'store', 'events', 'quotes', 'jobs', 'newsletter'],
      ownerEmail: 'owner@test.local',
      ownerPassword: 'secret-password-123'
    });

    const gen1 = generateWebsite(TEST_SLUG);
    assert.ok(gen1.written.includes('server.js'));

    const previewHtml = await renderModuleLayoutPreviewHtml({
      slug: TEST_SLUG,
      moduleId: 'booking',
      layoutId: 'step-card'
    });
    assert.ok(previewHtml.includes('bc-booking-form'));

    writeProjectFile(TEST_SLUG, 'public/site.css', '/* custom developer edit */\n');
    const gen2 = generateWebsite(TEST_SLUG);
    assert.ok(gen2.preserved.includes('public/site.css'));

    const preview = await startPreview(TEST_SLUG);
    assert.equal(preview.running, true);

    // Home module renders at /
    const homeHtml = await (await fetch(`${preview.url}/`)).text();
    assert.ok(homeHtml.includes('bc-site-header'));
    assert.ok(homeHtml.includes('bc-image-slot-empty'));

    // Booking workflow + double-booking prevention
    const bkRes = await fetch(`${preview.url}/api/public/booking/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serviceId: 'srv-1',
        date: '2027-05-10',
        time: '09:00',
        name: 'Bob',
        email: 'bob@example.com'
      })
    });
    assert.equal(bkRes.status, 201);
    const bkDup = await fetch(`${preview.url}/api/public/booking/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serviceId: 'srv-1',
        date: '2027-05-10',
        time: '09:00',
        name: 'Jane',
        email: 'jane@example.com'
      })
    });
    assert.equal(bkDup.status, 400);

    // Store checkout decrements stock
    const ordRes = await fetch(`${preview.url}/api/public/store/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Alice',
        customerEmail: 'alice@example.com',
        items: [{ id: 'prod-1', qty: 2 }]
      })
    });
    assert.equal(ordRes.status, 201);
    const ordData = await ordRes.json();
    assert.equal(ordData.order.total, 98);

    // Events RSVP, Quotes estimator, Jobs apply, Newsletter subscribe
    assert.equal(
      (await fetch(`${preview.url}/api/public/events/rsvp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId: 'evt-1', name: 'Sam', email: 'sam@example.com', seats: 2 })
      })).status,
      201
    );
    assert.equal(
      (await fetch(`${preview.url}/api/public/quotes/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Sam', email: 'sam@example.com', selectedIds: ['opt-1'] })
      })).status,
      201
    );
    assert.equal(
      (await fetch(`${preview.url}/api/public/jobs/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: 'job-1', name: 'Sam', email: 'sam@example.com' })
      })).status,
      201
    );
    assert.equal(
      (await fetch(`${preview.url}/api/public/newsletter/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'sam@example.com', name: 'Sam' })
      })).status,
      201
    );

    // Layout switching preserves data
    updateProjectModuleConfig(TEST_SLUG, 'home', { layout: 'centered-editorial' });
    const homeEditorial = await (await fetch(`${preview.url}/`)).text();
    assert.ok(homeEditorial.includes('Lorem ipsum dolor sit amet'));
  } finally {
    stopPreview(TEST_SLUG);
    if (fs.existsSync(dir)) deleteProject(TEST_SLUG);
  }
});

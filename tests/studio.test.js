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

const TEST_SLUG = 'test-e2e-site';

test('Module library discovers upgraded modules with layouts and no stock URLs', () => {
  const { modules, invalid } = discoverModules();
  assert.equal(invalid.length, 0, `Invalid manifests: ${JSON.stringify(invalid)}`);
  const ids = modules.map((m) => m.id);
  assert.ok(ids.includes('base'));
  assert.ok(!ids.includes('pages'));
  assert.ok(ids.includes('contact'));
  assert.ok(ids.includes('blog'));
  assert.ok(ids.includes('gallery'));

  for (const mod of modules) {
    assert.ok(Array.isArray(mod.layouts) && mod.layouts.length >= 3, `${mod.id} should define at least 3 layouts`);
    const defaultsStr = JSON.stringify(mod.defaultConfig || {});
    assert.ok(!defaultsStr.includes('unsplash.com'), `${mod.id} defaults must not contain random stock URLs`);
  }

  const resolved = resolveModules(['blog']);
  assert.ok(resolved.moduleIds.includes('base'), 'Required base module must be enforced');
  assert.ok(resolved.moduleIds.includes('blog'));
});

test('End-to-end generation, layout switching preserves content/images, and two-sided runtime', async () => {
  const dir = getProjectDir(TEST_SLUG);
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });

  try {
    const project = createProject({
      name: 'Test E2E Site',
      slug: TEST_SLUG,
      description: 'Automated verification site',
      modules: ['base', 'contact', 'blog', 'gallery'],
      ownerEmail: 'owner@test.local',
      ownerPassword: 'secret-password-123'
    });
    assert.equal(project.slug, TEST_SLUG);

    const gen1 = generateWebsite(TEST_SLUG);
    assert.ok(gen1.written.includes('server.js'));

    // Layout preview HTML renders cleanly
    const previewHtml = await renderModuleLayoutPreviewHtml({
      slug: TEST_SLUG,
      moduleId: 'contact',
      layoutId: 'editorial-contact'
    });
    assert.ok(previewHtml.includes('bc-contact-form'));

    // Developer modifies a generated file; rebuild must preserve it
    writeProjectFile(TEST_SLUG, 'public/site.css', '/* custom developer edit */\n');
    const gen2 = generateWebsite(TEST_SLUG);
    assert.ok(gen2.preserved.includes('public/site.css'));

    const preview = await startPreview(TEST_SLUG);
    assert.equal(preview.running, true);

    const homeRes = await fetch(`${preview.url}/`);
    assert.equal(homeRes.status, 200);
    const homeHtml = await homeRes.text();
    assert.ok(homeHtml.includes('bc-site-header'));
    assert.ok(homeHtml.includes('bc-site-footer'));

    const contactRes = await fetch(`${preview.url}/contact`);
    assert.equal(contactRes.status, 200);
    const contactHtml = await contactRes.text();
    assert.ok(contactHtml.includes('bc-image-slot-empty'));

    // Owner auth protection
    assert.equal((await fetch(`${preview.url}/api/owner/contact`)).status, 401);
    const unauthManage = await fetch(`${preview.url}/manage`, { redirect: 'manual' });
    assert.equal(unauthManage.status, 302);

    const loginRes = await fetch(`${preview.url}/api/owner/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email: 'owner@test.local', password: 'secret-password-123' })
    });
    assert.equal(loginRes.status, 200);
    const cookie = loginRes.headers.get('set-cookie').split(';')[0];

    // Owner updates Contact content + image slot
    const contactSaveRes = await fetch(`${preview.url}/api/owner/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        heading: 'Preserved Contact Heading',
        locationImage: { url: 'data:image/png;base64,iVBORw0KGgo=', alt: 'Studio Map' }
      })
    });
    assert.equal(contactSaveRes.status, 200);

    // Switch Contact layout to card-contact (which doesn't display locationImage)
    updateProjectModuleConfig(TEST_SLUG, 'contact', { layout: 'card-contact' });

    const cardContactHtml = await (await fetch(`${preview.url}/contact`)).text();
    assert.ok(cardContactHtml.includes('Preserved Contact Heading'));

    // Switch back to split-contact -> locationImage and heading are still preserved!
    updateProjectModuleConfig(TEST_SLUG, 'contact', { layout: 'split-contact' });
    const splitContactHtml = await (await fetch(`${preview.url}/contact`)).text();
    assert.ok(splitContactHtml.includes('Preserved Contact Heading'));
    assert.ok(splitContactHtml.includes('Studio Map'));

    // Public contact submission -> visible in Owner contact API
    const contactSubmit = await fetch(`${preview.url}/api/public/contact/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alice',
        email: 'alice@example.com',
        message: 'Hello from test!'
      })
    });
    assert.equal(contactSubmit.status, 201);

    const ownerContact = await (
      await fetch(`${preview.url}/api/owner/contact`, { headers: { Cookie: cookie } })
    ).json();
    assert.equal(ownerContact.submissions.length, 1);
    assert.equal(ownerContact.submissions[0].name, 'Alice');
  } finally {
    stopPreview(TEST_SLUG);
    if (fs.existsSync(dir)) deleteProject(TEST_SLUG);
  }
});

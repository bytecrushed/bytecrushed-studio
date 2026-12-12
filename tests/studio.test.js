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
  writeProjectFile
} from '../core/project-manager/index.js';
import { generateWebsite } from '../core/website-generator/index.js';

const TEST_SLUG = 'test-e2e-site';

test('Module library discovers base and integrated optional modules', () => {
  const { modules, invalid } = discoverModules();
  assert.equal(invalid.length, 0, `Invalid manifests: ${JSON.stringify(invalid)}`);
  const ids = modules.map((m) => m.id);
  assert.ok(ids.includes('base'));
  assert.ok(ids.includes('pages'));
  assert.ok(ids.includes('contact'));
  assert.ok(ids.includes('blog'));
  assert.ok(ids.includes('gallery'));

  const resolved = resolveModules(['blog']);
  assert.ok(resolved.moduleIds.includes('base'), 'Required base module must be enforced');
  assert.ok(resolved.moduleIds.includes('blog'));
});

test('End-to-end website generation, developer protection, and two-sided runtime', async () => {
  // Clean up any leftover test project
  const dir = getProjectDir(TEST_SLUG);
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });

  try {
    // 1. Create project with base + pages + contact + blog + gallery
    const project = createProject({
      name: 'Test E2E Site',
      slug: TEST_SLUG,
      description: 'Automated verification site',
      modules: ['base', 'pages', 'contact', 'blog', 'gallery'],
      ownerEmail: 'owner@test.local',
      ownerPassword: 'secret-password-123'
    });
    assert.equal(project.slug, TEST_SLUG);
    assert.ok(project.modules.base);
    assert.ok(project.modules.pages);

    // 2. Generate standalone website
    const gen1 = generateWebsite(TEST_SLUG);
    assert.ok(gen1.written.includes('server.js'));
    assert.ok(fs.existsSync(path.join(dir, 'modules', 'base', 'manifest.json')));

    // 3. Developer modifies a generated file; rebuild must preserve it
    writeProjectFile(TEST_SLUG, 'public/site.css', '/* custom developer edit */\n');
    const gen2 = generateWebsite(TEST_SLUG);
    assert.ok(
      gen2.preserved.includes('public/site.css'),
      'Rebuild must preserve developer-modified public/site.css'
    );

    // 4. Start independent preview server
    const preview = await startPreview(TEST_SLUG);
    assert.equal(preview.running, true);

    // 5. Public website renders Base Header + Footer + Pages
    const homeRes = await fetch(`${preview.url}/`);
    assert.equal(homeRes.status, 200);
    const homeHtml = await homeRes.text();
    assert.ok(homeHtml.includes('Welcome to Our Website'));
    assert.ok(homeHtml.includes('bc-site-header'));
    assert.ok(homeHtml.includes('bc-site-footer'));

    // 6. Owner APIs & /manage are protected when unauthenticated
    const unauthApi = await fetch(`${preview.url}/api/owner/pages`);
    assert.equal(unauthApi.status, 401);

    const unauthManage = await fetch(`${preview.url}/manage`, { redirect: 'manual' });
    assert.equal(unauthManage.status, 302);
    assert.equal(unauthManage.headers.get('location'), '/manage/login');

    // 7. Authenticate as owner
    const loginRes = await fetch(`${preview.url}/api/owner/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email: 'owner@test.local', password: 'secret-password-123' })
    });
    assert.equal(loginRes.status, 200);
    const cookie = loginRes.headers.get('set-cookie').split(';')[0];

    // 8. Owner edits Home page -> Public website updates immediately
    const updatePageRes = await fetch(`${preview.url}/api/owner/pages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        id: 'home',
        title: 'Home',
        slug: '/',
        layout: 'hero',
        heading: 'Updated From Owner Portal',
        subheading: 'Live shared module data works!',
        published: true,
        showInNav: true
      })
    });
    assert.equal(updatePageRes.status, 200);

    const updatedHomeHtml = await (await fetch(`${preview.url}/`)).text();
    assert.ok(updatedHomeHtml.includes('Updated From Owner Portal'));

    // 9. Public contact submission -> visible in Owner contact API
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

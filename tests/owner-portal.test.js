import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { startPreview, stopPreview } from '../core/preview-system/index.js';
import { createProject, deleteProject, getProjectDir } from '../core/project-manager/index.js';
import { generateWebsite } from '../core/website-generator/index.js';

const MODULE_KEYS = {
  hero: ['primaryCtaLabel', 'primaryCtaHref'],
  contact: ['settings', 'submissions'],
  booking: ['settings', 'bookings'],
  gallery: ['images'],
  blog: ['posts'],
  store: ['products', 'orders', 'reviews', 'settings'],
  events: ['events'],
  jobs: ['jobs', 'applications'],
  login: ['settings', 'users'],
  media: ['media']
};

test('Owner Portal SPA: shared Studio UI shell, bootstrap data, and module workspace APIs', async () => {
  const slug = 'test-owner-portal-spa';
  const dir = getProjectDir(slug);
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });

  try {
    createProject({
      name: 'Atelier Meridian',
      slug,
      modules: [
        'base',
        'hero',
        'features',
        'about',
        'contact',
        'gallery',
        'blog',
        'booking',
        'store',
        'events',
        'jobs',
        'login'
      ],
      ownerPassword: 'portal-spa-password'
    });
    generateWebsite(slug, { syncModules: true });

    // The generated site ships the shared Studio-UI owner app bundle.
    assert.ok(fs.existsSync(`${dir}/public/owner-app/index.html`), 'Owner app shell must be generated');
    const ownerAssets = fs.readdirSync(`${dir}/public/owner-app/assets`);
    assert.ok(ownerAssets.some((name) => name.endsWith('.js')), 'Owner app JavaScript bundle must be generated');
    assert.ok(ownerAssets.some((name) => name.endsWith('.css')), 'Owner app CSS bundle must be generated');

    const preview = await startPreview(slug);

    // Anonymous bootstrap is rejected.
    const anonymous = await fetch(`${preview.url}/api/owner/bootstrap`, {
      headers: { Accept: 'application/json' }
    });
    assert.equal(anonymous.status, 401);

    const login = await fetch(`${preview.url}/api/owner/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ password: 'portal-spa-password' })
    });
    assert.equal(login.status, 200);
    const cookie = login.headers.get('set-cookie').split(';')[0];

    // Every /manage route serves the React shell, not a legacy server-rendered page.
    for (const route of ['/manage', '/manage/media', '/manage/settings', '/manage/store', '/manage/blog', '/manage/edit']) {
      const res = await fetch(`${preview.url}${route}`, { headers: { Cookie: cookie } });
      assert.equal(res.status, 200, `Expected 200 on ${route}`);
      const html = await res.text();
      assert.ok(html.includes('id="owner-root"'), `${route} must serve the React owner app`);
      assert.ok(html.includes('/manage/assets/owner-'), `${route} must load the shared owner app bundle`);
      assert.ok(html.includes('studio-theme-css'), `${route} must inject the Studio theme`);
    }

    // The React Edit Website page embeds the visual editor canvas.
    const embedEditor = await fetch(`${preview.url}/manage/edit?embed=1`, { headers: { Cookie: cookie } });
    assert.equal(embedEditor.status, 200);
    const embedHtml = await embedEditor.text();
    assert.ok(embedHtml.includes('bc-inline-page'));
    assert.ok(!embedHtml.includes('op-sidebar'), 'Embedded editor must not include the legacy owner sidebar');

    // The shared Studio bundle is actually served.
    const shell = await (await fetch(`${preview.url}/manage`, { headers: { Cookie: cookie } })).text();
    const assetPath = shell.match(/\/manage\/assets\/owner-[^"]+\.js/)?.[0];
    assert.ok(assetPath, 'Owner app script URL must be discoverable');
    const assetRes = await fetch(`${preview.url}${assetPath}`);
    assert.equal(assetRes.status, 200);
    assert.ok((await assetRes.text()).includes('owner-root'), 'Owner app bundle must contain the React mount point');

    const bootstrapRes = await fetch(`${preview.url}/api/owner/bootstrap`, { headers: { Cookie: cookie } });
    assert.equal(bootstrapRes.status, 200);
    const bootstrap = await bootstrapRes.json();
    assert.equal(bootstrap.project.name, 'Atelier Meridian');
    assert.ok(Array.isArray(bootstrap.modules) && bootstrap.modules.length >= 9);
    assert.ok(bootstrap.modules.every((mod) => mod.id && mod.name));
    assert.ok(Array.isArray(bootstrap.nav) && bootstrap.nav[0].label === 'Home');
    assert.ok(bootstrap.stats && typeof bootstrap.stats.totalAttention === 'number');
    assert.ok(bootstrap.mediaCount > 0);
    assert.ok(bootstrap.pageCount > 0);

    for (const [moduleId, keys] of Object.entries(MODULE_KEYS)) {
      const res = await fetch(`${preview.url}/api/owner/${moduleId}`, { headers: { Cookie: cookie } });
      assert.equal(res.status, 200, `Expected 200 for /api/owner/${moduleId}`);
      const body = await res.json();
      for (const key of keys) {
        assert.ok(key in body, `/api/owner/${moduleId} must include "${key}"`);
      }
    }

    // Hero CTA button is managed from its own owner workspace.
    const heroSave = await fetch(`${preview.url}/api/owner/hero`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ primaryCtaLabel: 'Book a call', primaryCtaHref: '/contact' })
    });
    assert.equal(heroSave.status, 200);
    const heroData = await (await fetch(`${preview.url}/api/owner/hero`, { headers: { Cookie: cookie } })).json();
    assert.equal(heroData.primaryCtaLabel, 'Book a call');
    assert.equal(heroData.primaryCtaHref, '/contact');
    const homeHtml = await (await fetch(`${preview.url}/`)).text();
    assert.ok(homeHtml.includes('Book a call'), 'Saved hero button label must render on the home page');

    // Edit Website must not make buttons editable; buttons are configured in the owner workspace.
    const inlineJs = await (await fetch(`${preview.url}/inline-edit.js`)).text();
    assert.ok(!inlineJs.includes('main a.bc-btn, main button.bc-btn'), 'Inline editor must not target CTA buttons');
    assert.ok(
      inlineJs.includes("el.closest('button, [role=\"button\"], a.bc-btn, .bc-btn')"),
      'Inline editor must exclude button elements from editing'
    );

    // Appearance is still saved through the shared settings endpoint.
    const themeSave = await fetch(`${preview.url}/api/owner/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ themeMode: 'light' })
    });
    assert.equal(themeSave.status, 200);
    const afterSave = await (await fetch(`${preview.url}/api/owner/bootstrap`, { headers: { Cookie: cookie } })).json();
    assert.equal(afterSave.project.themeMode, 'light');

    // Content APIs remain available for the React workspaces.
    const contactDelete = await fetch(`${preview.url}/api/owner/contact/__missing__`, {
      method: 'DELETE',
      headers: { Cookie: cookie }
    });
    assert.equal(contactDelete.status, 200);

    stopPreview(slug);
  } finally {
    stopPreview(slug);
    if (fs.existsSync(dir)) deleteProject(slug);
  }
});

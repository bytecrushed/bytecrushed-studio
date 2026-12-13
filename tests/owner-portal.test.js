import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { startPreview, stopPreview } from '../core/preview-system/index.js';
import { createProject, deleteProject, getProjectDir } from '../core/project-manager/index.js';
import { generateWebsite } from '../core/website-generator/index.js';

function assertValidInlineScripts(html, label) {
  const regex = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  let count = 0;
  while ((match = regex.exec(html)) !== null) {
    const code = match[1].trim();
    if (!code) continue;
    assert.doesNotThrow(() => new vm.Script(code), `Inline script syntax error on ${label}`);
    count += 1;
  }
  return count;
}

test('Owner Portal v2: 3-tier Desktop/Tablet/Phone shell, Overview badges, unlocked Media & Edit, and all module workspaces', async () => {
  const slug = 'test-owner-portal-v2';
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
        'quotes',
        'jobs',
        'login'
      ],
      ownerPassword: 'portal-v2-password'
    });
    generateWebsite(slug, { syncModules: true });

    const ownerCss = fs.readFileSync(`${dir}/public/owner.css`, 'utf8');
    const ownerJs = fs.readFileSync(`${dir}/public/owner.js`, 'utf8');
    const inlineEditJs = fs.readFileSync(`${dir}/public/inline-edit.js`, 'utf8');

    // Verify 3-tier responsive CSS & Tablet touch inline-edit affordances
    assert.ok(ownerCss.includes('--op-rail-w: 64px'), 'Tablet/collapsed 64px icon rail token must exist');
    assert.ok(ownerCss.includes('@media (min-width: 768px) and (max-width: 1119px)'), 'Tablet rail breakpoint must exist');
    assert.ok(ownerCss.includes('.op-bottom-nav'), 'Phone fixed 5-tab bottom bar must exist');
    assert.ok(ownerCss.includes('.op-drawer'), 'Adaptive slide-over drawer / bottom sheet must exist');
    assert.ok(!ownerCss.includes('a[href$="/manage/edit"]'), 'Media and Edit links must no longer be hidden on mobile');
    assert.ok(inlineEditJs.includes('@media (hover: none), (pointer: coarse)'), 'Tablet touch inline-edit rules must exist');
    assert.doesNotThrow(() => new vm.Script(ownerJs), 'owner.js must have valid JS syntax');
    assert.doesNotThrow(() => new vm.Script(inlineEditJs), 'inline-edit.js must have valid JS syntax');

    const preview = await startPreview(slug);

    // 1. Unauthenticated /manage redirects to /manage/sign-in
    const unauth = await fetch(`${preview.url}/manage`, { redirect: 'manual' });
    assert.equal(unauth.status, 302);
    assert.equal(unauth.headers.get('location'), '/manage/sign-in');

    const signInHtml = await (await fetch(`${preview.url}/manage/sign-in`)).text();
    assert.ok(signInHtml.includes('Unlock Workspace'));
    assert.ok(!signInHtml.includes('name="email"'));
    assertValidInlineScripts(signInHtml, '/manage/sign-in');

    // 2. Authenticate and verify redirect to Overview (/manage)
    const loginRes = await fetch(`${preview.url}/api/owner/auth-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'password=portal-v2-password',
      redirect: 'manual'
    });
    assert.equal(loginRes.status, 302);
    assert.equal(loginRes.headers.get('location'), '/manage');
    const cookie = loginRes.headers.get('set-cookie').split(';')[0];

    // 3. Redirect contracts for /manage/base and /manage/about
    const baseRedir = await fetch(`${preview.url}/manage/base`, { headers: { Cookie: cookie }, redirect: 'manual' });
    assert.equal(baseRedir.status, 302);
    assert.equal(baseRedir.headers.get('location'), '/manage/settings');

    const aboutRedir = await fetch(`${preview.url}/manage/about`, { headers: { Cookie: cookie }, redirect: 'manual' });
    assert.equal(aboutRedir.status, 302);
    assert.equal(aboutRedir.headers.get('location'), '/manage/edit?page=/about');

    // 4. Create actionable activity via public endpoints and verify live Overview badges & Action Queue
    const cSub = await fetch(`${preview.url}/api/public/contact/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Claire Bennett', email: 'claire@example.com', subject: 'Project brief', message: 'Hello team!' })
    });
    assert.equal(cSub.status, 201);

    const bSub = await fetch(`${preview.url}/api/public/booking/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Liam Vance', email: 'liam@example.com', serviceId: 'srv-1', date: '2027-02-14', time: '10:30' })
    });
    assert.equal(bSub.status, 201);

    const overviewHtml = await (await fetch(`${preview.url}/manage`, { headers: { Cookie: cookie } })).text();
    assert.ok(overviewHtml.includes('Website Management Overview'));
    assert.ok(overviewHtml.includes('id="op-app"'), 'Dedicated Owner App Frame must render');
    assert.ok(!overviewHtml.includes('bc-site-header'), 'Public website header must NEVER render in Owner Portal');
    assert.ok(overviewHtml.includes('op-bottom-nav'), 'Phone bottom tab bar must render');
    assert.ok(overviewHtml.includes('op-launcher-template'), 'Phone squircle launcher sheet template must render');
    assert.ok(overviewHtml.includes('op-cmd-backdrop'), 'Command palette must render');
    assert.ok(overviewHtml.includes('Project brief'), 'Overview Action Queue must surface incoming inquiries');
    assert.ok(overviewHtml.includes('Booking: Liam Vance'), 'Overview Action Queue must surface pending bookings');

    // 5. Audit all Owner Portal routes for HTTP 200, clean shell, and valid inline JS
    const routes = [
      '/manage',
      '/manage/edit',
      '/manage/edit?page=/about',
      '/manage/media',
      '/manage/settings',
      '/manage/store',
      '/manage/booking',
      '/manage/quotes',
      '/manage/contact',
      '/manage/jobs',
      '/manage/blog',
      '/manage/gallery',
      '/manage/events',
      '/manage/login'
    ];

    for (const route of routes) {
      const res = await fetch(`${preview.url}${route}`, { headers: { Cookie: cookie } });
      assert.equal(res.status, 200, `Expected 200 on ${route}`);
      const html = await res.text();
      assert.ok(html.includes('id="op-app"'), `${route} must render inside Owner App Shell`);
      assert.ok(!html.includes('Open this page on a larger screen'), `${route} must not block phone users`);
      const scriptCount = assertValidInlineScripts(html, route);
      assert.ok(scriptCount >= 2, `${route} should include valid shell and view scripts`);
    }

    // Verify Tablet + Desktop Visual Editor canvas AND Phone Quick-Editor coexist cleanly on /manage/edit
    const editHtml = await (await fetch(`${preview.url}/manage/edit?page=/about`, { headers: { Cookie: cookie } })).text();
    assert.ok(editHtml.includes('op-tablet-desktop-only op-bleed'), 'Tablet (>=768px) and Desktop share the full live canvas');
    assert.ok(editHtml.includes('id="bc-inline-frame-stage"'), 'Scaled preview stage must exist');
    assert.ok(editHtml.includes('id="op-phone-pages-list"'), 'Phone (<768px) quick-edit page list must exist');
    assert.ok(editHtml.includes('bc-site-details-btn'), 'Edit Website must own global site text and image editing');
    assert.ok(editHtml.includes('Site Text &amp; Images'), 'Edit Website must expose the Site Text & Images drawer');

    const settingsHtml = await (await fetch(`${preview.url}/manage/settings`, { headers: { Cookie: cookie } })).text();
    assert.ok(settingsHtml.includes('Appearance &amp; Navigation'), 'Site Settings must remain the appearance page');
    assert.ok(!settingsHtml.includes('name="businessName"'), 'Site Settings must not edit basic site text');
    assert.ok(!settingsHtml.includes('name="contactEmail"'), 'Site Settings must not edit contact text');

    // 6. Verify Owner API mutations across redesigned modules
    const prodSave = await fetch(`${preview.url}/api/owner/store`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ name: 'Obsidian Desk Lamp', price: 185, stock: 12, category: 'Lighting' })
    });
    assert.equal(prodSave.status, 200);

    const postSave = await fetch(`${preview.url}/api/owner/blog`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ title: 'Design Systems for Modern Studios', status: 'published', content: '<p>Hello world</p>' })
    });
    assert.equal(postSave.status, 200);

    const evtSave = await fetch(`${preview.url}/api/owner/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ title: 'Studio Open House', date: '2027-04-10', time: '18:30', capacity: 40 })
    });
    assert.equal(evtSave.status, 200);

    const settingsSave = await fetch(`${preview.url}/api/owner/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        siteTitle: 'Atelier Meridian London',
        themeMode: 'dark',
        businessDetails: {
          businessName: 'Atelier Meridian London',
          contactEmail: 'studio@meridian.test',
          socialLinks: [{ platform: 'Instagram', href: 'https://instagram.com/meridian' }]
        }
      })
    });
    assert.equal(settingsSave.status, 200);
  } finally {
    stopPreview(slug);
    if (fs.existsSync(dir)) deleteProject(slug);
  }
});

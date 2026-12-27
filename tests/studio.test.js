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
  updateProject,
  updateProjectModuleConfig,
  writeProjectFile
} from '../core/project-manager/index.js';
import {
  generateWebsite,
  renderModuleLayoutPreviewHtml
} from '../core/website-generator/index.js';
import {
  autoConfigureCloudflareDns,
  createBackup,
  deployProject,
  getCloudflareProviderStatus,
  getGeneratedHostingConfigs,
  getGlobalResendEnv,
  getGlobalStripeEnv,
  getHostingLogs,
  getProjectHosting,
  listBackups,
  provisionCloudflareTunnel,
  restoreBackup,
  rollbackProject,
  sendTestResendEmail,
  startHostedSite,
  stopHostedSite,
  syncCloudflareTunnelIngress,
  updateProjectHosting,
  updateProviderConfig,
  verifyCloudflareCredentials,
  verifyStripeCredentials
} from '../core/hosting-manager/index.js';

const TEST_SLUG = 'test-e2e-site';

const BASIC_IDS = [
  'base',
  'about',
  'contact',
  'hero',
  'features',
  'stats',
  'testimonials',
  'team',
  'pricing',
  'faq',
  'cta',
  'logo-cloud',
  'newsletter',
  'announcement',
  'process'
];

const FUNCTIONAL_IDS = [
  'gallery',
  'blog',
  'booking',
  'store',
  'events',
  'jobs',
  'login'
];

test('Module library discovers basic content modules and functional modules with no stock URLs', () => {
  const { modules, invalid } = discoverModules();
  assert.equal(invalid.length, 0, `Invalid manifests: ${JSON.stringify(invalid)}`);
  assert.equal(modules.length, BASIC_IDS.length + FUNCTIONAL_IDS.length);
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

test('End-to-end section modules, SQLite login module, and functional workflows', async () => {
  const dir = getProjectDir(TEST_SLUG);
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });

  try {
    createProject({
      name: 'Test E2E Site',
      slug: TEST_SLUG,
      description: 'Automated verification site',
      modules: [...BASIC_IDS, ...FUNCTIONAL_IDS],
      moduleConfig: {
        hero: { layout: 'poster-grid' },
        features: { layout: 'feature-list' },
        testimonials: { layout: 'quote-list' },
        pricing: { layout: 'pricing-list' }
      },
      ownerPassword: 'secret-password-123'
    });

    const gen1 = generateWebsite(TEST_SLUG);
    assert.ok(gen1.written.includes('server.js'));

    // Section module layout preview renders the selected section
    const featuresPreview = await renderModuleLayoutPreviewHtml({
      slug: TEST_SLUG,
      moduleId: 'features',
      layoutId: 'feature-list'
    });
    assert.ok(featuresPreview.includes('Features Heading'));

    writeProjectFile(TEST_SLUG, 'public/site.css', '/* custom developer edit */\n');
    const gen2 = generateWebsite(TEST_SLUG);
    assert.ok(gen2.preserved.includes('public/site.css'));

    const preview = await startPreview(TEST_SLUG);
    assert.equal(preview.running, true);

    // Homepage composes installed section modules and integrates Store basket + Login sign-in drawers into header
    const homeHtml = await (await fetch(`${preview.url}/`)).text();
    assert.ok(homeHtml.includes('bc-site-header'));
    assert.ok(homeHtml.includes('bc-site-footer'));
    assert.ok(homeHtml.includes('Hero Heading'));
    assert.ok(homeHtml.includes('Features Heading'));
    assert.ok(homeHtml.includes('Testimonials Heading'));
    assert.ok(homeHtml.includes('id="section-pricing"'));
    assert.ok(homeHtml.includes('data-bc-open-cart'), 'Store basket button must integrate into global header');
    assert.ok(homeHtml.includes('id="bc-cart-drawer"'), 'Store slide-over basket drawer must render globally');
    assert.ok(homeHtml.includes('data-bc-open-auth'), 'Login button must integrate into global header');
    assert.ok(homeHtml.includes('id="bc-auth-drawer"'), 'Login slide-over account drawer must render globally');

    const shopHtml = await (await fetch(`${preview.url}/shop`)).text();
    assert.ok(!shopHtml.includes('id="bc-toggle-cart"'), 'Old floating shop basket button should be removed');

    // Password-only Owner Portal login (/manage/login and /api/owner/login)
    const ownerLoginPage = await (await fetch(`${preview.url}/manage/login`)).text();
    assert.ok(!ownerLoginPage.includes('name="email"'), 'Owner login page must not ask for an email');
    const badOwnerLogin = await fetch(`${preview.url}/api/owner/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ password: 'wrong-password' })
    });
    assert.equal(badOwnerLogin.status, 401);
    const goodOwnerLogin = await fetch(`${preview.url}/api/owner/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ password: 'secret-password-123' })
    });
    assert.equal(goodOwnerLogin.status, 200);
    const ownerCookie = goodOwnerLogin.headers.get('set-cookie').split(';')[0];
    const ownerDash = await (await fetch(`${preview.url}/manage`, { headers: { Cookie: ownerCookie } })).text();
    assert.ok(ownerDash.includes('id="owner-root"'), 'Owner Portal must serve the React SPA shell');
    assert.ok(ownerDash.includes('/manage/assets/owner-'), 'Owner Portal must load the shared Studio UI bundle');
    assert.ok(!ownerDash.includes('owner@test.local'));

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

    // Header reflects signed-in user avatar chip & account drawer on any page
    const signedInHome = await (await fetch(`${preview.url}/`, { headers: { Cookie: userCookie } })).text();
    assert.ok(signedInHome.includes('bc-avatar-dot'));
    assert.ok(signedInHome.includes('>TU<'));
    assert.ok(signedInHome.includes('Your Account'));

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

    // Section layout switching preserves its content
    updateProjectModuleConfig(TEST_SLUG, 'hero', { layout: 'centered-stage' });
    generateWebsite(TEST_SLUG);
    const homeAfterSwitch = await (await fetch(`${preview.url}/`)).text();
    assert.ok(homeAfterSwitch.includes('Hero Heading'));
    assert.ok(homeAfterSwitch.includes('bc-hero-stage-frame'));

    // Hosting: Cloudflare Tunnel YAML, systemd, deploy, rollback, start/stop process, backup & restore
    updateProjectHosting(TEST_SLUG, { domain: 'client.example.com', port: 4321 });
    const hConfigs = getGeneratedHostingConfigs(TEST_SLUG);
    assert.ok(hConfigs.cloudflareYaml.includes('hostname: client.example.com'));
    assert.ok(hConfigs.cloudflareYaml.includes('service: http://127.0.0.1:4321'));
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

test('Projects assemble from modules with seeded configs and filtered links', async () => {
  const slug = 'test-module-seeding';
  const dir = getProjectDir(slug);
  const bareSlug = 'test-module-bare';
  const bareDir = getProjectDir(bareSlug);
  for (const d of [dir, bareDir]) {
    if (fs.existsSync(d)) fs.rmSync(d, { recursive: true, force: true });
  }

  try {
    const created = createProject({
      name: 'Glow Wellness Studio',
      slug,
      modules: ['base', 'hero', 'features', 'booking'],
      moduleConfig: {
        base: { headerLayout: 'classic', footerLayout: 'minimal', mobileLayout: 'sheet' },
        hero: { layout: 'poster-grid' },
        features: { layout: 'feature-list' },
        booking: { layout: 'step-scheduler' }
      }
    });

    assert.equal(created.templateId, undefined);
    assert.equal(created.themeId, 'site-theme');
    assert.equal(created.modules.base.config.headerLayout, 'classic');
    assert.equal(created.modules.base.config.footerLayout, 'minimal');
    assert.equal(created.modules.base.config.mobileLayout, 'sheet');
    assert.equal(created.modules.hero.config.layout, 'poster-grid');
    assert.equal(created.modules.features.config.layout, 'feature-list');
    assert.equal(created.modules.booking.config.layout, 'step-scheduler');
    assert.equal(created.modules.contact, undefined);

    const baseData = JSON.parse(fs.readFileSync(path.join(dir, 'data', 'base.json'), 'utf8'));
    assert.equal(baseData.header.brandName, 'Glow Wellness Studio');
    assert.ok(baseData.header.navItems.every((i) => i.href !== '/contact'), 'Removed module link must be filtered out');

    const heroData = JSON.parse(fs.readFileSync(path.join(dir, 'data', 'hero.json'), 'utf8'));
    assert.equal(heroData.heading, 'Hero Heading');

    generateWebsite(slug);
    const preview = await startPreview(slug);
    const html = await (await fetch(`${preview.url}/`)).text();
    assert.ok(html.includes('Glow Wellness Studio'));
    assert.ok(html.includes('Hero Heading'));
    assert.ok(html.includes('Features Heading'));
    stopPreview(slug);

    // A project with no module selection still gets the required base module and schema defaults
    const bare = createProject({ name: 'Bare Site', slug: bareSlug });
    assert.deepEqual(Object.keys(bare.modules), ['base']);
    assert.equal(bare.modules.base.config.headerLayout, 'header-classic');
    assert.equal(bare.modules.base.config.footerLayout, 'footer-minimal');
    assert.equal(bare.modules.base.config.mobileLayout, 'mobile-sheet');
  } finally {
    stopPreview(slug);
    if (fs.existsSync(dir)) deleteProject(slug);
    if (fs.existsSync(bareDir)) deleteProject(bareSlug);
  }
});

test('Per-module placement and combined navigation visibility control homepage composition and navigation styling', async () => {
  const slug = 'test-homepage-modes';
  const dir = getProjectDir(slug);
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });

  try {
    // 1) Every page module is explicitly on Home: no page creates its own route.
    const proj = createProject({
      name: 'Scrollable Launch',
      slug,
      modules: ['base', 'hero', 'features', 'contact', 'gallery'],
      homepageConfig: { separatePages: [] },
      moduleConfig: {
        hero: { layout: 'poster-grid' },
        features: { layout: 'feature-list' }
      }
    });
    assert.deepEqual(proj.homepageConfig.separatePages, []);
    generateWebsite(slug);

    const preview = await startPreview(slug);

    const singleHome = await (await fetch(`${preview.url}/`)).text();
    assert.ok(singleHome.includes('id="section-hero"'));
    assert.ok(singleHome.includes('id="section-features"'));
    assert.ok(singleHome.includes('id="section-contact"'));
    assert.ok(singleHome.includes('id="section-gallery"'));
    assert.ok(singleHome.includes('href="/#section-contact"'));
    assert.ok(singleHome.includes('href="/#section-gallery"'));

    const contactRedirect = await fetch(`${preview.url}/contact`, { redirect: 'manual' });
    assert.equal(contactRedirect.status, 302);
    assert.equal(contactRedirect.headers.get('location'), '/#section-contact');

    const galleryRedirect = await fetch(`${preview.url}/gallery`, { redirect: 'manual' });
    assert.equal(galleryRedirect.status, 302);
    assert.equal(galleryRedirect.headers.get('location'), '/#section-gallery');

    // 2) Contact and Gallery become separate pages; section modules stay on Home.
    updateProject(slug, {
      homepageConfig: { separatePages: ['contact', 'gallery'] }
    });
    const customHome = await (await fetch(`${preview.url}/`)).text();
    assert.ok(customHome.includes('id="section-hero"'));
    assert.ok(customHome.includes('id="section-features"'));
    assert.ok(!customHome.includes('id="section-contact"'));
    assert.ok(!customHome.includes('id="section-gallery"'));
    assert.ok(customHome.includes('href="/contact"'));
    assert.ok(customHome.includes('href="/gallery"'));

    const contactSeparate = await fetch(`${preview.url}/contact`, { redirect: 'manual' });
    assert.equal(contactSeparate.status, 200);
    assert.ok((await contactSeparate.text()).includes('bc-contact-form'));

    const gallerySeparate = await fetch(`${preview.url}/gallery`, { redirect: 'manual' });
    assert.equal(gallerySeparate.status, 200);

    // 3) Navigation visibility is combined for header and footer, while display styles are independent.
    updateProjectModuleConfig(slug, 'contact', { showInNav: false });
    updateProjectModuleConfig(slug, 'gallery', { showInNav: true, headerDisplay: 'icon', footerDisplay: 'text', navLabel: 'Portfolio' });
    generateWebsite(slug);

    const navHome = await (await fetch(`${preview.url}/`)).text();
    const header = navHome.match(/<header[\s\S]*?<\/header>/)?.[0] || '';
    const footer = navHome.match(/<footer[\s\S]*?<\/footer>/)?.[0] || '';
    assert.ok(header.includes('href="/gallery"'), 'Gallery should remain in the header');
    assert.ok(!header.includes('href="/contact"'), 'Contact should be hidden from both header and footer');
    assert.ok(footer.includes('href="/gallery"'), 'Gallery should remain in the footer');
    assert.ok(!footer.includes('href="/contact"'), 'Contact should be hidden from both header and footer');
    assert.ok(header.includes('bc-nav-item-icon'), 'Gallery should render icon-only in the header');
    assert.ok(footer.includes('bc-footer-link-text'), 'Gallery should render text-only in the footer');
    assert.ok(header.includes('title="Portfolio"'), 'Gallery should use its custom navigation name');
    assert.ok(footer.includes('>Portfolio</span>'), 'Footer should use the custom navigation name');
  } finally {
    stopPreview(slug);
    if (fs.existsSync(dir)) deleteProject(slug);
  }
});

test('Managed Hosting & Cloudflare Tunnel provisions tunnel, syncs multi-site ingress, and configures DNS', async () => {
  const http = await import('node:http');
  const hostingFile = path.join(process.cwd(), 'configuration', 'hosting.json');
  const prevHostingRaw = fs.existsSync(hostingFile) ? fs.readFileSync(hostingFile, 'utf8') : null;
  const prevApiBase = process.env.CLOUDFLARE_API_BASE;

  const slugA = 'test-cf-site-a';
  const slugB = 'test-cf-site-b';
  const dirA = getProjectDir(slugA);
  const dirB = getProjectDir(slugB);
  if (fs.existsSync(dirA)) fs.rmSync(dirA, { recursive: true, force: true });
  if (fs.existsSync(dirB)) fs.rmSync(dirB, { recursive: true, force: true });

  let syncedIngress = null;
  const createdDns = [];
  const sentEmails = [];

  const mockCfServer = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      const body = raw ? JSON.parse(raw) : {};
      const url = new URL(req.url, 'http://127.0.0.1');
      res.setHeader('Content-Type', 'application/json');

      if (url.pathname === '/resend/emails' && req.method === 'POST') {
        sentEmails.push({ auth: req.headers.authorization, body });
        return res.end(JSON.stringify({ id: 'email-test-1' }));
      }

      if (url.pathname === '/user/tokens/verify') {
        return res.end(JSON.stringify({ success: true, result: { status: 'active' } }));
      }
      if (url.pathname === '/accounts/acct-123/cfd_tunnel' && req.method === 'GET') {
        return res.end(JSON.stringify({ success: true, result: [] }));
      }
      if (url.pathname === '/accounts/acct-123/cfd_tunnel' && req.method === 'POST') {
        return res.end(JSON.stringify({ success: true, result: { id: 'tun-abc-999', name: body.name, token: 'secret-tunnel-token' } }));
      }
      if (url.pathname === '/accounts/acct-123/cfd_tunnel/tun-abc-999/configurations' && req.method === 'PUT') {
        syncedIngress = body.config?.ingress || [];
        return res.end(JSON.stringify({ success: true, result: body }));
      }
      if (url.pathname === '/zones' && req.method === 'GET') {
        return res.end(JSON.stringify({ success: true, result: [{ id: 'zone-uk-1', name: url.searchParams.get('name') }] }));
      }
      if (url.pathname === '/zones/zone-uk-1/dns_records' && req.method === 'GET') {
        return res.end(JSON.stringify({ success: true, result: [] }));
      }
      if (url.pathname === '/zones/zone-uk-1/dns_records' && req.method === 'POST') {
        createdDns.push(body);
        return res.end(JSON.stringify({ success: true, result: { id: `rec-${createdDns.length}`, ...body } }));
      }
      res.statusCode = 404;
      res.end(JSON.stringify({ success: false, errors: [{ message: `Unhandled mock path: ${req.method} ${url.pathname}` }] }));
    });
  });

  await new Promise((resolve) => mockCfServer.listen(0, '127.0.0.1', resolve));
  const mockPort = mockCfServer.address().port;
  process.env.CLOUDFLARE_API_BASE = `http://127.0.0.1:${mockPort}`;

  try {
    updateProviderConfig({
      serverName: 'Server 01 — London',
      cloudflare: { accountId: 'acct-123', apiToken: 'cf-secret-token' },
      resend: {
        fromEmail: 'ByteCrushed <noreply@bytecrushed.com>',
        apiUrl: `http://127.0.0.1:${mockPort}/resend/emails`,
        apiKey: 're_test_global_key'
      }
    });

    const statusBefore = await getCloudflareProviderStatus();
    assert.equal(statusBefore.provider.serverName, 'Server 01 — London');
    assert.equal(statusBefore.provider.cloudflare.hasApiToken, true);
    assert.equal(statusBefore.provider.cloudflare.apiToken, undefined, 'Raw API token must never be leaked');
    assert.equal(statusBefore.provider.resend.fromEmail, 'ByteCrushed <noreply@bytecrushed.com>');
    assert.equal(statusBefore.provider.resend.hasApiKey, true);
    assert.equal(statusBefore.provider.resend.apiKey, undefined, 'Raw Resend API key must never be leaked');

    const resendEnv = getGlobalResendEnv();
    assert.equal(resendEnv.RESEND_FROM_EMAIL, 'ByteCrushed <noreply@bytecrushed.com>');
    assert.equal(resendEnv.RESEND_API_KEY, 're_test_global_key');
    assert.equal(resendEnv.RESEND_API_URL, `http://127.0.0.1:${mockPort}/resend/emails`);

    const testEmailRes = await sendTestResendEmail('dev@bytecrushed.com');
    assert.equal(testEmailRes.sent, true);
    assert.equal(sentEmails.length, 1);
    assert.equal(sentEmails[0].auth, 'Bearer re_test_global_key');
    assert.equal(sentEmails[0].body.from, 'ByteCrushed <noreply@bytecrushed.com>');

    const verified = await verifyCloudflareCredentials();
    assert.equal(verified.verified, true);

    const provisioned = await provisionCloudflareTunnel({ name: 'london-primary' });
    assert.equal(provisioned.tunnelId, 'tun-abc-999');
    assert.equal(provisioned.tunnelTarget, 'tun-abc-999.cfargotunnel.com');

    createProject({ name: 'UK Bakery', slug: slugA, modules: ['base', 'hero', 'features', 'contact'] });
    createProject({ name: 'UK Shop', slug: slugB, modules: ['base', 'store', 'contact'] });

    updateProjectHosting(slugA, {
      domain: 'example-business.co.uk',
      includeWww: true,
      additionalDomains: ['portal.example-business.co.uk'],
      port: 4351,
      connectionMethod: 'cloudflare-tunnel'
    });
    updateProjectHosting(slugB, {
      domain: 'example-shop.com',
      includeWww: false,
      port: 4352,
      connectionMethod: 'cloudflare-tunnel'
    });

    const hostingA = getProjectHosting(slugA);
    assert.equal(hostingA.dnsRecords.length, 3);
    assert.deepEqual(
      hostingA.dnsRecords.map((r) => ({ name: r.name, target: r.target })),
      [
        { name: '@', target: 'tun-abc-999.cfargotunnel.com' },
        { name: 'www', target: 'tun-abc-999.cfargotunnel.com' },
        { name: 'portal', target: 'tun-abc-999.cfargotunnel.com' }
      ]
    );

    const syncRes = await syncCloudflareTunnelIngress();
    assert.equal(syncRes.synced, true);
    assert.ok(syncedIngress.some((r) => r.hostname === 'example-business.co.uk' && r.service === 'http://127.0.0.1:4351'));
    assert.ok(syncedIngress.some((r) => r.hostname === 'www.example-business.co.uk' && r.service === 'http://127.0.0.1:4351'));
    assert.ok(syncedIngress.some((r) => r.hostname === 'example-shop.com' && r.service === 'http://127.0.0.1:4352'));
    assert.equal(syncedIngress[syncedIngress.length - 1].service, 'http_status:404');

    const dnsRes = await autoConfigureCloudflareDns(hostingA.hosting);
    assert.equal(dnsRes.ok, true);
    assert.equal(createdDns.length, 3);
    assert.ok(createdDns.every((r) => r.type === 'CNAME' && r.proxied === true && r.content === 'tun-abc-999.cfargotunnel.com'));
  } finally {
    mockCfServer.close();
    if (prevApiBase === undefined) delete process.env.CLOUDFLARE_API_BASE;
    else process.env.CLOUDFLARE_API_BASE = prevApiBase;
    if (prevHostingRaw !== null) fs.writeFileSync(hostingFile, prevHostingRaw, 'utf8');
    else if (fs.existsSync(hostingFile)) fs.rmSync(hostingFile, { force: true });
    if (fs.existsSync(dirA)) deleteProject(slugA);
    if (fs.existsSync(dirB)) deleteProject(slugB);
  }
});

test('Global dev-managed Stripe payments: verify, checkout session, status sync, webhook HMAC, and owner refund', async () => {
  const http = await import('node:http');
  const crypto = await import('node:crypto');
  const hostingFile = path.join(process.cwd(), 'configuration', 'hosting.json');
  const prevHostingRaw = fs.existsSync(hostingFile) ? fs.readFileSync(hostingFile, 'utf8') : null;

  const shopSlug = 'test-stripe-shop';
  const shopDir = getProjectDir(shopSlug);
  if (fs.existsSync(shopDir)) fs.rmSync(shopDir, { recursive: true, force: true });

  const stripeRequests = [];
  const sessionsById = new Map();
  const refundsCreated = [];

  const mockStripeServer = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      const urlObj = new URL(req.url, 'http://127.0.0.1');
      const auth = req.headers.authorization || '';
      const params = Object.fromEntries(new URLSearchParams(raw).entries());
      stripeRequests.push({ method: req.method, path: urlObj.pathname, auth, params });

      if (auth !== 'Bearer sk_test_bytecrushed_123') {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: { message: 'Invalid API Key' } }));
      }

      if (req.method === 'GET' && urlObj.pathname === '/v1/account') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(
          JSON.stringify({
            id: 'acct_bytecrushed_01',
            livemode: false,
            default_currency: 'gbp',
            business_profile: { name: 'ByteCrushed Payments' }
          })
        );
      }

      if (req.method === 'POST' && urlObj.pathname === '/v1/checkout/sessions') {
        const sid = 'cs_test_' + (sessionsById.size + 1);
        const sessionObj = {
          id: sid,
          url: `https://checkout.stripe.com/c/pay/${sid}`,
          payment_status: 'paid',
          status: 'complete',
          payment_intent: 'pi_test_999',
          metadata: {
            project_slug: params['metadata[project_slug]'] || '',
            site_name: params['metadata[site_name]'] || '',
            order_id: params['metadata[order_id]'] || ''
          }
        };
        sessionsById.set(sid, sessionObj);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(sessionObj));
      }

      if (req.method === 'GET' && urlObj.pathname.startsWith('/v1/checkout/sessions/')) {
        const sid = decodeURIComponent(urlObj.pathname.split('/').pop());
        const sessionObj = sessionsById.get(sid);
        if (!sessionObj) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ error: { message: 'No such checkout session' } }));
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(sessionObj));
      }

      if (req.method === 'POST' && urlObj.pathname === '/v1/refunds') {
        const refund = { id: 're_test_555', payment_intent: params.payment_intent, status: 'succeeded' };
        refundsCreated.push(refund);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(refund));
      }

      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { message: 'Not found' } }));
    });
  });

  await new Promise((resolve) => mockStripeServer.listen(0, '127.0.0.1', resolve));
  const stripeBase = `http://127.0.0.1:${mockStripeServer.address().port}/v1`;
  const webhookSecret = 'whsec_test_secret_abc';

  try {
    updateProviderConfig({
      stripe: {
        secretKey: 'sk_test_bytecrushed_123',
        webhookSecret,
        currency: 'gbp',
        apiUrl: stripeBase
      }
    });

    const stripeEnv = getGlobalStripeEnv();
    assert.equal(stripeEnv.STRIPE_SECRET_KEY, 'sk_test_bytecrushed_123');
    assert.equal(stripeEnv.STRIPE_CURRENCY, 'gbp');
    assert.equal(stripeEnv.STRIPE_API_URL, stripeBase);

    const verified = await verifyStripeCredentials();
    assert.equal(verified.verified, true);
    assert.equal(verified.accountName, 'ByteCrushed Payments');
    assert.equal(verified.mode, 'test');

    createProject({
      name: 'Stripe Bakery Shop',
      slug: shopSlug,
      modules: ['base', 'store', 'contact'],
      ownerPassword: 'shop-owner-pass'
    });
    generateWebsite(shopSlug);

    const storeDataBefore = JSON.parse(fs.readFileSync(path.join(shopDir, 'data', 'store.json'), 'utf8'));
    const firstProd = storeDataBefore.products[0];
    const initialStock = firstProd.stock;

    const preview = await startPreview(shopSlug);

    // Public shop shows GBP (£) currency and Stripe checkout CTA without leaking secret key
    const shopHtml = await (await fetch(`${preview.url}/shop`)).text();
    assert.ok(shopHtml.includes('£'), 'Store should render global GBP currency symbol');
    assert.ok(shopHtml.includes('Checkout &amp; Pay Securely'));
    assert.ok(!shopHtml.includes('sk_test_bytecrushed_123'), 'Secret key must never leak to HTML');

    // 1. Checkout creates real Stripe Checkout Session tagged with project metadata
    const checkoutRes = await fetch(`${preview.url}/api/public/store/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Alice Buyer',
        customerEmail: 'alice@example.com',
        items: [{ id: firstProd.id, qty: 2 }]
      })
    });
    assert.equal(checkoutRes.status, 201);
    const checkoutOut = await checkoutRes.json();
    assert.equal(checkoutOut.mode, 'stripe');
    assert.equal(checkoutOut.sessionId, 'cs_test_1');
    assert.ok(checkoutOut.checkoutUrl.includes('checkout.stripe.com'));
    assert.equal(checkoutOut.order.status, 'awaiting_payment');

    const createSessionCall = stripeRequests.find((r) => r.path === '/v1/checkout/sessions' && r.method === 'POST');
    assert.equal(createSessionCall.params['metadata[project_slug]'], shopSlug);
    assert.equal(createSessionCall.params['metadata[order_id]'], checkoutOut.order.id);
    assert.equal(createSessionCall.params['line_items[0][price_data][currency]'], 'gbp');
    assert.equal(createSessionCall.params['line_items[0][quantity]'], '2');

    // Stock is NOT deducted before payment completes
    const { DatabaseSync } = await import('node:sqlite');
    const readProductStock = (prodId) => {
      const db = new DatabaseSync(path.join(shopDir, 'data', 'site.db'));
      try {
        return db.prepare('SELECT stock FROM store_products WHERE id = ?').get(prodId)?.stock;
      } finally {
        db.close();
      }
    };
    assert.equal(readProductStock(firstProd.id), initialStock);

    // 2. Return verification confirms payment and deducts stock exactly once
    const statusRes1 = await fetch(`${preview.url}/api/public/store/checkout-status?session_id=cs_test_1`);
    assert.equal(statusRes1.status, 200);
    const statusOut1 = await statusRes1.json();
    assert.equal(statusOut1.paid, true);
    assert.equal(statusOut1.order.status, 'paid');
    assert.equal(statusOut1.order.stripePaymentIntentId, 'pi_test_999');

    // Calling status again must be idempotent (no double stock deduction)
    await fetch(`${preview.url}/api/public/store/checkout-status?session_id=cs_test_1`);
    assert.equal(readProductStock(firstProd.id), initialStock - 2);

    // 3. Invalid webhook signature is rejected
    const badWh = await fetch(`${preview.url}/api/public/store/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Stripe-Signature': 't=123,v1=deadbeef' },
      body: JSON.stringify({ type: 'charge.refunded' })
    });
    assert.equal(badWh.status, 400);

    // 4. Owner Portal can issue a real Stripe refund without configuring any keys
    const ownerLogin = await fetch(`${preview.url}/api/owner/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ password: 'shop-owner-pass' })
    });
    assert.equal(ownerLogin.status, 200);
    const ownerCookie = ownerLogin.headers.get('set-cookie').split(';')[0];

    const refundRes = await fetch(`${preview.url}/api/owner/store/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ orderId: checkoutOut.order.id })
    });
    assert.equal(refundRes.status, 200);
    const refundOut = await refundRes.json();
    assert.equal(refundOut.data.status, 'refunded');
    assert.equal(refundsCreated.length, 1);
    assert.equal(refundsCreated[0].payment_intent, 'pi_test_999');

    // 5. Valid signed Stripe webhook succeeds
    const ts = Math.floor(Date.now() / 1000);
    const whPayload = JSON.stringify({
      type: 'charge.refunded',
      data: { object: { payment_intent: 'pi_test_999', id: 'ch_1' } }
    });
    const sig = crypto
      .createHmac('sha256', webhookSecret)
      .update(`${ts}.${whPayload}`, 'utf8')
      .digest('hex');
    const goodWh = await fetch(`${preview.url}/api/public/store/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Stripe-Signature': `t=${ts},v1=${sig}` },
      body: whPayload
    });
    assert.equal(goodWh.status, 200);
    assert.equal((await goodWh.json()).received, true);

    stopPreview(shopSlug);
  } finally {
    stopPreview(shopSlug);
    mockStripeServer.close();
    if (prevHostingRaw !== null) fs.writeFileSync(hostingFile, prevHostingRaw, 'utf8');
    else if (fs.existsSync(hostingFile)) fs.rmSync(hostingFile, { force: true });
    if (fs.existsSync(shopDir)) deleteProject(shopSlug);
  }
});

test('Unified preview & staging host automatically serves websites at /<slug>/ with isolated cookies and prefix rewriting', async () => {
  const express = (await import('express')).default;
  const { createSiteHostProxy } = await import('../app/middleware/siteHostProxy.js');

  const slug = 'test-unified-client-site';
  const dir = getProjectDir(slug);
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });

  const testApp = express();
  testApp.use(createSiteHostProxy());
  testApp.get('/', (_req, res) => res.status(200).send('STUDIO_ROOT'));

  const server = await new Promise((resolve) => {
    const s = testApp.listen(0, '127.0.0.1', () => resolve(s));
  });
  const studioBase = `http://127.0.0.1:${server.address().port}`;

  try {
    createProject({
      name: 'Client Staging Site',
      slug,
      modules: ['base', 'store', 'contact'],
      ownerPassword: 'staging-owner-pass'
    });
    generateWebsite(slug);

    // Studio root still serves normally
    const rootText = await (await fetch(`${studioBase}/`)).text();
    assert.equal(rootText, 'STUDIO_ROOT');

    // Bare /<slug> redirects to /<slug>/
    const bareRes = await fetch(`${studioBase}/${slug}`, { redirect: 'manual' });
    assert.equal(bareRes.status, 302);
    assert.equal(bareRes.headers.get('location'), `/${slug}/`);

    // First visit to /<slug>/ auto-starts the site without manual startPreview()
    const homeRes = await fetch(`${studioBase}/${slug}/`);
    assert.equal(homeRes.status, 200);
    const homeHtml = await homeRes.text();
    assert.ok(homeHtml.includes('Client Staging Site'));
    assert.ok(homeHtml.includes(`href="/${slug}/theme.css"`), 'Stylesheet link must be prefixed with /<slug>');
    assert.ok(homeHtml.includes(`href="/${slug}/shop"`), 'Nav link must be prefixed with /<slug>');
    assert.ok(homeHtml.includes('data-bc-prefix-shim'), 'Client fetch/click prefix shim must be injected');

    // Static assets under /<slug>/ serve cleanly
    const cssRes = await fetch(`${studioBase}/${slug}/theme.css`);
    assert.equal(cssRes.status, 200);
    assert.ok((cssRes.headers.get('content-type') || '').includes('text/css'));

    // Owner portal login under /<slug>/manage/login rewrites form action, redirect Location, and Path-scoped cookie
    const loginPage = await (await fetch(`${studioBase}/${slug}/manage/login`)).text();
    assert.ok(loginPage.includes(`action="/${slug}/api/owner/login"`));

    const loginRes = await fetch(`${studioBase}/${slug}/api/owner/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'password=staging-owner-pass',
      redirect: 'manual'
    });
    assert.equal(loginRes.status, 302);
    assert.equal(loginRes.headers.get('location'), `/${slug}/manage`);
    const setCookie = loginRes.headers.get('set-cookie') || '';
    assert.ok(setCookie.includes(`Path=/${slug}`), `Cookie must be scoped to Path=/${slug}, got: ${setCookie}`);

    const cookiePair = setCookie.split(';')[0];
    const manageRes = await fetch(`${studioBase}/${slug}/manage`, {
      headers: { Cookie: cookiePair }
    });
    assert.equal(manageRes.status, 200);
    const manageHtml = await manageRes.text();
    assert.ok(manageHtml.includes('id="owner-root"'), 'Owner Portal must serve the React SPA shell');
    assert.ok(manageHtml.includes(`/${slug}/manage/assets/owner-`), 'Owner app assets must be prefixed for the unified host');
  } finally {
    stopPreview(slug);
    server.close();
    if (fs.existsSync(dir)) deleteProject(slug);
  }
});

test('Single-source-of-truth moduleOrder auto-generates header/footer and moves Base settings to Owner Website Settings', async () => {
  const slug = 'test-sot-nav';
  const dir = getProjectDir(slug);
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });

  try {
    const created = createProject({
      name: 'Source Of Truth Co',
      slug,
      modules: ['base', 'contact', 'store', 'hero', 'features'],
      moduleOrder: ['contact', 'store', 'hero', 'features'],
      ownerPassword: 'sot-password-123'
    });
    assert.deepEqual(created.moduleOrder, ['contact', 'store', 'hero', 'features']);
    generateWebsite(slug);

    const preview = await startPreview(slug);

    // Header & Footer follow Home -> Contact -> Shop
    const html1 = await (await fetch(`${preview.url}/`)).text();
    const header1 = html1.match(/<header[\s\S]*?<\/header>/)?.[0] || '';
    const footer1 = html1.match(/<footer[\s\S]*?<\/footer>/)?.[0] || '';
    assert.ok(header1.indexOf('href="/"') < header1.indexOf('href="/contact"'));
    assert.ok(header1.indexOf('href="/contact"') < header1.indexOf('href="/shop"'));
    assert.ok(footer1.indexOf('href="/"') < footer1.indexOf('href="/contact"'));
    assert.ok(footer1.indexOf('href="/contact"') < footer1.indexOf('href="/shop"'));

    // Reorder moduleOrder -> Shop before Contact
    const updated = updateProject(slug, { moduleOrder: ['store', 'hero', 'contact', 'features'] });
    assert.deepEqual(updated.moduleOrder, ['store', 'hero', 'contact', 'features']);

    const html2 = await (await fetch(`${preview.url}/`)).text();
    const header2 = html2.match(/<header[\s\S]*?<\/header>/)?.[0] || '';
    const footer2 = html2.match(/<footer[\s\S]*?<\/footer>/)?.[0] || '';
    assert.ok(header2.indexOf('href="/"') < header2.indexOf('href="/shop"'));
    assert.ok(header2.indexOf('href="/shop"') < header2.indexOf('href="/contact"'));
    assert.ok(footer2.indexOf('href="/"') < footer2.indexOf('href="/shop"'));
    assert.ok(footer2.indexOf('href="/shop"') < footer2.indexOf('href="/contact"'));

    // Owner Portal: Base is moved into Website Settings and hidden from Installed Modules
    const loginRes = await fetch(`${preview.url}/api/owner/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ password: 'sot-password-123' })
    });
    assert.equal(loginRes.status, 200);
    const cookie = loginRes.headers.get('set-cookie').split(';')[0];

    const overviewHtml = await (await fetch(`${preview.url}/manage`, { headers: { Cookie: cookie } })).text();
    assert.ok(overviewHtml.includes('id="owner-root"'), 'Owner Portal must serve the React SPA shell');

    const bootstrapRes = await fetch(`${preview.url}/api/owner/bootstrap`, { headers: { Cookie: cookie } });
    assert.equal(bootstrapRes.status, 200);
    const bootstrap = await bootstrapRes.json();
    assert.ok(!bootstrap.modules.some((mod) => mod.id === 'base'), 'Base should not appear as a module workspace');
    assert.ok(bootstrap.modules.some((mod) => mod.id === 'contact'));
    assert.ok(bootstrap.modules.some((mod) => mod.id === 'store'));
    assert.ok(bootstrap.nav[0].label === 'Home');

    // Every legacy /manage route is now handled by the React SPA shell.
    for (const route of ['/manage/base', '/manage/settings', '/manage/edit']) {
      const res = await fetch(`${preview.url}${route}`, { headers: { Cookie: cookie }, redirect: 'manual' });
      assert.equal(res.status, 200);
      assert.ok((await res.text()).includes('id="owner-root"'));
    }

    // Saving /api/owner/settings updates both project.json and data/base.json
    const saveRes = await fetch(`${preview.url}/api/owner/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        siteTitle: 'Updated SOT Brand',
        tagline: 'Fresh Tagline',
        themeMode: 'light',
        businessDetails: {
          businessName: 'Updated SOT Brand',
          tagline: 'Fresh Tagline',
          contactEmail: 'hi@sot.test',
          copyrightText: '© SOT'
        }
      })
    });
    assert.equal(saveRes.status, 200);

    const html3 = await (await fetch(`${preview.url}/`)).text();
    assert.ok(html3.includes('Updated SOT Brand'));
    const savedBase = JSON.parse(fs.readFileSync(path.join(dir, 'data', 'base.json'), 'utf8'));
    assert.equal(savedBase.footer.contactEmail, 'hi@sot.test');
    assert.equal(savedBase.footer.copyrightText, '© SOT');

    stopPreview(slug);
  } finally {
    stopPreview(slug);
    if (fs.existsSync(dir)) deleteProject(slug);
  }
});

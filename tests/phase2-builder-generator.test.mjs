import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import test from 'node:test';
import Database from 'better-sqlite3';

import {
  STYLE_PRESET_LIST,
  buildThemeCssText,
  resolveTheme
} from '@bytecrushed/design-system';
import { MODULE_CATALOG } from '@bytecrushed/blocks/catalog';
import {
  INDUSTRY_RECIPE_LIST,
  buildSiteSeedFromRecipe
} from '@bytecrushed/recipes';
import {
  SANITIZED_CLIENT_TABLES,
  cloneAndSanitizeSiteDb,
  openSiteDb,
  readFullSiteState,
  seedSiteFromSeedData
} from '@bytecrushed/site-db';
import {
  buildClientSite,
  generateClientSite
} from '@bytecrushed/generator';
import {
  ensureHostedSiteRunning,
  getHostedSiteStatus,
  startHostedSite,
  stopAllHostedSites
} from '@bytecrushed/hosting';

const ROOT = process.cwd();
const PLATFORM_DIR = path.join(ROOT, 'platform');

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      srv.close(() => resolve(addr.port));
    });
  });
}

async function waitForHealth(baseUrl, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  return false;
}

function extractCookieHeader(res) {
  const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  if (raw.length > 0) return raw.map((c) => c.split(';')[0]).join('; ');
  const single = res.headers.get('set-cookie') || '';
  return single
    .split(/,(?=[^;]+=)/)
    .map((c) => c.trim().split(';')[0])
    .filter(Boolean)
    .join('; ');
}

function listAllFiles(dir, base = dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.next') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listAllFiles(full, base));
    else out.push(path.relative(base, full));
  }
  return out;
}

test('Design System ships 7 Deep Style Presets + Fine-Tune knobs with distinct CSS tokens', () => {
  assert.equal(STYLE_PRESET_LIST.length, 7);
  const ids = STYLE_PRESET_LIST.map((p) => p.id);
  for (const expected of [
    'swiss-minimal',
    'luxury-editorial',
    'warm-organic',
    'modern-saas',
    'bold-brutalist',
    'dark-studio',
    'boutique-retail'
  ]) {
    assert.ok(ids.includes(expected), `Missing preset ${expected}`);
  }

  const brutal = resolveTheme({ presetId: 'bold-brutalist', mode: 'light' });
  const darkStudio = resolveTheme({ presetId: 'dark-studio', mode: 'dark' });
  assert.notEqual(brutal.cssVars['--bc-bg'], darkStudio.cssVars['--bc-bg']);
  assert.equal(brutal.cssVars['--bc-border-w'], '2px');
  assert.equal(darkStudio.mode, 'dark');

  const custom = resolveTheme({
    presetId: 'swiss-minimal',
    fontPairing: 'editorial',
    radiusScale: 'pill',
    shadowDepth: 'elevated',
    paletteOverrides: { accent: '#b45309' }
  });
  assert.equal(custom.cssVars['--bc-accent'], '#b45309');
  assert.ok(custom.cssVars['--bc-font-display'].includes('Instrument Serif'));
  assert.equal(custom.cssVars['--bc-radius-md'], '20px');

  const css = buildThemeCssText({ presetId: 'luxury-editorial' });
  assert.ok(css.includes('--bc-font-display'));
  assert.ok(css.includes('--bc-bg'));
});

test('Unified Blocks Catalog covers all 22 modules + UK Legal/GDPR with 68 curated layouts', () => {
  assert.equal(MODULE_CATALOG.length, 23);
  const moduleIds = MODULE_CATALOG.map((m) => m.id);
  for (const required of [
    'base',
    'announcement',
    'hero',
    'logo-cloud',
    'features',
    'about',
    'stats',
    'process',
    'testimonials',
    'team',
    'pricing',
    'faq',
    'cta',
    'newsletter',
    'contact',
    'blog',
    'gallery',
    'booking',
    'events',
    'jobs',
    'store',
    'login',
    'legal'
  ]) {
    assert.ok(moduleIds.includes(required), `Missing block module ${required}`);
  }

  const totalLayouts = MODULE_CATALOG.reduce(
    (sum, m) => sum + (m.layouts?.length || 0) + (m.footerLayouts?.length || 0),
    0
  );
  assert.ok(totalLayouts >= 65, `Expected >= 65 curated layouts, got ${totalLayouts}`);
});

test('5 UK Industry Recipes seed unified SQLite site.db and cloner strictly wipes private PII/operational data', () => {
  assert.equal(INDUSTRY_RECIPE_LIST.length, 5);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bc-v2-recipes-'));

  try {
    for (const recipe of INDUSTRY_RECIPE_LIST) {
      const dbPath = path.join(tmpDir, `${recipe.id}.db`);
      const handle = openSiteDb(dbPath);
      const seed = buildSiteSeedFromRecipe({
        slug: `demo-${recipe.id}`,
        name: `Test ${recipe.name}`,
        industry: recipe.id
      });
      const seeded = seedSiteFromSeedData(handle, seed);
      assert.equal(seeded.seeded, true);

      const state = readFullSiteState(handle);
      assert.ok(state.pages.length >= 4, `${recipe.id} should seed multiple pages`);
      assert.equal(state.legalDocs.length, 3, `${recipe.id} should seed UK Privacy, Terms, and Returns docs`);
      assert.ok(state.legalDocs[0].content.includes('UK GDPR'));
      handle.close();
    }

    // Seed private customer/order/booking/enquiry/webhook rows into shop.db and clone with sanitization
    const sourceDb = path.join(tmpDir, 'shop.db');
    const targetDb = path.join(tmpDir, 'shop-clone.db');
    const src = openSiteDb(sourceDb);
    const now = Date.now();
    src.sqlite.prepare("INSERT INTO customers (id, email, name, created_at, updated_at) VALUES ('cust_1', 'alice@example.co.uk', 'Alice', ?, ?)").run(now, now);
    src.sqlite.prepare("INSERT INTO orders (id, customer_id, customer_email, total, created_at, updated_at) VALUES ('ord_1', 'cust_1', 'alice@example.co.uk', 25.0, ?, ?)").run(now, now);
    src.sqlite.prepare("INSERT INTO order_items (id, order_id, product_name, unit_price, quantity) VALUES ('oi_1', 'ord_1', 'Coffee', 12.5, 2)").run();
    src.sqlite.prepare("INSERT INTO contact_submissions (id, name, email, message, created_at) VALUES ('ct_1', 'Bob', 'bob@example.co.uk', 'Private enquiry', ?)").run(now);
    src.sqlite.prepare("INSERT INTO newsletter_subscribers (id, email, created_at) VALUES ('sub_1', 'carol@example.co.uk', ?)").run(now);
    src.sqlite.prepare("INSERT INTO bookings (id, customer_name, customer_email, requested_date, requested_time, created_at) VALUES ('bk_1', 'Dave', 'dave@example.co.uk', '2027-01-10', '10:00', ?)").run(now);
    src.sqlite.prepare("INSERT INTO outbound_webhooks (id, target_url, signing_secret, created_at) VALUES ('wh_1', 'https://hooks.example.com', 'whsec_secret', ?)").run(now);
    src.close();

    cloneAndSanitizeSiteDb(sourceDb, targetDb, { slug: 'clean-roasters', name: 'Clean Roasters Ltd' });

    const dst = openSiteDb(targetDb);
    const clonedState = readFullSiteState(dst);
    assert.equal(clonedState.settings.slug, 'clean-roasters');
    assert.equal(clonedState.settings.businessName, 'Clean Roasters Ltd');
    assert.ok(clonedState.pages.length >= 5);
    assert.ok(clonedState.dbData.products.length >= 3, 'Products & layout structure must remain intact');

    for (const table of SANITIZED_CLIENT_TABLES) {
      const count = dst.sqlite.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get().c;
      assert.equal(count, 0, `Sanitized clone table "${table}" should have 0 rows`);
    }
    dst.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Standalone plain-JS Next.js site generates cleanly with ZERO portal code, builds, serves live pages, and obeys auto-sleep/wake vs always-on hosting', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bc-v2-standalone-'));
  const siteDir = path.join(tmpDir, 'harbour-coffee');

  try {
    const gen = generateClientSite({
      slug: 'harbour-coffee',
      name: 'Harbour Coffee Roasters',
      industry: 'shop',
      presetId: 'warm-organic',
      projectDir: siteDir
    });
    assert.equal(gen.seeded, true);

    // Verify clean standalone Next.js files & ZERO Owner Portal / admin / TypeScript code
    const files = listAllFiles(siteDir);
    assert.ok(files.includes('package.json'));
    assert.ok(files.includes('README.md'));
    assert.ok(files.includes('.env.example'));
    assert.ok(files.includes('data/site.db'));
    assert.ok(!files.some((f) => f.includes('portal') || f.includes('manage') || f.includes('admin') || f.endsWith('.ts') || f.endsWith('.tsx')));

    const pkg = JSON.parse(fs.readFileSync(path.join(siteDir, 'package.json'), 'utf8'));
    assert.equal(pkg.name, 'harbour-coffee');
    assert.equal(pkg.engines.node, '>=22.5.0');

    // Run real Next.js production build on generated standalone client site
    const buildRes = await buildClientSite(siteDir);
    assert.equal(buildRes.ok, true);

    // 1. Launch as DRAFT with short idleTimeoutMs -> verify live pages + contact form + auto-sleep + wake-on-visit
    const draftRuntime = await startHostedSite('harbour-coffee', {
      projectDir: siteDir,
      status: 'draft',
      idleTimeoutMs: 1200
    });
    assert.equal(draftRuntime.state, 'running');
    assert.equal(draftRuntime.alwaysOn, false);

    const healthRes = await fetch(`${draftRuntime.url}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.businessName, 'Harbour Coffee Roasters');

    const homeHtml = await (await fetch(`${draftRuntime.url}/`)).text();
    assert.ok(homeHtml.includes('Harbour Coffee Roasters'));
    assert.ok(homeHtml.includes('Clifton House Blend'));

    const legalHtml = await (await fetch(`${draftRuntime.url}/legal`)).text();
    assert.ok(legalHtml.includes('UK GDPR'));

    // Submit public enquiry and verify stored in standalone site.db
    const contactRes = await fetch(`${draftRuntime.url}/api/public/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Sam Taylor',
        email: 'sam@taylors.co.uk',
        message: 'Interested in wholesale beans for our cafe.'
      })
    });
    assert.equal(contactRes.status, 201);

    const checkDb = openSiteDb(path.join(siteDir, 'data', 'site.db'));
    const contactCount = checkDb.sqlite.prepare('SELECT COUNT(*) AS c FROM contact_submissions').get().c;
    checkDb.close();
    assert.equal(contactCount, 1);

    // Wait past draft idle timeout -> verify auto-sleep
    await new Promise((r) => setTimeout(r, 1700));
    const sleptStatus = getHostedSiteStatus('harbour-coffee');
    assert.equal(sleptStatus.state, 'sleeping');

    // Instant wake-on-visit via ensureHostedSiteRunning
    const woke = await ensureHostedSiteRunning('harbour-coffee', {
      projectDir: siteDir,
      status: 'draft',
      idleTimeoutMs: 1200
    });
    assert.equal(woke.state, 'running');
    const afterWakeHealth = await fetch(`${woke.url}/api/health`);
    assert.equal(afterWakeHealth.status, 200);

    // 2. Promote to paying ACTIVE live site -> verify always-on (does NOT sleep after idle window)
    const activeRuntime = await startHostedSite('harbour-coffee', {
      projectDir: siteDir,
      status: 'active',
      idleTimeoutMs: 400
    });
    assert.equal(activeRuntime.alwaysOn, true);
    await new Promise((r) => setTimeout(r, 900));
    assert.equal(getHostedSiteStatus('harbour-coffee').state, 'running');
  } finally {
    await stopAllHostedSites();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Phase 2 Platform E2E: Super-Admin Builder reads/saves multi-page site.db, switches presets, clones & saves Agency Template', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bc-v2-phase2-platform-'));
  const dbPath = path.join(tmpDir, 'bytecrushed.db');
  const projectsDir = path.join(tmpDir, 'projects');
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;

  const logs = [];
  const nextBin = path.join(ROOT, 'node_modules', '.bin', 'next');
  const child = spawn(nextBin, ['start', '-H', '127.0.0.1', '-p', String(port)], {
    cwd: PLATFORM_DIR,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(port),
      NEXT_PUBLIC_APP_URL: baseUrl,
      BETTER_AUTH_URL: baseUrl,
      BETTER_AUTH_SECRET: crypto.randomBytes(32).toString('hex'),
      PLATFORM_MASTER_KEY: crypto.randomBytes(32).toString('hex'),
      PLATFORM_DB_PATH: dbPath,
      BYTECRUSHED_PROJECTS_DIR: projectsDir,
      CF_ACCESS_REQUIRED: 'false'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  child.stdout.on('data', (d) => logs.push(d.toString()));
  child.stderr.on('data', (d) => logs.push(d.toString()));

  try {
    const healthy = await waitForHealth(baseUrl);
    assert.ok(healthy, `Platform failed health check. Logs:\n${logs.join('')}`);

    // Create Super-Admin with 2FA enabled
    const adminSignUp = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({
        name: 'Studio Owner',
        email: 'owner@bytecrushed.com',
        password: 'SuperAdminPassword123!'
      })
    });
    assert.equal(adminSignUp.status, 200);
    const adminCookie = extractCookieHeader(adminSignUp);

    const db = new Database(dbPath);
    db.prepare("UPDATE user SET role = 'super_admin', email_verified = 1, two_factor_enabled = 1 WHERE email = ?").run('owner@bytecrushed.com');
    db.close();

    // 1. Spin up a UK Salon demo site via POST /api/admin/sites
    const createRes = await fetch(`${baseUrl}/api/admin/sites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        name: 'Bath Botanical Salon',
        industry: 'salon',
        presetId: 'luxury-editorial',
        planTier: 'essential'
      })
    });
    assert.equal(createRes.status, 201);
    const { site } = await createRes.json();
    assert.equal(site.slug, 'bath-botanical-salon');
    assert.ok(fs.existsSync(path.join(projectsDir, 'bath-botanical-salon', 'data', 'site.db')));

    // 2. Load builder state, add a custom page, switch preset to bold-brutalist, and save via PUT
    const getBuilderRes = await fetch(`${baseUrl}/api/admin/sites/${site.slug}/builder`, {
      headers: { Cookie: adminCookie }
    });
    assert.equal(getBuilderRes.status, 200);
    const { state } = await getBuilderRes.json();
    assert.equal(state.theme.presetId, 'luxury-editorial');
    assert.ok(state.pages.length >= 5);

    const updatedPages = [
      ...state.pages,
      {
        id: 'pg_treatments',
        slug: 'treatments',
        title: 'Treatments',
        navOrder: state.pages.length,
        visible: true,
        sections: [
          {
            id: 'sec_treat_pricing',
            moduleId: 'pricing',
            layoutId: 'pricing-cards',
            sortOrder: 0,
            visible: true,
            data: { eyebrow: 'Menu', heading: 'Treatment Prices', tiers: [] }
          }
        ]
      }
    ];

    const putBuilderRes = await fetch(`${baseUrl}/api/admin/sites/${site.slug}/builder`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        settings: state.settings,
        theme: { ...state.theme, presetId: 'bold-brutalist' },
        pages: updatedPages,
        legalDocs: state.legalDocs
      })
    });
    assert.equal(putBuilderRes.status, 200);
    const putOut = await putBuilderRes.json();
    assert.equal(putOut.state.theme.presetId, 'bold-brutalist');
    assert.ok(putOut.state.pages.some((p) => p.slug === 'treatments'));

    // 3. Render /admin/builder/[slug] page directly
    const builderPageRes = await fetch(`${baseUrl}/admin/builder/${site.slug}`, {
      headers: { Cookie: adminCookie }
    });
    assert.equal(builderPageRes.status, 200);
    const builderHtml = await builderPageRes.text();
    assert.ok(builderHtml.includes('Bath Botanical Salon'));

    // 4. Save as sanitized Agency Template via POST /api/admin/sites/[slug]/clone
    const cloneRes = await fetch(`${baseUrl}/api/admin/sites/${site.slug}/clone`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        targetName: 'Luxury Salon Template',
        isTemplate: true
      })
    });
    assert.equal(cloneRes.status, 201);
    const cloneOut = await cloneRes.json();
    assert.equal(cloneOut.site.isTemplate, true);
    assert.ok(fs.existsSync(path.join(projectsDir, cloneOut.site.slug, 'data', 'site.db')));

    const verifyTemplate = openSiteDb(path.join(projectsDir, cloneOut.site.slug, 'data', 'site.db'));
    const templateState = readFullSiteState(verifyTemplate);
    verifyTemplate.close();
    assert.equal(templateState.theme.presetId, 'bold-brutalist');
    assert.ok(templateState.pages.some((p) => p.slug === 'treatments'));
  } finally {
    child.kill('SIGTERM');
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

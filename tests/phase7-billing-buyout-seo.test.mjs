import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import test from 'node:test';
import Database from 'better-sqlite3';
import { uploadObjectToR2 } from '@bytecrushed/cloudflare';
import { buildClientSite } from '@bytecrushed/generator';
import { startHostedSite, stopAllHostedSites } from '@bytecrushed/hosting';
import { openSiteDb } from '@bytecrushed/site-db';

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

function signStripeWebhook(rawBody, secret) {
  const ts = Math.floor(Date.now() / 1000);
  const sig = crypto.createHmac('sha256', secret).update(`${ts}.${rawBody}`).digest('hex');
  return `t=${ts},v1=${sig}`;
}

test('Phase 7 E2E: 14-day unpaid grace lifecycle + suspended page, One-Click Zip Buyout with R2 image localisation + portal revocation, and standalone Buyout ZIP boot-from-scratch with SEO sitemap/robots/JSON-LD', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bc-v2-phase7-'));
  const dbPath = path.join(tmpDir, 'bytecrushed.db');
  const projectsDir = path.join(tmpDir, 'projects');
  const r2MirrorDir = path.join(tmpDir, 'r2-mirror');
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const billingWhSecret = 'whsec_platform_billing_phase7';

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
      R2_LOCAL_MIRROR_DIR: r2MirrorDir,
      STRIPE_PLATFORM_WEBHOOK_SECRET: billingWhSecret,
      CF_ACCESS_REQUIRED: 'false'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.stdout.on('data', (d) => logs.push(d.toString()));
  child.stderr.on('data', (d) => logs.push(d.toString()));

  try {
    const healthy = await waitForHealth(baseUrl);
    assert.ok(healthy, `Platform failed health check. Logs:\n${logs.join('')}`);

    // 1. Setup Super-Admin, create UK Shop site, and claim as Owner
    const adminSignUp = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ name: 'Agency Admin', email: 'admin@bytecrushed.com', password: 'AdminPassword123!' })
    });
    const adminCookie = extractCookieHeader(adminSignUp);
    const platformDb = new Database(dbPath);
    platformDb.prepare("UPDATE user SET role = 'super_admin', email_verified = 1, two_factor_enabled = 1 WHERE email = ?").run('admin@bytecrushed.com');

    const createSite = await fetch(`${baseUrl}/api/admin/sites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ name: 'Oak & Stone Goods', slug: 'oak-and-stone', industry: 'shop', planTier: 'commerce' })
    });
    assert.equal(createSite.status, 201);
    const { site } = await createSite.json();

    const claimRes = await fetch(`${baseUrl}/api/admin/claims`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ siteId: site.id, invitedEmail: 'owner@oakandstone.co.uk', role: 'owner', planTier: 'commerce' })
    });
    const claimToken = (await claimRes.json()).claimUrl.split('/claim/')[1];

    const ownerSignUp = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ name: 'Hannah Oak', email: 'owner@oakandstone.co.uk', password: 'OwnerPassword123!' })
    });
    const ownerCookie = extractCookieHeader(ownerSignUp);
    assert.equal(
      (await fetch(`${baseUrl}/api/claim/${encodeURIComponent(claimToken)}`, { method: 'POST', headers: { Cookie: ownerCookie } })).status,
      200
    );

    // 2. Activate subscription -> simulate invoice.payment_failed -> 14-day grace expiry -> suspended!
    const actRes = await fetch(`${baseUrl}/api/portal/sites/oak-and-stone/billing`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ action: 'activate-subscription', planTier: 'commerce' })
    });
    assert.equal(actRes.status, 200);
    const { subscriptionId } = await actRes.json();

    const failPayload = JSON.stringify({
      type: 'invoice.payment_failed',
      data: { object: { subscription: subscriptionId, metadata: { siteId: site.id } } }
    });
    assert.equal(
      (await fetch(`${baseUrl}/api/billing/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'stripe-signature': 't=1,v1=bad' },
        body: failPayload
      })).status,
      400
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/billing/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'stripe-signature': signStripeWebhook(failPayload, billingWhSecret) },
        body: failPayload
      })).status,
      200
    );

    // Simulate 15 days later -> automated grace lifecycle suspends site!
    const eval1 = await fetch(`${baseUrl}/api/admin/billing/lifecycle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ action: 'evaluate', nowMs: Date.now() + 15 * 86400 * 1000 })
    });
    assert.equal(eval1.status, 200);
    const eval1Out = await eval1.json();
    assert.ok(eval1Out.suspendedSlugs.includes('oak-and-stone'));

    // While suspended: /portal edits MUST be locked (403) and /suspended/[slug] serves calm holding page!
    const lockedEdit = await fetch(`${baseUrl}/api/portal/sites/oak-and-stone/content`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ settings: { tagline: 'Blocked while suspended' } })
    });
    assert.equal(lockedEdit.status, 403);

    const suspendedPage = await fetch(`${baseUrl}/suspended/oak-and-stone`);
    assert.equal(suspendedPage.status, 200);
    assert.ok((await suspendedPage.text()).includes('Temporarily Unavailable'));

    // Payment succeeds -> invoice.paid webhook restores site to active!
    const paidPayload = JSON.stringify({
      type: 'invoice.paid',
      data: { object: { subscription: subscriptionId, metadata: { siteId: site.id } } }
    });
    assert.equal(
      (await fetch(`${baseUrl}/api/billing/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'stripe-signature': signStripeWebhook(paidPayload, billingWhSecret) },
        body: paidPayload
      })).status,
      200
    );

    // 3. Seed an R2 public image reference into site.db so Buyout ZIP must download & localise it!
    const fakePng = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]);
    await uploadObjectToR2({
      key: 'sites/oak-and-stone/oak-hero.png',
      body: fakePng,
      contentType: 'image/png',
      isPrivate: false,
      env: { R2_LOCAL_MIRROR_DIR: r2MirrorDir }
    });
    const liveSiteDbPath = path.join(projectsDir, 'oak-and-stone', 'data', 'site.db');
    const h = openSiteDb(liveSiteDbPath);
    h.sqlite.prepare("UPDATE products SET image_url = '/r2/sites/oak-and-stone/oak-hero.png'").run();
    h.close();

    // 4. Owner executes One-Click Full-Code Zip Buyout!
    const buyoutRes = await fetch(`${baseUrl}/api/portal/sites/oak-and-stone/billing`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ action: 'complete-buyout' })
    });
    assert.equal(buyoutRes.status, 200);
    const buyoutOut = await buyoutRes.json();
    assert.equal(buyoutOut.status, 'buyout_grace');
    assert.equal(buyoutOut.portalRevoked, true);
    assert.ok(buyoutOut.rewrittenMediaCount >= 1, 'R2 image URL must be localised inside buyout zip');
    assert.ok(buyoutOut.buyoutDownloadUrl);

    // Portal access MUST be revoked immediately (403)!
    const revokedCheck = await fetch(`${baseUrl}/api/portal/sites/oak-and-stone/overview`, {
      headers: { Cookie: ownerCookie }
    });
    assert.equal(revokedCheck.status, 403);

    // 5. Download the Buyout ZIP, extract it with Python zipfile (validates every CRC32!), and boot it from scratch!
    const zipRes = await fetch(buyoutOut.buyoutDownloadUrl);
    assert.equal(zipRes.status, 200);
    assert.equal(zipRes.headers.get('content-type'), 'application/zip');
    const zipBytes = Buffer.from(await zipRes.arrayBuffer());
    assert.equal(zipBytes.subarray(0, 4).toString('hex'), '504b0304', 'Must be a valid PKZIP archive');

    const zipFilePath = path.join(tmpDir, 'oak-and-stone-buyout.zip');
    const extractDir = path.join(tmpDir, 'extracted');
    fs.writeFileSync(zipFilePath, zipBytes);
    execFileSync('python3', [
      '-c',
      `import zipfile, sys; z = zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; z.extractall(sys.argv[2])`,
      zipFilePath,
      extractDir
    ]);

    const extractedSiteDir = path.join(extractDir, 'oak-and-stone');
    assert.ok(fs.existsSync(path.join(extractedSiteDir, 'package.json')));
    assert.ok(fs.existsSync(path.join(extractedSiteDir, 'README.md')));
    assert.ok(fs.existsSync(path.join(extractedSiteDir, '.env.example')));
    assert.ok(fs.readFileSync(path.join(extractedSiteDir, 'README.md'), 'utf8').includes('STRIPE_SECRET_KEY'));

    // Verify R2 image was localised into public/uploads/ and rewritten in extracted data/site.db
    const uploadsFiles = fs.readdirSync(path.join(extractedSiteDir, 'public', 'uploads'));
    assert.ok(uploadsFiles.some((f) => f.endsWith('.png')), 'Localised R2 image must exist in public/uploads/');
    const extractedDb = openSiteDb(path.join(extractedSiteDir, 'data', 'site.db'));
    const prodRow = extractedDb.sqlite.prepare('SELECT image_url FROM products LIMIT 1').get();
    extractedDb.close();
    assert.ok(prodRow.image_url.startsWith('/uploads/local-'), `Expected rewritten local URL, got ${prodRow.image_url}`);

    // Boot extracted Buyout ZIP from scratch -> build + serve + verify SEO sitemap.xml, robots.txt & JSON-LD!
    const buildRes = await buildClientSite(extractedSiteDir);
    assert.equal(buildRes.ok, true);
    const booted = await startHostedSite('oak-buyout-boot', { projectDir: extractedSiteDir, status: 'active' });

    const homeHtml = await (await fetch(`${booted.url}/`)).text();
    assert.ok(homeHtml.includes('Oak &amp; Stone Goods') || homeHtml.includes('Oak & Stone Goods'));
    assert.ok(homeHtml.includes('application/ld+json'), 'Home page must emit Schema.org JSON-LD');
    assert.ok(homeHtml.includes('LocalBusiness'));
    assert.ok(homeHtml.includes('Product'));

    const sitemapRes = await fetch(`${booted.url}/sitemap.xml`);
    assert.equal(sitemapRes.status, 200);
    const sitemapXml = await sitemapRes.text();
    assert.ok(sitemapXml.includes('<urlset'));
    assert.ok(sitemapXml.includes('/shop'));

    const robotsRes = await fetch(`${booted.url}/robots.txt`);
    assert.equal(robotsRes.status, 200);
    const robotsTxt = await robotsRes.text();
    assert.ok(robotsTxt.includes('Sitemap:'));

    // 6. Simulate 15 days after buyout -> grace ends -> site transitions cleanly to 'handed_off'
    const eval2 = await fetch(`${baseUrl}/api/admin/billing/lifecycle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ action: 'evaluate', nowMs: Date.now() + 15 * 86400 * 1000 })
    });
    assert.equal(eval2.status, 200);
    const eval2Out = await eval2.json();
    assert.ok(eval2Out.handedOffSlugs.includes('oak-and-stone'));

    platformDb.close();
  } finally {
    await stopAllHostedSites();
    child.kill('SIGTERM');
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

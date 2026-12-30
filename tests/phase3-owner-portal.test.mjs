import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import test from 'node:test';
import Database from 'better-sqlite3';
import { openSiteDb, readFullSiteState } from '@bytecrushed/site-db';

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

test('Phase 3 E2E: Owner Portal 2.0 PWA, content-only live editing, granular staff permissions, media upload, CSV/JSON export, Web Push, and Admin SQLite Inspector + Backup/Restore', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bc-v2-phase3-'));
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

    // 1. Verify PWA manifest & service worker
    const manifestRes = await fetch(`${baseUrl}/manifest.webmanifest`);
    assert.equal(manifestRes.status, 200);
    const manifest = await manifestRes.json();
    assert.equal(manifest.start_url, '/workspace');
    assert.equal(manifest.display, 'standalone');

    const swRes = await fetch(`${baseUrl}/sw.js`);
    assert.equal(swRes.status, 200);
    const swText = await swRes.text();
    assert.ok(swText.includes("addEventListener('push'"));

    // 2. Setup Super-Admin, create a UK Shop site, and issue Owner Claim Link
    const adminSignUp = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ name: 'Agency Admin', email: 'admin@bytecrushed.com', password: 'AdminPassword123!' })
    });
    assert.equal(adminSignUp.status, 200);
    const adminCookie = extractCookieHeader(adminSignUp);

    const platformDb = new Database(dbPath);
    platformDb.prepare("UPDATE user SET role = 'super_admin', email_verified = 1, two_factor_enabled = 1 WHERE email = ?").run('admin@bytecrushed.com');
    platformDb.close();

    const createSite = await fetch(`${baseUrl}/api/admin/sites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ name: 'Alder Coffee Co', slug: 'alder-coffee', industry: 'shop', planTier: 'commerce' })
    });
    assert.equal(createSite.status, 201);
    const { site } = await createSite.json();

    const ownerClaimRes = await fetch(`${baseUrl}/api/admin/claims`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ siteId: site.id, invitedEmail: 'owner@aldercoffee.co.uk', role: 'owner', planTier: 'commerce' })
    });
    assert.equal(ownerClaimRes.status, 201);
    const ownerClaimToken = (await ownerClaimRes.json()).claimUrl.split('/claim/')[1];

    // 3. Owner signs up and claims site
    const ownerSignUp = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ name: 'Hannah Alder', email: 'owner@aldercoffee.co.uk', password: 'OwnerPassword123!' })
    });
    assert.equal(ownerSignUp.status, 200);
    const ownerCookie = extractCookieHeader(ownerSignUp);

    const claimOk = await fetch(`${baseUrl}/api/claim/${encodeURIComponent(ownerClaimToken)}`, {
      method: 'POST',
      headers: { Cookie: ownerCookie }
    });
    assert.equal(claimOk.status, 200);

    // 4. Owner loads /workspace/alder-coffee & overview API
    const portalHtmlRes = await fetch(`${baseUrl}/workspace/alder-coffee`, { headers: { Cookie: ownerCookie } });
    assert.equal(portalHtmlRes.status, 200);
    assert.ok((await portalHtmlRes.text()).includes('Alder Coffee Co'));

    const overviewRes = await fetch(`${baseUrl}/api/portal/sites/alder-coffee/overview`, { headers: { Cookie: ownerCookie } });
    assert.equal(overviewRes.status, 200);
    const overview = await overviewRes.json();
    assert.equal(overview.access.role, 'owner');
    const heroSec = overview.state.pages[0].sections.find((s) => s.moduleId === 'hero');
    assert.ok(heroSec);
    const originalLayoutId = heroSec.layoutId;
    const originalPreset = overview.state.theme.presetId;

    // 5. Content-only Save & Update Live (verifying copy changes while theme/layout stay locked)
    const contentPut = await fetch(`${baseUrl}/api/portal/sites/alder-coffee/content`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({
        settings: { ...overview.state.settings, tagline: 'Freshly roasted in Bristol every Wednesday.' },
        sectionUpdates: [
          {
            id: heroSec.id,
            data: { ...heroSec.data, heading: 'Autumn Harvest Coffee Now Live' }
          }
        ],
        legalDocs: overview.state.legalDocs
      })
    });
    assert.equal(contentPut.status, 200);

    const siteDbPath = path.join(projectsDir, 'alder-coffee', 'data', 'site.db');
    const checkHandle = openSiteDb(siteDbPath);
    const afterEdit = readFullSiteState(checkHandle);
    checkHandle.close();
    assert.equal(afterEdit.settings.tagline, 'Freshly roasted in Bristol every Wednesday.');
    assert.equal(afterEdit.pages[0].sections.find((s) => s.id === heroSec.id).data.heading, 'Autumn Harvest Coffee Now Live');
    assert.equal(afterEdit.pages[0].sections.find((s) => s.id === heroSec.id).layoutId, originalLayoutId);
    assert.equal(afterEdit.theme.presetId, originalPreset);

    // 6. Media Picker upload & serving
    const fakePng = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);
    const formData = new FormData();
    formData.append('file', new Blob([fakePng], { type: 'image/png' }), 'roast.png');
    formData.append('altText', 'Roastery Hero');
    const mediaUploadRes = await fetch(`${baseUrl}/api/portal/sites/alder-coffee/media`, {
      method: 'POST',
      headers: { Cookie: ownerCookie },
      body: formData
    });
    assert.equal(mediaUploadRes.status, 201);
    const { asset } = await mediaUploadRes.json();
    assert.ok(asset.url.startsWith('/uploads/'));

    const mediaServeRes = await fetch(
      `${baseUrl}/api/portal/sites/alder-coffee/media?file=${encodeURIComponent(asset.filename)}`,
      { headers: { Cookie: ownerCookie } }
    );
    assert.equal(mediaServeRes.status, 200);
    assert.equal(mediaServeRes.headers.get('content-type'), 'image/png');

    // 7. Blog Draft/Scheduled/Published + Store + Safe CSV formula-neutralized export
    const addProd = await fetch(`${baseUrl}/api/portal/sites/alder-coffee/modules/store`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ name: '=SUM(A1:A5) Blend', category: 'Coffee', price: 14.5, stock: 12 })
    });
    assert.equal(addProd.status, 201);
    const createdProdId = (await addProd.json()).id;

    const csvRes = await fetch(`${baseUrl}/api/portal/sites/alder-coffee/export?dataset=products&format=csv`, {
      headers: { Cookie: ownerCookie }
    });
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes("'=SUM(A1:A5) Blend"), 'CSV must neutralize leading = formula injection');

    // 8. Granular Staff Permissions: invite staff with ONLY ["blog", "contact"]
    const inviteRes = await fetch(`${baseUrl}/api/portal/sites/alder-coffee/team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ email: 'barista@aldercoffee.co.uk', permissions: ['blog', 'contact'] })
    });
    assert.equal(inviteRes.status, 201);
    const staffToken = (await inviteRes.json()).inviteUrl.split('/claim/')[1];

    const staffSignUp = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ name: 'Sam Barista', email: 'barista@aldercoffee.co.uk', password: 'StaffPassword123!' })
    });
    assert.equal(staffSignUp.status, 200);
    const staffCookie = extractCookieHeader(staffSignUp);

    const staffClaim = await fetch(`${baseUrl}/api/claim/${encodeURIComponent(staffToken)}`, {
      method: 'POST',
      headers: { Cookie: staffCookie }
    });
    assert.equal(staffClaim.status, 200);

    // Staff CAN write scheduled blog post & read enquiries
    const staffBlogPost = await fetch(`${baseUrl}/api/portal/sites/alder-coffee/modules/blog`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: staffCookie },
      body: JSON.stringify({ title: 'Winter Espresso Dial-In', status: 'scheduled', publishedAt: '2027-01-15', category: 'Guides' })
    });
    assert.equal(staffBlogPost.status, 201);

    const staffContactRead = await fetch(`${baseUrl}/api/portal/sites/alder-coffee/modules/contact`, {
      headers: { Cookie: staffCookie }
    });
    assert.equal(staffContactRead.status, 200);

    // Staff is STRICTLY BLOCKED (403) from Store, Content editing, and Team management
    assert.equal(
      (await fetch(`${baseUrl}/api/portal/sites/alder-coffee/modules/store`, { headers: { Cookie: staffCookie } })).status,
      403
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/portal/sites/alder-coffee/content`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Cookie: staffCookie },
        body: JSON.stringify({ settings: { tagline: 'Unauthorised' } })
      })).status,
      403
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/portal/sites/alder-coffee/team`, { headers: { Cookie: staffCookie } })).status,
      403
    );

    // Owner dynamically grants "store" to Staff -> Staff can now access Store!
    const teamList = await (await fetch(`${baseUrl}/api/portal/sites/alder-coffee/team`, { headers: { Cookie: ownerCookie } })).json();
    const staffMem = teamList.members.find((m) => m.email === 'barista@aldercoffee.co.uk');
    assert.ok(staffMem);
    const grantStore = await fetch(`${baseUrl}/api/portal/sites/alder-coffee/team`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ membershipId: staffMem.id, permissions: ['blog', 'contact', 'store'] })
    });
    assert.equal(grantStore.status, 200);
    assert.equal(
      (await fetch(`${baseUrl}/api/portal/sites/alder-coffee/modules/store`, { headers: { Cookie: staffCookie } })).status,
      200
    );

    // 9. Web Push VAPID key + subscription registration + alert trigger
    const pushGet = await fetch(`${baseUrl}/api/portal/push`, { headers: { Cookie: ownerCookie } });
    assert.equal(pushGet.status, 200);
    const pushInfo = await pushGet.json();
    assert.ok(pushInfo.vapidPublicKey && pushInfo.vapidPublicKey.length > 20);

    const pushSub = await fetch(`${baseUrl}/api/portal/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({
        endpoint: 'https://push.example.test/sub/abc123',
        keys: { p256dh: 'BOr7_mock_p256dh_key_value_123456', auth: 'mock_auth_secret' }
      })
    });
    assert.equal(pushSub.status, 201);

    const notifyRes = await fetch(`${baseUrl}/api/portal/sites/alder-coffee/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ title: 'New Order #104', body: '£28.50 UK order received.' })
    });
    assert.equal(notifyRes.status, 200);

    // 10. Admin SQLite Table Inspector & 1-Click Backup + Restore
    const dbInspect = await fetch(`${baseUrl}/api/admin/sites/alder-coffee/database?table=products`, {
      headers: { Cookie: adminCookie }
    });
    assert.equal(dbInspect.status, 200);
    const inspectData = await dbInspect.json();
    assert.ok(inspectData.tables.length >= 25);
    assert.ok(inspectData.rows.some((r) => r.id === createdProdId));

    // Create manual snapshot
    const backupCreate = await fetch(`${baseUrl}/api/admin/sites/alder-coffee/backups`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ action: 'create' })
    });
    assert.equal(backupCreate.status, 201);
    const { backup } = await backupCreate.json();

    // Verify Portal shows backup status
    const overviewAfterBackup = await (await fetch(`${baseUrl}/api/portal/sites/alder-coffee/overview`, { headers: { Cookie: ownerCookie } })).json();
    assert.equal(overviewAfterBackup.backups.length, 1);

    // Delete the product from live site, then restore snapshot -> product comes back!
    const delProd = await fetch(`${baseUrl}/api/portal/sites/alder-coffee/modules/store?id=${encodeURIComponent(createdProdId)}`, {
      method: 'DELETE',
      headers: { Cookie: ownerCookie }
    });
    assert.equal(delProd.status, 200);

    const restoreRes = await fetch(`${baseUrl}/api/admin/sites/alder-coffee/backups`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ action: 'restore', backupId: backup.id })
    });
    assert.equal(restoreRes.status, 200);
    const restoreJson = await restoreRes.json();
    assert.ok(restoreJson.safetySnapshot.includes('pre_restore'));

    const storeAfterRestore = await (await fetch(`${baseUrl}/api/portal/sites/alder-coffee/modules/store`, { headers: { Cookie: ownerCookie } })).json();
    assert.ok(storeAfterRestore.products.some((p) => p.id === createdProdId), 'Restored backup must bring back deleted product');
  } finally {
    child.kill('SIGTERM');
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

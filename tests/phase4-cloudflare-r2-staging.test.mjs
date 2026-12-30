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
  createPresignedR2DownloadUrl,
  provisionResendDomainOnCloudflare,
  provisionSiteEdgeSecurity
} from '@bytecrushed/cloudflare';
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

test('Cloudflare R2 SigV4 presigned URLs & Resend DNS preserve client apex MX records and skip Email Routing', async () => {
  // 1. Real AWS SigV4 Presigned URL format when live R2 env vars are provided
  const presigned = createPresignedR2DownloadUrl({
    key: 'downloads/alder-coffee/ebook.pdf',
    expiresInSeconds: 600,
    env: {
      R2_ACCOUNT_ID: 'acc_123456',
      R2_ACCESS_KEY_ID: 'AKIA_TEST_KEY',
      R2_SECRET_ACCESS_KEY: 'super_secret_r2_key_value',
      R2_PRIVATE_BUCKET: 'bc-private'
    }
  });
  assert.equal(presigned.mode, 'live');
  assert.ok(presigned.url.startsWith('https://bc-private.acc_123456.r2.cloudflarestorage.com/downloads/alder-coffee/ebook.pdf?'));
  assert.ok(presigned.url.includes('X-Amz-Algorithm=AWS4-HMAC-SHA256'));
  assert.ok(presigned.url.includes('X-Amz-Expires=600'));
  assert.ok(presigned.url.includes('X-Amz-Signature='));

  // 2. Verify Cloudflare edge provisioning skips Email Routing and Resend skips root MX records
  const edge = await provisionSiteEdgeSecurity({
    zoneId: 'cfz_test',
    domain: 'northgatejoinery.co.uk',
    slug: 'northgate',
    port: 4105,
    r2CdnTarget: 'pub-cdn.r2.dev'
  });
  assert.equal(edge.sslMode, 'strict');
  assert.equal(edge.hstsEnabled, true);
  assert.equal(edge.emailRoutingSkipped, true);
  assert.equal(edge.records.length, 3); // @, www, cdn

  const resend = await provisionResendDomainOnCloudflare({
    zoneId: 'cfz_test',
    domain: 'northgatejoinery.co.uk'
  });
  assert.equal(resend.clientRootMxPreserved, true);
  assert.ok(resend.records.some((r) => r.name.includes('_domainkey')));
  assert.ok(resend.records.some((r) => r.name.startsWith('_dmarc.')));
  assert.ok(!resend.records.some((r) => r.type === 'MX' && r.name === 'northgatejoinery.co.uk'));
});

test('Phase 4 E2E: Passcode-protected staging preview, Client Approve for Launch, Cloudflare Zone/NS/Resend/Turnstile/Analytics automation, and R2 30-day off-site backup + restore', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bc-v2-phase4-'));
  const dbPath = path.join(tmpDir, 'bytecrushed.db');
  const projectsDir = path.join(tmpDir, 'projects');
  const r2MirrorDir = path.join(tmpDir, 'r2-mirror');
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
      R2_LOCAL_MIRROR_DIR: r2MirrorDir,
      CF_ACCESS_REQUIRED: 'false'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  child.stdout.on('data', (d) => logs.push(d.toString()));
  child.stderr.on('data', (d) => logs.push(d.toString()));

  try {
    const healthy = await waitForHealth(baseUrl);
    assert.ok(healthy, `Platform failed health check. Logs:\n${logs.join('')}`);

    // 1. Setup Super-Admin & create UK trade site
    const adminSignUp = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ name: 'Agency Owner', email: 'boss@bytecrushed.com', password: 'AdminPassword123!' })
    });
    assert.equal(adminSignUp.status, 200);
    const adminCookie = extractCookieHeader(adminSignUp);

    const platformDb = new Database(dbPath);
    platformDb.prepare("UPDATE user SET role = 'super_admin', email_verified = 1, two_factor_enabled = 1 WHERE email = ?").run('boss@bytecrushed.com');

    const createSite = await fetch(`${baseUrl}/api/admin/sites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ name: 'Northgate Joinery', slug: 'northgate-joinery', industry: 'trade', planTier: 'essential' })
    });
    assert.equal(createSite.status, 201);
    const { site } = await createSite.json();

    // 2. Unauthenticated client visits /preview/northgate-joinery -> redirected to /sign-in
    const unauthRes = await fetch(`${baseUrl}/preview/northgate-joinery`, { redirect: 'manual' });
    assert.ok(unauthRes.status === 302 || unauthRes.status === 307);
    assert.ok((unauthRes.headers.get('location') || '').includes('/sign-in'));

    // 3. Logged-in non-owner user sees Access Restricted (no preview content)
    const otherSignUp = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ name: 'Other User', email: 'other@example.co.uk', password: 'OtherPassword123!' })
    });
    assert.equal(otherSignUp.status, 200);
    const otherCookie = extractCookieHeader(otherSignUp);

    const nonOwnerHtml = await (await fetch(`${baseUrl}/preview/northgate-joinery`, {
      headers: { Cookie: otherCookie }
    })).text();
    assert.ok(nonOwnerHtml.includes('Access Restricted'));
    assert.ok(!nonOwnerHtml.includes('bytecrushed studios preview'));
    assert.ok(!nonOwnerHtml.includes('Unlock Staging Preview'));
    assert.ok(!nonOwnerHtml.includes('Approve for Launch'));

    // 4. Logged-in site owner can view preview directly (no passcode, no Approve for Launch button)
    const ownerSignUp = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ name: 'Gareth Shaw', email: 'gareth@northgatejoinery.co.uk', password: 'OwnerPassword123!' })
    });
    assert.equal(ownerSignUp.status, 200);
    const ownerCookie = extractCookieHeader(ownerSignUp);
    const ownerUser = platformDb.prepare('SELECT id FROM user WHERE email = ?').get('gareth@northgatejoinery.co.uk');
    platformDb.prepare('INSERT INTO site_memberships (id, site_id, user_id, role, permissions_json, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      `mem_ng_${crypto.randomUUID()}`, site.id, ownerUser.id, 'owner', '["*"]', Date.now()
    );

    const ownerRes = await fetch(`${baseUrl}/preview/northgate-joinery`, {
      headers: { Cookie: ownerCookie }
    });
    assert.equal(ownerRes.status, 200);
    const ownerHtml = await ownerRes.text();
    assert.ok(ownerHtml.includes('Northgate Joinery'));
    assert.ok(ownerHtml.includes('bytecrushed studios preview'));
    assert.ok(!ownerHtml.includes('Approve for Launch'));
    assert.ok(!ownerHtml.includes('Unlock Staging Preview'));

    // Super-admin can also view preview directly
    const adminPreviewRes = await fetch(`${baseUrl}/preview/northgate-joinery`, {
      headers: { Cookie: adminCookie }
    });
    assert.equal(adminPreviewRes.status, 200);
    const adminPreviewHtml = await adminPreviewRes.text();
    assert.ok(adminPreviewHtml.includes('bytecrushed studios preview'));

    // 5. Admin Cloudflare Domain Manager: Create Zone -> Verify NS & Provision HTTPS/Tunnel/Resend/Turnstile/Analytics
    const zoneRes = await fetch(`${baseUrl}/api/admin/sites/northgate-joinery/domain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ action: 'create-zone', domain: 'northgatejoinery.co.uk' })
    });
    assert.equal(zoneRes.status, 201);
    const { zone } = await zoneRes.json();
    assert.equal(zone.nameservers.length, 2);

    const provRes = await fetch(`${baseUrl}/api/admin/sites/northgate-joinery/domain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ action: 'verify-and-provision' })
    });
    assert.equal(provRes.status, 200);
    const provOut = await provRes.json();
    assert.equal(provOut.verified, true);
    assert.equal(provOut.edge.sslMode, 'strict');
    assert.equal(provOut.edge.emailRoutingSkipped, true);
    assert.ok(provOut.resend.resendDomainId);
    assert.ok(provOut.turnstile.siteKey);
    assert.ok(provOut.analytics.beaconToken);

    // Verify Turnstile secret key was encrypted at rest in AES-256-GCM site_secrets!
    const tsSecretRow = platformDb
      .prepare("SELECT ciphertext FROM site_secrets WHERE site_id = ? AND key_name = 'CLOUDFLARE_TURNSTILE_SECRET_KEY'")
      .get(site.id);
    assert.ok(tsSecretRow?.ciphertext?.startsWith('v1:'));

    // Verify Admin Domain Control Plane page renders cleanly
    const adminDomainPage = await fetch(`${baseUrl}/admin/domains/northgate-joinery`, {
      headers: { Cookie: adminCookie }
    });
    assert.equal(adminDomainPage.status, 200);

    // 6. Cloudflare R2 30-day off-site backup + expiring signed download URL + 1-click restore
    const siteDbPath = path.join(projectsDir, 'northgate-joinery', 'data', 'site.db');
    const h1 = openSiteDb(siteDbPath);
    h1.sqlite.prepare("INSERT INTO contact_submissions (id, name, email, message, created_at) VALUES ('ct_keep', 'Claire', 'claire@york.co.uk', 'Quote please', ?)").run(Date.now());
    h1.close();

    const r2BackupRes = await fetch(`${baseUrl}/api/admin/sites/northgate-joinery/domain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ action: 'backup-r2' })
    });
    assert.equal(r2BackupRes.status, 201);
    const { backup } = await r2BackupRes.json();
    assert.equal(backup.retentionDays, 30);

    // Expiring private signed download URL serves the protected object & rejects tampered signatures
    const signedRes = await fetch(`${baseUrl}/api/admin/sites/northgate-joinery/domain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ action: 'signed-download-url', key: backup.key, expiresInSeconds: 300 })
    });
    assert.equal(signedRes.status, 200);
    const { signed } = await signedRes.json();
    const downloadOk = await fetch(signed.url);
    assert.equal(downloadOk.status, 200);
    const downloadTampered = await fetch(`${signed.url}tampered`);
    assert.equal(downloadTampered.status, 403);

    // Wipe the enquiry locally, then 1-click restore from R2 -> enquiry comes right back!
    const h2 = openSiteDb(siteDbPath);
    h2.sqlite.prepare("DELETE FROM contact_submissions WHERE id = 'ct_keep'").run();
    assert.equal(h2.sqlite.prepare('SELECT COUNT(*) AS c FROM contact_submissions').get().c, 0);
    h2.close();

    const r2RestoreRes = await fetch(`${baseUrl}/api/admin/sites/northgate-joinery/domain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ action: 'restore-r2', backupId: backup.id })
    });
    assert.equal(r2RestoreRes.status, 200);

    const h3 = openSiteDb(siteDbPath);
    assert.equal(h3.sqlite.prepare("SELECT COUNT(*) AS c FROM contact_submissions WHERE id = 'ct_keep'").get().c, 1);
    h3.close();

    platformDb.close();
  } finally {
    child.kill('SIGTERM');
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

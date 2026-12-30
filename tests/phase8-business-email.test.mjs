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
  cutoverDomainMxToOpenSrs,
  listZoneDnsRecords,
  provisionEmailDomainDns,
  revertDomainMxFromSnapshot,
  snapshotAndImportExternalDns
} from '@bytecrushed/cloudflare';
import {
  createOpenSrsProvider,
  createSimulatedEmailProvider,
  detectEmailProviderFromMx,
  generateAppleMobileconfig,
  generateAutoconfigXml,
  generateDkimKeyPair,
  resetSimulatedEmailState
} from '@bytecrushed/email-hosting';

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

test('Email Hosting unit: simulated provider, setup XML, DKIM, and OpenSRS live OMA adapter', async () => {
  resetSimulatedEmailState();

  assert.equal(detectEmailProviderFromMx([{ exchange: 'aspmx.l.google.com', priority: 1 }]), 'google_workspace');
  assert.equal(detectEmailProviderFromMx([{ exchange: 'example-com.mail.protection.outlook.com', priority: 0 }]), 'microsoft_365');
  assert.equal(detectEmailProviderFromMx([{ exchange: 'mx.example.co.uk.cust.a.hostedemail.com', priority: 10 }]), 'opensrs');
  assert.equal(detectEmailProviderFromMx([]), 'none');

  const dkim = generateDkimKeyPair('bcmail');
  assert.equal(dkim.selector, 'bcmail');
  assert.ok(dkim.privateKeyPem.includes('BEGIN PRIVATE KEY'));
  assert.ok(dkim.txtValue.startsWith('v=DKIM1; k=rsa; p='));

  const mobileconfig = generateAppleMobileconfig({
    email: 'hello@oakandhearth.co.uk',
    displayName: 'Oak & Hearth',
    imapHost: 'mail.a.hostedemail.com',
    smtpHost: 'mail.a.hostedemail.com'
  });
  assert.ok(mobileconfig.includes('com.apple.mail.managed'));
  assert.ok(mobileconfig.includes('Oak &amp; Hearth'));
  assert.ok(mobileconfig.includes('hello@oakandhearth.co.uk'));

  const autoconfig = generateAutoconfigXml({
    domain: 'oakandhearth.co.uk',
    imapHost: 'mail.a.hostedemail.com',
    smtpHost: 'mail.a.hostedemail.com'
  });
  assert.ok(autoconfig.includes('<clientConfig'));
  assert.ok(autoconfig.includes('oakandhearth.co.uk'));

  const sim = createSimulatedEmailProvider({ cluster: 'a' });
  const dom = await sim.createDomain({ domain: 'oakandhearth.co.uk', company: 'Oak & Hearth' });
  assert.equal(dom.mode, 'simulated');
  await sim.configureDkim({ domain: 'oakandhearth.co.uk', selector: 'bcmail', privateKeyPem: dkim.privateKeyPem });
  const mb = await sim.createMailbox({
    domain: 'oakandhearth.co.uk',
    localPart: 'hello',
    password: 'StrongPassword1!',
    displayName: 'Hello',
    quotaMb: 10240
  });
  assert.equal(mb.email, 'hello@oakandhearth.co.uk');
  assert.equal(mb.status, 'active');

  const suspended = await sim.suspendMailbox({ email: mb.email, allowInbound: true });
  assert.equal(suspended.status, 'suspended_inbound_only');
  assert.equal(suspended.allowInbound, true);

  const restored = await sim.restoreMailbox({ email: mb.email });
  assert.equal(restored.status, 'active');

  const alias = await sim.createAlias({ domain: 'oakandhearth.co.uk', sourceLocalPart: 'sales', targets: ['hello@oakandhearth.co.uk'] });
  assert.equal(alias.sourceEmail, 'sales@oakandhearth.co.uk');
  await sim.deleteAlias({ domain: 'oakandhearth.co.uk', sourceLocalPart: 'sales' });

  const failMig = await sim.startImapMigration({
    domain: 'oakandhearth.co.uk',
    sourceHost: 'imap.gmail.com',
    sourceUsername: 'hello@oakandhearth.co.uk',
    sourcePassword: 'INVALID_PASSWORD',
    targetEmail: mb.email
  });
  assert.equal(failMig.status, 'failed');
  assert.ok(failMig.errorCount > 0);

  const okMig = await sim.startImapMigration({
    domain: 'oakandhearth.co.uk',
    sourceHost: 'imap.gmail.com',
    sourceUsername: 'hello@oakandhearth.co.uk',
    sourcePassword: 'valid-app-password',
    targetEmail: mb.email
  });
  assert.equal(okMig.status, 'completed');
  assert.equal(okMig.errorCount, 0);
  const statusCheck = await sim.getMigrationStatus({ jobId: okMig.jobId });
  assert.equal(statusCheck.status, 'completed');

  // OpenSRS live OMA adapter request verification with mocked fetchImpl
  const calls = [];
  const live = createOpenSrsProvider({
    user: 'reseller@bytecrushed.com',
    password: 'secret',
    cluster: 'b',
    fetchImpl: async (url, init) => {
      const body = JSON.parse(init.body);
      calls.push({ url, body });
      if (url.endsWith('/authenticate')) {
        return new Response(JSON.stringify({ success: true, session_token: 'tok_123' }), { status: 200 });
      }
      if (url.endsWith('/migrate_users')) {
        return new Response(JSON.stringify({ success: true, job_id: 'osrs_job_1', status: 'running' }), { status: 200 });
      }
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    }
  });
  await live.createDomain({ domain: 'example.co.uk', company: 'Example Ltd' });
  await live.createMailbox({ domain: 'example.co.uk', localPart: 'info', password: 'Pw123456!', quotaMb: 51200 });
  await live.suspendMailbox({ email: 'info@example.co.uk', allowInbound: true });
  await live.startImapMigration({
    domain: 'example.co.uk',
    sourceHost: 'imap.gmail.com',
    sourcePort: 993,
    sourceUsername: 'info@example.co.uk',
    sourcePassword: 'app-pw',
    targetEmail: 'info@example.co.uk',
    ssl: true
  });

  assert.ok(calls[0].url.includes('admin.b.hostedemail.com/api/authenticate'));
  assert.equal(calls[1].body.domain, 'example.co.uk');
  assert.equal(calls[2].body.attributes.storage_quota, 51200);
  assert.equal(calls[3].body.attributes.suspended, false);
  assert.equal(calls[3].body.attributes.allow_imap, false);
  assert.equal(calls[3].body.attributes.allow_smtp, false);
  assert.equal(calls[4].body.server_protocol, 'IMAP4S');
});

test('Cloudflare DNS unit: snapshot/import, stage email DNS, MX cutover, and revert from snapshot', async () => {
  const zoneId = `cfz_phase8_${crypto.randomBytes(4).toString('hex')}`;
  const domain = 'meadowbakery.co.uk';

  const { snapshot, importedCount } = await snapshotAndImportExternalDns(
    { zoneId, domain },
    {
      mockRecords: {
        a: ['203.0.113.10'],
        mx: [
          { exchange: 'aspmx.l.google.com', priority: 1 },
          { exchange: 'alt1.aspmx.l.google.com', priority: 5 }
        ],
        txt: ['v=spf1 include:_spf.google.com ~all', 'google-site-verification=abc']
      }
    }
  );
  assert.equal(snapshot.detectedProvider, 'google_workspace');
  assert.equal(importedCount, 5);

  const staged = await provisionEmailDomainDns({
    zoneId,
    domain,
    cluster: 'a',
    dkimSelector: 'bcmail',
    dkimPublicTxt: 'v=DKIM1; k=rsa; p=TESTKEY',
    webmailHost: 'webmail.bytecrushed.com',
    includeMx: false
  });
  assert.equal(staged.mxIncluded, false);

  let records = await listZoneDnsRecords(zoneId);
  assert.ok(records.some((r) => r.type === 'CNAME' && r.name === `webmail.${domain}`));
  assert.ok(records.some((r) => r.type === 'CNAME' && r.name === `autoconfig.${domain}`));
  assert.ok(records.some((r) => r.type === 'TXT' && r.name === `bcmail._domainkey.${domain}`));
  // Existing Google MX still preserved during staging
  assert.ok(records.some((r) => r.type === 'MX' && r.content === 'aspmx.l.google.com'));
  // SPF merged include:_spf.hostedemail.com
  const spf = records.find((r) => r.type === 'TXT' && r.name === domain && String(r.content).startsWith('v=spf1'));
  assert.ok(spf && spf.content.includes('include:_spf.google.com') && spf.content.includes('include:_spf.hostedemail.com'));

  // Cutover replaces apex MX with OpenSRS MX
  const cut = await cutoverDomainMxToOpenSrs({ zoneId, domain, cluster: 'a' });
  assert.equal(cut.mxRecord.content, `mx.${domain}.cust.a.hostedemail.com`);
  records = await listZoneDnsRecords(zoneId);
  const mxAfterCut = records.filter((r) => r.type === 'MX' && r.name === domain);
  assert.equal(mxAfterCut.length, 1);
  assert.equal(mxAfterCut[0].content, `mx.${domain}.cust.a.hostedemail.com`);

  // Revert restores snapshotted Google MX & SPF
  await revertDomainMxFromSnapshot({ zoneId, domain, dnsSnapshot: snapshot });
  records = await listZoneDnsRecords(zoneId);
  const mxAfterRevert = records.filter((r) => r.type === 'MX' && r.name === domain);
  assert.equal(mxAfterRevert.length, 2);
  assert.ok(mxAfterRevert.some((r) => r.content === 'aspmx.l.google.com'));
  const spfAfterRevert = records.find((r) => r.type === 'TXT' && r.name === domain && String(r.content).startsWith('v=spf1'));
  assert.equal(spfAfterRevert?.content, 'v=spf1 include:_spf.google.com ~all');
});

test('Phase 8 E2E: Business Email orders, DNS snapshot/staging, CRUD, RBAC, IMAP auto-cutover/hold/revert, override, 30d grace & buyout', async () => {
  resetSimulatedEmailState();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bc-v2-phase8-'));
  const dbPath = path.join(tmpDir, 'bytecrushed.db');
  const projectsDir = path.join(tmpDir, 'projects');
  const r2MirrorDir = path.join(tmpDir, 'r2-mirror');
  const cronSecret = 'test-cron-secret-phase8';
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
      CF_ACCESS_REQUIRED: 'false',
      CRON_SECRET: cronSecret,
      DISABLE_LIFECYCLE_SCHEDULER: 'true'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  child.stdout.on('data', (d) => logs.push(d.toString()));
  child.stderr.on('data', (d) => logs.push(d.toString()));

  try {
    const healthy = await waitForHealth(baseUrl);
    assert.ok(healthy, `Platform failed health check. Logs:\n${logs.join('')}`);

    // 1. Order creation with email seats & currentEmailProvider
    const orderRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessName: 'Meadow Bakery',
        industry: 'cafe',
        selectedModules: ['blog'],
        emailSeatsStandard: 2,
        emailSeatsPro: 1,
        currentEmailProvider: 'google_workspace',
        domainPreference: 'meadowbakery.co.uk',
        customerName: 'Sam Baker',
        customerEmail: 'sam@meadowbakery.co.uk',
        checkoutAction: 'reserve'
      })
    });
    assert.equal(orderRes.status, 201);
    const orderOut = await orderRes.json();
    assert.equal(orderOut.quote.emailSeatsStandard, 2);
    assert.equal(orderOut.quote.emailSeatsPro, 1);
    assert.equal(orderOut.quote.emailMonthlyGbp, 16); // 2*4 + 1*8
    assert.equal(orderOut.quote.monthlyPriceGbp, 49 + 5 + 16);

    const platformDb = new Database(dbPath);
    const orderRow = platformDb.prepare('SELECT email_seats_standard, email_seats_pro, current_email_provider FROM project_orders WHERE id = ?').get(orderOut.orderId);
    assert.equal(orderRow.email_seats_standard, 2);
    assert.equal(orderRow.email_seats_pro, 1);
    assert.equal(orderRow.current_email_provider, 'google_workspace');

    // 2. Sign up super_admin, owner, and staff accounts
    const adminSignUp = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ name: 'Studio Admin', email: 'admin@bytecrushed.com', password: 'AdminPassword123!' })
    });
    assert.equal(adminSignUp.status, 200);
    const adminCookie = extractCookieHeader(adminSignUp);

    const ownerSignUp = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ name: 'Sam Owner', email: 'sam@meadowbakery.co.uk', password: 'OwnerPassword123!' })
    });
    assert.equal(ownerSignUp.status, 200);
    const ownerCookie = extractCookieHeader(ownerSignUp);

    const staffSignUp = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ name: 'Jamie Staff', email: 'jamie@meadowbakery.co.uk', password: 'StaffPassword123!' })
    });
    assert.equal(staffSignUp.status, 200);
    const staffCookie = extractCookieHeader(staffSignUp);

    platformDb.prepare("UPDATE user SET role = 'super_admin', email_verified = 1, two_factor_enabled = 1 WHERE email = ?").run('admin@bytecrushed.com');
    const ownerUser = platformDb.prepare('SELECT id FROM user WHERE email = ?').get('sam@meadowbakery.co.uk');
    const staffUser = platformDb.prepare('SELECT id FROM user WHERE email = ?').get('jamie@meadowbakery.co.uk');

    // Create site & link owner + staff (initially WITHOUT 'email' permission)
    const createSite = await fetch(`${baseUrl}/api/admin/sites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ name: 'Meadow Bakery', slug: 'meadow-bakery', industry: 'cafe', planTier: 'professional' })
    });
    assert.equal(createSite.status, 201);
    const { site } = await createSite.json();

    const nowMs = Date.now();
    platformDb.prepare('INSERT INTO site_memberships (id, site_id, user_id, role, permissions_json, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      `mem_owner_${crypto.randomUUID()}`, site.id, ownerUser.id, 'owner', '["*"]', nowMs
    );
    const staffMemId = `mem_staff_${crypto.randomUUID()}`;
    platformDb.prepare('INSERT INTO site_memberships (id, site_id, user_id, role, permissions_json, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      staffMemId, site.id, staffUser.id, 'staff', '["blog"]', nowMs
    );

    // 3. Admin creates Cloudflare zone with mock Google Workspace MX snapshot & verifies/provisions (stages email DNS)
    const zoneRes = await fetch(`${baseUrl}/api/admin/sites/meadow-bakery/domain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        action: 'create-zone',
        domain: 'meadowbakery.co.uk',
        mockDnsRecords: {
          a: ['198.51.100.7'],
          mx: [{ exchange: 'aspmx.l.google.com', priority: 1 }],
          txt: ['v=spf1 include:_spf.google.com ~all']
        }
      })
    });
    assert.equal(zoneRes.status, 201);
    const zoneOut = await zoneRes.json();
    assert.equal(zoneOut.dnsSnapshot.detectedProvider, 'google_workspace');
    assert.equal(zoneOut.importedCount, 3);

    const provRes = await fetch(`${baseUrl}/api/admin/sites/meadow-bakery/domain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ action: 'verify-and-provision' })
    });
    assert.equal(provRes.status, 200);
    const provOut = await provRes.json();
    assert.equal(provOut.emailDomain.status, 'dns_staged');
    assert.equal(provOut.resend.clientRootMxPreserved, true);

    // 4. RBAC: staff without 'email' gets 403; granted 'email' gets 200
    const staffDenied = await fetch(`${baseUrl}/api/portal/sites/meadow-bakery/email`, {
      headers: { Cookie: staffCookie }
    });
    assert.equal(staffDenied.status, 403);

    platformDb.prepare('UPDATE site_memberships SET permissions_json = ? WHERE id = ?').run('["blog","email"]', staffMemId);
    const staffAllowed = await fetch(`${baseUrl}/api/portal/sites/meadow-bakery/email`, {
      headers: { Cookie: staffCookie }
    });
    assert.equal(staffAllowed.status, 200);

    // 5. Portal mailbox CRUD + alias + mobileconfig + Stripe simulated seat sync
    const mb1Res = await fetch(`${baseUrl}/api/portal/sites/meadow-bakery/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({
        action: 'create-mailbox',
        localPart: 'hello',
        displayName: 'Hello Meadow',
        password: 'MailboxPassword1!',
        tier: 'standard'
      })
    });
    assert.equal(mb1Res.status, 201);
    const mb1 = (await mb1Res.json()).mailbox;
    assert.equal(mb1.email, 'hello@meadowbakery.co.uk');
    assert.ok(mb1.stripeSubscriptionItemId?.startsWith('si_sim_std_'));

    const mb2Res = await fetch(`${baseUrl}/api/portal/sites/meadow-bakery/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({
        action: 'create-mailbox',
        localPart: 'accounts',
        displayName: 'Accounts',
        password: 'MailboxPassword2!',
        tier: 'pro'
      })
    });
    assert.equal(mb2Res.status, 201);
    const mb2 = (await mb2Res.json()).mailbox;
    assert.ok(mb2.stripeSubscriptionItemId?.startsWith('si_sim_pro_'));

    // Upgrade mb1 to pro & reset password
    const upgradeRes = await fetch(`${baseUrl}/api/portal/sites/meadow-bakery/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ action: 'update-mailbox', mailboxId: mb1.id, tier: 'pro' })
    });
    assert.equal(upgradeRes.status, 200);
    assert.equal((await upgradeRes.json()).mailbox.tier, 'pro');

    const resetPwRes = await fetch(`${baseUrl}/api/portal/sites/meadow-bakery/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ action: 'reset-password', mailboxId: mb1.id, password: 'NewStrongPassword9!' })
    });
    assert.equal(resetPwRes.status, 200);

    // Download .mobileconfig
    const cfgRes = await fetch(`${baseUrl}/api/portal/sites/meadow-bakery/email/mobileconfig?mailboxId=${encodeURIComponent(mb1.id)}`, {
      headers: { Cookie: ownerCookie }
    });
    assert.equal(cfgRes.status, 200);
    assert.ok(cfgRes.headers.get('content-type')?.includes('application/x-apple-aspen-config'));
    const cfgBody = await cfgRes.text();
    assert.ok(cfgBody.includes('hello@meadowbakery.co.uk'));

    // Alias CRUD
    const aliasRes = await fetch(`${baseUrl}/api/portal/sites/meadow-bakery/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({
        action: 'create-alias',
        sourceLocalPart: 'sales',
        targets: ['hello@meadowbakery.co.uk']
      })
    });
    assert.equal(aliasRes.status, 201);
    const aliasId = (await aliasRes.json()).alias.id;

    const delAliasRes = await fetch(`${baseUrl}/api/portal/sites/meadow-bakery/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ action: 'delete-alias', aliasId })
    });
    assert.equal(delAliasRes.status, 200);

    // Delete mb2
    const delMbRes = await fetch(`${baseUrl}/api/portal/sites/meadow-bakery/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ action: 'delete-mailbox', mailboxId: mb2.id })
    });
    assert.equal(delMbRes.status, 200);

    // 6. IMAP migration FAILURE holds MX and wipes vault secret
    const badMigRes = await fetch(`${baseUrl}/api/portal/sites/meadow-bakery/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({
        action: 'start-migration',
        sourceProvider: 'google_workspace',
        sourceHost: 'imap.gmail.com',
        sourcePort: 993,
        accounts: [{ mailboxId: mb1.id, sourceUsername: 'hello@meadowbakery.co.uk', sourcePassword: 'INVALID_PASSWORD' }]
      })
    });
    assert.equal(badMigRes.status, 200);
    const badMigOut = await badMigRes.json();
    assert.equal(badMigOut.autoCutover, false);
    assert.equal(badMigOut.heldForAdmin, true);
    assert.equal(badMigOut.emailDomain.mxCutoverAt, null);
    const remainingSecretsFail = platformDb.prepare("SELECT key_name FROM site_secrets WHERE site_id = ? AND key_name LIKE 'EMAIL_MIG_%'").all(site.id);
    assert.equal(remainingSecretsFail.length, 0);

    // 7. IMAP migration SUCCESS auto-flips MX, wipes vault secret, and queues +2h & +24h delta syncs
    const goodMigRes = await fetch(`${baseUrl}/api/portal/sites/meadow-bakery/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({
        action: 'start-migration',
        sourceProvider: 'google_workspace',
        sourceHost: 'imap.gmail.com',
        sourcePort: 993,
        accounts: [{ mailboxId: mb1.id, sourceUsername: 'hello@meadowbakery.co.uk', sourcePassword: 'valid-app-password' }]
      })
    });
    assert.equal(goodMigRes.status, 200);
    const goodMigOut = await goodMigRes.json();
    assert.equal(goodMigOut.autoCutover, true);
    assert.equal(goodMigOut.emailDomain.status, 'active');
    assert.ok(goodMigOut.emailDomain.mxCutoverAt);
    const remainingSecretsOk = platformDb.prepare("SELECT key_name FROM site_secrets WHERE site_id = ? AND key_name LIKE 'EMAIL_MIG_%'").all(site.id);
    assert.equal(remainingSecretsOk.length, 0);

    const queuedDeltas = platformDb.prepare("SELECT phase, status FROM email_migrations WHERE site_id = ? AND status = 'queued'").all(site.id);
    assert.equal(queuedDeltas.length, 2);
    assert.ok(queuedDeltas.some((d) => d.phase === 'delta_2h'));
    assert.ok(queuedDeltas.some((d) => d.phase === 'delta_24h'));

    // 8. Super-admin MX revert restores snapshot, cancels delta syncs, returns reverse-sync warning
    const revertRes = await fetch(`${baseUrl}/api/admin/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ action: 'revert-mx', slug: 'meadow-bakery' })
    });
    assert.equal(revertRes.status, 200);
    const revertOut = await revertRes.json();
    assert.ok(revertOut.warning.toLowerCase().includes('reverse sync'));
    const cancelledDeltas = platformDb.prepare("SELECT COUNT(*) AS c FROM email_migrations WHERE site_id = ? AND status = 'cancelled'").get(site.id);
    assert.equal(cancelledDeltas.c, 2);

    // 9. Super-admin external MX override toggle
    const overrideRes = await fetch(`${baseUrl}/api/admin/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ action: 'set-external-mx-override', slug: 'meadow-bakery', enabled: true })
    });
    assert.equal(overrideRes.status, 200);
    assert.equal((await overrideRes.json()).externalMxOverride, true);
    await fetch(`${baseUrl}/api/admin/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ action: 'set-external-mx-override', slug: 'meadow-bakery', enabled: false })
    });

    // 10. Cron lifecycle unauthorized without secret, authorized with CRON_SECRET
    const cronUnauth = await fetch(`${baseUrl}/api/cron/lifecycle`, { method: 'POST' });
    assert.equal(cronUnauth.status, 401);

    // Past-due 14d -> site suspended + mailboxes suspended_inbound_only -> restore-active restores mailboxes
    const markPastDue = await fetch(`${baseUrl}/api/admin/billing/lifecycle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ action: 'mark-past-due', slug: 'meadow-bakery', daysAgo: 15 })
    });
    assert.equal(markPastDue.status, 200);

    const cronEval = await fetch(`${baseUrl}/api/cron/lifecycle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cronSecret}` },
      body: JSON.stringify({})
    });
    assert.equal(cronEval.status, 200);
    const evalOut = await cronEval.json();
    assert.ok(evalOut.suspendedSlugs.includes('meadow-bakery'));

    const mbAfterSuspend = platformDb.prepare('SELECT status, grace_deletes_at FROM mailboxes WHERE id = ?').get(mb1.id);
    assert.equal(mbAfterSuspend.status, 'suspended_inbound_only');
    assert.ok(mbAfterSuspend.grace_deletes_at);

    const restoreRes = await fetch(`${baseUrl}/api/admin/billing/lifecycle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ action: 'restore-active', slug: 'meadow-bakery' })
    });
    assert.equal(restoreRes.status, 200);
    const mbAfterRestore = platformDb.prepare('SELECT status FROM mailboxes WHERE id = ?').get(mb1.id);
    assert.equal(mbAfterRestore.status, 'active');

    // Suspend again and simulate +31 days -> mailbox deleted
    await fetch(`${baseUrl}/api/admin/billing/lifecycle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ action: 'mark-past-due', slug: 'meadow-bakery', daysAgo: 15 })
    });
    const baseEvalMs = Date.now();
    await fetch(`${baseUrl}/api/cron/lifecycle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cronSecret}` },
      body: JSON.stringify({ nowMs: baseEvalMs })
    });
    const after31d = await fetch(`${baseUrl}/api/cron/lifecycle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cronSecret}` },
      body: JSON.stringify({ nowMs: baseEvalMs + 31 * 24 * 60 * 60 * 1000 })
    });
    assert.equal(after31d.status, 200);
    const after31dOut = await after31d.json();
    assert.ok(after31dOut.emailDeletedMailboxes.includes('hello@meadowbakery.co.uk'));

    // 11. Buyout with keepEmail: false -> 30d grace expiry closes domain & deletes mailbox
    // Create second site for keepEmail: false test
    await fetch(`${baseUrl}/api/admin/sites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ name: 'Oak Studio', slug: 'oak-studio', industry: 'agency', planTier: 'essential' })
    });
    const oakSite = platformDb.prepare('SELECT id FROM sites WHERE slug = ?').get('oak-studio');
    platformDb.prepare('INSERT INTO site_memberships (id, site_id, user_id, role, permissions_json, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      `mem_oak_${crypto.randomUUID()}`, oakSite.id, ownerUser.id, 'owner', '["*"]', Date.now()
    );
    await fetch(`${baseUrl}/api/portal/sites/oak-studio/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ action: 'enable-domain', domain: 'oakstudio.co.uk' })
    });
    await fetch(`${baseUrl}/api/portal/sites/oak-studio/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ action: 'create-mailbox', localPart: 'hi', password: 'OakPassword1!', tier: 'standard' })
    });
    const buyoutRes = await fetch(`${baseUrl}/api/portal/sites/oak-studio/billing`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ action: 'complete-buyout', keepEmail: false })
    });
    assert.equal(buyoutRes.status, 200);
    const buyoutOut = await buyoutRes.json();
    assert.equal(buyoutOut.email.status, 'grace_buyout');
    assert.equal(buyoutOut.email.keepEmail, false);

    const oakExpired = await fetch(`${baseUrl}/api/cron/lifecycle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cronSecret}` },
      body: JSON.stringify({ nowMs: Date.now() + 31 * 24 * 60 * 60 * 1000 })
    });
    const oakExpiredOut = await oakExpired.json();
    assert.ok(oakExpiredOut.emailBuyoutClosed.includes('oakstudio.co.uk'));
    assert.ok(oakExpiredOut.emailDeletedMailboxes.includes('hi@oakstudio.co.uk'));

    // 12. Buyout with keepEmail: true keeps email active
    await fetch(`${baseUrl}/api/admin/sites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ name: 'Pine Co', slug: 'pine-co', industry: 'trade', planTier: 'essential' })
    });
    const pineSite = platformDb.prepare('SELECT id FROM sites WHERE slug = ?').get('pine-co');
    platformDb.prepare('INSERT INTO site_memberships (id, site_id, user_id, role, permissions_json, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      `mem_pine_${crypto.randomUUID()}`, pineSite.id, ownerUser.id, 'owner', '["*"]', Date.now()
    );
    await fetch(`${baseUrl}/api/portal/sites/pine-co/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ action: 'enable-domain', domain: 'pineco.co.uk' })
    });
    await fetch(`${baseUrl}/api/portal/sites/pine-co/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ action: 'create-mailbox', localPart: 'team', password: 'PinePassword1!', tier: 'standard' })
    });
    const keepBuyoutRes = await fetch(`${baseUrl}/api/portal/sites/pine-co/billing`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ action: 'complete-buyout', keepEmail: true })
    });
    assert.equal(keepBuyoutRes.status, 200);
    const keepBuyoutOut = await keepBuyoutRes.json();
    assert.equal(keepBuyoutOut.email.keepEmail, true);
    assert.equal(keepBuyoutOut.email.emailGraceEndsAt, null);

    await fetch(`${baseUrl}/api/cron/lifecycle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cronSecret}` },
      body: JSON.stringify({ nowMs: Date.now() + 31 * 24 * 60 * 60 * 1000 })
    });
    const pineMb = platformDb.prepare('SELECT status FROM mailboxes WHERE email = ?').get('team@pineco.co.uk');
    assert.equal(pineMb.status, 'active');

    platformDb.close();
  } finally {
    child.kill('SIGTERM');
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

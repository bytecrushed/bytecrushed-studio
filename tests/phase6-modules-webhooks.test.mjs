import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import test from 'node:test';
import Database from 'better-sqlite3';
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

function verifySig(rawBody, sigHeader, secret) {
  const parts = Object.fromEntries(sigHeader.split(',').map((p) => p.split('=')));
  const expected = crypto.createHmac('sha256', secret).update(`${parts.t}.${rawBody}`).digest('hex');
  return parts.v1 === expected;
}

test('Phase 6 E2E: Turnstile enforcement, Newsletter double opt-in, Booking .ics + deposit, Jobs CV upload, Events ticketing/capacity & signed Outbound Webhooks with retry', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bc-v2-phase6-'));
  const dbPath = path.join(tmpDir, 'bytecrushed.db');
  const projectsDir = path.join(tmpDir, 'projects');
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;

  // Spin up local webhook receiver to verify HMAC-SHA256 signatures and retry behaviour
  let webhookSecret = '';
  let failOnceContact = true;
  const receivedEvents = [];
  const receiver = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c.toString()));
    req.on('end', () => {
      const eventName = req.headers['x-bytecrushed-event'];
      const sig = String(req.headers['x-bytecrushed-signature'] || '');
      const valid = verifySig(body, sig, webhookSecret);
      if (!valid) {
        res.writeHead(401);
        res.end('invalid sig');
        return;
      }
      // Force one transient 500 on contact.submitted to prove retry succeeds!
      if (eventName === 'contact.submitted' && failOnceContact) {
        failOnceContact = false;
        res.writeHead(500);
        res.end('temporary glitch');
        return;
      }
      receivedEvents.push({ eventName, body: JSON.parse(body), attempt: req.headers['x-bytecrushed-attempt'] });
      res.writeHead(200);
      res.end('received-ok');
    });
  });

  await new Promise((resolve) => receiver.listen(0, '127.0.0.1', resolve));
  const receiverUrl = `http://127.0.0.1:${receiver.address().port}/hook`;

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

  const prevTsSecret = process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
  process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY = 'test_turnstile_secret_phase6';

  try {
    const healthy = await waitForHealth(baseUrl);
    assert.ok(healthy, `Platform failed health check. Logs:\n${logs.join('')}`);

    // 1. Setup Super-Admin, create UK cafe site (has events, products), and claim as Owner
    const adminSignUp = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ name: 'Agency Boss', email: 'admin@bytecrushed.com', password: 'AdminPassword123!' })
    });
    const adminCookie = extractCookieHeader(adminSignUp);
    const platformDb = new Database(dbPath);
    platformDb.prepare("UPDATE user SET role = 'super_admin', email_verified = 1, two_factor_enabled = 1 WHERE email = ?").run('admin@bytecrushed.com');

    const createSite = await fetch(`${baseUrl}/api/admin/sites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ name: 'Hearth Bakery', slug: 'hearth-bakery', industry: 'cafe', planTier: 'essential' })
    });
    assert.equal(createSite.status, 201);
    const { site } = await createSite.json();

    const claimRes = await fetch(`${baseUrl}/api/admin/claims`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ siteId: site.id, invitedEmail: 'owner@hearthbakery.co.uk', role: 'owner', planTier: 'essential' })
    });
    const claimToken = (await claimRes.json()).claimUrl.split('/claim/')[1];

    const ownerSignUp = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ name: 'Tom Baker', email: 'owner@hearthbakery.co.uk', password: 'OwnerPassword123!' })
    });
    const ownerCookie = extractCookieHeader(ownerSignUp);
    assert.equal(
      (await fetch(`${baseUrl}/api/claim/${encodeURIComponent(claimToken)}`, { method: 'POST', headers: { Cookie: ownerCookie } })).status,
      200
    );

    // 2. Owner registers signed Outbound Webhook + saves Resend Audience & Cal.com secrets
    const whCreate = await fetch(`${baseUrl}/api/portal/sites/hearth-bakery/webhooks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({
        action: 'create-webhook',
        targetUrl: receiverUrl,
        events: ['contact.submitted', 'booking.created', 'newsletter.subscribed', 'job.applied']
      })
    });
    assert.equal(whCreate.status, 201);
    const whCreated = await whCreate.json();
    webhookSecret = whCreated.signingSecret;
    assert.ok(webhookSecret.startsWith('whsec_'));

    const pingRes = await fetch(`${baseUrl}/api/portal/sites/hearth-bakery/webhooks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ action: 'test-webhook', webhookId: whCreated.id })
    });
    assert.equal(pingRes.status, 200);
    assert.equal((await pingRes.json()).statusCode, 200);

    const saveIntRes = await fetch(`${baseUrl}/api/portal/sites/hearth-bakery/webhooks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({
        action: 'save-integrations',
        resendAudienceId: 'aud_12345',
        calcomApiKey: 'cal_live_key_999'
      })
    });
    assert.equal(saveIntRes.status, 200);

    // Seed a paid booking service & job role into site.db
    const siteDir = path.join(projectsDir, 'hearth-bakery');
    const siteHandle = openSiteDb(path.join(siteDir, 'data', 'site.db'));
    siteHandle.sqlite
      .prepare("INSERT INTO booking_services (id, name, duration_mins, price, active) VALUES ('srv_tasting', 'Wedding Cake Tasting', 60, 80, 1)")
      .run();
    siteHandle.sqlite
      .prepare("INSERT INTO jobs (id, title, location, type, salary, active, created_at) VALUES ('job_baker', 'Head Sourdough Baker', 'Norwich', 'Full-time', '£36,000', 1, ?)")
      .run(Date.now());
    const evtRow = siteHandle.sqlite.prepare('SELECT id, capacity, price FROM events LIMIT 1').get();
    siteHandle.close();

    // 3. Build & start standalone client site (with Turnstile enabled!)
    await buildClientSite(siteDir);
    const liveSite = await startHostedSite('hearth-bakery', { projectDir: siteDir, status: 'active' });

    // 4. Turnstile check: missing token rejected (400), valid token succeeds + retries webhook cleanly!
    const blockedContact = await fetch(`${liveSite.url}/api/public/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Bot', email: 'bot@spam.test', message: 'Spam' })
    });
    assert.equal(blockedContact.status, 400);

    const okContact = await fetch(`${liveSite.url}/api/public/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Emma Green',
        email: 'emma@norwich.co.uk',
        message: 'Catering quote for 40 guests',
        turnstileToken: 'turnstile_test_pass'
      })
    });
    assert.equal(okContact.status, 201);
    const contactEvt = receivedEvents.find((e) => e.eventName === 'contact.submitted');
    assert.ok(contactEvt, 'contact.submitted webhook should succeed after retry');
    assert.equal(contactEvt.attempt, '2', 'Should succeed on retry attempt 2 after initial 500');

    // 5. Newsletter double opt-in -> confirm -> fires newsletter.subscribed webhook
    const subInit = await fetch(`${liveSite.url}/api/public/newsletter`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'reader@norwich.co.uk', turnstileToken: 'turnstile_test_pass' })
    });
    assert.equal(subInit.status, 201);
    const subJson = await subInit.json();
    assert.equal(subJson.status, 'pending');
    assert.ok(subJson.confirmPath);

    const subConfirm = await fetch(`${liveSite.url}${subJson.confirmPath}`);
    assert.equal(subConfirm.status, 200);
    assert.ok(receivedEvents.some((e) => e.eventName === 'newsletter.subscribed'));

    // 6. Booking with .ics calendar download + 25% deposit + booking.created webhook
    const bkRes = await fetch(`${liveSite.url}/api/public/booking`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serviceId: 'srv_tasting',
        name: 'Oliver Stone',
        email: 'oliver@stone.co.uk',
        date: '2027-04-12',
        time: '14:00',
        turnstileToken: 'turnstile_test_pass'
      })
    });
    assert.equal(bkRes.status, 201);
    const bkJson = await bkRes.json();
    assert.equal(bkJson.depositGbp, 20);
    assert.ok(receivedEvents.some((e) => e.eventName === 'booking.created'));

    const icsRes = await fetch(`${liveSite.url}${bkJson.icsUrl}`);
    assert.equal(icsRes.status, 200);
    assert.ok((icsRes.headers.get('content-type') || '').includes('text/calendar'));
    const icsBody = await icsRes.text();
    assert.ok(icsBody.includes('BEGIN:VCALENDAR'));
    assert.ok(icsBody.includes('Wedding Cake Tasting'));

    // 7. Job application with PDF CV upload + job.applied webhook
    const cvForm = new FormData();
    cvForm.append('jobId', 'job_baker');
    cvForm.append('name', 'Alex Dough');
    cvForm.append('email', 'alex@baker.co.uk');
    cvForm.append('note', '6 years artisan bakery experience');
    cvForm.append('turnstileToken', 'turnstile_test_pass');
    cvForm.append('cv', new Blob([Buffer.from('%PDF-1.4 fake cv content')], { type: 'application/pdf' }), 'alex-cv.pdf');
    const jobRes = await fetch(`${liveSite.url}/api/public/jobs/apply`, { method: 'POST', body: cvForm });
    assert.equal(jobRes.status, 201);
    const jobJson = await jobRes.json();
    assert.ok(jobJson.cvUrl && jobJson.cvUrl.startsWith('private://cv-uploads/'));
    assert.ok(receivedEvents.some((e) => e.eventName === 'job.applied'));

    // 8. Events paid ticketing & over-capacity protection
    const rsvpOk = await fetch(`${liveSite.url}/api/public/events/rsvp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventId: evtRow.id,
        name: 'Grace Hill',
        email: 'grace@hill.co.uk',
        guests: 2,
        turnstileToken: 'turnstile_test_pass'
      })
    });
    assert.equal(rsvpOk.status, 201);
    const rsvpJson = await rsvpOk.json();
    assert.equal(rsvpJson.ticketTotalGbp, Number(evtRow.price) * 2);

    const rsvpTooMany = await fetch(`${liveSite.url}/api/public/events/rsvp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventId: evtRow.id,
        name: 'Huge Party',
        email: 'party@hill.co.uk',
        guests: evtRow.capacity,
        turnstileToken: 'turnstile_test_pass'
      })
    });
    assert.equal(rsvpTooMany.status, 409);

    // 9. Verify Portal delivery log shows all signed deliveries
    const portalWh = await (await fetch(`${baseUrl}/api/portal/sites/hearth-bakery/webhooks`, { headers: { Cookie: ownerCookie } })).json();
    assert.ok(portalWh.deliveries.length >= 5);
    assert.equal(portalWh.integrations.resendAudienceConfigured, true);
    assert.equal(portalWh.integrations.calcomConfigured, true);

    platformDb.close();
  } finally {
    if (prevTsSecret === undefined) delete process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
    else process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY = prevTsSecret;
    receiver.close();
    await stopAllHostedSites();
    child.kill('SIGTERM');
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

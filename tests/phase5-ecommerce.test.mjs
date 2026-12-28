import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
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

function signStripeWebhook(rawBody, secret) {
  const ts = Math.floor(Date.now() / 1000);
  const sig = crypto.createHmac('sha256', secret).update(`${ts}.${rawBody}`).digest('hex');
  return `t=${ts},v1=${sig}`;
}

test('Phase 5 E2E: Stripe Connect OAuth, 3-Mode UK VAT, Click & Collect + Shippo labels, signed webhooks, Guest-to-Account auto-linking, Returns/Refunds & 30m abandoned cleanup', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bc-v2-phase5-'));
  const dbPath = path.join(tmpDir, 'bytecrushed.db');
  const projectsDir = path.join(tmpDir, 'projects');
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const webhookSecret = 'whsec_test_phase5_secret_12345';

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

  // Pass webhook secret to standalone client site via process.env for startHostedSite
  const prevWhSecret = process.env.STRIPE_WEBHOOK_SECRET;
  process.env.STRIPE_WEBHOOK_SECRET = webhookSecret;

  try {
    const healthy = await waitForHealth(baseUrl);
    assert.ok(healthy, `Platform failed health check. Logs:\n${logs.join('')}`);

    // 1. Setup Super-Admin, create UK shop site, and claim as Owner
    const adminSignUp = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ name: 'Agency Admin', email: 'admin@bytecrushed.com', password: 'AdminPassword123!' })
    });
    assert.equal(adminSignUp.status, 200);
    const adminCookie = extractCookieHeader(adminSignUp);

    const platformDb = new Database(dbPath);
    platformDb.prepare("UPDATE user SET role = 'super_admin', email_verified = 1, two_factor_enabled = 1 WHERE email = ?").run('admin@bytecrushed.com');

    const createSite = await fetch(`${baseUrl}/api/admin/sites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ name: 'Roast House UK', slug: 'roast-house', industry: 'shop', planTier: 'commerce' })
    });
    assert.equal(createSite.status, 201);
    const { site } = await createSite.json();

    const claimRes = await fetch(`${baseUrl}/api/admin/claims`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ siteId: site.id, invitedEmail: 'owner@roasthouse.co.uk', role: 'owner', planTier: 'commerce' })
    });
    const claimToken = (await claimRes.json()).claimUrl.split('/claim/')[1];

    const ownerSignUp = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ name: 'Lucy Roast', email: 'owner@roasthouse.co.uk', password: 'OwnerPassword123!' })
    });
    const ownerCookie = extractCookieHeader(ownerSignUp);
    assert.equal(
      (await fetch(`${baseUrl}/api/claim/${encodeURIComponent(claimToken)}`, { method: 'POST', headers: { Cookie: ownerCookie } })).status,
      200
    );

    // 2. Owner connects Stripe Connect Standard via 1-click OAuth & verifies AES-256-GCM storage
    const connectInit = await fetch(`${baseUrl}/api/portal/sites/roast-house/commerce/stripe-connect`, {
      method: 'POST',
      headers: { Cookie: ownerCookie }
    });
    assert.equal(connectInit.status, 200);
    const { oauthUrl } = await connectInit.json();
    const callbackRes = await fetch(oauthUrl, { headers: { Accept: 'application/json' } });
    assert.equal(callbackRes.status, 200);
    const callbackOut = await callbackRes.json();
    assert.ok(callbackOut.stripeAccountMasked.startsWith('acct_'));

    const stripeSecretRow = platformDb
      .prepare("SELECT ciphertext FROM site_secrets WHERE site_id = ? AND key_name = 'STRIPE_CONNECT_ACCOUNT_ID'")
      .get(site.id);
    assert.ok(stripeSecretRow?.ciphertext?.startsWith('v1:'));

    // 3. Configure UK VAT Inclusive (20%), Discount code WELCOME10, and quote Shippo UK rates
    const settingsRes = await fetch(`${baseUrl}/api/portal/sites/roast-house/commerce`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({
        action: 'update-settings',
        taxMode: 'uk_vat_inclusive',
        vatRatePercent: 20,
        clickAndCollectEnabled: true,
        freeShippingThreshold: 35
      })
    });
    assert.equal(settingsRes.status, 200);

    const discRes = await fetch(`${baseUrl}/api/portal/sites/roast-house/commerce`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ action: 'create-discount', code: 'WELCOME10', type: 'percent', value: 10 })
    });
    assert.equal(discRes.status, 201);

    const ratesRes = await fetch(`${baseUrl}/api/portal/sites/roast-house/commerce`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ action: 'quote-shippo', toCountry: 'GB', toPostcode: 'BS1 4TR' })
    });
    assert.equal(ratesRes.status, 200);
    const ratesJson = await ratesRes.json();
    assert.ok(ratesJson.rates.some((r) => r.carrier === 'Royal Mail'));
    assert.ok(ratesJson.rates.some((r) => r.carrier === 'DPD UK'));

    // 4. Build and launch standalone client storefront to test real checkout, webhooks & Customer /account!
    const siteDir = path.join(projectsDir, 'roast-house');
    await buildClientSite(siteDir);
    const liveSite = await startHostedSite('roast-house', { projectDir: siteDir, status: 'active' });
    const commerceState = await (await fetch(`${baseUrl}/api/portal/sites/roast-house/commerce`, { headers: { Cookie: ownerCookie } })).json();
    assert.equal(commerceState.integrations.stripeConnected, true);
    const coffee = commerceState.products[0];
    assert.ok(coffee);
    const initialStock = coffee.stock;

    // 5a. Guest Checkout with Shipping + WELCOME10 + 20% UK VAT Inclusive
    const guestOrderRes = await fetch(`${liveSite.url}/api/public/store/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'jamie@ukbuyer.co.uk',
        name: 'Jamie Buyer',
        fulfilmentType: 'shipping',
        country: 'GB',
        discountCode: 'WELCOME10',
        items: [{ productId: coffee.id, quantity: 2 }]
      })
    });
    assert.equal(guestOrderRes.status, 201);
    const guestOrder = await guestOrderRes.json();
    assert.equal(guestOrder.taxMode, 'uk_vat_inclusive');
    assert.ok(guestOrder.discountTotal > 0, 'WELCOME10 discount should apply');
    assert.ok(guestOrder.taxTotal > 0, '20% UK VAT inclusive portion should be extracted');
    assert.equal(guestOrder.shippingTotal, 4.5, 'Under £35 should charge UK shipping');

    // 5b. Click & Collect Checkout -> £0.00 shipping!
    const ccOrderRes = await fetch(`${liveSite.url}/api/public/store/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'jamie@ukbuyer.co.uk',
        name: 'Jamie Buyer',
        fulfilmentType: 'click_and_collect',
        items: [{ productId: coffee.id, quantity: 1 }]
      })
    });
    assert.equal(ccOrderRes.status, 201);
    const ccOrder = await ccOrderRes.json();
    assert.equal(ccOrder.shippingTotal, 0);

    // 6. Signed Stripe Webhook: invalid signature rejected (400), valid signature marks order PAID!
    const webhookPayload = JSON.stringify({
      type: 'checkout.session.completed',
      data: { object: { id: guestOrder.stripeSessionId, metadata: { orderId: guestOrder.orderId } } }
    });
    const badWh = await fetch(`${liveSite.url}/api/public/store/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'stripe-signature': 't=123,v1=invalid' },
      body: webhookPayload
    });
    assert.equal(badWh.status, 400);

    const goodWh = await fetch(`${liveSite.url}/api/public/store/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'stripe-signature': signStripeWebhook(webhookPayload, webhookSecret) },
      body: webhookPayload
    });
    assert.equal(goodWh.status, 200);

    // 7. Guest creates Customer Account -> auto-links both prior guest orders!
    const accountPageRes = await fetch(`${liveSite.url}/account`);
    assert.equal(accountPageRes.status, 200);

    const regRes = await fetch(`${liveSite.url}/api/public/account`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'register', name: 'Jamie Buyer', email: 'jamie@ukbuyer.co.uk', password: 'BuyerPassword123!' })
    });
    assert.equal(regRes.status, 201);
    const regJson = await regRes.json();
    assert.equal(regJson.linkedOrders, 2, 'Past guest orders must auto-link on account creation');
    const buyerCookie = extractCookieHeader(regRes);

    // Customer saves a UK address
    const addrRes = await fetch(`${liveSite.url}/api/public/account`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: buyerCookie },
      body: JSON.stringify({ action: 'add-address', line1: '14 Park Row', city: 'Bristol', postcode: 'BS1 5LJ' })
    });
    assert.equal(addrRes.status, 201);

    // 8. Owner ships order via Shippo 1-click label -> Customer sees live Royal Mail tracking!
    const shipRes = await fetch(`${baseUrl}/api/portal/sites/roast-house/commerce`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ action: 'ship-order', orderId: guestOrder.orderId, carrier: 'Royal Mail' })
    });
    assert.equal(shipRes.status, 200);
    const shipOut = await shipRes.json();
    assert.ok(shipOut.shipment.trackingNumber.startsWith('RM'));

    const acctAfterShip = await (await fetch(`${liveSite.url}/api/public/account`, { headers: { Cookie: buyerCookie } })).json();
    const shippedOrder = acctAfterShip.orders.find((o) => o.id === guestOrder.orderId);
    assert.equal(shippedOrder.status, 'shipped');
    assert.equal(shippedOrder.shipment.tracking_number, shipOut.shipment.trackingNumber);

    // 9. Customer clicks Request Return -> Owner approves & issues 1-click Stripe Refund!
    const reqReturnRes = await fetch(`${liveSite.url}/api/public/account`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: buyerCookie },
      body: JSON.stringify({ action: 'request-return', orderId: guestOrder.orderId, reason: 'Ordered whole bean instead of ground' })
    });
    assert.equal(reqReturnRes.status, 200);

    const refundRes = await fetch(`${baseUrl}/api/portal/sites/roast-house/commerce`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ action: 'approve-return-refund', orderId: guestOrder.orderId })
    });
    assert.equal(refundRes.status, 200);
    const refundOut = await refundRes.json();
    assert.ok(refundOut.refund.refundId.startsWith('re_'));

    // 10. 30-min Abandoned Unpaid Checkout Cleanup cancels expired unpaid order & restores stock
    const siteDbHandle = openSiteDb(path.join(siteDir, 'data', 'site.db'));
    siteDbHandle.sqlite.prepare('UPDATE orders SET expires_at = ? WHERE id = ?').run(Date.now() - 60000, ccOrder.orderId);
    siteDbHandle.close();

    const cleanupRes = await fetch(`${baseUrl}/api/portal/sites/roast-house/commerce`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ action: 'cleanup-abandoned' })
    });
    assert.equal(cleanupRes.status, 200);
    const cleanupOut = await cleanupRes.json();
    assert.equal(cleanupOut.cancelledCount, 1);

    // Stock should be fully restored back to initialStock (2 returned + 1 abandoned cancelled)!
    const verifyDb = openSiteDb(path.join(siteDir, 'data', 'site.db'));
    const finalStock = verifyDb.sqlite.prepare('SELECT stock FROM products WHERE id = ?').get(coffee.id).stock;
    verifyDb.close();
    assert.equal(finalStock, initialStock);

    platformDb.close();
  } finally {
    if (prevWhSecret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
    else process.env.STRIPE_WEBHOOK_SECRET = prevWhSecret;
    await stopAllHostedSites();
    child.kill('SIGTERM');
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

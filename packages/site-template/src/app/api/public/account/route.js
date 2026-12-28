import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { withSiteDb } from '../../../../lib/site-loader.js';
import {
  CUSTOMER_SESSION_COOKIE,
  createCustomerSession,
  createDigitalDownloadUrl,
  getAuthenticatedCustomer,
  hashPassword,
  linkPastGuestOrders,
  readCustomerSessionCookie,
  verifyPassword
} from '../../../../lib/customer-auth.js';
import { dispatchOutboundWebhooks } from '../../../../lib/integrations.js';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const downloadKey = searchParams.get('download');
  if (downloadKey) {
    const orderId = searchParams.get('order') || '';
    const exp = Number(searchParams.get('exp') || 0);
    const sig = searchParams.get('sig') || '';
    const secret = process.env.REVALIDATE_SECRET || 'site-download-secret';
    const expected = crypto.createHmac('sha256', secret).update(`${downloadKey}:${orderId}:${exp}`).digest('base64url');
    const a = Buffer.from(expected);
    const b = Buffer.from(sig);
    if (exp < Math.floor(Date.now() / 1000) || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return NextResponse.json({ error: 'Download link expired or invalid' }, { status: 403 });
    }
    return NextResponse.json({ ok: true, downloadReady: true, assetKey: downloadKey, orderId });
  }

  const rawToken = await readCustomerSessionCookie();
  const data = withSiteDb(({ sqlite }) => {
    const customer = getAuthenticatedCustomer(sqlite, rawToken);
    if (!customer) return null;

    const orders = sqlite
      .prepare('SELECT * FROM orders WHERE customer_id = ? OR LOWER(customer_email) = ? ORDER BY created_at DESC')
      .all(customer.id, customer.email.toLowerCase());

    const enrichedOrders = orders.map((order) => {
      const items = sqlite.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
      const shipment = sqlite.prepare('SELECT * FROM shipments WHERE order_id = ? ORDER BY created_at DESC LIMIT 1').get(order.id) || null;
      const digitalDownloads = [];
      if (['paid', 'shipped', 'completed'].includes(order.status)) {
        for (const item of items) {
          if (!item.product_id) continue;
          const prod = sqlite.prepare('SELECT product_type, digital_asset_key, name FROM products WHERE id = ?').get(item.product_id);
          if (prod?.digital_asset_key) {
            digitalDownloads.push({
              name: prod.name,
              url: createDigitalDownloadUrl(prod.digital_asset_key, order.id)
            });
          }
        }
      }
      return { ...order, items, shipment, digitalDownloads };
    });

    const addresses = sqlite
      .prepare('SELECT * FROM customer_addresses WHERE customer_id = ? ORDER BY is_default DESC')
      .all(customer.id);

    return { customer, orders: enrichedOrders, addresses };
  });

  if (!data) {
    return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  }
  return NextResponse.json({ ok: true, ...data });
}

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const action = String(body?.action || '');
  const now = Date.now();

  if (action === 'register') {
    const name = String(body?.name || '').trim();
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');
    if (!name || !email.includes('@') || password.length < 8) {
      return NextResponse.json({ error: 'Name, valid email, and password (8+ chars) are required' }, { status: 400 });
    }

    const out = await withSiteDb(async ({ sqlite }) => {
      const existing = sqlite.prepare('SELECT id FROM customers WHERE LOWER(email) = ?').get(email);
      if (existing) return { error: 'An account with this email already exists', status: 409 };

      const id = `cust_${crypto.randomBytes(6).toString('hex')}`;
      sqlite
        .prepare(
          `INSERT INTO customers (id, email, name, password_hash, email_verified, created_at, updated_at)
           VALUES (?, ?, ?, ?, 1, ?, ?)`
        )
        .run(id, email, name, hashPassword(password), now, now);

      const linkedOrders = linkPastGuestOrders(sqlite, id, email);
      const sess = createCustomerSession(sqlite, id);
      await dispatchOutboundWebhooks(sqlite, 'user.registered', { customerId: id, email, name, linkedOrders });
      return { id, email, name, linkedOrders, token: sess.token };
    });

    if (out.error) return NextResponse.json({ error: out.error }, { status: out.status || 400 });
    const res = NextResponse.json({ ok: true, customer: { id: out.id, email: out.email, name: out.name }, linkedOrders: out.linkedOrders }, { status: 201 });
    res.cookies.set(CUSTOMER_SESSION_COOKIE, out.token, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 30 * 86400 });
    return res;
  }

  if (action === 'login') {
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');
    const out = withSiteDb(({ sqlite }) => {
      const cust = sqlite.prepare('SELECT * FROM customers WHERE LOWER(email) = ?').get(email);
      if (!cust || !verifyPassword(password, cust.password_hash)) {
        return { error: 'Invalid email or password', status: 401 };
      }
      linkPastGuestOrders(sqlite, cust.id, cust.email);
      const sess = createCustomerSession(sqlite, cust.id);
      return { id: cust.id, email: cust.email, name: cust.name, token: sess.token };
    });
    if (out.error) return NextResponse.json({ error: out.error }, { status: out.status || 401 });
    const res = NextResponse.json({ ok: true, customer: { id: out.id, email: out.email, name: out.name } });
    res.cookies.set(CUSTOMER_SESSION_COOKIE, out.token, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 30 * 86400 });
    return res;
  }

  if (action === 'logout') {
    const res = NextResponse.json({ ok: true });
    res.cookies.set(CUSTOMER_SESSION_COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 });
    return res;
  }

  if (action === 'forgot-password') {
    const email = String(body?.email || '').trim().toLowerCase();
    const resetToken = crypto.randomBytes(20).toString('base64url');
    const tokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
    withSiteDb(({ sqlite }) => {
      const cust = sqlite.prepare('SELECT id FROM customers WHERE LOWER(email) = ?').get(email);
      if (!cust) return;
      sqlite
        .prepare(
          `INSERT INTO customer_verifications (id, identifier, token, expires_at, created_at)
           VALUES (?, ?, ?, ?, ?)`
        )
        .run(`cv_${crypto.randomBytes(6).toString('hex')}`, email, tokenHash, now + 3600 * 1000, now);
    });
    return NextResponse.json({ ok: true, message: 'If that email exists, a reset link has been issued.' });
  }

  if (action === 'reset-password') {
    const token = String(body?.token || '').trim();
    const newPassword = String(body?.newPassword || '');
    if (!token || newPassword.length < 8) {
      return NextResponse.json({ error: 'Valid token and password (8+ chars) required' }, { status: 400 });
    }
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const updated = withSiteDb(({ sqlite }) => {
      const row = sqlite.prepare('SELECT * FROM customer_verifications WHERE token = ?').get(tokenHash);
      if (!row || Number(row.expires_at) < now) return false;
      sqlite.prepare('UPDATE customers SET password_hash = ?, updated_at = ? WHERE LOWER(email) = ?').run(hashPassword(newPassword), now, row.identifier);
      sqlite.prepare('DELETE FROM customer_verifications WHERE id = ?').run(row.id);
      return true;
    });
    if (!updated) return NextResponse.json({ error: 'Reset token invalid or expired' }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  // Authenticated customer actions below
  const rawToken = await readCustomerSessionCookie();
  const result = await withSiteDb(async ({ sqlite }) => {
    const customer = getAuthenticatedCustomer(sqlite, rawToken);
    if (!customer) return { error: 'Sign in required', status: 401 };

    if (action === 'add-address') {
      const line1 = String(body?.line1 || '').trim();
      const city = String(body?.city || '').trim();
      const postcode = String(body?.postcode || '').trim().toUpperCase();
      if (!line1 || !city || !postcode) return { error: 'Address line 1, city, and UK postcode required', status: 400 };
      const id = `addr_${crypto.randomBytes(5).toString('hex')}`;
      sqlite
        .prepare(
          `INSERT INTO customer_addresses (id, customer_id, line1, line2, city, postcode, country, is_default)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
        )
        .run(id, customer.id, line1, String(body?.line2 || ''), city, postcode, String(body?.country || 'GB').toUpperCase());
      return { ok: true, id, status: 201 };
    }

    if (action === 'delete-address') {
      sqlite.prepare('DELETE FROM customer_addresses WHERE id = ? AND customer_id = ?').run(String(body?.id || ''), customer.id);
      return { ok: true, status: 200 };
    }

    if (action === 'request-return') {
      const orderId = String(body?.orderId || '').trim();
      const reason = String(body?.reason || '').trim().slice(0, 500);
      if (!orderId || !reason) return { error: 'Order ID and return reason are required', status: 400 };
      const order = sqlite
        .prepare('SELECT * FROM orders WHERE id = ? AND (customer_id = ? OR LOWER(customer_email) = ?)')
        .get(orderId, customer.id, customer.email.toLowerCase());
      if (!order) return { error: 'Order not found', status: 404 };
      if (!['paid', 'shipped', 'completed'].includes(order.status)) {
        return { error: 'Only paid or delivered orders can request a return', status: 400 };
      }
      sqlite
        .prepare("UPDATE orders SET status = 'return_requested', return_reason = ?, updated_at = ? WHERE id = ?")
        .run(reason, now, order.id);
      await dispatchOutboundWebhooks(sqlite, 'order.return_requested', {
        orderId: order.id,
        customerEmail: customer.email,
        reason,
        total: order.total
      });
      return { ok: true, orderId: order.id, status: 200 };
    }

    return { error: `Unknown account action: ${action}`, status: 400 };
  });

  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: result.status || 400 });
  }
  return NextResponse.json(result, { status: result.status || 200 });
}

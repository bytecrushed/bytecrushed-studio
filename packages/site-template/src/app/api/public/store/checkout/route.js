import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { withSiteDb } from '../../../../../lib/site-loader.js';
import {
  CUSTOMER_SESSION_COOKIE,
  createCustomerSession,
  hashPassword,
  linkPastGuestOrders
} from '../../../../../lib/customer-auth.js';

function cleanupExpiredUnpaidOrders(sqlite, now) {
  const expired = sqlite
    .prepare("SELECT id FROM orders WHERE status = 'awaiting_payment' AND expires_at IS NOT NULL AND expires_at <= ?")
    .all(now);
  for (const row of expired) {
    const lines = sqlite.prepare('SELECT product_id, quantity FROM order_items WHERE order_id = ?').all(row.id);
    for (const line of lines) {
      if (line.product_id) {
        sqlite.prepare('UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?').run(line.quantity, now, line.product_id);
      }
    }
    sqlite.prepare("UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ?").run(now, row.id);
  }
  return expired.length;
}

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const items = Array.isArray(body?.items) ? body.items : [];
  if (items.length === 0) {
    return NextResponse.json({ error: 'Basket is empty.' }, { status: 400 });
  }

  const customerEmail = String(body?.email || 'guest@checkout.local').trim().toLowerCase();
  const customerName = String(body?.name || 'Guest Customer').trim();
  const fulfilmentType = body?.fulfilmentType === 'click_and_collect' ? 'click_and_collect' : 'shipping';
  const country = String(body?.country || 'GB').toUpperCase();
  const discountCode = String(body?.discountCode || '').trim().toUpperCase();
  const createAccountPassword = String(body?.createAccountPassword || '').trim();

  const outcome = withSiteDb(({ sqlite }) => {
    const now = Date.now();
    cleanupExpiredUnpaidOrders(sqlite, now);

    const orderId = `ord_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const expiresAt = now + 30 * 60 * 1000; // 30-min abandoned checkout window
    let subtotal = 0;
    const resolvedItems = [];

    for (const item of items) {
      const qty = Math.max(1, Number(item.quantity || 1));
      const product = sqlite.prepare('SELECT * FROM products WHERE id = ? AND active = 1').get(item.productId);
      if (!product) continue;
      if (product.stock < qty && product.product_type !== 'digital') {
        return { error: `Insufficient stock for ${product.name}`, status: 409 };
      }
      subtotal += Number(product.price) * qty;
      resolvedItems.push({
        productId: product.id,
        productName: product.name,
        unitPrice: Number(product.price),
        quantity: qty,
        isDigital: product.product_type === 'digital'
      });
    }

    if (resolvedItems.length === 0) {
      return { error: 'No valid products found in basket.', status: 400 };
    }

    // Apply optional discount code
    let discountTotal = 0;
    if (discountCode) {
      const disc = sqlite.prepare('SELECT * FROM discounts WHERE code = ? AND active = 1').get(discountCode);
      if (disc && (!disc.expires_at || Number(disc.expires_at) > now)) {
        discountTotal =
          disc.type === 'fixed'
            ? Math.min(subtotal, Number(disc.value || 0))
            : Number(((subtotal * Number(disc.value || 0)) / 100).toFixed(2));
      }
    }

    const netSubtotal = Math.max(0, subtotal - discountTotal);
    const storeSettings = sqlite.prepare("SELECT * FROM store_settings WHERE id = 'default'").get() || {};
    const taxMode = storeSettings.tax_mode || 'no_vat';
    const vatRatePercent = Number(storeSettings.vat_rate_percent ?? 20);
    const freeThreshold = Number(storeSettings.free_shipping_threshold ?? 35);

    // Dual shipping calculation (Click & Collect vs Simple shipping zones)
    let shippingTotal = 0;
    const allDigital = resolvedItems.every((i) => i.isDigital);
    if (!allDigital && fulfilmentType !== 'click_and_collect') {
      const zones = sqlite.prepare('SELECT * FROM shipping_zones').all();
      const matched = zones.find((z) => {
        try {
          const list = JSON.parse(z.countries_json || '["GB"]');
          return Array.isArray(list) && (list.includes(country) || list.includes('*'));
        } catch {
          return false;
        }
      });
      if (matched) {
        const freeOver = matched.free_over ?? freeThreshold;
        shippingTotal = freeOver !== null && netSubtotal >= Number(freeOver) ? 0 : Number(matched.flat_rate || 4.5);
      } else {
        shippingTotal = country === 'GB' ? (netSubtotal >= freeThreshold ? 0 : 4.5) : 14.5;
      }
    }

    const total = Number((netSubtotal + shippingTotal).toFixed(2));
    const taxTotal =
      taxMode === 'uk_vat_inclusive' && vatRatePercent > 0
        ? Number((total - total / (1 + vatRatePercent / 100)).toFixed(2))
        : 0;

    // Optional 1-click post-purchase account creation or auto-link to existing verified customer
    let customerId = null;
    let newSession = null;
    const existingCustomer = sqlite.prepare('SELECT id FROM customers WHERE LOWER(email) = ?').get(customerEmail);
    if (existingCustomer) {
      customerId = existingCustomer.id;
    } else if (createAccountPassword.length >= 8 && customerEmail.includes('@')) {
      customerId = `cust_${crypto.randomBytes(6).toString('hex')}`;
      sqlite
        .prepare(
          `INSERT INTO customers (id, email, name, password_hash, email_verified, created_at, updated_at)
           VALUES (?, ?, ?, ?, 1, ?, ?)`
        )
        .run(customerId, customerEmail, customerName, hashPassword(createAccountPassword), now, now);
      newSession = createCustomerSession(sqlite, customerId);
    }

    const stripeSessionId = `cs_local_${crypto.randomBytes(8).toString('hex')}`;
    const tx = sqlite.transaction(() => {
      sqlite
        .prepare(
          `INSERT INTO orders (id, customer_id, customer_email, customer_name, fulfilment_type, tax_mode, status, subtotal, shipping_total, tax_total, total, stripe_session_id, expires_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 'awaiting_payment', ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          orderId,
          customerId,
          customerEmail,
          customerName,
          fulfilmentType,
          taxMode,
          Number(subtotal.toFixed(2)),
          Number(shippingTotal.toFixed(2)),
          taxTotal,
          total,
          stripeSessionId,
          expiresAt,
          now,
          now
        );

      for (const line of resolvedItems) {
        sqlite
          .prepare(
            `INSERT INTO order_items (id, order_id, product_id, product_name, unit_price, quantity)
             VALUES (?, ?, ?, ?, ?, ?)`
          )
          .run(`oi_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`, orderId, line.productId, line.productName, line.unitPrice, line.quantity);
        if (!line.isDigital) {
          sqlite.prepare('UPDATE products SET stock = MAX(0, stock - ?), updated_at = ? WHERE id = ?').run(line.quantity, now, line.productId);
        }
      }

      if (customerId) {
        linkPastGuestOrders(sqlite, customerId, customerEmail);
      }
    });
    tx();

    return {
      orderId,
      stripeSessionId,
      subtotal: Number(subtotal.toFixed(2)),
      discountTotal,
      shippingTotal: Number(shippingTotal.toFixed(2)),
      taxTotal,
      taxMode,
      total,
      fulfilmentType,
      expiresAt,
      newSession
    };
  });

  if (outcome.error) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.status || 400 });
  }

  const res = NextResponse.json(
    {
      ok: true,
      orderId: outcome.orderId,
      stripeSessionId: outcome.stripeSessionId,
      subtotal: outcome.subtotal,
      discountTotal: outcome.discountTotal,
      shippingTotal: outcome.shippingTotal,
      taxTotal: outcome.taxTotal,
      taxMode: outcome.taxMode,
      total: outcome.total,
      fulfilmentType: outcome.fulfilmentType,
      expiresAt: outcome.expiresAt,
      message: `Order ${outcome.orderId} (£${outcome.total.toFixed(2)}) created.`
    },
    { status: 201 }
  );

  if (outcome.newSession) {
    res.cookies.set(CUSTOMER_SESSION_COOKIE, outcome.newSession.token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 30 * 86400
    });
  }

  return res;
}

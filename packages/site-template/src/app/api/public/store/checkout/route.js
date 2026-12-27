import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { withSiteDb } from '../../../../../lib/site-loader.js';

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const items = Array.isArray(body?.items) ? body.items : [];
  if (items.length === 0) {
    return NextResponse.json({ error: 'Basket is empty.' }, { status: 400 });
  }

  const customerEmail = String(body?.email || 'guest@checkout.local').trim().toLowerCase();
  const customerName = String(body?.name || 'Guest Customer').trim();
  const fulfilmentType = body?.fulfilmentType === 'click_and_collect' ? 'click_and_collect' : 'shipping';

  const result = withSiteDb(({ sqlite }) => {
    const orderId = `ord_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const now = Date.now();
    const expiresAt = now + 30 * 60 * 1000;
    let subtotal = 0;
    const resolvedItems = [];

    for (const item of items) {
      const qty = Math.max(1, Number(item.quantity || 1));
      const product = sqlite.prepare('SELECT * FROM products WHERE id = ?').get(item.productId);
      if (!product) continue;
      subtotal += Number(product.price) * qty;
      resolvedItems.push({
        productId: product.id,
        productName: product.name,
        unitPrice: Number(product.price),
        quantity: qty
      });
    }

    if (resolvedItems.length === 0) {
      return null;
    }

    const storeSettings = sqlite.prepare('SELECT * FROM store_settings WHERE id = ?').get('default') || {};
    const freeThreshold = Number(storeSettings.free_shipping_threshold ?? 35);
    const shippingTotal = fulfilmentType === 'click_and_collect' || subtotal >= freeThreshold ? 0 : 4.5;
    const total = Number((subtotal + shippingTotal).toFixed(2));

    sqlite
      .prepare(
        `INSERT INTO orders (id, customer_email, customer_name, fulfilment_type, tax_mode, status, subtotal, shipping_total, tax_total, total, expires_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'awaiting_payment', ?, ?, 0, ?, ?, ?, ?)`
      )
      .run(orderId, customerEmail, customerName, fulfilmentType, storeSettings.tax_mode || 'no_vat', subtotal, shippingTotal, total, expiresAt, now, now);

    for (const line of resolvedItems) {
      sqlite
        .prepare(
          `INSERT INTO order_items (id, order_id, product_id, product_name, unit_price, quantity)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(`oi_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`, orderId, line.productId, line.productName, line.unitPrice, line.quantity);
    }

    return { orderId, total };
  });

  if (!result) {
    return NextResponse.json({ error: 'No valid products found in basket.' }, { status: 400 });
  }

  return NextResponse.json(
    {
      ok: true,
      orderId: result.orderId,
      total: result.total,
      message: `Order ${result.orderId} (£${result.total.toFixed(2)}) created — Stripe Connect checkout completes payment when connected.`
    },
    { status: 201 }
  );
}

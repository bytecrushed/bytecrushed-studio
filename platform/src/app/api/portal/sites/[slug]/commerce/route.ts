import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { getDb, siteSecrets } from '@/db';
import { recordAuditLog } from '@/lib/audit';
import {
  cleanupAbandonedOrders,
  getShippoLiveRates,
  purchaseShippoLabel,
  refundConnectedStripeOrder
} from '@/lib/commerce';
import { sendPlatformEmail } from '@/lib/email';
import { checkPortalSiteAccess, revalidateHostedClientSite, withPortalSiteDb } from '@/lib/site-access';
import { decryptSecret, encryptSecret } from '@/lib/vault';

function getDecryptedSiteSecret(siteId: string, keyName: string): string | null {
  const db = getDb();
  const row = db
    .select({ ciphertext: siteSecrets.ciphertext })
    .from(siteSecrets)
    .where(and(eq(siteSecrets.siteId, siteId), eq(siteSecrets.keyName, keyName)))
    .get();
  if (!row) return null;
  try {
    return decryptSecret(row.ciphertext, `site:${siteId}:key:${keyName}`);
  } catch {
    return null;
  }
}

function upsertEncryptedSiteSecret(siteId: string, keyName: string, plaintext: string, userId: string) {
  const db = getDb();
  const now = new Date();
  const ciphertext = encryptSecret(plaintext, `site:${siteId}:key:${keyName}`);
  const existing = db
    .select({ id: siteSecrets.id })
    .from(siteSecrets)
    .where(and(eq(siteSecrets.siteId, siteId), eq(siteSecrets.keyName, keyName)))
    .get();
  if (existing) {
    db.update(siteSecrets)
      .set({ ciphertext, updatedByUserId: userId, updatedAt: now })
      .where(eq(siteSecrets.id, existing.id))
      .run();
  } else {
    db.insert(siteSecrets)
      .values({
        id: `sec_${crypto.randomUUID()}`,
        siteId,
        keyName,
        ciphertext,
        updatedByUserId: userId,
        createdAt: now,
        updatedAt: now
      })
      .run();
  }
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug, 'store');
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const stripeAccountId = getDecryptedSiteSecret(access.site.id, 'STRIPE_CONNECT_ACCOUNT_ID');
  const hasShippoKey = Boolean(getDecryptedSiteSecret(access.site.id, 'SHIPPO_API_KEY'));

  const payload = withPortalSiteDb(access.site, ({ sqlite }) => {
    const products = sqlite.prepare('SELECT * FROM products ORDER BY created_at DESC').all();
    const variants = sqlite.prepare('SELECT * FROM product_variants').all();
    const orders = sqlite.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 150').all();
    const orderItems = sqlite.prepare('SELECT * FROM order_items').all();
    const shipments = sqlite.prepare('SELECT * FROM shipments ORDER BY created_at DESC').all();
    const storeSettings = sqlite.prepare("SELECT * FROM store_settings WHERE id = 'default'").get() || {
      currency: 'GBP',
      tax_mode: 'no_vat',
      vat_rate_percent: 20,
      click_and_collect_enabled: 1,
      free_shipping_threshold: 35
    };
    const shippingZones = sqlite.prepare('SELECT * FROM shipping_zones').all();
    const discounts = sqlite.prepare('SELECT * FROM discounts').all();
    const reviews = sqlite.prepare('SELECT * FROM reviews ORDER BY created_at DESC').all();

    const itemsByOrder = new Map<string, any[]>();
    for (const item of orderItems) {
      const list = itemsByOrder.get(item.order_id) || [];
      list.push(item);
      itemsByOrder.set(item.order_id, list);
    }

    const shipmentByOrder = new Map<string, any>();
    for (const sh of shipments) {
      if (!shipmentByOrder.has(sh.order_id)) shipmentByOrder.set(sh.order_id, sh);
    }

    const variantsByProduct = new Map<string, any[]>();
    for (const v of variants) {
      const list = variantsByProduct.get(v.product_id) || [];
      list.push(v);
      variantsByProduct.set(v.product_id, list);
    }

    // Build 7-day GBP revenue chart
    const today = new Date();
    const revenueChart = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date(today);
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - offset);
      const startMs = d.getTime();
      const endMs = startMs + 86400000;
      const rev = Number(
        sqlite
          .prepare(
            "SELECT COALESCE(SUM(total), 0) AS s FROM orders WHERE status IN ('paid','shipped','completed') AND created_at >= ? AND created_at < ?"
          )
          .get(startMs, endMs).s || 0
      );
      revenueChart.push({
        day: d.toLocaleDateString('en-GB', { weekday: 'short' }),
        revenue: Number(rev.toFixed(2))
      });
    }

    return {
      products: products.map((p: any) => ({ ...p, variants: variantsByProduct.get(p.id) || [] })),
      orders: orders.map((o: any) => ({
        ...o,
        items: itemsByOrder.get(o.id) || [],
        shipment: shipmentByOrder.get(o.id) || null
      })),
      storeSettings,
      shippingZones,
      discounts,
      reviews,
      revenueChart
    };
  });

  return NextResponse.json({
    ok: true,
    integrations: {
      stripeConnected: Boolean(stripeAccountId),
      stripeAccountMasked: stripeAccountId ? `${stripeAccountId.slice(0, 9)}…${stripeAccountId.slice(-4)}` : null,
      shippoConnected: hasShippoKey
    },
    ...payload
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug, 'store', { requireWrite: true });
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const body = await request.json().catch(() => ({}));
  const action = String(body?.action || '');
  const now = Date.now();

  if (action === 'update-settings') {
    const taxMode = ['no_vat', 'uk_vat_inclusive', 'stripe_tax'].includes(body.taxMode) ? body.taxMode : 'no_vat';
    const vatRatePercent = Math.max(0, Math.min(30, Number(body.vatRatePercent ?? 20)));
    const clickAndCollectEnabled = body.clickAndCollectEnabled !== false ? 1 : 0;
    const freeShippingThreshold = Math.max(0, Number(body.freeShippingThreshold ?? 35));

    withPortalSiteDb(access.site, ({ sqlite }) => {
      sqlite
        .prepare(
          `INSERT INTO store_settings (id, currency, tax_mode, vat_rate_percent, click_and_collect_enabled, free_shipping_threshold, updated_at)
           VALUES ('default', 'GBP', ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             tax_mode = excluded.tax_mode,
             vat_rate_percent = excluded.vat_rate_percent,
             click_and_collect_enabled = excluded.click_and_collect_enabled,
             free_shipping_threshold = excluded.free_shipping_threshold,
             updated_at = excluded.updated_at`
        )
        .run(taxMode, vatRatePercent, clickAndCollectEnabled, freeShippingThreshold, now);
    });

    if (typeof body.shippoApiKey === 'string' && body.shippoApiKey.trim().length > 5) {
      upsertEncryptedSiteSecret(access.site.id, 'SHIPPO_API_KEY', body.shippoApiKey.trim(), access.user.id);
    }

    await revalidateHostedClientSite(access.site.slug);
    return NextResponse.json({ ok: true, taxMode, vatRatePercent });
  }

  if (action === 'save-shipping-zone') {
    const id = String(body.id || `zone_${crypto.randomBytes(5).toString('hex')}`);
    const name = String(body.name || 'UK Standard').trim();
    const countries = Array.isArray(body.countries) ? body.countries : ['GB'];
    const flatRate = Math.max(0, Number(body.flatRate ?? 4.5));
    const freeOver = body.freeOver !== '' && body.freeOver !== null && body.freeOver !== undefined ? Number(body.freeOver) : null;

    withPortalSiteDb(access.site, ({ sqlite }) => {
      sqlite
        .prepare(
          `INSERT INTO shipping_zones (id, name, countries_json, flat_rate, free_over)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             name = excluded.name,
             countries_json = excluded.countries_json,
             flat_rate = excluded.flat_rate,
             free_over = excluded.free_over`
        )
        .run(id, name, JSON.stringify(countries), flatRate, freeOver);
    });
    return NextResponse.json({ ok: true, id }, { status: 201 });
  }

  if (action === 'delete-shipping-zone') {
    withPortalSiteDb(access.site, ({ sqlite }) => {
      sqlite.prepare('DELETE FROM shipping_zones WHERE id = ?').run(String(body.id || ''));
    });
    return NextResponse.json({ ok: true });
  }

  if (action === 'create-discount') {
    const code = String(body.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!code) return NextResponse.json({ error: 'Discount code required' }, { status: 400 });
    const type = body.type === 'fixed' ? 'fixed' : 'percent';
    const value = Math.max(1, Number(body.value || 10));
    const id = `disc_${crypto.randomBytes(5).toString('hex')}`;
    withPortalSiteDb(access.site, ({ sqlite }) => {
      sqlite
        .prepare(
          `INSERT INTO discounts (id, code, type, value, active)
           VALUES (?, ?, ?, ?, 1)
           ON CONFLICT(code) DO UPDATE SET type = excluded.type, value = excluded.value, active = 1`
        )
        .run(id, code, type, value);
    });
    return NextResponse.json({ ok: true, id, code }, { status: 201 });
  }

  if (action === 'delete-discount') {
    withPortalSiteDb(access.site, ({ sqlite }) => {
      sqlite.prepare('DELETE FROM discounts WHERE id = ?').run(String(body.id || ''));
    });
    return NextResponse.json({ ok: true });
  }

  if (action === 'create-variant') {
    const productId = String(body.productId || '').trim();
    const label = String(body.label || '').trim();
    if (!productId || !label) return NextResponse.json({ error: 'Product and variant label required' }, { status: 400 });
    const id = `var_${crypto.randomBytes(5).toString('hex')}`;
    withPortalSiteDb(access.site, ({ sqlite }) => {
      sqlite
        .prepare(
          `INSERT INTO product_variants (id, product_id, label, sku, price_delta, stock)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(id, productId, label, String(body.sku || ''), Number(body.priceDelta || 0), Math.max(0, Number(body.stock || 0)));
    });
    return NextResponse.json({ ok: true, id }, { status: 201 });
  }

  if (action === 'moderate-review') {
    const id = String(body.id || '');
    const approved = body.approved ? 1 : 0;
    withPortalSiteDb(access.site, ({ sqlite }) => {
      if (body.delete) sqlite.prepare('DELETE FROM reviews WHERE id = ?').run(id);
      else sqlite.prepare('UPDATE reviews SET approved = ? WHERE id = ?').run(approved, id);
    });
    return NextResponse.json({ ok: true });
  }

  if (action === 'quote-shippo') {
    const shippoApiKey = getDecryptedSiteSecret(access.site.id, 'SHIPPO_API_KEY');
    const quotes = await getShippoLiveRates({
      shippoApiKey,
      toCountry: String(body.toCountry || 'GB'),
      toPostcode: String(body.toPostcode || 'SW1A 1AA'),
      weightKg: Number(body.weightKg || 0.5)
    });
    return NextResponse.json({ ok: true, ...quotes });
  }

  if (action === 'ship-order') {
    const orderId = String(body.orderId || '').trim();
    if (!orderId) return NextResponse.json({ error: 'orderId required' }, { status: 400 });

    const shippoApiKey = getDecryptedSiteSecret(access.site.id, 'SHIPPO_API_KEY');
    const label = body.trackingNumber
      ? {
          mode: 'manual' as const,
          carrier: String(body.carrier || 'Royal Mail'),
          trackingNumber: String(body.trackingNumber).trim(),
          labelUrl: ''
        }
      : await purchaseShippoLabel({
          shippoApiKey,
          rateId: body.rateId ? String(body.rateId) : undefined,
          carrier: String(body.carrier || 'Royal Mail'),
          orderId
        });

    const order = withPortalSiteDb(access.site, ({ sqlite }) => {
      const existingOrder = sqlite.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
      if (!existingOrder) return null;

      sqlite
        .prepare(
          `INSERT INTO shipments (id, order_id, carrier, tracking_number, label_url, status, created_at)
           VALUES (?, ?, ?, ?, ?, 'shipped', ?)`
        )
        .run(`shp_${crypto.randomBytes(5).toString('hex')}`, orderId, label.carrier, label.trackingNumber, label.labelUrl || '', now);

      sqlite.prepare("UPDATE orders SET status = 'shipped', updated_at = ? WHERE id = ?").run(now, orderId);
      return existingOrder;
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    if (order.customer_email) {
      await sendPlatformEmail({
        to: order.customer_email,
        subject: `Your order ${orderId} from ${access.site.name} has shipped!`,
        text: `Good news — your order ${orderId} is on its way via ${label.carrier}.\nTracking number: ${label.trackingNumber}`,
        html: `<p>Good news — your order <strong>${orderId}</strong> from <strong>${access.site.name}</strong> has shipped via <strong>${label.carrier}</strong>.</p><p>Tracking number: <code>${label.trackingNumber}</code></p>`
      });
    }

    recordAuditLog({
      actorUserId: access.user.id,
      siteId: access.site.id,
      action: 'portal.commerce.order_shipped',
      metadata: { orderId, carrier: label.carrier, trackingNumber: label.trackingNumber }
    });

    return NextResponse.json({ ok: true, shipment: label });
  }

  if (action === 'approve-return-refund') {
    const orderId = String(body.orderId || '').trim();
    if (!orderId) return NextResponse.json({ error: 'orderId required' }, { status: 400 });

    const order = withPortalSiteDb(access.site, ({ sqlite }) =>
      sqlite.prepare('SELECT * FROM orders WHERE id = ?').get(orderId)
    );
    if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 });

    const stripeAccountId = getDecryptedSiteSecret(access.site.id, 'STRIPE_CONNECT_ACCOUNT_ID');
    const refund = await refundConnectedStripeOrder({
      stripeAccountId,
      stripeSessionId: order.stripe_session_id,
      amountGbp: Number(order.total || 0)
    });

    withPortalSiteDb(access.site, ({ sqlite }) => {
      const items = sqlite.prepare('SELECT product_id, quantity FROM order_items WHERE order_id = ?').all(orderId);
      for (const item of items) {
        if (item.product_id) {
          sqlite.prepare('UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?').run(item.quantity, now, item.product_id);
        }
      }
      sqlite.prepare("UPDATE orders SET status = 'refunded', updated_at = ? WHERE id = ?").run(now, orderId);
    });

    if (order.customer_email) {
      await sendPlatformEmail({
        to: order.customer_email,
        subject: `Refund confirmed for order ${orderId} — ${access.site.name}`,
        text: `Your return for order ${orderId} has been approved and a refund of £${Number(order.total).toFixed(2)} (ref ${refund.refundId}) has been issued.`,
        html: `<p>Your return for order <strong>${orderId}</strong> has been approved and a full refund of <strong>£${Number(order.total).toFixed(2)}</strong> (ref <code>${refund.refundId}</code>) has been issued.</p>`
      });
    }

    recordAuditLog({
      actorUserId: access.user.id,
      siteId: access.site.id,
      action: 'portal.commerce.return_refunded',
      metadata: { orderId, refundId: refund.refundId, amountGbp: refund.amountGbp }
    });

    return NextResponse.json({ ok: true, refund });
  }

  if (action === 'cleanup-abandoned') {
    const result = withPortalSiteDb(access.site, ({ sqlite }) => cleanupAbandonedOrders(sqlite));
    return NextResponse.json({ ok: true, ...result });
  }

  return NextResponse.json({ error: `Unknown commerce action: ${action}` }, { status: 400 });
}

import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { withSiteDb } from '../../../../../lib/site-loader.js';
import { linkPastGuestOrders } from '../../../../../lib/customer-auth.js';
import { dispatchOutboundWebhooks } from '../../../../../lib/integrations.js';

function verifyStripeSignature(rawBody, sigHeader, secret) {
  if (!secret || !sigHeader) return false;
  const parts = Object.fromEntries(
    sigHeader.split(',').map((pair) => {
      const [k, v] = pair.split('=');
      return [k?.trim(), v?.trim()];
    })
  );
  const timestamp = parts.t;
  const providedSig = parts.v1;
  if (!timestamp || !providedSig) return false;
  // Reject webhooks older than 5 minutes
  if (Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp)) > 300) {
    return false;
  }
  const signedPayload = `${timestamp}.${rawBody}`;
  const expected = crypto.createHmac('sha256', secret).update(signedPayload).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(providedSig);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function POST(request) {
  const rawBody = await request.text();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || '';
  const sigHeader = request.headers.get('stripe-signature') || '';

  if (webhookSecret && !verifyStripeSignature(rawBody, sigHeader, webhookSecret)) {
    return NextResponse.json({ error: 'Invalid Stripe webhook signature' }, { status: 400 });
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const now = Date.now();
  if (event.type === 'checkout.session.completed') {
    const session = event.data?.object || {};
    const orderId = session.metadata?.orderId || null;
    const sessionId = session.id || null;
    const taxAmountGbp = session.total_details?.amount_tax ? Number(session.total_details.amount_tax) / 100 : null;

    await withSiteDb(async ({ sqlite }) => {
      const order = orderId
        ? sqlite.prepare('SELECT * FROM orders WHERE id = ?').get(orderId)
        : sessionId
          ? sqlite.prepare('SELECT * FROM orders WHERE stripe_session_id = ?').get(sessionId)
          : null;
      if (!order) return;

      sqlite
        .prepare(
          `UPDATE orders
           SET status = 'paid',
               tax_total = COALESCE(?, tax_total),
               expires_at = NULL,
               updated_at = ?
           WHERE id = ?`
        )
        .run(taxAmountGbp, now, order.id);

      const customer = sqlite.prepare('SELECT id, email FROM customers WHERE LOWER(email) = ?').get(String(order.customer_email || '').toLowerCase());
      if (customer) {
        linkPastGuestOrders(sqlite, customer.id, customer.email);
      }

      await dispatchOutboundWebhooks(sqlite, 'order.paid', {
        orderId: order.id,
        customerEmail: order.customer_email,
        total: order.total,
        fulfilmentType: order.fulfilment_type
      });
    });
  } else if (event.type === 'charge.refunded') {
    const obj = event.data?.object || {};
    const orderId = obj.metadata?.orderId;
    if (orderId) {
      withSiteDb(({ sqlite }) => {
        sqlite.prepare("UPDATE orders SET status = 'refunded', updated_at = ? WHERE id = ?").run(now, orderId);
      });
    }
  }

  return NextResponse.json({ received: true });
}

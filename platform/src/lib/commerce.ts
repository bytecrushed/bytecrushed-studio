import crypto from 'node:crypto';
import Stripe from 'stripe';
import { getSetting } from '@/lib/platform-settings';

export type UkTaxMode = 'no_vat' | 'uk_vat_inclusive' | 'stripe_tax';

export interface ShippingQuote {
  id: string;
  provider: 'simple' | 'click_and_collect' | 'shippo';
  carrier: string;
  service: string;
  amountGbp: number;
  estimatedDays: string;
}

export interface UkOrderCalculation {
  subtotal: number;
  discountTotal: number;
  shippingTotal: number;
  taxTotal: number;
  total: number;
  taxMode: UkTaxMode;
  vatIncludedLabel: string;
}

/**
 * 3-Mode UK Tax Calculator:
 * 1. no_vat            — Sole trader / under £90k threshold (no VAT charged or shown)
 * 2. uk_vat_inclusive  — UK VAT registered; prices include VAT (e.g. 20%), VAT portion extracted cleanly
 * 3. stripe_tax        — Automatic Stripe Tax computed at Checkout
 */
export function calculateUkOrderTotals({
  subtotal,
  discountTotal = 0,
  shippingTotal = 0,
  taxMode = 'no_vat',
  vatRatePercent = 20
}: {
  subtotal: number;
  discountTotal?: number;
  shippingTotal?: number;
  taxMode?: UkTaxMode;
  vatRatePercent?: number;
}): UkOrderCalculation {
  const cleanSubtotal = Math.max(0, Number(subtotal || 0));
  const cleanDiscount = Math.min(cleanSubtotal, Math.max(0, Number(discountTotal || 0)));
  const netGoods = Math.max(0, cleanSubtotal - cleanDiscount);
  const cleanShipping = Math.max(0, Number(shippingTotal || 0));
  const taxableBase = netGoods + cleanShipping;

  if (taxMode === 'uk_vat_inclusive') {
    const rate = Math.max(0, Number(vatRatePercent || 20)) / 100;
    const extractedVat = rate > 0 ? taxableBase - taxableBase / (1 + rate) : 0;
    return {
      subtotal: Number(cleanSubtotal.toFixed(2)),
      discountTotal: Number(cleanDiscount.toFixed(2)),
      shippingTotal: Number(cleanShipping.toFixed(2)),
      taxTotal: Number(extractedVat.toFixed(2)),
      total: Number(taxableBase.toFixed(2)),
      taxMode,
      vatIncludedLabel: `Includes ${vatRatePercent}% UK VAT (£${extractedVat.toFixed(2)})`
    };
  }

  if (taxMode === 'stripe_tax') {
    return {
      subtotal: Number(cleanSubtotal.toFixed(2)),
      discountTotal: Number(cleanDiscount.toFixed(2)),
      shippingTotal: Number(cleanShipping.toFixed(2)),
      taxTotal: 0,
      total: Number(taxableBase.toFixed(2)),
      taxMode,
      vatIncludedLabel: 'Tax calculated automatically at Stripe Checkout'
    };
  }

  return {
    subtotal: Number(cleanSubtotal.toFixed(2)),
    discountTotal: Number(cleanDiscount.toFixed(2)),
    shippingTotal: Number(cleanShipping.toFixed(2)),
    taxTotal: 0,
    total: Number(taxableBase.toFixed(2)),
    taxMode: 'no_vat',
    vatIncludedLabel: 'Not VAT registered'
  };
}

export function quoteSimpleShipping({
  subtotal,
  country = 'GB',
  fulfilmentType = 'shipping',
  zones = [],
  clickAndCollectEnabled = true,
  freeShippingThreshold = 35
}: {
  subtotal: number;
  country?: string;
  fulfilmentType?: 'shipping' | 'click_and_collect';
  zones?: Array<{ id: string; name: string; countries_json?: string; countriesJson?: string; flat_rate?: number; flatRate?: number; free_over?: number | null; freeOver?: number | null }>;
  clickAndCollectEnabled?: boolean;
  freeShippingThreshold?: number;
}): ShippingQuote[] {
  const quotes: ShippingQuote[] = [];
  if (clickAndCollectEnabled) {
    quotes.push({
      id: 'click_and_collect',
      provider: 'click_and_collect',
      carrier: 'Local Store',
      service: 'Click & Collect',
      amountGbp: 0,
      estimatedDays: 'Same / next working day'
    });
  }

  if (fulfilmentType === 'click_and_collect') {
    return quotes;
  }

  const upperCountry = String(country || 'GB').toUpperCase();
  const matchedZone = zones.find((z) => {
    try {
      const list = JSON.parse(z.countries_json || z.countriesJson || '["GB"]');
      return Array.isArray(list) && (list.includes(upperCountry) || list.includes('*'));
    } catch {
      return false;
    }
  });

  if (matchedZone) {
    const flat = Number(matchedZone.flat_rate ?? matchedZone.flatRate ?? 4.5);
    const freeOver = matchedZone.free_over ?? matchedZone.freeOver ?? freeShippingThreshold;
    const isFree = freeOver !== null && freeOver !== undefined && subtotal >= Number(freeOver);
    quotes.push({
      id: matchedZone.id,
      provider: 'simple',
      carrier: upperCountry === 'GB' ? 'Royal Mail' : 'International Tracked',
      service: matchedZone.name,
      amountGbp: isFree ? 0 : Number(flat.toFixed(2)),
      estimatedDays: upperCountry === 'GB' ? '2–3 working days' : '5–10 working days'
    });
  } else {
    const isUk = upperCountry === 'GB';
    const isFree = isUk && subtotal >= Number(freeShippingThreshold || 35);
    quotes.push({
      id: isUk ? 'uk_standard' : 'intl_standard',
      provider: 'simple',
      carrier: isUk ? 'Royal Mail' : 'International Courier',
      service: isUk ? 'UK Tracked 48' : 'International Tracked',
      amountGbp: isFree ? 0 : isUk ? 4.5 : 14.5,
      estimatedDays: isUk ? '2–3 working days' : '5–10 working days'
    });
  }

  return quotes;
}

export async function getShippoLiveRates({
  shippoApiKey,
  toCountry = 'GB',
  toPostcode = 'SW1A 1AA',
  weightKg = 0.5,
  fetchImpl = fetch
}: {
  shippoApiKey?: string | null;
  toCountry?: string;
  toPostcode?: string;
  weightKg?: number;
  fetchImpl?: typeof fetch;
}): Promise<{ mode: 'live' | 'simulated'; rates: ShippingQuote[] }> {
  const key = shippoApiKey?.trim();
  if (!key) {
    const isUk = String(toCountry || 'GB').toUpperCase() === 'GB';
    return {
      mode: 'simulated',
      rates: isUk
        ? [
            { id: 'shippo_rm48', provider: 'shippo', carrier: 'Royal Mail', service: 'Tracked 48', amountGbp: 3.95, estimatedDays: '2–3 working days' },
            { id: 'shippo_rm24', provider: 'shippo', carrier: 'Royal Mail', service: 'Tracked 24', amountGbp: 5.45, estimatedDays: '1–2 working days' },
            { id: 'shippo_dpd', provider: 'shippo', carrier: 'DPD UK', service: 'Next Day Parcel', amountGbp: 7.95, estimatedDays: 'Next working day' },
            { id: 'shippo_evri', provider: 'shippo', carrier: 'Evri', service: 'Standard Courier', amountGbp: 3.49, estimatedDays: '2–4 working days' }
          ]
        : [
            { id: 'shippo_rm_intl', provider: 'shippo', carrier: 'Royal Mail', service: 'International Tracked', amountGbp: 12.95, estimatedDays: '5–7 working days' },
            { id: 'shippo_dhl', provider: 'shippo', carrier: 'DHL Express', service: 'Worldwide Express', amountGbp: 24.5, estimatedDays: '2–4 working days' }
          ]
    };
  }

  const res = await fetchImpl('https://api.goshippo.com/shipments/', {
    method: 'POST',
    headers: {
      Authorization: `ShippoToken ${key}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      address_from: { name: 'Dispatch', street1: '1 High Street', city: 'London', zip: 'EC1A 1BB', country: 'GB' },
      address_to: { name: 'Customer', street1: 'Customer Address', city: 'London', zip: toPostcode, country: toCountry },
      parcels: [{ length: '20', width: '15', height: '10', distance_unit: 'cm', weight: String(weightKg), mass_unit: 'kg' }],
      async: false
    })
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !Array.isArray(json.rates)) {
    throw new Error(json?.detail || 'Failed to fetch live Shippo rates');
  }

  return {
    mode: 'live',
    rates: json.rates.slice(0, 6).map((r: any) => ({
      id: r.object_id,
      provider: 'shippo' as const,
      carrier: r.provider || 'Courier',
      service: r.servicelevel?.name || 'Tracked',
      amountGbp: Number(r.amount || 0),
      estimatedDays: r.estimated_days ? `${r.estimated_days} working days` : '2–4 working days'
    }))
  };
}

export async function purchaseShippoLabel({
  shippoApiKey,
  rateId,
  carrier = 'Royal Mail',
  orderId,
  fetchImpl = fetch
}: {
  shippoApiKey?: string | null;
  rateId?: string;
  carrier?: string;
  orderId: string;
  fetchImpl?: typeof fetch;
}): Promise<{ mode: 'live' | 'simulated'; carrier: string; trackingNumber: string; labelUrl: string }> {
  const key = shippoApiKey?.trim();
  if (!key || !rateId || rateId.startsWith('shippo_')) {
    const suffix = crypto.createHash('sha256').update(`${orderId}:${Date.now()}`).digest('hex').slice(0, 9).toUpperCase();
    const trackingNumber = carrier.toLowerCase().includes('dpd')
      ? `DPD${suffix}GB`
      : carrier.toLowerCase().includes('evri')
        ? `EVR${suffix}GB`
        : `RM${suffix}GB`;
    return {
      mode: 'simulated',
      carrier,
      trackingNumber,
      labelUrl: `https://labels.bytecrushed.test/${encodeURIComponent(trackingNumber)}.pdf`
    };
  }

  const res = await fetchImpl('https://api.goshippo.com/transactions/', {
    method: 'POST',
    headers: {
      Authorization: `ShippoToken ${key}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ rate: rateId, label_file_type: 'PDF', async: false })
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.status !== 'SUCCESS') {
    throw new Error(json?.messages?.[0]?.text || 'Shippo label purchase failed');
  }
  return {
    mode: 'live',
    carrier: json.rate?.provider || carrier,
    trackingNumber: json.tracking_number,
    labelUrl: json.label_url
  };
}

export function buildStripeConnectOAuthUrl({
  slug,
  redirectUri,
  state
}: {
  slug: string;
  redirectUri: string;
  state: string;
}): { mode: 'live' | 'simulated'; url: string } {
  const clientId = getSetting('stripe.connectClientId') || process.env.STRIPE_CONNECT_CLIENT_ID?.trim();
  if (!clientId) {
    const simulatedCode = `ac_sim_${crypto.randomBytes(8).toString('hex')}`;
    const url = `${redirectUri}?code=${encodeURIComponent(simulatedCode)}&state=${encodeURIComponent(state)}&slug=${encodeURIComponent(slug)}`;
    return { mode: 'simulated', url };
  }
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    scope: 'read_write',
    redirect_uri: redirectUri,
    state
  });
  return {
    mode: 'live',
    url: `https://connect.stripe.com/oauth/authorize?${params.toString()}`
  };
}

export async function exchangeStripeConnectOAuthCode(code: string): Promise<{
  mode: 'live' | 'simulated';
  stripeAccountId: string;
}> {
  const secretKey = getSetting('stripe.secretKey') || process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey || code.startsWith('ac_sim_')) {
    return {
      mode: 'simulated',
      stripeAccountId: `acct_${crypto.createHash('sha256').update(code).digest('hex').slice(0, 16)}`
    };
  }
  const stripe = new Stripe(secretKey);
  const res = await stripe.oauth.token({ grant_type: 'authorization_code', code });
  if (!res.stripe_user_id) {
    throw new Error('Stripe Connect did not return a connected account ID');
  }
  return { mode: 'live', stripeAccountId: res.stripe_user_id };
}

export async function refundConnectedStripeOrder({
  stripeAccountId,
  stripeSessionId,
  amountGbp
}: {
  stripeAccountId?: string | null;
  stripeSessionId?: string | null;
  amountGbp: number;
}): Promise<{ mode: 'live' | 'simulated'; refundId: string; amountGbp: number }> {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey || !stripeAccountId || !stripeSessionId || stripeAccountId.startsWith('acct_')) {
    // Only invoke live Stripe API when a real Stripe key AND real cs_live/cs_test session ID exist
    if (!secretKey || !stripeSessionId || !stripeSessionId.startsWith('cs_')) {
      return {
        mode: 'simulated',
        refundId: `re_sim_${crypto.randomBytes(8).toString('hex')}`,
        amountGbp
      };
    }
  }

  const stripe = new Stripe(secretKey!);
  const opts = stripeAccountId ? { stripeAccount: stripeAccountId } : undefined;
  const session = await stripe.checkout.sessions.retrieve(stripeSessionId!, opts);
  const paymentIntent = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
  if (!paymentIntent) {
    throw new Error('No Stripe payment intent found on this order');
  }
  const refund = await stripe.refunds.create(
    { payment_intent: paymentIntent, amount: Math.round(amountGbp * 100) },
    opts
  );
  return { mode: 'live', refundId: refund.id, amountGbp };
}

/**
 * Cancels unpaid `awaiting_payment` orders older than their 30-min `expires_at` window
 * and restores product stock cleanly.
 */
export function cleanupAbandonedOrders(sqlite: any, nowMs = Date.now()): { cancelledCount: number; cancelledIds: string[] } {
  const expired = sqlite
    .prepare(
      `SELECT id FROM orders
       WHERE status = 'awaiting_payment' AND expires_at IS NOT NULL AND expires_at <= ?`
    )
    .all(nowMs) as Array<{ id: string }>;

  if (expired.length === 0) {
    return { cancelledCount: 0, cancelledIds: [] };
  }

  const tx = sqlite.transaction(() => {
    for (const row of expired) {
      const items = sqlite
        .prepare('SELECT product_id, quantity FROM order_items WHERE order_id = ?')
        .all(row.id) as Array<{ product_id: string | null; quantity: number }>;
      for (const item of items) {
        if (item.product_id) {
          sqlite
            .prepare('UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?')
            .run(item.quantity, nowMs, item.product_id);
        }
      }
      sqlite
        .prepare("UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ?")
        .run(nowMs, row.id);
    }
  });
  tx();

  return { cancelledCount: expired.length, cancelledIds: expired.map((e) => e.id) };
}

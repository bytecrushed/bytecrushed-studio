import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, siteMemberships, sites, user as userTable } from '@/db';
import { recordAuditLog } from '@/lib/audit';
import { sendPlatformEmail } from '@/lib/email';
import { getSetting } from '@/lib/platform-settings';
import { restoreSiteMailboxes } from '@/lib/email-hosting';

function verifyStripeSig(rawBody: string, header: string, secret: string): boolean {
  if (!secret || !header) return false;
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=')));
  if (!parts.t || !parts.v1) return false;
  if (Math.abs(Math.floor(Date.now() / 1000) - Number(parts.t)) > 300) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${parts.t}.${rawBody}`).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(parts.v1);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const secret = getSetting('stripe.platformWebhookSecret');
  const sig = request.headers.get('stripe-signature') || '';
  if (secret && !verifyStripeSig(rawBody, sig, secret)) {
    return NextResponse.json({ error: 'Invalid Stripe platform webhook signature' }, { status: 400 });
  }

  let event: any;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const db = getDb();
  const obj = event.data?.object || {};
  const subId = obj.subscription || obj.id || null;
  const siteId = obj.metadata?.siteId || null;

  const site = siteId
    ? db.select().from(sites).where(eq(sites.id, siteId)).get()
    : subId
      ? db.select().from(sites).where(eq(sites.stripeSubscriptionId, subId)).get()
      : null;

  if (!site) {
    return NextResponse.json({ received: true, matched: false });
  }

  const now = new Date();
  if (event.type === 'invoice.payment_failed') {
    db.update(sites)
      .set({ status: 'past_due', pastDueSince: site.pastDueSince || now, updatedAt: now })
      .where(eq(sites.id, site.id))
      .run();

    const owners = db
      .select({ email: userTable.email })
      .from(siteMemberships)
      .innerJoin(userTable, eq(siteMemberships.userId, userTable.id))
      .where(eq(siteMemberships.siteId, site.id))
      .all();
    if (owners.length > 0) {
      await sendPlatformEmail({
        to: owners.map((o) => o.email),
        subject: `Action needed: Payment failed for ${site.name} (14-day grace period active)`,
        text: `We could not collect your hosting payment for ${site.name}. Your site remains online for a 14-day grace period — please update your card in bytecrushed workspace.`,
        html: `<p>We could not collect your hosting payment for <strong>${site.name}</strong>. Your site stays online for a 14-day grace period while you update your payment card in bytecrushed workspace.</p>`
      });
    }
    recordAuditLog({ siteId: site.id, action: 'billing.invoice.payment_failed' });
  } else if (event.type === 'invoice.paid') {
    db.update(sites)
      .set({ status: 'active', pastDueSince: null, updatedAt: now })
      .where(eq(sites.id, site.id))
      .run();
    await restoreSiteMailboxes(site.id);
    recordAuditLog({ siteId: site.id, action: 'billing.invoice.paid' });
  } else if (event.type === 'customer.subscription.deleted') {
    db.update(sites)
      .set({ status: 'suspended', updatedAt: now })
      .where(eq(sites.id, site.id))
      .run();
    recordAuditLog({ siteId: site.id, action: 'billing.subscription.deleted' });
  }

  return NextResponse.json({ received: true, matched: true, siteSlug: site.slug });
}

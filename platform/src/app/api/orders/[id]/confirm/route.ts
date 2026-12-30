import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { eq } from 'drizzle-orm';
import { getDb, projectOrders } from '@/db';
import { getAppBaseUrl, provisionSiteFromOrder } from '@/lib/orders';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const url = new URL(request.url);
  const sessionId = url.searchParams.get('session_id');
  const source = url.searchParams.get('source') === 'portal' ? 'portal' : 'public';
  const baseUrl = getAppBaseUrl();
  const redirectBase = source === 'portal' ? `${baseUrl}/portal` : `${baseUrl}/start`;

  try {
    const db = getDb();
    const order = db.select().from(projectOrders).where(eq(projectOrders.id, id)).get();
    if (!order) {
      return NextResponse.redirect(`${redirectBase}?checkout=error`);
    }

    const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();
    if (stripeKey && sessionId) {
      const stripe = new Stripe(stripeKey);
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      if (session.payment_status !== 'paid') {
        return NextResponse.redirect(`${redirectBase}?checkout=cancelled&order=${encodeURIComponent(id)}`);
      }
    }

    db.update(projectOrders)
      .set({ paymentStatus: 'paid', updatedAt: new Date() })
      .where(eq(projectOrders.id, id))
      .run();

    const provisioned = provisionSiteFromOrder({ orderId: id });
    const target =
      source === 'portal'
        ? `${baseUrl}/portal?order=${encodeURIComponent(id)}&created=${encodeURIComponent(provisioned.site.slug)}`
        : `${baseUrl}/start?checkout=success&ref=${encodeURIComponent(id)}&slug=${encodeURIComponent(provisioned.site.slug)}`;

    return NextResponse.redirect(target);
  } catch {
    return NextResponse.redirect(`${redirectBase}?checkout=error`);
  }
}

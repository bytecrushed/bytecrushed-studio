import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { z } from 'zod';
import { enquiries, getDb } from '@/db';
import { getEffectivePricing, getSetting } from '@/lib/platform-settings';

const starterCheckoutSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(120),
  email: z.string().trim().email('Please enter a valid email'),
  businessName: z.string().trim().min(2, 'Please enter your business name').max(140),
  carePlan: z.enum(['essential', 'commerce']).default('essential'),
  notes: z.string().trim().max(2000).optional().default('')
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = starterCheckoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid checkout input' },
        { status: 400 }
      );
    }

    const { name, email, businessName, carePlan, notes } = parsed.data;
    const db = getDb();
    const enquiryId = `enq_${crypto.randomUUID()}`;
    const pricing = getEffectivePricing();
    const storeAddon = pricing.addons.find((a) => a.id === 'store');
    const care =
      carePlan === 'commerce'
        ? { label: 'Professional Shop Care', monthlyGbp: pricing.baseMonthlyGbp + (storeAddon?.monthlyGbp ?? 25) }
        : { label: 'Essential Care & Workspace', monthlyGbp: pricing.baseMonthlyGbp };

    db.insert(enquiries)
      .values({
        id: enquiryId,
        name,
        email: email.toLowerCase(),
        businessName,
        phone: '',
        packageInterest: 'essential',
        budget: `£${pricing.baseBuildGbp} + £${care.monthlyGbp}/mo (${care.label})`,
        message: notes || 'Self-serve Essential Website checkout initiated.',
        status: 'new',
        createdAt: new Date()
      })
      .run();

    const stripeKey = getSetting('stripe.secretKey');
    const baseUrl = (
      getSetting('site.appUrl') ||
      getSetting('security.betterAuthUrl') ||
      'http://localhost:3000'
    ).replace(/\/+$/, '');

    if (stripeKey) {
      const stripe = new Stripe(stripeKey);
      const priceId = getSetting('stripe.starterPriceId');
      const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = priceId
        ? [{ price: priceId, quantity: 1 }]
        : [
            {
              quantity: 1,
              price_data: {
                currency: 'gbp',
                unit_amount: pricing.baseBuildGbp * 100,
                product_data: {
                  name: `bytecrushed Starter Website — ${businessName}`,
                  description: `Fixed-price UK brochure website + ${care.label} onboarding`
                }
              }
            }
          ];

      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        customer_email: email,
        line_items: lineItems,
        success_url: `${baseUrl}/start?checkout=success&ref=${encodeURIComponent(enquiryId)}`,
        cancel_url: `${baseUrl}/start?checkout=cancelled`,
        metadata: {
          enquiry_id: enquiryId,
          business_name: businessName,
          care_plan: carePlan
        }
      });

      return NextResponse.json({
        ok: true,
        mode: 'stripe',
        checkoutUrl: session.url,
        enquiryId
      });
    }

    return NextResponse.json(
      {
        ok: true,
        mode: 'reservation',
        enquiryId,
        message:
          'Your Starter Package slot has been reserved. Create your bytecrushed account or sign in to track onboarding while we send your invoice link.'
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Could not start checkout' },
      { status: 500 }
    );
  }
}

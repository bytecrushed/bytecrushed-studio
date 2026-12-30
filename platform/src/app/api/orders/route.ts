import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { enquiries, getDb, projectOrders } from '@/db';
import { getServerAuthContext } from '@/lib/guards';
import { calculateQuote } from '@/lib/pricing';
import { getAppBaseUrl, provisionSiteFromOrder } from '@/lib/orders';
import { getBoolSetting, getEffectivePricing, getSetting } from '@/lib/platform-settings';

const createOrderSchema = z.object({
  businessName: z.string().trim().min(2, 'Please enter your business name').max(140),
  industry: z.enum(['trade', 'shop', 'salon', 'cafe', 'agency']).default('trade'),
  businessSummary: z.string().trim().max(600).optional().default(''),
  selectedModules: z.array(z.enum(['store', 'booking', 'events', 'blog', 'jobs'])).default([]),
  customRequest: z.string().trim().max(2000).optional().default(''),
  presetId: z.string().trim().min(2).max(60).default('swiss-minimal'),
  brandColor: z.string().trim().max(20).optional().default(''),
  domainPreference: z.string().trim().max(180).optional().default(''),
  emailSeatsStandard: z.number().int().min(0).max(200).optional().default(0),
  emailSeatsPro: z.number().int().min(0).max(200).optional().default(0),
  currentEmailProvider: z.string().trim().max(60).optional().default(''),
  customerName: z.string().trim().min(2, 'Please enter your name').max(120),
  customerEmail: z.string().trim().email('Please enter a valid email address'),
  customerPhone: z.string().trim().max(40).optional().default(''),
  notes: z.string().trim().max(2000).optional().default(''),
  checkoutAction: z.enum(['pay_now', 'reserve', 'custom_quote']).default('pay_now'),
  source: z.enum(['public', 'portal']).optional().default('public')
});

export async function POST(request: Request) {
  try {
    if (!getBoolSetting('site.ordersOpen')) {
      return NextResponse.json(
        { error: 'New website orders are temporarily paused. Please check back soon.' },
        { status: 503 }
      );
    }

    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Please check your project details' },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const { user } = await getServerAuthContext();
    const stripeKey = getSetting('stripe.secretKey');
    const quote = calculateQuote({
      selectedModules: data.selectedModules,
      customRequest: data.customRequest,
      pricing: getEffectivePricing(),
      emailSeatsStandard: data.emailSeatsStandard,
      emailSeatsPro: data.emailSeatsPro
    });

    const db = getDb();
    const now = new Date();
    const orderId = `ord_${crypto.randomUUID()}`;
    const normalizedEmail = data.customerEmail.toLowerCase();

    const initialPaymentStatus =
      data.checkoutAction === 'custom_quote'
        ? 'pending_quote'
        : data.checkoutAction === 'reserve'
          ? 'reserved'
          : 'reserved';

    const initialPaymentMode =
      data.checkoutAction === 'custom_quote'
        ? 'custom_quote'
        : data.checkoutAction === 'reserve'
          ? 'invoice_reservation'
          : stripeKey
            ? 'stripe'
            : 'test_card';

    db.insert(projectOrders)
      .values({
        id: orderId,
        userId: user?.id || null,
        siteId: null,
        siteSlug: null,
        customerName: data.customerName,
        customerEmail: normalizedEmail,
        customerPhone: data.customerPhone,
        businessName: data.businessName,
        industry: data.industry,
        presetId: data.presetId,
        brandColor: data.brandColor,
        domainPreference: data.domainPreference,
        emailSeatsStandard: quote.emailSeatsStandard,
        emailSeatsPro: quote.emailSeatsPro,
        currentEmailProvider: data.currentEmailProvider,
        businessSummary: data.businessSummary,
        selectedModulesJson: JSON.stringify(data.selectedModules),
        customRequest: data.customRequest,
        planTier: quote.planTier,
        buildPriceGbp: quote.buildPriceGbp,
        monthlyPriceGbp: quote.monthlyPriceGbp,
        dueTodayGbp: quote.dueTodayGbp,
        buyoutPriceGbp: quote.buyoutPriceGbp,
        paymentStatus: initialPaymentStatus,
        paymentMode: initialPaymentMode,
        stripeSessionId: null,
        claimUrl: null,
        notes: data.notes,
        createdAt: now,
        updatedAt: now
      })
      .run();

    // Also mirror into legacy enquiries inbox for complete visibility
    const addonNames = quote.selectedAddons.map((a) => a.shortName).join(', ');
    db.insert(enquiries)
      .values({
        id: `enq_${crypto.randomUUID()}`,
        name: data.customerName,
        email: normalizedEmail,
        businessName: data.businessName,
        phone: data.customerPhone,
        packageInterest: quote.planTier,
        budget: `£${quote.buildPriceGbp} build + £${quote.monthlyPriceGbp}/mo (£${quote.dueTodayGbp} due today)`,
        message: [
          `Order ${orderId} (${data.checkoutAction})`,
          addonNames ? `Add-ons: ${addonNames}` : 'Essential Base Website',
          data.customRequest ? `Custom request: ${data.customRequest}` : '',
          data.notes ? `Notes: ${data.notes}` : ''
        ]
          .filter(Boolean)
          .join(' · '),
        status: data.checkoutAction === 'pay_now' ? 'won' : 'new',
        createdAt: now
      })
      .run();

    // Custom quote or pay-by-invoice reservation
    if (data.checkoutAction === 'custom_quote' || data.checkoutAction === 'reserve') {
      return NextResponse.json(
        {
          ok: true,
          mode: data.checkoutAction === 'custom_quote' ? 'custom_quote' : 'reservation',
          orderId,
          quote,
          paymentStatus: initialPaymentStatus,
          message:
            data.checkoutAction === 'custom_quote'
              ? 'Your specification and custom feature request have been received. We will review and send a clear fixed-price quote within one UK working day.'
              : 'Your website slot and specification are saved. We will send your payment link shortly — or you can track progress in bytecrushed workspace.'
        },
        { status: 201 }
      );
    }

    // Direct Payment flow: live Stripe Checkout if configured, else Groundwork Test Payment + auto pre-generation
    const baseUrl = getAppBaseUrl();
    const returnBase = data.source === 'portal' ? `${baseUrl}/workspace/new` : `${baseUrl}/start`;

    if (stripeKey) {
      const stripe = new Stripe(stripeKey);
      const baseCareMonthlyGbp = quote.baseMonthlyGbp + quote.addonsMonthlyGbp;
      const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [
        {
          quantity: 1,
          price_data: {
            currency: 'gbp',
            unit_amount: quote.buildPriceGbp * 100,
            product_data: {
              name: `bytecrushed ${quote.planLabel} Website Build — ${data.businessName}`,
              description:
                quote.selectedAddons.length > 0
                  ? `Base build (£${quote.baseBuildGbp}) + ${quote.selectedAddons.map((a) => a.shortName).join(', ')}`
                  : 'Custom UK website build with bytecrushed workspace'
            }
          }
        },
        {
          quantity: 1,
          price_data: {
            currency: 'gbp',
            unit_amount: baseCareMonthlyGbp * 100,
            recurring: { interval: 'month' },
            product_data: {
              name: `Managed Care & Workspace (${quote.planLabel})`,
              description: `Managed UK hosting, security, backups & bytecrushed workspace (£${baseCareMonthlyGbp}/mo)`
            }
          }
        }
      ];

      if (quote.emailSeatsStandard > 0) {
        const stdPriceId = process.env.STRIPE_EMAIL_STANDARD_PRICE_ID?.trim();
        lineItems.push(
          stdPriceId
            ? { price: stdPriceId, quantity: quote.emailSeatsStandard }
            : {
                quantity: quote.emailSeatsStandard,
                price_data: {
                  currency: 'gbp',
                  unit_amount: 400,
                  recurring: { interval: 'month' },
                  product_data: {
                    name: 'Business Email — Standard (10 GB)',
                    description: 'Managed IMAP/SMTP mailbox + branded webmail'
                  }
                }
              }
        );
      }

      if (quote.emailSeatsPro > 0) {
        const proPriceId = process.env.STRIPE_EMAIL_PRO_PRICE_ID?.trim();
        lineItems.push(
          proPriceId
            ? { price: proPriceId, quantity: quote.emailSeatsPro }
            : {
                quantity: quote.emailSeatsPro,
                price_data: {
                  currency: 'gbp',
                  unit_amount: 800,
                  recurring: { interval: 'month' },
                  product_data: {
                    name: 'Business Email — Pro (50 GB)',
                    description: 'High-storage managed IMAP/SMTP mailbox + branded webmail'
                  }
                }
              }
        );
      }

      const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        customer_email: normalizedEmail,
        line_items: lineItems,
        success_url: `${baseUrl}/api/orders/${encodeURIComponent(orderId)}/confirm?session_id={CHECKOUT_SESSION_ID}&source=${data.source}`,
        cancel_url: `${returnBase}?checkout=cancelled&order=${encodeURIComponent(orderId)}`,
        metadata: {
          order_id: orderId,
          business_name: data.businessName,
          plan_tier: quote.planTier,
          email_seats_standard: String(quote.emailSeatsStandard),
          email_seats_pro: String(quote.emailSeatsPro)
        }
      });

      db.update(projectOrders)
        .set({ stripeSessionId: session.id, updatedAt: new Date() })
        .where(eq(projectOrders.id, orderId))
        .run();

      return NextResponse.json({
        ok: true,
        mode: 'stripe',
        checkoutUrl: session.url,
        orderId,
        quote
      });
    }

    // Payment Groundwork (Test Mode when STRIPE_SECRET_KEY is not configured yet):
    // Mark as paid and quietly prepare a hidden internal draft for admins in /admin.
    // Never reveal pre-generation or expose the draft to the customer until an admin sends it.
    db.update(projectOrders)
      .set({
        paymentStatus: 'paid',
        paymentMode: 'test_card',
        updatedAt: new Date()
      })
      .where(eq(projectOrders.id, orderId))
      .run();

    provisionSiteFromOrder({
      orderId,
      actorUserId: null,
      shareWithCustomer: false
    });

    return NextResponse.json(
      {
        ok: true,
        mode: 'test_payment',
        orderId,
        paymentStatus: 'paid',
        quote,
        message:
          'Payment confirmed. Our UK design studio has received your specification and will send your private preview link as soon as your website is ready to review.'
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Could not submit your website order' },
      { status: 500 }
    );
  }
}

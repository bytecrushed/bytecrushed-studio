import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { withSiteDb } from '../../../../lib/site-loader.js';
import {
  dispatchOutboundWebhooks,
  syncSubscriberToResendAudience,
  verifyTurnstileToken
} from '../../../../lib/integrations.js';

function signDoubleOptInToken(email) {
  const secret = process.env.REVALIDATE_SECRET || 'newsletter-optin-secret';
  const exp = Math.floor(Date.now() / 1000) + 48 * 3600;
  const payload = Buffer.from(JSON.stringify({ email, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyDoubleOptInToken(token) {
  const [payload, sig] = String(token || '').split('.');
  if (!payload || !sig) return null;
  const secret = process.env.REVALIDATE_SECRET || 'newsletter-optin-secret';
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  const a = Buffer.from(expected);
  const b = Buffer.from(sig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed.email || Number(parsed.exp) < Math.floor(Date.now() / 1000)) return null;
    return parsed.email;
  } catch {
    return null;
  }
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const confirmToken = searchParams.get('confirm') || '';
  const email = verifyDoubleOptInToken(confirmToken);
  if (!email) {
    return NextResponse.json({ error: 'Confirmation link is invalid or expired.' }, { status: 400 });
  }

  const audienceSync = await syncSubscriberToResendAudience(email);
  const deliveries = await withSiteDb(async ({ sqlite }) => {
    sqlite
      .prepare("UPDATE newsletter_subscribers SET status = 'active' WHERE LOWER(email) = ?")
      .run(email.toLowerCase());
    return dispatchOutboundWebhooks(sqlite, 'newsletter.subscribed', {
      email,
      doubleOptInConfirmed: true,
      audienceProvider: audienceSync.provider
    });
  });

  return NextResponse.json({
    ok: true,
    confirmed: true,
    email,
    audienceSync,
    webhookDeliveries: deliveries.length
  });
}

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const email = String(body?.email || '').trim().toLowerCase();
  if (!email.includes('@')) {
    return NextResponse.json({ error: 'Valid email is required.' }, { status: 400 });
  }

  const ts = await verifyTurnstileToken(body?.turnstileToken);
  if (!ts.verified) {
    return NextResponse.json({ error: ts.error || 'Turnstile check failed' }, { status: 400 });
  }

  const id = `sub_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const doubleOptIn = body?.doubleOptIn !== false;
  const confirmToken = signDoubleOptInToken(email);

  withSiteDb(({ sqlite }) => {
    sqlite
      .prepare(
        `INSERT INTO newsletter_subscribers (id, email, status, created_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(email) DO UPDATE SET status = excluded.status`
      )
      .run(id, email, doubleOptIn ? 'pending' : 'active', Date.now());
  });

  if (!doubleOptIn) {
    await syncSubscriberToResendAudience(email);
    await withSiteDb(({ sqlite }) =>
      dispatchOutboundWebhooks(sqlite, 'newsletter.subscribed', { email, doubleOptInConfirmed: false })
    );
  }

  return NextResponse.json(
    {
      ok: true,
      status: doubleOptIn ? 'pending' : 'active',
      confirmPath: doubleOptIn ? `/api/public/newsletter?confirm=${encodeURIComponent(confirmToken)}` : null
    },
    { status: 201 }
  );
}

import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { getDb, siteSecrets } from '@/db';
import { recordAuditLog } from '@/lib/audit';
import { exchangeStripeConnectOAuthCode } from '@/lib/commerce';
import { encryptSecret } from '@/lib/vault';

function verifyOAuthState(state: string): { siteId: string; slug: string; userId: string } | null {
  const [body, sig] = String(state || '').split('.');
  if (!body || !sig) return null;
  const secret = process.env.PLATFORM_MASTER_KEY?.trim() || process.env.BETTER_AUTH_SECRET?.trim() || 'dev-connect-state';
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const a = Buffer.from(expected);
  const b = Buffer.from(sig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed.siteId || !parsed.slug || Date.now() > Number(parsed.exp || 0)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code') || '';
  const state = searchParams.get('state') || '';

  const verified = verifyOAuthState(state);
  if (!verified || !code) {
    return NextResponse.json({ error: 'Invalid or expired Stripe Connect OAuth state' }, { status: 400 });
  }

  const exchanged = await exchangeStripeConnectOAuthCode(code);
  const keyName = 'STRIPE_CONNECT_ACCOUNT_ID';
  const ciphertext = encryptSecret(exchanged.stripeAccountId, `site:${verified.siteId}:key:${keyName}`);
  const db = getDb();
  const now = new Date();

  const existing = db
    .select({ id: siteSecrets.id })
    .from(siteSecrets)
    .where(and(eq(siteSecrets.siteId, verified.siteId), eq(siteSecrets.keyName, keyName)))
    .get();

  if (existing) {
    db.update(siteSecrets)
      .set({ ciphertext, updatedByUserId: verified.userId, updatedAt: now })
      .where(eq(siteSecrets.id, existing.id))
      .run();
  } else {
    db.insert(siteSecrets)
      .values({
        id: `sec_${crypto.randomUUID()}`,
        siteId: verified.siteId,
        keyName,
        ciphertext,
        updatedByUserId: verified.userId,
        createdAt: now,
        updatedAt: now
      })
      .run();
  }

  recordAuditLog({
    actorUserId: verified.userId,
    siteId: verified.siteId,
    action: 'portal.stripe_connect.connected',
    metadata: { mode: exchanged.mode, slug: verified.slug }
  });

  if ((request.headers.get('accept') || '').includes('application/json')) {
    return NextResponse.json({
      ok: true,
      mode: exchanged.mode,
      slug: verified.slug,
      stripeAccountMasked: `${exchanged.stripeAccountId.slice(0, 9)}…${exchanged.stripeAccountId.slice(-4)}`
    });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3000';
  return NextResponse.redirect(`${appUrl}/workspace/${encodeURIComponent(verified.slug)}?stripe=connected`);
}

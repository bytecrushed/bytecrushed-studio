import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { getDb, siteSecrets } from '@/db';
import { buildStripeConnectOAuthUrl } from '@/lib/commerce';
import { getSetting } from '@/lib/platform-settings';
import { checkPortalSiteAccess } from '@/lib/site-access';

function signOAuthState(payload: { siteId: string; slug: string; userId: string }): string {
  const secret = process.env.PLATFORM_MASTER_KEY?.trim() || process.env.BETTER_AUTH_SECRET?.trim() || 'dev-connect-state';
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + 15 * 60 * 1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export async function POST(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug, 'store', { requireWrite: true, ownerOnly: true });
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const appUrl = (getSetting('site.appUrl') || process.env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3000').replace(/\/+$/, '');
  const redirectUri = `${appUrl}/api/portal/stripe-connect/callback`;
  const state = signOAuthState({ siteId: access.site.id, slug: access.site.slug, userId: access.user.id });

  const oauth = buildStripeConnectOAuthUrl({
    slug: access.site.slug,
    redirectUri,
    state
  });

  return NextResponse.json({ ok: true, mode: oauth.mode, oauthUrl: oauth.url });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug, 'store', { requireWrite: true, ownerOnly: true });
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const db = getDb();
  db.delete(siteSecrets)
    .where(and(eq(siteSecrets.siteId, access.site.id), eq(siteSecrets.keyName, 'STRIPE_CONNECT_ACCOUNT_ID')))
    .run();

  return NextResponse.json({ ok: true });
}

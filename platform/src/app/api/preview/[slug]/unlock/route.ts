import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, sites } from '@/db';
import { createStagingToken, stagingCookieName, verifyStagingPasscode } from '@/lib/staging';

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const body = await request.json().catch(() => null);
  const passcode = String(body?.passcode || '').trim();

  const db = getDb();
  const site = db.select().from(sites).where(eq(sites.slug, slug)).get();
  if (!site) {
    return NextResponse.json({ error: 'Staging preview not found' }, { status: 404 });
  }
  if (!site.stagingPasscodeHash) {
    return NextResponse.json({ error: 'Staging preview is not enabled for this site' }, { status: 403 });
  }
  if (!verifyStagingPasscode(passcode, site.stagingPasscodeHash)) {
    return NextResponse.json({ error: 'Incorrect staging passcode' }, { status: 401 });
  }

  const token = createStagingToken(site.slug, site.stagingPasscodeHash);
  const res = NextResponse.json({ ok: true, slug: site.slug });
  res.cookies.set(stagingCookieName(site.slug), token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && (process.env.NEXT_PUBLIC_APP_URL || '').startsWith('https://'),
    path: '/',
    maxAge: 7 * 86400
  });
  return res;
}

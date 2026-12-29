import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { claimTokens, getDb, siteMemberships, sites } from '@/db';
import { getServerAuthContext } from '@/lib/guards';
import { recordAuditLog } from '@/lib/audit';

function hashClaimToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!token) {
    return NextResponse.json({ error: 'Claim token is required' }, { status: 400 });
  }

  const db = getDb();
  const tokenHash = hashClaimToken(token);
  const row = db
    .select({
      claim: claimTokens,
      site: sites
    })
    .from(claimTokens)
    .innerJoin(sites, eq(claimTokens.siteId, sites.id))
    .where(eq(claimTokens.tokenHash, tokenHash))
    .get();

  if (!row) {
    return NextResponse.json({ error: 'Invalid claim link' }, { status: 404 });
  }
  if (row.claim.claimedAt) {
    return NextResponse.json({ error: 'This site claim link has already been used' }, { status: 410 });
  }
  if (row.claim.expiresAt.getTime() < Date.now()) {
    return NextResponse.json({ error: 'This claim link has expired. Ask bytecrushed for a fresh link.' }, { status: 410 });
  }

  return NextResponse.json({
    ok: true,
    claim: {
      invitedEmail: row.claim.invitedEmail,
      role: row.claim.role,
      planTier: row.claim.planTier,
      expiresAt: row.claim.expiresAt.toISOString(),
      site: {
        id: row.site.id,
        slug: row.site.slug,
        name: row.site.name,
        industry: row.site.industry,
        status: row.site.status
      }
    }
  });
}

export async function POST(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const { user } = await getServerAuthContext();

  if (!user) {
    return NextResponse.json(
      { error: 'Please sign in or create a bytecrushed account to claim this site.' },
      { status: 401 }
    );
  }

  const db = getDb();
  const tokenHash = hashClaimToken(token);
  const row = db
    .select({
      claim: claimTokens,
      site: sites
    })
    .from(claimTokens)
    .innerJoin(sites, eq(claimTokens.siteId, sites.id))
    .where(eq(claimTokens.tokenHash, tokenHash))
    .get();

  if (!row) {
    return NextResponse.json({ error: 'Invalid claim link' }, { status: 404 });
  }
  if (row.claim.claimedAt) {
    return NextResponse.json({ error: 'This claim link has already been used' }, { status: 410 });
  }
  if (row.claim.expiresAt.getTime() < Date.now()) {
    return NextResponse.json({ error: 'This claim link has expired' }, { status: 410 });
  }

  const now = new Date();
  const existingMembership = db
    .select({ id: siteMemberships.id })
    .from(siteMemberships)
    .where(and(eq(siteMemberships.siteId, row.site.id), eq(siteMemberships.userId, user.id)))
    .get();

  if (!existingMembership) {
    const grantedPerms =
      row.claim.role === 'staff'
        ? row.claim.permissionsJson && row.claim.permissionsJson !== '["*"]'
          ? row.claim.permissionsJson
          : '["content","blog","bookings","contact"]'
        : '["*"]';

    db.insert(siteMemberships)
      .values({
        id: `mem_${crypto.randomUUID()}`,
        siteId: row.site.id,
        userId: user.id,
        role: row.claim.role === 'staff' ? 'staff' : 'owner',
        permissionsJson: grantedPerms,
        createdAt: now
      })
      .run();
  }

  db.update(claimTokens)
    .set({ claimedAt: now, claimedByUserId: user.id })
    .where(eq(claimTokens.id, row.claim.id))
    .run();

  if (row.site.status === 'draft' || row.site.status === 'staging') {
    db.update(sites)
      .set({ status: 'active', planTier: row.claim.planTier, updatedAt: now })
      .where(eq(sites.id, row.site.id))
      .run();
  }

  recordAuditLog({
    actorUserId: user.id,
    siteId: row.site.id,
    action: 'site.claimed',
    metadata: { role: row.claim.role, planTier: row.claim.planTier }
  });

  return NextResponse.json({
    ok: true,
    site: { id: row.site.id, slug: row.site.slug, name: row.site.name }
  });
}

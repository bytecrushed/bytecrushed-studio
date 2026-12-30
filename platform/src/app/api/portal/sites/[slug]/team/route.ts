import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { claimTokens, getDb, siteMemberships, user as userTable } from '@/db';
import { recordAuditLog } from '@/lib/audit';
import { sendPlatformEmail } from '@/lib/email';
import { parsePermissions } from '@/lib/guards';
import { PORTAL_PERMISSION_OPTIONS, checkPortalSiteAccess } from '@/lib/site-access';

const VALID_PERM_IDS = new Set<string>(PORTAL_PERMISSION_OPTIONS.map((p) => p.id));

const inviteSchema = z.object({
  email: z.string().trim().email(),
  permissions: z.array(z.string()).min(1)
});

const updatePermsSchema = z.object({
  membershipId: z.string().min(1),
  permissions: z.array(z.string()).min(1)
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug, 'team');
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const db = getDb();
  const members = db
    .select({
      id: siteMemberships.id,
      userId: siteMemberships.userId,
      role: siteMemberships.role,
      permissionsJson: siteMemberships.permissionsJson,
      createdAt: siteMemberships.createdAt,
      name: userTable.name,
      email: userTable.email
    })
    .from(siteMemberships)
    .innerJoin(userTable, eq(siteMemberships.userId, userTable.id))
    .where(eq(siteMemberships.siteId, access.site.id))
    .all()
    .map((m) => ({
      id: m.id,
      userId: m.userId,
      name: m.name,
      email: m.email,
      role: m.role,
      permissions: parsePermissions(m.permissionsJson),
      createdAt: m.createdAt.toISOString()
    }));

  const pendingInvites = db
    .select({
      id: claimTokens.id,
      invitedEmail: claimTokens.invitedEmail,
      role: claimTokens.role,
      permissionsJson: claimTokens.permissionsJson,
      expiresAt: claimTokens.expiresAt,
      createdAt: claimTokens.createdAt
    })
    .from(claimTokens)
    .where(and(eq(claimTokens.siteId, access.site.id), isNull(claimTokens.claimedAt)))
    .orderBy(desc(claimTokens.createdAt))
    .all()
    .map((i) => ({
      id: i.id,
      invitedEmail: i.invitedEmail,
      role: i.role,
      permissions: parsePermissions(i.permissionsJson),
      expiresAt: i.expiresAt.toISOString(),
      createdAt: i.createdAt.toISOString()
    }));

  return NextResponse.json({ ok: true, members, pendingInvites });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug, 'team', { requireWrite: true, ownerOnly: true });
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Valid staff email and at least one module permission are required.' }, { status: 400 });
  }

  const cleanPerms = parsed.data.permissions.filter((p) => VALID_PERM_IDS.has(p) && p !== 'team');
  if (cleanPerms.length === 0) {
    return NextResponse.json({ error: 'Select at least one valid module permission for staff.' }, { status: 400 });
  }

  const rawToken = crypto.randomBytes(24).toString('base64url');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const db = getDb();
  const id = `claim_${crypto.randomUUID()}`;
  db.insert(claimTokens)
    .values({
      id,
      tokenHash,
      siteId: access.site.id,
      invitedEmail: parsed.data.email.toLowerCase(),
      role: 'staff',
      permissionsJson: JSON.stringify(cleanPerms),
      planTier: access.site.planTier,
      expiresAt,
      createdByUserId: access.user.id,
      createdAt: now
    })
    .run();

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3000';
  const inviteUrl = `${appUrl}/claim/${rawToken}`;

  await sendPlatformEmail({
    to: parsed.data.email.toLowerCase(),
    subject: `You have been invited to manage ${access.site.name} on bytecrushed`,
    text: `${access.user.name} invited you as Staff for ${access.site.name} with access to: ${cleanPerms.join(', ')}.\n\nAccept invite: ${inviteUrl}`,
    html: `<p><strong>${access.user.name}</strong> invited you to help manage <strong>${access.site.name}</strong>.</p><p>Assigned permissions: ${cleanPerms.join(', ')}</p><p><a href="${inviteUrl}">Accept Invite &amp; Open Workspace</a></p>`
  });

  recordAuditLog({
    actorUserId: access.user.id,
    siteId: access.site.id,
    action: 'portal.team.staff_invited',
    metadata: { email: parsed.data.email.toLowerCase(), permissions: cleanPerms }
  });

  return NextResponse.json(
    { ok: true, id, inviteUrl, permissions: cleanPerms, expiresAt: expiresAt.toISOString() },
    { status: 201 }
  );
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug, 'team', { requireWrite: true, ownerOnly: true });
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const body = await request.json().catch(() => null);
  const parsed = updatePermsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid permissions update payload' }, { status: 400 });
  }

  const cleanPerms = parsed.data.permissions.filter((p) => VALID_PERM_IDS.has(p) && p !== 'team');
  if (cleanPerms.length === 0) {
    return NextResponse.json({ error: 'Select at least one valid permission' }, { status: 400 });
  }

  const db = getDb();
  const target = db
    .select()
    .from(siteMemberships)
    .where(and(eq(siteMemberships.id, parsed.data.membershipId), eq(siteMemberships.siteId, access.site.id)))
    .get();

  if (!target) {
    return NextResponse.json({ error: 'Team member not found' }, { status: 404 });
  }
  if (target.role === 'owner') {
    return NextResponse.json({ error: 'Owner permissions cannot be restricted' }, { status: 400 });
  }

  db.update(siteMemberships)
    .set({ permissionsJson: JSON.stringify(cleanPerms) })
    .where(eq(siteMemberships.id, target.id))
    .run();

  recordAuditLog({
    actorUserId: access.user.id,
    siteId: access.site.id,
    action: 'portal.team.permissions_updated',
    metadata: { membershipId: target.id, permissions: cleanPerms }
  });

  return NextResponse.json({ ok: true, permissions: cleanPerms });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug, 'team', { requireWrite: true, ownerOnly: true });
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const { searchParams } = new URL(request.url);
  const membershipId = searchParams.get('membershipId');
  const inviteId = searchParams.get('inviteId');
  const db = getDb();

  if (inviteId) {
    db.delete(claimTokens)
      .where(and(eq(claimTokens.id, inviteId), eq(claimTokens.siteId, access.site.id)))
      .run();
    return NextResponse.json({ ok: true });
  }

  if (!membershipId) {
    return NextResponse.json({ error: 'membershipId or inviteId required' }, { status: 400 });
  }

  const target = db
    .select()
    .from(siteMemberships)
    .where(and(eq(siteMemberships.id, membershipId), eq(siteMemberships.siteId, access.site.id)))
    .get();
  if (!target) {
    return NextResponse.json({ error: 'Member not found' }, { status: 404 });
  }
  if (target.role === 'owner') {
    return NextResponse.json({ error: 'Cannot remove the website owner' }, { status: 400 });
  }

  db.delete(siteMemberships).where(eq(siteMemberships.id, target.id)).run();
  recordAuditLog({
    actorUserId: access.user.id,
    siteId: access.site.id,
    action: 'portal.team.staff_removed',
    metadata: { membershipId: target.id }
  });

  return NextResponse.json({ ok: true });
}

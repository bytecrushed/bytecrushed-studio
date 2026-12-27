import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { claimTokens, getDb, sites } from '@/db';
import { checkSuperAdminAccess } from '@/lib/guards';
import { sendPlatformEmail } from '@/lib/email';
import { recordAuditLog } from '@/lib/audit';

const createClaimSchema = z.object({
  siteId: z.string().min(1),
  invitedEmail: z.string().trim().email(),
  role: z.enum(['owner', 'staff']).optional().default('owner'),
  planTier: z.enum(['starter', 'essential', 'commerce', 'growth']).optional().default('essential'),
  expiresInDays: z.number().int().min(1).max(30).optional().default(7)
});

export async function POST(request: Request) {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok || !guard.user) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  const body = await request.json();
  const parsed = createClaimSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid claim payload' },
      { status: 400 }
    );
  }

  const db = getDb();
  const site = db.select().from(sites).where(eq(sites.id, parsed.data.siteId)).get();
  if (!site) {
    return NextResponse.json({ error: 'Site not found' }, { status: 404 });
  }

  const rawToken = crypto.randomBytes(24).toString('base64url');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + parsed.data.expiresInDays * 24 * 60 * 60 * 1000);
  const id = `clm_${crypto.randomUUID()}`;

  db.insert(claimTokens)
    .values({
      id,
      tokenHash,
      siteId: site.id,
      invitedEmail: parsed.data.invitedEmail.toLowerCase(),
      role: parsed.data.role,
      planTier: parsed.data.planTier,
      expiresAt,
      createdByUserId: guard.user.id,
      createdAt: now
    })
    .run();

  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.BETTER_AUTH_URL ||
    'http://localhost:3000'
  ).replace(/\/+$/, '');
  const claimUrl = `${baseUrl}/claim/${rawToken}`;

  await sendPlatformEmail({
    to: parsed.data.invitedEmail,
    subject: `Claim your ${site.name} website on ByteCrushed`,
    text: `Your ${site.name} website is ready to claim and activate on ByteCrushed.\n\nOpen this link to connect it to your ByteCrushed account:\n${claimUrl}\n\nThis link expires on ${expiresAt.toDateString()}.`,
    html: `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:32px;background:#0b0c0e;color:#f4f2ee;border-radius:12px;">
        <p style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#d9a05b;margin:0 0 12px;">ByteCrushed Studio</p>
        <h1 style="font-size:22px;margin:0 0 12px;">Claim ${site.name}</h1>
        <p style="color:#a1a1aa;line-height:1.6;margin:0 0 24px;">Your website is ready. Sign in or create your ByteCrushed account to claim ownership and access your client portal.</p>
        <a href="${claimUrl}" style="display:inline-block;padding:12px 22px;background:#f4f2ee;color:#0b0c0e;text-decoration:none;border-radius:8px;font-weight:600;">Claim &amp; Activate Site</a>
      </div>
    `
  }).catch(() => {});

  recordAuditLog({
    actorUserId: guard.user.id,
    siteId: site.id,
    action: 'admin.claim.created',
    metadata: { invitedEmail: parsed.data.invitedEmail, role: parsed.data.role }
  });

  return NextResponse.json(
    {
      ok: true,
      claimId: id,
      claimUrl,
      expiresAt: expiresAt.toISOString()
    },
    { status: 201 }
  );
}

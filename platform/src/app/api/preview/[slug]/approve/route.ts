import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, sites } from '@/db';
import { recordAuditLog } from '@/lib/audit';
import { sendPlatformEmail } from '@/lib/email';
import { getServerAuthContext } from '@/lib/guards';
import { stagingCookieName, verifyStagingToken } from '@/lib/staging';

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const db = getDb();
  const site = db.select().from(sites).where(eq(sites.slug, slug)).get();
  if (!site) {
    return NextResponse.json({ error: 'Staging site not found' }, { status: 404 });
  }

  const { user } = await getServerAuthContext();
  const cookieStore = await cookies();
  const stagingCookie = cookieStore.get(stagingCookieName(site.slug))?.value;
  const hasValidStagingPass = verifyStagingToken(stagingCookie, site.slug, site.stagingPasscodeHash);

  if (!hasValidStagingPass && user?.role !== 'super_admin') {
    return NextResponse.json({ error: 'Unlock the staging preview first before approving' }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const approverName = String(body?.approverName || user?.name || 'Client').trim().slice(0, 100);
  const note = String(body?.note || '').trim().slice(0, 500);
  const now = new Date();

  db.update(sites)
    .set({
      approvedForLaunchAt: now,
      approvedByUserId: user?.id || null,
      updatedAt: now
    })
    .where(eq(sites.id, site.id))
    .run();

  recordAuditLog({
    actorUserId: user?.id || null,
    siteId: site.id,
    action: 'site.staging.approved_for_launch',
    metadata: { slug: site.slug, approverName, note }
  });

  const adminEmail = process.env.ADMIN_EMAIL?.trim() || 'hello@bytecrushed.com';
  await sendPlatformEmail({
    to: adminEmail,
    subject: `[Launch Approved] ${site.name} is approved to go live!`,
    text: `${approverName} approved the staging preview of ${site.name} (/${site.slug}) for launch.\n\nNotes: ${note || 'None'}\nTime: ${now.toISOString()}`,
    html: `<p><strong>${approverName}</strong> approved <strong>${site.name}</strong> (/${site.slug}) for launch!</p><p>Notes: ${note || 'None'}</p>`
  });

  return NextResponse.json({
    ok: true,
    approvedForLaunchAt: now.toISOString(),
    approverName
  });
}

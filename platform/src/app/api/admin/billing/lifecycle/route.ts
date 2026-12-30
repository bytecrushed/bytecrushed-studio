import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, sites } from '@/db';
import { recordAuditLog } from '@/lib/audit';
import { evaluateBillingGraceLifecycle } from '@/lib/billing';
import { restoreSiteMailboxes } from '@/lib/email-hosting';
import { checkSuperAdminAccess } from '@/lib/guards';

export async function POST(request: Request) {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok || !guard.user) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const action = String(body?.action || 'evaluate');
  const db = getDb();
  const now = new Date();

  if (action === 'evaluate') {
    const simulatedNowMs = body.nowMs ? Number(body.nowMs) : Date.now();
    const result = await evaluateBillingGraceLifecycle(simulatedNowMs);
    return NextResponse.json({ ok: true, ...result });
  }

  const slug = String(body?.slug || '').trim();
  const site = db.select().from(sites).where(eq(sites.slug, slug)).get();
  if (!site) {
    return NextResponse.json({ error: 'Site not found' }, { status: 404 });
  }

  if (action === 'mark-past-due') {
    const pastDueAt = body.daysAgo ? new Date(Date.now() - Number(body.daysAgo) * 86400 * 1000) : now;
    db.update(sites)
      .set({ status: 'past_due', pastDueSince: pastDueAt, updatedAt: now })
      .where(eq(sites.id, site.id))
      .run();
    recordAuditLog({ actorUserId: guard.user.id, siteId: site.id, action: 'admin.billing.marked_past_due' });
    return NextResponse.json({ ok: true, status: 'past_due', pastDueSince: pastDueAt.toISOString() });
  }

  if (action === 'restore-active') {
    db.update(sites)
      .set({ status: 'active', pastDueSince: null, updatedAt: now })
      .where(eq(sites.id, site.id))
      .run();
    await restoreSiteMailboxes(site.id);
    recordAuditLog({ actorUserId: guard.user.id, siteId: site.id, action: 'admin.billing.restored_active' });
    return NextResponse.json({ ok: true, status: 'active' });
  }

  return NextResponse.json({ error: `Unknown lifecycle action: ${action}` }, { status: 400 });
}

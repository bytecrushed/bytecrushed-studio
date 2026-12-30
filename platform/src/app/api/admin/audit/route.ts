import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { auditLogs, getDb, sites, user as userTable } from '@/db';
import { checkSuperAdminAccess } from '@/lib/guards';

export async function GET(request: Request) {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  const url = new URL(request.url);
  const q = (url.searchParams.get('q') || '').trim().toLowerCase();
  const actionFilter = (url.searchParams.get('action') || '').trim();
  const siteIdFilter = (url.searchParams.get('siteId') || '').trim();
  const limit = Math.max(10, Math.min(300, Number(url.searchParams.get('limit') || 100)));

  const db = getDb();
  const rows = db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      metadataJson: auditLogs.metadataJson,
      ipAddress: auditLogs.ipAddress,
      createdAt: auditLogs.createdAt,
      siteId: auditLogs.siteId,
      siteSlug: sites.slug,
      siteName: sites.name,
      actorEmail: userTable.email
    })
    .from(auditLogs)
    .leftJoin(sites, eq(auditLogs.siteId, sites.id))
    .leftJoin(userTable, eq(auditLogs.actorUserId, userTable.id))
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit)
    .all();

  const actions = Array.from(new Set(rows.map((r) => r.action))).sort();

  const filtered = rows
    .filter((r) => {
      if (actionFilter && r.action !== actionFilter) return false;
      if (siteIdFilter && r.siteId !== siteIdFilter) return false;
      if (q) {
        const hay = `${r.action} ${r.actorEmail || ''} ${r.siteSlug || ''} ${r.siteName || ''} ${r.metadataJson}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .map((r) => {
      let metadata: Record<string, any> = {};
      try {
        metadata = JSON.parse(r.metadataJson || '{}');
      } catch {
        metadata = {};
      }
      return {
        id: r.id,
        action: r.action,
        actorEmail: r.actorEmail || null,
        siteId: r.siteId,
        siteSlug: r.siteSlug || null,
        siteName: r.siteName || null,
        ipAddress: r.ipAddress,
        metadata,
        createdAt: r.createdAt.toISOString()
      };
    });

  return NextResponse.json({ ok: true, logs: filtered, actions });
}

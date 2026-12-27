import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, sites } from '@/db';
import { recordAuditLog } from '@/lib/audit';
import { checkSuperAdminAccess } from '@/lib/guards';
import { withPortalSiteDb } from '@/lib/site-access';

function isValidIdentifier(name: string): boolean {
  return /^[a-z_][a-z0-9_]*$/i.test(name);
}

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  const { slug } = await context.params;
  const db = getDb();
  const site = db.select().from(sites).where(eq(sites.slug, slug)).get();
  if (!site) {
    return NextResponse.json({ error: 'Site not found' }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const table = searchParams.get('table');
  const limit = Math.min(200, Math.max(1, Number(searchParams.get('limit') || 50)));

  const result = withPortalSiteDb(site, ({ sqlite }) => {
    const tables = (
      sqlite
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC")
        .all() as Array<{ name: string }>
    ).map((t) => ({
      name: t.name,
      rowCount: sqlite.prepare(`SELECT COUNT(*) AS c FROM "${t.name}"`).get().c as number
    }));

    if (!table) {
      return { tables };
    }

    if (!isValidIdentifier(table) || !tables.some((t) => t.name === table)) {
      return { error: 'Invalid table name', tables };
    }

    const columns = sqlite.prepare(`PRAGMA table_info("${table}")`).all();
    const rows = sqlite.prepare(`SELECT * FROM "${table}" LIMIT ?`).all(limit);
    return { tables, table, columns, rows };
  });

  if ('error' in result && result.error) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ ok: true, site: { id: site.id, slug: site.slug, name: site.name }, ...result });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok || !guard.user) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  const { slug } = await context.params;
  const db = getDb();
  const site = db.select().from(sites).where(eq(sites.slug, slug)).get();
  if (!site) {
    return NextResponse.json({ error: 'Site not found' }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const table = searchParams.get('table') || '';
  const id = searchParams.get('id') || '';
  if (!isValidIdentifier(table) || !id) {
    return NextResponse.json({ error: 'Valid table and id are required' }, { status: 400 });
  }

  const deleted = withPortalSiteDb(site, ({ sqlite }) => {
    const exists = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
      .get(table);
    if (!exists) return false;
    sqlite.prepare(`DELETE FROM "${table}" WHERE id = ?`).run(id);
    return true;
  });

  if (!deleted) {
    return NextResponse.json({ error: 'Table not found' }, { status: 404 });
  }

  recordAuditLog({
    actorUserId: guard.user.id,
    siteId: site.id,
    action: 'admin.database.row_deleted',
    metadata: { table, id }
  });

  return NextResponse.json({ ok: true });
}

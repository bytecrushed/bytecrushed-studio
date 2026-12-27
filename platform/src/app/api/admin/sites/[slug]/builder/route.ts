import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { generateClientSite, resolveSiteDir } from '@bytecrushed/generator';
import { getHostedSiteStatus } from '@bytecrushed/hosting';
import { openSiteDb, readFullSiteState, saveBuilderState } from '@bytecrushed/site-db';
import { getDb, sites } from '@/db';
import { checkSuperAdminAccess } from '@/lib/guards';
import { recordAuditLog } from '@/lib/audit';

function ensureSiteDbPath(site: { slug: string; name: string; industry: string }) {
  const siteDir = resolveSiteDir(site.slug);
  const dbPath = path.join(siteDir, 'data', 'site.db');
  if (!fs.existsSync(dbPath)) {
    generateClientSite({
      slug: site.slug,
      name: site.name,
      industry: site.industry === 'general' ? 'trade' : site.industry
    });
  }
  return dbPath;
}

export async function GET(
  _request: Request,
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

  const dbPath = ensureSiteDbPath(site);
  const handle = openSiteDb(dbPath);
  try {
    const state = readFullSiteState(handle);
    const runtime = getHostedSiteStatus(site.slug);
    return NextResponse.json({ ok: true, site, state, runtime });
  } finally {
    handle.close();
  }
}

export async function PUT(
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

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid builder state payload' }, { status: 400 });
  }

  const dbPath = ensureSiteDbPath(site);
  const handle = openSiteDb(dbPath);
  let nextState;
  try {
    nextState = saveBuilderState(handle, {
      settings: body.settings ? { ...body.settings, slug: site.slug } : undefined,
      theme: body.theme,
      pages: body.pages,
      legalDocs: body.legalDocs
    });
  } finally {
    handle.close();
  }

  const nextName = body.settings?.businessName?.trim() || site.name;
  db.update(sites)
    .set({ name: nextName, updatedAt: new Date() })
    .where(eq(sites.id, site.id))
    .run();

  // Trigger instant revalidation if the client site is currently running
  const runtime = getHostedSiteStatus(site.slug);
  if (runtime?.state === 'running' && runtime.port) {
    fetch(`http://127.0.0.1:${runtime.port}/api/revalidate`, { method: 'POST' }).catch(() => {});
  }

  recordAuditLog({
    actorUserId: guard.user.id,
    siteId: site.id,
    action: 'admin.site.builder_saved',
    metadata: {
      slug: site.slug,
      pageCount: nextState.pages.length,
      presetId: nextState.theme.presetId
    }
  });

  return NextResponse.json({ ok: true, state: nextState });
}

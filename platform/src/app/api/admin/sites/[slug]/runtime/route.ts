import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { buildClientSite, generateClientSite, resolveSiteDir } from '@bytecrushed/generator';
import {
  ensureHostedSiteRunning,
  getHostedSiteStatus,
  startHostedSite,
  stopHostedSite
} from '@bytecrushed/hosting';
import { getDb, sites } from '@/db';
import { checkSuperAdminAccess } from '@/lib/guards';
import { recordAuditLog } from '@/lib/audit';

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
  return NextResponse.json({ ok: true, runtime: getHostedSiteStatus(slug) });
}

export async function POST(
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

  const body = await request.json().catch(() => ({}));
  const action = String(body?.action || 'build-and-launch');
  const projectDir = resolveSiteDir(site.slug);

  if (action === 'stop') {
    const stopped = await stopHostedSite(site.slug);
    return NextResponse.json({ ok: true, stopped, runtime: getHostedSiteStatus(site.slug) });
  }

  // Ensure site files and DB exist before building/starting
  if (!fs.existsSync(path.join(projectDir, 'package.json'))) {
    generateClientSite({
      slug: site.slug,
      name: site.name,
      industry: site.industry === 'general' ? 'trade' : site.industry
    });
  }

  if (action === 'build') {
    const buildResult = await buildClientSite(projectDir);
    return NextResponse.json({
      ok: true,
      buildDurationMs: buildResult.durationMs,
      hasBuild: true,
      runtime: getHostedSiteStatus(site.slug)
    });
  }

  if (action === 'restart') {
    await stopHostedSite(site.slug);
    if (!fs.existsSync(path.join(projectDir, '.next'))) {
      await buildClientSite(projectDir);
    }
    const runtime = await startHostedSite(site.slug, {
      projectDir,
      status: site.status,
      port: site.port || null
    });
    if (runtime.port && runtime.port !== site.port) {
      db.update(sites).set({ port: runtime.port, updatedAt: new Date() }).where(eq(sites.id, site.id)).run();
    }
    return NextResponse.json({ ok: true, hasBuild: true, runtime });
  }

  if (action === 'wake' || action === 'start') {
    if (!fs.existsSync(path.join(projectDir, '.next'))) {
      await buildClientSite(projectDir);
    }
    const runtime = await ensureHostedSiteRunning(site.slug, {
      projectDir,
      status: site.status,
      port: site.port || null
    });
    if (runtime.port && runtime.port !== site.port) {
      db.update(sites).set({ port: runtime.port, updatedAt: new Date() }).where(eq(sites.id, site.id)).run();
    }
    return NextResponse.json({ ok: true, hasBuild: true, runtime });
  }

  // Default: build-and-launch (abstracted background Next.js build + smart hosting launch)
  const buildResult = await buildClientSite(projectDir);
  await stopHostedSite(site.slug);
  const runtime = await startHostedSite(site.slug, {
    projectDir,
    status: site.status,
    port: site.port || null
  });

  db.update(sites)
    .set({ port: runtime.port, updatedAt: new Date() })
    .where(eq(sites.id, site.id))
    .run();

  recordAuditLog({
    actorUserId: guard.user.id,
    siteId: site.id,
    action: 'admin.site.built_and_launched',
    metadata: {
      slug: site.slug,
      port: runtime.port,
      durationMs: buildResult.durationMs,
      alwaysOn: runtime.alwaysOn
    }
  });

  return NextResponse.json({
    ok: true,
    buildDurationMs: buildResult.durationMs,
    runtime
  });
}

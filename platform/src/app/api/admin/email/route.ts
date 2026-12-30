import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { cutoverDomainMxToOpenSrs } from '@bytecrushed/cloudflare';
import { emailDomains, emailMigrations, getDb, mailboxes, siteDomains, sites } from '@/db';
import { recordAuditLog } from '@/lib/audit';
import { evaluateBillingGraceLifecycle } from '@/lib/billing';
import { revertDomainMxForSite } from '@/lib/email-hosting';
import { checkSuperAdminAccess } from '@/lib/guards';

export async function GET() {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  const db = getDb();
  const allSites = db.select().from(sites).all();
  const siteMap = new Map(allSites.map((s) => [s.id, s]));
  const allSiteDomains = db.select().from(siteDomains).all();
  const siteDomainMap = new Map(allSiteDomains.map((d) => [d.siteId, d]));

  const allDomains = db.select().from(emailDomains).orderBy(desc(emailDomains.updatedAt)).all();
  const allMailboxes = db.select().from(mailboxes).all();
  const allMigrations = db.select().from(emailMigrations).orderBy(desc(emailMigrations.createdAt)).all();

  const fleet = allDomains.map((dom) => {
    const site = siteMap.get(dom.siteId);
    const sd = siteDomainMap.get(dom.siteId);
    const domMailboxes = allMailboxes.filter((m) => m.emailDomainId === dom.id && m.status !== 'deleted');
    const domMigrations = allMigrations.filter((m) => m.emailDomainId === dom.id);
    const failedMigrations = domMigrations.filter((m) => m.status === 'failed');
    const queuedDeltas = domMigrations.filter((m) => m.status === 'queued' && m.phase !== 'pre_sync');

    return {
      id: dom.id,
      siteId: dom.siteId,
      siteSlug: site?.slug || '',
      siteName: site?.name || dom.domain,
      siteStatus: site?.status || 'unknown',
      domain: dom.domain,
      provider: dom.provider,
      cluster: dom.cluster,
      status: dom.status,
      detectedProvider: dom.detectedProvider,
      externalMxOverride: Boolean(sd?.externalMxOverride),
      webmailUrl: dom.webmailUrl,
      mxCutoverAt: dom.mxCutoverAt ? dom.mxCutoverAt.toISOString() : null,
      mxRevertedAt: dom.mxRevertedAt ? dom.mxRevertedAt.toISOString() : null,
      emailGraceEndsAt: dom.emailGraceEndsAt ? dom.emailGraceEndsAt.toISOString() : null,
      buyoutKeepEmail: dom.buyoutKeepEmail,
      mailboxCount: domMailboxes.length,
      standardCount: domMailboxes.filter((m) => m.tier !== 'pro').length,
      proCount: domMailboxes.filter((m) => m.tier === 'pro').length,
      suspendedCount: domMailboxes.filter((m) => m.status === 'suspended_inbound_only').length,
      migrationCount: domMigrations.length,
      failedMigrationCount: failedMigrations.length,
      queuedDeltaCount: queuedDeltas.length,
      recentErrors: failedMigrations.slice(0, 3).flatMap((m) => {
        try { return JSON.parse(m.errorsJson || '[]'); } catch { return []; }
      }),
      updatedAt: dom.updatedAt.toISOString()
    };
  });

  return NextResponse.json({ ok: true, fleet });
}

export async function POST(request: Request) {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok || !guard.user) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const action = String(body?.action || '').trim();
  const db = getDb();
  const now = new Date();

  try {
    if (action === 'run-lifecycle') {
      const nowMs = body?.nowMs ? Number(body.nowMs) : Date.now();
      const result = await evaluateBillingGraceLifecycle(nowMs);
      return NextResponse.json({ ok: true, ...result });
    }

    const slug = String(body?.slug || '').trim();
    const siteIdInput = String(body?.siteId || '').trim();
    const site = slug
      ? db.select().from(sites).where(eq(sites.slug, slug)).get()
      : siteIdInput
        ? db.select().from(sites).where(eq(sites.id, siteIdInput)).get()
        : null;

    if (!site) {
      return NextResponse.json({ error: 'Site not found' }, { status: 404 });
    }

    if (action === 'revert-mx') {
      const out = await revertDomainMxForSite({ siteId: site.id, actorUserId: guard.user.id });
      return NextResponse.json(out);
    }

    if (action === 'set-external-mx-override') {
      const enabled = Boolean(body?.enabled);
      const sd = db.select().from(siteDomains).where(eq(siteDomains.siteId, site.id)).get();
      if (!sd) {
        return NextResponse.json({ error: 'No domain attached to this site yet' }, { status: 404 });
      }
      db.update(siteDomains)
        .set({ externalMxOverride: enabled, updatedAt: now })
        .where(eq(siteDomains.id, sd.id))
        .run();

      const ed = db.select().from(emailDomains).where(eq(emailDomains.siteId, site.id)).get();
      if (ed) {
        db.update(emailDomains)
          .set({
            status: enabled ? 'external_override' : ed.mxCutoverAt ? 'active' : 'dns_staged',
            updatedAt: now
          })
          .where(eq(emailDomains.id, ed.id))
          .run();
      }

      recordAuditLog({
        actorUserId: guard.user.id,
        siteId: site.id,
        action: 'admin.email.external_mx_override_updated',
        metadata: { domain: sd.domain, enabled }
      });

      return NextResponse.json({ ok: true, domain: sd.domain, externalMxOverride: enabled });
    }

    if (action === 'force-cutover') {
      const ed = db.select().from(emailDomains).where(eq(emailDomains.siteId, site.id)).get();
      if (!ed) {
        return NextResponse.json({ error: 'No email domain configured for this site' }, { status: 404 });
      }
      const sd = db.select().from(siteDomains).where(eq(siteDomains.siteId, site.id)).get();
      if (sd?.zoneId) {
        await cutoverDomainMxToOpenSrs({
          zoneId: sd.zoneId,
          domain: ed.domain,
          cluster: ed.cluster
        });
      }
      db.update(emailDomains)
        .set({ status: 'active', mxCutoverAt: now, updatedAt: now })
        .where(eq(emailDomains.id, ed.id))
        .run();

      recordAuditLog({
        actorUserId: guard.user.id,
        siteId: site.id,
        action: 'admin.email.mx_force_cutover',
        metadata: { domain: ed.domain }
      });

      return NextResponse.json({ ok: true, status: 'active', mxCutoverAt: now.toISOString() });
    }

    return NextResponse.json({ error: `Unknown admin email action: ${action}` }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Admin email operation failed' },
      { status: 400 }
    );
  }
}

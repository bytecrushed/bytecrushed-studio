import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { resolveSiteDir } from '@bytecrushed/generator';
import { getHostedSiteStatus, stopHostedSite } from '@bytecrushed/hosting';
import { getDb, sites } from '@/db';
import { checkSuperAdminAccess } from '@/lib/guards';
import { recordAuditLog } from '@/lib/audit';

const updateSiteSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  status: z.enum(['draft', 'staging', 'active', 'past_due', 'suspended', 'buyout_grace']).optional(),
  planTier: z.enum(['starter', 'essential', 'professional', 'commerce', 'growth']).optional(),
  isTemplate: z.boolean().optional()
});

export async function PATCH(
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
  const parsed = updateSiteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid site settings payload' },
      { status: 400 }
    );
  }

  const updates: Record<string, any> = { updatedAt: new Date() };
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.status !== undefined) updates.status = parsed.data.status;
  if (parsed.data.planTier !== undefined) updates.planTier = parsed.data.planTier;
  if (parsed.data.isTemplate !== undefined) updates.isTemplate = parsed.data.isTemplate;

  if (parsed.data.status === 'suspended') {
    await stopHostedSite(site.slug).catch(() => {});
  }

  db.update(sites).set(updates).where(eq(sites.id, site.id)).run();
  const updated = db.select().from(sites).where(eq(sites.id, site.id)).get();
  const projectDir = resolveSiteDir(site.slug);

  recordAuditLog({
    actorUserId: guard.user.id,
    siteId: site.id,
    action: 'admin.site.settings_updated',
    metadata: parsed.data
  });

  return NextResponse.json({
    ok: true,
    site: updated
      ? {
          ...updated,
          runtime: getHostedSiteStatus(updated.slug),
          hasBuild: fs.existsSync(path.join(projectDir, '.next')),
          hasProject: fs.existsSync(path.join(projectDir, 'package.json'))
        }
      : null
  });
}

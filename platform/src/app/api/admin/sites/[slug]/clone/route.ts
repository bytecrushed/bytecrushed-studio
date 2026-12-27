import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { cloneClientSite, generateClientSite, resolveSiteDir } from '@bytecrushed/generator';
import { getDb, sites } from '@/db';
import { checkSuperAdminAccess } from '@/lib/guards';
import { recordAuditLog } from '@/lib/audit';

const cloneSchema = z.object({
  targetName: z.string().trim().min(2).max(120),
  targetSlug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{1,48}$/)
    .optional(),
  isTemplate: z.boolean().optional().default(false)
});

function toSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 44) || `copy-${Date.now().toString(36)}`
  );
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
  const source = db.select().from(sites).where(eq(sites.slug, slug)).get();
  if (!source) {
    return NextResponse.json({ error: 'Source site not found' }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = cloneSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid clone payload' },
      { status: 400 }
    );
  }

  const baseSlug = parsed.data.targetSlug || toSlug(parsed.data.targetName);
  let targetSlug = baseSlug;
  if (db.select({ id: sites.id }).from(sites).where(eq(sites.slug, targetSlug)).get()) {
    targetSlug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;
  }

  const sourceDir = resolveSiteDir(source.slug);
  if (!fs.existsSync(path.join(sourceDir, 'data', 'site.db'))) {
    generateClientSite({
      slug: source.slug,
      name: source.name,
      industry: source.industry === 'general' ? 'trade' : source.industry
    });
  }

  const cloned = cloneClientSite({
    sourceDir,
    targetSlug,
    targetName: parsed.data.targetName
  });

  const now = new Date();
  const created = {
    id: `site_${crypto.randomUUID()}`,
    slug: cloned.slug,
    name: parsed.data.targetName,
    industry: source.industry,
    status: 'draft',
    planTier: source.planTier,
    isTemplate: parsed.data.isTemplate,
    createdAt: now,
    updatedAt: now
  };

  db.insert(sites).values(created).run();
  recordAuditLog({
    actorUserId: guard.user.id,
    siteId: created.id,
    action: parsed.data.isTemplate ? 'admin.site.saved_as_template' : 'admin.site.cloned',
    metadata: {
      sourceSlug: source.slug,
      targetSlug: created.slug,
      isTemplate: created.isTemplate,
      sanitizedTablesCount: cloned.sanitizedTables.length
    }
  });

  return NextResponse.json(
    { ok: true, site: created, sanitizedTables: cloned.sanitizedTables },
    { status: 201 }
  );
}

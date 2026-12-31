import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { generateClientSite, resolveSiteDir } from '@bytecrushed/generator';
import { getHostedSiteStatus } from '@bytecrushed/hosting';
import { enquiries, getDb, projectOrders, sites } from '@/db';
import { checkSuperAdminAccess } from '@/lib/guards';
import { recordAuditLog } from '@/lib/audit';
import { getAdminThreadSummaries } from '@/lib/messages';

const createSiteSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{1,48}$/, 'Slug must be lowercase letters, numbers, and hyphens')
    .optional(),
  industry: z.string().trim().max(60).optional().default('trade'),
  presetId: z.string().trim().max(60).optional(),
  planTier: z
    .enum(['starter', 'essential', 'professional', 'commerce', 'growth'])
    .optional()
    .default('essential'),
  isTemplate: z.boolean().optional().default(false)
});

function toSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || `site-${Date.now().toString(36)}`
  );
}

function enrichSiteWithHosting(site: any) {
  const projectDir = resolveSiteDir(site.slug);
  return {
    ...site,
    approvedForLaunchAt: site.approvedForLaunchAt instanceof Date
      ? site.approvedForLaunchAt.toISOString()
      : site.approvedForLaunchAt || null,
    pastDueSince: site.pastDueSince instanceof Date
      ? site.pastDueSince.toISOString()
      : site.pastDueSince || null,
    createdAt: site.createdAt instanceof Date ? site.createdAt.toISOString() : site.createdAt,
    updatedAt: site.updatedAt instanceof Date ? site.updatedAt.toISOString() : site.updatedAt,
    runtime: getHostedSiteStatus(site.slug),
    hasBuild: fs.existsSync(path.join(projectDir, '.next')),
    hasProject: fs.existsSync(path.join(projectDir, 'package.json'))
  };
}

export async function GET() {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  const db = getDb();
  const list = db.select().from(sites).orderBy(desc(sites.createdAt)).all().map(enrichSiteWithHosting);
  const siteStatusById = new Map(list.map((s) => [s.id, s.status]));
  const orders = db
    .select()
    .from(projectOrders)
    .orderBy(desc(projectOrders.createdAt))
    .all()
    .map((ord) => {
      let selectedModules: string[] = [];
      try {
        selectedModules = JSON.parse(ord.selectedModulesJson || '[]');
      } catch {
        selectedModules = [];
      }
      return {
        id: ord.id,
        userId: ord.userId,
        siteId: ord.siteId,
        siteSlug: ord.siteSlug,
        siteStatus: ord.siteId ? siteStatusById.get(ord.siteId) || null : null,
        customerName: ord.customerName,
        customerEmail: ord.customerEmail,
        customerPhone: ord.customerPhone,
        businessName: ord.businessName,
        industry: ord.industry,
        presetId: ord.presetId,
        brandColor: ord.brandColor,
        domainPreference: ord.domainPreference,
        businessSummary: ord.businessSummary,
        selectedModules,
        customRequest: ord.customRequest,
        planTier: ord.planTier,
        buildPriceGbp: ord.buildPriceGbp,
        monthlyPriceGbp: ord.monthlyPriceGbp,
        dueTodayGbp: ord.dueTodayGbp,
        paymentStatus: ord.paymentStatus,
        paymentMode: ord.paymentMode,
        claimUrl: ord.claimUrl,
        notes: ord.notes,
        createdAt: ord.createdAt.toISOString()
      };
    });

  const enquiryRows = db
    .select()
    .from(enquiries)
    .orderBy(desc(enquiries.createdAt))
    .all()
    .map((e) => ({
      ...e,
      createdAt: e.createdAt.toISOString()
    }));

  const threadSummaries = getAdminThreadSummaries();
  return NextResponse.json({ ok: true, sites: list, orders, enquiries: enquiryRows, threadSummaries });
}

export async function POST(request: Request) {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok || !guard.user) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  const body = await request.json();
  const parsed = createSiteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid site payload' },
      { status: 400 }
    );
  }

  const db = getDb();
  const slug = parsed.data.slug || toSlug(parsed.data.name);
  const existing = db.select({ id: sites.id }).from(sites).where(eq(sites.slug, slug)).get();
  if (existing) {
    return NextResponse.json({ error: `Site slug "${slug}" already exists` }, { status: 409 });
  }

  const recipeIndustry = parsed.data.industry === 'general' ? 'trade' : parsed.data.industry;

  // Provision standalone Next.js site files & seeded unified SQLite data/site.db immediately
  const generated = generateClientSite({
    slug,
    name: parsed.data.name,
    industry: recipeIndustry,
    presetId: parsed.data.presetId || null
  });

  const now = new Date();
  const id = `site_${crypto.randomUUID()}`;
  const created = {
    id,
    slug,
    name: parsed.data.name,
    industry: recipeIndustry,
    status: 'draft',
    planTier: parsed.data.planTier,
    isTemplate: parsed.data.isTemplate,
    createdAt: now,
    updatedAt: now
  };

  db.insert(sites).values(created).run();
  recordAuditLog({
    actorUserId: guard.user.id,
    siteId: id,
    action: 'admin.site.created',
    metadata: { slug, name: created.name, industry: recipeIndustry, planTier: created.planTier }
  });

  return NextResponse.json(
    { ok: true, site: enrichSiteWithHosting(created), projectDir: generated.projectDir },
    { status: 201 }
  );
}

import crypto from 'node:crypto';
import { and, desc, eq, or } from 'drizzle-orm';
import { generateClientSite } from '@bytecrushed/generator';
import { claimTokens, getDb, projectOrders, siteMemberships, sites, user } from '@/db';
import { recordAuditLog } from '@/lib/audit';

function toBaseSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || `site-${Date.now().toString(36)}`
  );
}

function resolveUniqueSlug(businessName: string): string {
  const db = getDb();
  const base = toBaseSlug(businessName);
  const existing = db.select({ id: sites.id }).from(sites).where(eq(sites.slug, base)).get();
  if (!existing) return base;
  for (let i = 2; i < 100; i += 1) {
    const candidate = `${base}-${i}`;
    const clash = db.select({ id: sites.id }).from(sites).where(eq(sites.slug, candidate)).get();
    if (!clash) return candidate;
  }
  return `${base}-${crypto.randomBytes(2).toString('hex')}`;
}

export function getAppBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.BETTER_AUTH_URL ||
    'http://localhost:3000'
  ).replace(/\/+$/, '');
}

/**
 * Provision a tailored draft site directly from a customer's project order specification,
 * link it to their user account as owner (or generate a 1-click claim link for guest orders),
 * and record the linked siteId + siteSlug back onto the order.
 */
export function provisionSiteFromOrder({
  orderId,
  actorUserId = null
}: {
  orderId: string;
  actorUserId?: string | null;
}) {
  const db = getDb();
  const order = db.select().from(projectOrders).where(eq(projectOrders.id, orderId)).get();
  if (!order) {
    throw new Error('Project order not found');
  }

  // Idempotent return if already provisioned
  if (order.siteId) {
    const existingSite = db.select().from(sites).where(eq(sites.id, order.siteId)).get();
    if (existingSite) {
      return {
        alreadyProvisioned: true,
        site: existingSite,
        order,
        linkedOwner: Boolean(order.userId),
        claimUrl: order.claimUrl || null
      };
    }
  }

  let selectedModules: string[] = [];
  try {
    selectedModules = JSON.parse(order.selectedModulesJson || '[]');
  } catch {
    selectedModules = [];
  }

  const slug = resolveUniqueSlug(order.businessName);
  const recipeIndustry = order.industry === 'general' ? 'trade' : order.industry || 'trade';

  const generated = generateClientSite({
    slug,
    name: order.businessName,
    industry: recipeIndustry,
    presetId: order.presetId || null,
    email: order.customerEmail,
    phone: order.customerPhone || null,
    tagline: order.businessSummary || null,
    brandColor: order.brandColor || null,
    selectedModules
  });

  const now = new Date();
  const siteId = `site_${crypto.randomUUID()}`;
  const createdSite = {
    id: siteId,
    slug,
    name: order.businessName,
    industry: recipeIndustry,
    status: 'draft',
    planTier: order.planTier || 'essential',
    isTemplate: false,
    createdAt: now,
    updatedAt: now
  };

  db.insert(sites).values(createdSite).run();

  // Resolve owning user account (prefer explicit userId, fallback to matching email)
  const ownerAccount = order.userId
    ? db.select().from(user).where(eq(user.id, order.userId)).get()
    : db.select().from(user).where(eq(user.email, order.customerEmail.toLowerCase())).get();

  let linkedOwner = false;
  let claimUrl: string | null = null;

  if (ownerAccount) {
    const existingMember = db
      .select()
      .from(siteMemberships)
      .where(and(eq(siteMemberships.siteId, siteId), eq(siteMemberships.userId, ownerAccount.id)))
      .get();

    if (!existingMember) {
      db.insert(siteMemberships)
        .values({
          id: `mem_${crypto.randomUUID()}`,
          siteId,
          userId: ownerAccount.id,
          role: 'owner',
          permissionsJson: '["*"]',
          createdAt: now
        })
        .run();
    }
    linkedOwner = true;
  } else {
    // Guest order — generate a ready-to-send 1-click claim token valid for 14 days
    const rawToken = crypto.randomBytes(24).toString('base64url');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

    db.insert(claimTokens)
      .values({
        id: `clm_${crypto.randomUUID()}`,
        tokenHash,
        siteId,
        invitedEmail: order.customerEmail.toLowerCase(),
        role: 'owner',
        permissionsJson: '["*"]',
        planTier: order.planTier || 'essential',
        expiresAt,
        createdByUserId: actorUserId || null,
        createdAt: now
      })
      .run();

    claimUrl = `${getAppBaseUrl()}/claim/${rawToken}`;
  }

  db.update(projectOrders)
    .set({
      userId: ownerAccount?.id || order.userId || null,
      siteId,
      siteSlug: slug,
      claimUrl,
      updatedAt: now
    })
    .where(eq(projectOrders.id, orderId))
    .run();

  recordAuditLog({
    actorUserId: actorUserId || ownerAccount?.id || null,
    siteId,
    action: 'order.site.provisioned',
    metadata: {
      orderId,
      slug,
      businessName: order.businessName,
      industry: recipeIndustry,
      presetId: order.presetId,
      selectedModules,
      linkedOwner
    }
  });

  const updatedOrder = db.select().from(projectOrders).where(eq(projectOrders.id, orderId)).get();

  return {
    alreadyProvisioned: false,
    site: createdSite,
    order: updatedOrder || order,
    projectDir: generated.projectDir,
    linkedOwner,
    claimUrl
  };
}

/**
 * Links any guest orders (and their provisioned sites) placed with the same email
 * to a signed-in user account so they appear seamlessly inside /portal.
 */
export function syncGuestOrdersForUser(userId: string, email: string) {
  const db = getDb();
  const normalizedEmail = email.toLowerCase();
  const matchingOrders = db
    .select()
    .from(projectOrders)
    .where(or(eq(projectOrders.userId, userId), eq(projectOrders.customerEmail, normalizedEmail)))
    .orderBy(desc(projectOrders.createdAt))
    .all();

  const now = new Date();
  for (const ord of matchingOrders) {
    if (!ord.userId && ord.customerEmail.toLowerCase() === normalizedEmail) {
      db.update(projectOrders)
        .set({ userId, updatedAt: now })
        .where(eq(projectOrders.id, ord.id))
        .run();
    }
    if (ord.siteId && ord.customerEmail.toLowerCase() === normalizedEmail) {
      const existingMember = db
        .select()
        .from(siteMemberships)
        .where(and(eq(siteMemberships.siteId, ord.siteId), eq(siteMemberships.userId, userId)))
        .get();
      if (!existingMember) {
        db.insert(siteMemberships)
          .values({
            id: `mem_${crypto.randomUUID()}`,
            siteId: ord.siteId,
            userId,
            role: 'owner',
            permissionsJson: '["*"]',
            createdAt: now
          })
          .run();
      }
    }
  }

  return matchingOrders.map((ord) => {
    let selectedModules: string[] = [];
    try {
      selectedModules = JSON.parse(ord.selectedModulesJson || '[]');
    } catch {
      selectedModules = [];
    }
    return {
      ...ord,
      selectedModules,
      createdAtIso: ord.createdAt.toISOString(),
      updatedAtIso: ord.updatedAt.toISOString()
    };
  });
}

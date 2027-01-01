import crypto from 'node:crypto';
import { and, desc, eq, or } from 'drizzle-orm';
import { generateClientSite } from '@bytecrushed/generator';
import { claimTokens, getDb, projectOrders, siteAddons, siteMemberships, sites, user } from '@/db';
import { normalizeAddonIds } from '@/lib/plan';
import { recordAuditLog } from '@/lib/audit';
import { getSetting } from '@/lib/platform-settings';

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
    getSetting('site.appUrl') ||
    getSetting('security.betterAuthUrl') ||
    'http://localhost:3000'
  ).replace(/\/+$/, '');
}

/**
 * Provision a site from a customer's project order specification.
 *
 * - When `shareWithCustomer` is `false` (default on customer payment), the site is created
 *   strictly as a hidden internal `draft` for Super-Admins in `/admin` — the customer is NOT
 *   given portal/preview access and no claim link is generated yet.
 * - When `shareWithCustomer` is `true` (triggered ONLY by an admin), the site is promoted
 *   from `draft` -> `staging` (if still draft) and linked directly to the customer's account
 *   as `owner` (or a single-use 1-click claim link is generated for the admin to share).
 */
export function provisionSiteFromOrder({
  orderId,
  actorUserId = null,
  shareWithCustomer = false
}: {
  orderId: string;
  actorUserId?: string | null;
  shareWithCustomer?: boolean;
}) {
  const db = getDb();
  const order = db.select().from(projectOrders).where(eq(projectOrders.id, orderId)).get();
  if (!order) {
    throw new Error('Project order not found');
  }

  let selectedModules: string[] = [];
  try {
    selectedModules = JSON.parse(order.selectedModulesJson || '[]');
  } catch {
    selectedModules = [];
  }

  const now = new Date();
  let siteRecord = order.siteId
    ? db.select().from(sites).where(eq(sites.id, order.siteId)).get() || null
    : null;
  let alreadyProvisioned = Boolean(siteRecord);
  let projectDir: string | undefined;

  if (!siteRecord) {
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
    projectDir = generated.projectDir;

    const siteId = `site_${crypto.randomUUID()}`;
    siteRecord = {
      id: siteId,
      slug,
      name: order.businessName,
      industry: recipeIndustry,
      status: shareWithCustomer ? 'staging' : 'draft',
      stagingPasscodeHash: null,
      approvedForLaunchAt: null,
      approvedByUserId: null,
      planTier: order.planTier || 'essential',
      stripeCustomerId: null,
      stripeSubscriptionId: null,
      pastDueSince: null,
      buyoutPaidAt: null,
      buyoutGraceEndsAt: null,
      isTemplate: false,
      port: null,
      projectKind: 'builder',
      capabilityOverridesJson: '{}',
      appUrl: null,
      customMonthlyPence: null,
      customSetupPence: null,
      customBuyoutPence: null,
      billingNote: null,
      createdAt: now,
      updatedAt: now
    };

    db.insert(sites)
      .values({
        id: siteRecord.id,
        slug: siteRecord.slug,
        name: siteRecord.name,
        industry: siteRecord.industry,
        status: siteRecord.status,
        planTier: siteRecord.planTier,
        isTemplate: false,
        createdAt: now,
        updatedAt: now
      })
      .run();

    // Ordered modules become staff-managed add-on rows from the start.
    for (const addonId of normalizeAddonIds(selectedModules)) {
      db.insert(siteAddons)
        .values({ id: `sad_${crypto.randomUUID()}`, siteId: siteRecord.id, addonId, status: 'active', createdAt: now, updatedAt: now })
        .run();
    }

    db.update(projectOrders)
      .set({
        siteId: siteRecord.id,
        siteSlug: siteRecord.slug,
        updatedAt: now
      })
      .where(eq(projectOrders.id, orderId))
      .run();

    recordAuditLog({
      actorUserId: actorUserId || null,
      siteId: siteRecord.id,
      action: 'order.site.draft_created',
      metadata: {
        orderId,
        slug: siteRecord.slug,
        businessName: order.businessName,
        industry: recipeIndustry,
        presetId: order.presetId,
        selectedModules,
        shareWithCustomer
      }
    });
  }

  let linkedOwner = false;
  let claimUrl: string | null = order.claimUrl || null;

  if (shareWithCustomer && siteRecord) {
    // Promote internal draft -> staging so the customer can review it
    if (siteRecord.status === 'draft') {
      db.update(sites)
        .set({ status: 'staging', updatedAt: now })
        .where(eq(sites.id, siteRecord.id))
        .run();
      siteRecord = { ...siteRecord, status: 'staging', updatedAt: now };
    }

    const ownerAccount = order.userId
      ? db.select().from(user).where(eq(user.id, order.userId)).get()
      : db.select().from(user).where(eq(user.email, order.customerEmail.toLowerCase())).get();

    if (ownerAccount) {
      const existingMember = db
        .select()
        .from(siteMemberships)
        .where(and(eq(siteMemberships.siteId, siteRecord.id), eq(siteMemberships.userId, ownerAccount.id)))
        .get();

      if (!existingMember) {
        db.insert(siteMemberships)
          .values({
            id: `mem_${crypto.randomUUID()}`,
            siteId: siteRecord.id,
            userId: ownerAccount.id,
            role: 'owner',
            permissionsJson: '["*"]',
            createdAt: now
          })
          .run();
      }
      linkedOwner = true;
    } else if (!claimUrl) {
      // Guest customer — generate a single-use 1-click claim link for the admin to send
      const rawToken = crypto.randomBytes(24).toString('base64url');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

      db.insert(claimTokens)
        .values({
          id: `clm_${crypto.randomUUID()}`,
          tokenHash,
          siteId: siteRecord.id,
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
        claimUrl,
        updatedAt: now
      })
      .where(eq(projectOrders.id, orderId))
      .run();

    recordAuditLog({
      actorUserId: actorUserId || null,
      siteId: siteRecord.id,
      action: 'order.site.shared_with_customer',
      metadata: { orderId, slug: siteRecord.slug, linkedOwner }
    });
  }

  const updatedOrder = db.select().from(projectOrders).where(eq(projectOrders.id, orderId)).get();

  return {
    alreadyProvisioned,
    site: siteRecord,
    order: updatedOrder || order,
    projectDir,
    linkedOwner,
    claimUrl
  };
}

/**
 * Syncs order records for a signed-in user by email.
 * Strictly respects admin-only draft privacy: never links a site to the customer's
 * portal until an admin has shared/promoted it out of `draft` status.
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
  const results = [];

  for (const ord of matchingOrders) {
    if (!ord.userId && ord.customerEmail.toLowerCase() === normalizedEmail) {
      db.update(projectOrders)
        .set({ userId, updatedAt: now })
        .where(eq(projectOrders.id, ord.id))
        .run();
    }

    const linkedSite = ord.siteId
      ? db.select().from(sites).where(eq(sites.id, ord.siteId)).get() || null
      : null;

    const isShared = Boolean(linkedSite && linkedSite.status !== 'draft');

    // Only auto-attach membership if an admin has already shared the site (staging/active/etc.)
    if (isShared && linkedSite && ord.customerEmail.toLowerCase() === normalizedEmail) {
      const existingMember = db
        .select()
        .from(siteMemberships)
        .where(and(eq(siteMemberships.siteId, linkedSite.id), eq(siteMemberships.userId, userId)))
        .get();
      if (!existingMember) {
        db.insert(siteMemberships)
          .values({
            id: `mem_${crypto.randomUUID()}`,
            siteId: linkedSite.id,
            userId,
            role: 'owner',
            permissionsJson: '["*"]',
            createdAt: now
          })
          .run();
      }
    }

    let selectedModules: string[] = [];
    try {
      selectedModules = JSON.parse(ord.selectedModulesJson || '[]');
    } catch {
      selectedModules = [];
    }

    results.push({
      ...ord,
      selectedModules,
      isShared,
      publicSiteSlug: isShared ? linkedSite?.slug || null : null,
      createdAtIso: ord.createdAt.toISOString(),
      updatedAtIso: ord.updatedAt.toISOString()
    });
  }

  return results;
}

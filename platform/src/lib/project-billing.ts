import crypto from 'node:crypto';
import Stripe from 'stripe';
import { and, eq, inArray } from 'drizzle-orm';
import { addonRequests, getDb, mailboxes, siteAddons, sites } from '@/db';
import { recordAuditLog } from '@/lib/audit';
import { provisionAddonPages } from '@/lib/addon-pages';
import { getEffectivePricing, getSetting, type PlatformSettingKey } from '@/lib/platform-settings';
import { EMAIL_PRO_MONTHLY_GBP, EMAIL_STANDARD_MONTHLY_GBP } from '@/lib/pricing';
import {
  computeBuilderBilling,
  computeCustomBilling,
  derivePlanTier,
  normalizeAddonIds,
  type AddonId,
  type PlanPricing,
  type ProjectBilling
} from '@/lib/plan';

type SiteRow = typeof sites.$inferSelect;

export function getPlanPricing(): PlanPricing {
  const p = getEffectivePricing();
  return {
    baseBuildGbp: p.baseBuildGbp,
    baseMonthlyGbp: p.baseMonthlyGbp,
    baseBuyoutGbp: p.baseBuyoutGbp,
    emailStandardMonthlyGbp: EMAIL_STANDARD_MONTHLY_GBP,
    emailProMonthlyGbp: EMAIL_PRO_MONTHLY_GBP,
    addons: p.addons.map((a) => ({ id: a.id, name: a.shortName, buildGbp: a.buildGbp, monthlyGbp: a.monthlyGbp, buyoutGbp: a.buyoutGbp }))
  };
}

/** Active add-on ids. `known` is false only for legacy sites that never had an order or add-on rows. */
export function getSiteAddons(siteId: string): { ids: AddonId[]; known: boolean } {
  const rows = getDb().select().from(siteAddons).where(eq(siteAddons.siteId, siteId)).all();
  return { ids: normalizeAddonIds(rows.filter((r) => r.status === 'active').map((r) => r.addonId)), known: rows.length > 0 };
}

function emailSeatCounts(siteId: string) {
  const rows = getDb()
    .select()
    .from(mailboxes)
    .where(and(eq(mailboxes.siteId, siteId), inArray(mailboxes.status, ['active', 'suspended_inbound_only'])))
    .all();
  return { std: rows.filter((m) => m.tier !== 'pro').length, pro: rows.filter((m) => m.tier === 'pro').length };
}

/** The single source of truth for what a project pays. Builder prices are computed, custom prices are staff-set. */
export function getProjectBilling(site: SiteRow): ProjectBilling {
  const seats = emailSeatCounts(site.id);
  if (site.projectKind === 'custom') {
    return computeCustomBilling({
      monthlyPence: site.customMonthlyPence,
      setupPence: site.customSetupPence,
      buyoutPence: site.customBuyoutPence,
      note: site.billingNote,
      emailMonthlyGbp: seats.std * EMAIL_STANDARD_MONTHLY_GBP + seats.pro * EMAIL_PRO_MONTHLY_GBP
    });
  }
  return computeBuilderBilling({
    addonIds: getSiteAddons(site.id).ids,
    emailSeatsStandard: seats.std,
    emailSeatsPro: seats.pro,
    pricing: getPlanPricing()
  });
}

function addonPriceId(addonId: string) {
  return getSetting(`stripe.addonPriceId.${addonId}` as PlatformSettingKey).trim();
}

/** Adds or removes one Stripe subscription item. Simulated when no live subscription or price id exists. */
async function syncAddonItem(site: SiteRow, addonId: string, existingItemId: string | null, present: boolean) {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  const priceId = addonPriceId(addonId);
  const live = Boolean(secretKey && priceId && site.stripeSubscriptionId && !site.stripeSubscriptionId.startsWith('sub_sim_'));
  if (!live) return present ? existingItemId || `si_sim_${addonId}_${site.id.slice(-8)}` : null;

  const stripe = new Stripe(secretKey!);
  const live_item = existingItemId && !existingItemId.startsWith('si_sim_') ? existingItemId : null;
  if (present) {
    if (live_item) return live_item;
    const created = await stripe.subscriptionItems.create({
      subscription: site.stripeSubscriptionId!,
      price: priceId!,
      quantity: 1,
      proration_behavior: 'create_prorations'
    });
    return created.id;
  }
  if (live_item) await stripe.subscriptionItems.del(live_item, { proration_behavior: 'create_prorations' });
  return null;
}

/**
 * Staff-only. Applies add-on changes, re-syncs Stripe, refreshes the derived legacy plan tier,
 * resolves matching customer requests and writes an audit entry. Callers must have checked staff access.
 */
export async function applyAddonChanges({
  site,
  add = [],
  remove = [],
  actorUserId
}: {
  site: SiteRow;
  add?: unknown;
  remove?: unknown;
  actorUserId: string;
}) {
  if (site.projectKind === 'custom') throw new Error('Custom projects are priced by staff, not by add-ons.');
  const toAdd = normalizeAddonIds(add);
  const toRemove = normalizeAddonIds(remove).filter((id) => !toAdd.includes(id));
  const db = getDb();
  const now = new Date();

  for (const addonId of [...toAdd, ...toRemove]) {
    const present = toAdd.includes(addonId as AddonId);
    const existing = db.select().from(siteAddons).where(and(eq(siteAddons.siteId, site.id), eq(siteAddons.addonId, addonId))).get();
    const stripeItemId = await syncAddonItem(site, addonId, existing?.stripeItemId ?? null, present);
    if (existing) {
      db.update(siteAddons)
        .set({ status: present ? 'active' : 'removed', stripeItemId, changedByUserId: actorUserId, updatedAt: now })
        .where(eq(siteAddons.id, existing.id))
        .run();
    } else if (present) {
      db.insert(siteAddons)
        .values({ id: `sad_${crypto.randomUUID()}`, siteId: site.id, addonId, status: 'active', stripeItemId, changedByUserId: actorUserId, createdAt: now, updatedAt: now })
        .run();
    }
  }

  if (toAdd.length) {
    db.update(addonRequests)
      .set({ status: 'approved' })
      .where(and(eq(addonRequests.siteId, site.id), eq(addonRequests.status, 'pending'), inArray(addonRequests.addonId, toAdd)))
      .run();
  }

  const ids = getSiteAddons(site.id).ids;
  db.update(sites).set({ planTier: derivePlanTier(ids), updatedAt: now }).where(eq(sites.id, site.id)).run();
  recordAuditLog({
    actorUserId,
    siteId: site.id,
    action: 'admin.site.addons_changed',
    metadata: { added: toAdd, removed: toRemove, active: ids }
  });
  // Best effort: billing and capabilities are already updated, so a page failure must not undo them.
  let pagesAdded = 0;
  let pageError: string | null = null;
  try {
    pagesAdded = provisionAddonPages(site.slug, toAdd).pagesAdded;
  } catch (error) {
    pageError = error instanceof Error ? error.message : 'Could not add pages';
  }
  return { addons: ids, pagesAdded, pageError, billing: getProjectBilling({ ...site, planTier: derivePlanTier(ids) }) };
}

/** Customer-facing: records a request for staff. Never changes add-ons or price. */
export function requestAddon({ siteId, addonId, userId, note }: { siteId: string; addonId: unknown; userId: string; note?: string }) {
  const [id] = normalizeAddonIds([addonId]);
  if (!id) return { ok: false as const, error: 'Unknown add-on' };
  if (getSiteAddons(siteId).ids.includes(id)) return { ok: false as const, error: 'Already active' };
  const db = getDb();
  const pending = db
    .select()
    .from(addonRequests)
    .where(and(eq(addonRequests.siteId, siteId), eq(addonRequests.addonId, id), eq(addonRequests.status, 'pending')))
    .get();
  if (pending) return { ok: true as const, requestId: pending.id, duplicate: true };
  const requestId = `areq_${crypto.randomUUID()}`;
  db.insert(addonRequests)
    .values({ id: requestId, siteId, addonId: id, requestedByUserId: userId, note: String(note || '').slice(0, 500), status: 'pending', createdAt: new Date() })
    .run();
  recordAuditLog({ actorUserId: userId, siteId, action: 'portal.addon.requested', metadata: { addonId: id } });
  return { ok: true as const, requestId, duplicate: false };
}

export function listPendingAddonRequests(siteId: string) {
  return getDb()
    .select()
    .from(addonRequests)
    .where(and(eq(addonRequests.siteId, siteId), eq(addonRequests.status, 'pending')))
    .all();
}

export type CustomPricingInput = {
  monthlyPence?: number | null;
  setupPence?: number | null;
  buyoutPence?: number | null;
  note?: string | null;
};

/**
 * Replaces the project's live subscription items with one staff-priced monthly item.
 * Simulated when Stripe is not configured or the subscription is a simulated one.
 */
export async function syncCustomSubscription(site: SiteRow) {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  const live = Boolean(secretKey && site.stripeSubscriptionId && !site.stripeSubscriptionId.startsWith('sub_sim_'));
  if (!live || site.customMonthlyPence == null) return { mode: 'simulated' as const };

  const stripe = new Stripe(secretKey!);
  const subscription = await stripe.subscriptions.retrieve(site.stripeSubscriptionId!);
  const product = await stripe.products.create({ name: `Custom project: ${site.name}`, metadata: { siteId: site.id } });
  await stripe.subscriptions.update(subscription.id, {
    proration_behavior: 'create_prorations',
    items: [
      ...subscription.items.data.map((item) => ({ id: item.id, deleted: true as const })),
      { price_data: { currency: 'gbp', product: product.id, unit_amount: site.customMonthlyPence, recurring: { interval: 'month' as const } } }
    ]
  });
  return { mode: 'live' as const };
}

/** Staff-only. Sets a custom project's price and buyout, then re-syncs the subscription. */
export async function applyCustomPricing({ site, input, actorUserId }: { site: SiteRow; input: CustomPricingInput; actorUserId: string }) {
  if (site.projectKind !== 'custom') throw new Error('Builder prices are computed from add-ons and cannot be set directly.');
  const db = getDb();
  const patch = {
    customMonthlyPence: input.monthlyPence === undefined ? site.customMonthlyPence : input.monthlyPence,
    customSetupPence: input.setupPence === undefined ? site.customSetupPence : input.setupPence,
    customBuyoutPence: input.buyoutPence === undefined ? site.customBuyoutPence : input.buyoutPence,
    billingNote: input.note === undefined ? site.billingNote : String(input.note || '').slice(0, 1000) || null,
    updatedAt: new Date()
  };
  db.update(sites).set(patch).where(eq(sites.id, site.id)).run();
  const fresh = db.select().from(sites).where(eq(sites.id, site.id)).get()!;

  const monthlyChanged = patch.customMonthlyPence !== site.customMonthlyPence;
  const sync = monthlyChanged ? await syncCustomSubscription(fresh) : { mode: 'unchanged' as const };
  recordAuditLog({
    actorUserId,
    siteId: site.id,
    action: 'admin.site.custom_pricing_set',
    metadata: { monthlyPence: patch.customMonthlyPence, setupPence: patch.customSetupPence, buyoutPence: patch.customBuyoutPence, stripe: sync.mode }
  });
  return { site: fresh, billing: getProjectBilling(fresh), stripe: sync.mode };
}

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { and, eq } from 'drizzle-orm';
import { resolveSiteDir } from '@bytecrushed/generator';
import { getHostedSiteStatus, stopHostedSite } from '@bytecrushed/hosting';
import { claimTokens, customApps, getDb, siteMemberships, sites, user } from '@/db';
import { recordAuditLog } from '@/lib/audit';
import { customAppsRoot, registerCustomApp, type CustomAppRow } from '@/lib/custom-apps';
import { getAppBaseUrl } from '@/lib/orders';

type SiteRow = typeof sites.$inferSelect;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Every project needs an owner account: link an existing user now, or mint a one-time claim link. */
export function ensureProjectOwner({ site, ownerEmail, actorUserId }: { site: SiteRow; ownerEmail: string; actorUserId: string }) {
  const db = getDb();
  const email = ownerEmail.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) throw new Error('A valid owner email is required.');
  const now = new Date();

  const owner = db.select().from(user).where(eq(user.email, email)).get();
  if (owner) {
    const member = db
      .select()
      .from(siteMemberships)
      .where(and(eq(siteMemberships.siteId, site.id), eq(siteMemberships.userId, owner.id)))
      .get();
    if (!member) {
      db.insert(siteMemberships)
        .values({ id: `mem_${crypto.randomUUID()}`, siteId: site.id, userId: owner.id, role: 'owner', permissionsJson: '["*"]', createdAt: now })
        .run();
    }
    return { linkedOwner: true as const, claimUrl: null };
  }

  const rawToken = crypto.randomBytes(24).toString('base64url');
  db.insert(claimTokens)
    .values({
      id: `clm_${crypto.randomUUID()}`,
      tokenHash: crypto.createHash('sha256').update(rawToken).digest('hex'),
      siteId: site.id,
      invitedEmail: email,
      role: 'owner',
      permissionsJson: '["*"]',
      planTier: site.planTier,
      expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      createdByUserId: actorUserId,
      createdAt: now
    })
    .run();
  return { linkedOwner: false as const, claimUrl: `${getAppBaseUrl()}/claim/${rawToken}` };
}

export function hasOwner(siteId: string): boolean {
  return Boolean(
    getDb()
      .select({ id: siteMemberships.id })
      .from(siteMemberships)
      .where(and(eq(siteMemberships.siteId, siteId), eq(siteMemberships.role, 'owner')))
      .get()
  );
}

function slugify(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
}

/** Registers a custom app together with the account-linked project it belongs to. */
export function createCustomProject({
  input,
  ownerEmail,
  actorUserId
}: {
  input: Record<string, unknown>;
  ownerEmail: string;
  actorUserId: string;
}) {
  if (!EMAIL_RE.test(String(ownerEmail || '').trim())) {
    return { ok: false as const, errors: ['ownerEmail is required: every custom project belongs to a customer account'] };
  }
  const slug = String(input.slug || slugify(String(input.name || '')));
  const registered = registerCustomApp({ ...input, slug });
  if (!registered.ok) return registered;

  const db = getDb();
  const now = new Date();
  const siteId = `site_${crypto.randomUUID()}`;
  try {
    db.insert(sites)
      .values({
        id: siteId,
        slug,
        name: registered.app.name,
        industry: 'custom',
        status: 'staging',
        planTier: 'essential',
        projectKind: 'custom',
        createdAt: now,
        updatedAt: now
      })
      .run();
    db.update(customApps).set({ siteId, updatedAt: now }).where(eq(customApps.id, registered.app.id)).run();
    const site = db.select().from(sites).where(eq(sites.id, siteId)).get()!;
    const owner = ensureProjectOwner({ site, ownerEmail, actorUserId });
    recordAuditLog({ actorUserId, siteId, action: 'admin.custom_project.created', metadata: { slug, ownerEmail, linkedOwner: owner.linkedOwner } });
    return { ok: true as const, app: { ...registered.app, siteId }, site, owner, warnings: registered.warnings };
  } catch (error) {
    db.delete(customApps).where(eq(customApps.id, registered.app.id)).run();
    db.delete(sites).where(eq(sites.id, siteId)).run();
    return { ok: false as const, errors: [error instanceof Error ? error.message : 'Could not create the project'] };
  }
}

/** Attaches a standalone (pre-unification) app to a customer account by creating its project. */
export function attachCustomAppToAccount({ app, ownerEmail, actorUserId }: { app: CustomAppRow; ownerEmail: string; actorUserId: string }) {
  const db = getDb();
  if (app.siteId) return { ok: false as const, error: 'This app already belongs to a project.' };
  if (db.select({ id: sites.id }).from(sites).where(eq(sites.slug, app.slug)).get()) {
    return { ok: false as const, error: 'A project with this slug already exists.' };
  }
  const now = new Date();
  const siteId = `site_${crypto.randomUUID()}`;
  db.insert(sites)
    .values({ id: siteId, slug: app.slug, name: app.name, industry: 'custom', status: 'staging', planTier: 'essential', projectKind: 'custom', createdAt: now, updatedAt: now })
    .run();
  const site = db.select().from(sites).where(eq(sites.id, siteId)).get()!;
  try {
    const owner = ensureProjectOwner({ site, ownerEmail, actorUserId });
    db.update(customApps).set({ siteId, updatedAt: now }).where(eq(customApps.id, app.id)).run();
    recordAuditLog({ actorUserId, siteId, action: 'admin.custom_app.attached', metadata: { slug: app.slug, ownerEmail } });
    return { ok: true as const, site, owner };
  } catch (error) {
    db.delete(sites).where(eq(sites.id, siteId)).run();
    return { ok: false as const, error: error instanceof Error ? error.message : 'Could not attach the app' };
  }
}

/**
 * One-way: turns a builder project into a custom project. Files, data, domains and the owner account are kept;
 * the builder runtime stops; price and features become staff-controlled.
 */
export async function convertBuilderToCustom({
  site,
  actorUserId,
  monthlyPence,
  setupPence,
  buyoutPence
}: {
  site: SiteRow;
  actorUserId: string;
  monthlyPence: number | null;
  setupPence?: number | null;
  buyoutPence?: number | null;
}) {
  if (site.projectKind === 'custom') return { ok: false as const, error: 'Already a custom project.' };
  if (['buyout_grace', 'handed_off'].includes(site.status)) return { ok: false as const, error: 'A project in buyout cannot be converted.' };
  if (!hasOwner(site.id)) return { ok: false as const, error: 'The project has no owner account yet. Share it with the customer first.' };

  const dir = resolveSiteDir(site.slug);
  const relative = path.relative(customAppsRoot(), dir);
  if (!fs.existsSync(path.join(dir, 'package.json'))) return { ok: false as const, error: 'Site files not found on this host.' };
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    return { ok: false as const, error: `The site folder must be inside ${customAppsRoot()} (set CUSTOM_APPS_ROOT).` };
  }

  const db = getDb();
  const existingApp = db.select().from(customApps).where(eq(customApps.slug, site.slug)).get();
  let appId = existingApp?.id;
  if (!existingApp) {
    // Validate and register before touching the running site, so a failure changes nothing.
    const registered = registerCustomApp(
      { slug: site.slug, name: site.name, projectDir: relative, startCommand: 'npm start', buildCommand: 'npm run build', healthPath: '/' },
      { linkedSiteSlug: site.slug, siteId: site.id }
    );
    if (!registered.ok) return { ok: false as const, error: registered.errors[0], errors: registered.errors };
    appId = registered.app.id;
  }

  await stopHostedSite(site.slug).catch(() => {});
  const now = new Date();
  db.update(customApps).set({ siteId: site.id, desiredRun: false, updatedAt: now }).where(eq(customApps.id, appId!)).run();
  db.update(sites)
    .set({
      projectKind: 'custom',
      customMonthlyPence: monthlyPence,
      customSetupPence: setupPence ?? null,
      customBuyoutPence: buyoutPence ?? null,
      port: null,
      updatedAt: now
    })
    .where(eq(sites.id, site.id))
    .run();

  recordAuditLog({
    actorUserId,
    siteId: site.id,
    action: 'admin.site.converted_to_custom',
    metadata: { slug: site.slug, monthlyPence, setupPence: setupPence ?? null, buyoutPence: buyoutPence ?? null, hadSubscription: Boolean(site.stripeSubscriptionId) }
  });
  return {
    ok: true as const,
    appSlug: site.slug,
    runtime: getHostedSiteStatus(site.slug),
    // The Stripe subscription still bills the old builder amount until staff re-price it; surfaced so it is not missed.
    needsSubscriptionSwap: Boolean(site.stripeSubscriptionId)
  };
}

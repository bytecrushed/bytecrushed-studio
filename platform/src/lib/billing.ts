import crypto from 'node:crypto';
import path from 'node:path';
import Stripe from 'stripe';
import { eq } from 'drizzle-orm';
import { stopHostedSite } from '@bytecrushed/hosting';
import { getDb, resolvePlatformDbPath, sites } from '@/db';
import { recordAuditLog } from '@/lib/audit';
import { getBoolSetting, getNumberSetting, getSetting } from '@/lib/platform-settings';
import {
  EMAIL_GRACE_PERIOD_MS,
  runEmailLifecycleTick,
  suspendSiteMailboxesInboundOnly,
  syncSiteEmailSeatsToStripe
} from '@/lib/email-hosting';

export { EMAIL_GRACE_PERIOD_MS, syncSiteEmailSeatsToStripe };

export const GRACE_PERIOD_MS = 14 * 24 * 60 * 60 * 1000; // 14-day grace period

export const PLAN_CATALOG: Record<
  string,
  { name: string; monthlyGbp: number; buyoutGbp: number; summary: string }
> = {
  starter: {
    name: 'Essential Managed Care',
    monthlyGbp: 49,
    buyoutGbp: 395,
    summary: 'Managed UK hosting, security, backups & bytecrushed workspace'
  },
  essential: {
    name: 'Essential Managed Care',
    monthlyGbp: 49,
    buyoutGbp: 395,
    summary: 'Managed UK hosting, security, daily backups & bytecrushed workspace'
  },
  professional: {
    name: 'Professional Managed Care',
    monthlyGbp: 59,
    buyoutGbp: 470,
    summary: 'Essential hosting & bytecrushed workspace plus your selected business modules'
  },
  commerce: {
    name: 'Professional Shop Care',
    monthlyGbp: 74,
    buyoutGbp: 645,
    summary: 'Full online shop, customer accounts, UK shipping & bytecrushed workspace'
  },
  growth: {
    name: 'Growth Managed Care',
    monthlyGbp: 129,
    buyoutGbp: 895,
    summary: 'High-traffic hosting, custom features & priority studio support'
  }
};

export function getPlanInfo(planTier: string) {
  return PLAN_CATALOG[planTier] || PLAN_CATALOG.essential;
}

export function resolveBuyoutZipPath(slug: string): string {
  const dataDir = path.dirname(resolvePlatformDbPath());
  return path.join(dataDir, 'buyouts', `${slug}-buyout.zip`);
}

function getBuyoutSigningSecret(): string {
  return (
    process.env.PLATFORM_MASTER_KEY?.trim() ||
    process.env.BETTER_AUTH_SECRET?.trim() ||
    'dev-buyout-signing-secret'
  );
}

export function createBuyoutDownloadToken(slug: string, expiresAtMs: number): string {
  const payload = Buffer.from(JSON.stringify({ slug, exp: expiresAtMs })).toString('base64url');
  const sig = crypto.createHmac('sha256', getBuyoutSigningSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyBuyoutDownloadToken(token: string): { slug: string; exp: number } | null {
  const [payload, sig] = String(token || '').split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', getBuyoutSigningSecret()).update(payload).digest('base64url');
  const a = Buffer.from(expected);
  const b = Buffer.from(sig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed.slug || Date.now() > Number(parsed.exp || 0)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function createStripeBillingPortalSession({
  stripeCustomerId,
  returnUrl
}: {
  stripeCustomerId?: string | null;
  returnUrl: string;
}): Promise<{ mode: 'live' | 'simulated'; url: string }> {
  const secretKey = getSetting('stripe.secretKey');
  if (!secretKey || !stripeCustomerId || stripeCustomerId.startsWith('cus_sim_')) {
    return { mode: 'simulated', url: `${returnUrl}?billing=portal_demo` };
  }
  const stripe = new Stripe(secretKey);
  const session = await stripe.billingPortal.sessions.create({
    customer: stripeCustomerId,
    return_url: returnUrl
  });
  return { mode: 'live', url: session.url };
}

/**
 * Evaluates automated billing & buyout grace lifecycles:
 * 1. `past_due` for >= configured grace days (when auto-suspend is enabled) -> transitions to `suspended`
 * 2. `buyout_grace` past `buyoutGraceEndsAt` -> transitions to `handed_off` & cleanly stops hosted site process
 */
export async function evaluateBillingGraceLifecycle(nowMs = Date.now()) {
  const db = getDb();
  const allSites = db.select().from(sites).all();
  const suspendedSlugs: string[] = [];
  const handedOffSlugs: string[] = [];
  const nowDate = new Date(nowMs);
  const graceDays = Math.max(1, getNumberSetting('stripe.gracePeriodDays', 14));
  const gracePeriodMs = graceDays * 24 * 60 * 60 * 1000;
  const autoSuspendEnabled = getBoolSetting('stripe.autoSuspendEnabled');

  for (const site of allSites) {
    if (autoSuspendEnabled && site.status === 'past_due' && site.pastDueSince) {
      if (nowMs - site.pastDueSince.getTime() >= gracePeriodMs) {
        db.update(sites)
          .set({ status: 'suspended', updatedAt: nowDate })
          .where(eq(sites.id, site.id))
          .run();
        await suspendSiteMailboxesInboundOnly(site.id, nowMs);
        recordAuditLog({
          siteId: site.id,
          action: 'billing.grace_expired.suspended',
          metadata: { slug: site.slug, pastDueSince: site.pastDueSince.toISOString(), graceDays }
        });
        suspendedSlugs.push(site.slug);
      }
    } else if (site.status === 'buyout_grace' && site.buyoutGraceEndsAt) {
      if (nowMs >= site.buyoutGraceEndsAt.getTime()) {
        await stopHostedSite(site.slug).catch(() => {});
        db.update(sites)
          .set({ status: 'handed_off', port: null, updatedAt: nowDate })
          .where(eq(sites.id, site.id))
          .run();
        recordAuditLog({
          siteId: site.id,
          action: 'buyout.grace_ended.handed_off',
          metadata: { slug: site.slug }
        });
        handedOffSlugs.push(site.slug);
      }
    }
  }

  const emailLifecycle = await runEmailLifecycleTick(nowMs);

  return {
    suspendedSlugs,
    handedOffSlugs,
    ...emailLifecycle
  };
}

const globalForScheduler = globalThis as unknown as {
  __bcLifecycleTimer?: ReturnType<typeof setInterval>;
};

export function ensureLifecycleSchedulerStarted(intervalMs = 15 * 60 * 1000) {
  if (process.env.NODE_ENV === 'test' || process.env.DISABLE_LIFECYCLE_SCHEDULER === 'true') {
    return;
  }
  if (globalForScheduler.__bcLifecycleTimer) return;
  const timer = setInterval(() => {
    evaluateBillingGraceLifecycle().catch((err) => {
      console.error('[bytecrushed lifecycle scheduler] error:', err);
    });
  }, intervalMs);
  if (typeof timer.unref === 'function') timer.unref();
  globalForScheduler.__bcLifecycleTimer = timer;
}

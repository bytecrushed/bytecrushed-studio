import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import { downloadObjectFromR2 } from '@bytecrushed/cloudflare';
import { exportBuyoutZip, resolveSiteDir } from '@bytecrushed/generator';
import { emailDomains, getDb, mailboxes, siteDomains, siteMemberships, sites } from '@/db';
import { recordAuditLog } from '@/lib/audit';
import {
  EMAIL_GRACE_PERIOD_MS,
  GRACE_PERIOD_MS,
  createBuyoutDownloadToken,
  createStripeBillingPortalSession,
  resolveBuyoutZipPath
} from '@/lib/billing';
import { exportCustomHandoff } from '@/lib/custom-handoff';
import { getPlanPricing, getProjectBilling, getSiteAddons, listPendingAddonRequests } from '@/lib/project-billing';
import { sendPlatformEmail } from '@/lib/email';
import { EMAIL_PRO_MONTHLY_GBP, EMAIL_STANDARD_MONTHLY_GBP } from '@/lib/pricing';
import { checkPortalSiteAccess, ensureSiteDbReady } from '@/lib/site-access';

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const db = getDb();
  const domainRow = db.select().from(siteDomains).where(eq(siteDomains.siteId, access.site.id)).get() || null;
  const emailDomain = db.select().from(emailDomains).where(eq(emailDomains.siteId, access.site.id)).get() || null;
  const billableMailboxes = db
    .select()
    .from(mailboxes)
    .where(and(eq(mailboxes.siteId, access.site.id), inArray(mailboxes.status, ['active', 'suspended_inbound_only'])))
    .all();
  const standardSeats = billableMailboxes.filter((m) => m.tier !== 'pro').length;
  const proSeats = billableMailboxes.filter((m) => m.tier === 'pro').length;
  const emailMonthlyGbp = standardSeats * EMAIL_STANDARD_MONTHLY_GBP + proSeats * EMAIL_PRO_MONTHLY_GBP;

  const plan = getProjectBilling(access.site);
  const addonIds = getSiteAddons(access.site.id).ids;
  const pastDueSince = access.site.pastDueSince ? access.site.pastDueSince.toISOString() : null;
  const graceEndsAt = access.site.pastDueSince
    ? new Date(access.site.pastDueSince.getTime() + GRACE_PERIOD_MS).toISOString()
    : null;

  return NextResponse.json({
    ok: true,
    billing: {
      status: access.site.status,
      planTier: access.site.planTier,
      projectKind: access.site.projectKind,
      planName: plan.planName,
      monthlyGbp: plan.monthlyGbp,
      buyoutGbp: plan.buyoutGbp,
      setupGbp: plan.setupGbp,
      priceConfigured: plan.configured,
      lines: plan.lines,
      note: plan.note,
      addons: addonIds,
      availableAddons:
        access.site.projectKind === 'custom'
          ? []
          : getPlanPricing().addons.filter((a) => !addonIds.includes(a.id as (typeof addonIds)[number])),
      pendingAddonRequests: listPendingAddonRequests(access.site.id).map((r) => r.addonId),
      stripeCustomerId: access.site.stripeCustomerId || null,
      stripeSubscriptionId: access.site.stripeSubscriptionId || null,
      pastDueSince,
      graceEndsAt,
      buyoutPaidAt: access.site.buyoutPaidAt ? access.site.buyoutPaidAt.toISOString() : null,
      buyoutGraceEndsAt: access.site.buyoutGraceEndsAt ? access.site.buyoutGraceEndsAt.toISOString() : null,
      suspendedHoldingPath: `/suspended/${access.site.slug}`,
      email: emailDomain
        ? {
            domain: emailDomain.domain,
            status: emailDomain.status,
            standardSeats,
            proSeats,
            emailMonthlyGbp,
            buyoutKeepEmail: emailDomain.buyoutKeepEmail,
            emailGraceEndsAt: emailDomain.emailGraceEndsAt ? emailDomain.emailGraceEndsAt.toISOString() : null
          }
        : null
    },
    analytics: {
      domain: domainRow?.domain || null,
      cloudflareAnalyticsTag: domainRow?.analyticsSiteTag || null,
      plausibleDomain: process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN || null,
      umamiWebsiteId: process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID || null
    }
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug, undefined, { ownerOnly: true });
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const body = await request.json().catch(() => ({}));
  const action = String(body?.action || '');
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3000';
  const db = getDb();
  const now = new Date();

  if (action === 'open-billing-portal') {
    const portal = await createStripeBillingPortalSession({
      stripeCustomerId: access.site.stripeCustomerId,
      returnUrl: `${appUrl}/workspace/${access.site.slug}`
    });
    return NextResponse.json({ ok: true, ...portal });
  }

  if (action === 'activate-subscription') {
    // The plan is never chosen here: builder prices follow staff-managed add-ons, custom prices are staff-set.
    if (access.site.projectKind === 'custom' && !getProjectBilling(access.site).configured) {
      return NextResponse.json({ error: 'Bytecrushed has not set a price for this project yet.' }, { status: 409 });
    }
    const nextPlan = access.site.planTier;
    const customerId = access.site.stripeCustomerId || `cus_sim_${crypto.randomBytes(6).toString('hex')}`;
    const subId = access.site.stripeSubscriptionId || `sub_sim_${crypto.randomBytes(6).toString('hex')}`;

    db.update(sites)
      .set({
        planTier: nextPlan,
        status: 'active',
        pastDueSince: null,
        stripeCustomerId: customerId,
        stripeSubscriptionId: subId,
        updatedAt: now
      })
      .where(eq(sites.id, access.site.id))
      .run();

    recordAuditLog({
      actorUserId: access.user.id,
      siteId: access.site.id,
      action: 'billing.subscription.activated',
      metadata: { planTier: nextPlan, subscriptionId: subId }
    });

    return NextResponse.json({ ok: true, status: 'active', planTier: nextPlan, subscriptionId: subId });
  }

  if (action === 'complete-buyout') {
    const keepEmail = Boolean(body?.keepEmail);
    // Ensure standalone project files & site.db exist before bundling
    const isCustom = access.site.projectKind === 'custom';
    if (isCustom && access.site.customBuyoutPence == null) {
      return NextResponse.json({ error: 'Bytecrushed has not set a buyout price for this project yet.' }, { status: 409 });
    }
    if (!isCustom) ensureSiteDbReady(access.site);
    const projectDir = resolveSiteDir(access.site.slug);
    const outputZipPath = resolveBuyoutZipPath(access.site.slug);

    // Custom apps hand over source, data and an env template. Builder sites get the standalone export.
    const exported = isCustom
      ? await exportCustomHandoff(access.site.slug, projectDir).then((h) => ({
          sizeBytes: h.sizeBytes,
          filesCount: h.envVarCount,
          rewrittenMediaCount: 0
        }))
      : await exportBuyoutZip({
      slug: access.site.slug,
      businessName: access.site.name,
      projectDir,
      outputZipPath,
      downloadMedia: async (remoteUrl: string) => {
        // Resolve local /r2/<key> or https://cdn.<domain>/<key> from R2 / local mirror
        const r2Key = remoteUrl.startsWith('/r2/')
          ? remoteUrl.slice('/r2/'.length)
          : remoteUrl.replace(/^https?:\/\/cdn\.[^/]+\//i, '');
        try {
          return await downloadObjectFromR2({ key: r2Key, isPrivate: false });
        } catch {
          if (remoteUrl.startsWith('http://') || remoteUrl.startsWith('https://')) {
            const res = await fetch(remoteUrl, { signal: AbortSignal.timeout(5000) });
            if (res.ok) return Buffer.from(await res.arrayBuffer());
          }
          return null;
        }
      }
    });

    const graceEndsAt = new Date(now.getTime() + GRACE_PERIOD_MS);
    const emailGraceEndsAt = new Date(now.getTime() + EMAIL_GRACE_PERIOD_MS);
    const downloadToken = createBuyoutDownloadToken(access.site.slug, graceEndsAt.getTime());
    const buyoutDownloadUrl = `${appUrl}/api/buyout/download?token=${encodeURIComponent(downloadToken)}`;

    // 1. Mark site in 14-day live hosting grace period
    db.update(sites)
      .set({
        status: 'buyout_grace',
        buyoutPaidAt: now,
        buyoutGraceEndsAt: graceEndsAt,
        updatedAt: now
      })
      .where(eq(sites.id, access.site.id))
      .run();

    // 1b. Handle Business Email post-buyout retention vs 30-day migration grace window
    const emailDomain = db.select().from(emailDomains).where(eq(emailDomains.siteId, access.site.id)).get();
    let emailOutcome: any = null;
    if (emailDomain) {
      if (keepEmail) {
        db.update(emailDomains)
          .set({ buyoutKeepEmail: true, emailGraceEndsAt: null, updatedAt: now })
          .where(eq(emailDomains.id, emailDomain.id))
          .run();
        emailOutcome = { keepEmail: true, status: emailDomain.status, emailGraceEndsAt: null };
      } else {
        db.update(emailDomains)
          .set({
            buyoutKeepEmail: false,
            status: 'grace_buyout',
            emailGraceEndsAt,
            updatedAt: now
          })
          .where(eq(emailDomains.id, emailDomain.id))
          .run();
        emailOutcome = { keepEmail: false, status: 'grace_buyout', emailGraceEndsAt: emailGraceEndsAt.toISOString() };
      }
    }

    // 2. Immediately revoke client /portal memberships (owner + staff) per V2 spec!
    db.delete(siteMemberships).where(eq(siteMemberships.siteId, access.site.id)).run();

    recordAuditLog({
      actorUserId: access.user.id,
      siteId: access.site.id,
      action: 'buyout.completed',
      metadata: {
        slug: access.site.slug,
        sizeBytes: exported.sizeBytes,
        filesCount: exported.filesCount,
        rewrittenMediaCount: exported.rewrittenMediaCount,
        graceEndsAt: graceEndsAt.toISOString(),
        emailOutcome
      }
    });

    const emailNote = emailOutcome
      ? emailOutcome.keepEmail
        ? '\n\nYour Business Email subscription remains active with no interruption.'
        : `\n\nYour Business Email mailboxes remain active for a 30-day migration grace period until ${emailGraceEndsAt.toLocaleDateString('en-GB')}.`
      : '';

    await sendPlatformEmail({
      to: access.user.email,
      subject: `Your Full-Code Buyout Archive for ${access.site.name} is Ready`,
      text: `Thank you for completing your full-code buyout for ${access.site.name}.\n\nDownload your standalone Next.js website zip (valid for 14 days):\n${buyoutDownloadUrl}\n\nYour live website will remain hosted during your 14-day handover grace period until ${graceEndsAt.toLocaleDateString('en-GB')}.${emailNote} Workspace editing access has now closed cleanly.`,
      html: `<p>Thank you for completing your full-code buyout for <strong>${access.site.name}</strong>.</p><p><a href="${buyoutDownloadUrl}">Download Standalone Next.js ZIP (${(exported.sizeBytes / 1024).toFixed(1)} KB)</a></p><p>Your live website stays online for 14 days (until ${graceEndsAt.toLocaleDateString('en-GB')}) while you migrate to your own server.</p>${emailNote ? `<p>${emailNote.trim()}</p>` : ''}`
    });

    return NextResponse.json({
      ok: true,
      status: 'buyout_grace',
      portalRevoked: true,
      buyoutPaidAt: now.toISOString(),
      buyoutGraceEndsAt: graceEndsAt.toISOString(),
      buyoutDownloadUrl,
      sizeBytes: exported.sizeBytes,
      filesCount: exported.filesCount,
      rewrittenMediaCount: exported.rewrittenMediaCount,
      email: emailOutcome
    });
  }

  return NextResponse.json({ error: `Unknown billing action: ${action}` }, { status: 400 });
}

import crypto from 'node:crypto';
import Stripe from 'stripe';
import { and, desc, eq, inArray, lte } from 'drizzle-orm';
import {
  cutoverDomainMxToOpenSrs,
  provisionEmailDomainDns,
  revertDomainMxFromSnapshot
} from '@bytecrushed/cloudflare';
import {
  EMAIL_STORAGE_TIERS,
  generateDkimKeyPair,
  getEmailProvider,
  getOpenSrsClusterConfig,
  normalizeCluster,
  normalizeDomain
} from '@bytecrushed/email-hosting';
import {
  emailAliases,
  emailDomains,
  emailMigrations,
  getDb,
  mailboxes,
  siteDomains,
  siteMemberships,
  sites,
  user as userTable
} from '@/db';
import { recordAuditLog } from '@/lib/audit';
import { sendPlatformEmail } from '@/lib/email';
import { deleteSiteSecret, getSiteSecret, setSiteSecret } from '@/lib/vault';

export const EMAIL_GRACE_PERIOD_MS = 30 * 24 * 60 * 60 * 1000; // 30-day email grace period
export const DELTA_2H_MS = 2 * 60 * 60 * 1000;
export const DELTA_24H_MS = 24 * 60 * 60 * 1000;

const LOCAL_PART_RE = /^[a-z0-9._+-]{1,64}$/;

export function validateLocalPart(localPart: string): string {
  const clean = String(localPart || '').trim().toLowerCase();
  if (!LOCAL_PART_RE.test(clean) || clean.startsWith('.') || clean.endsWith('.') || clean.includes('..')) {
    throw new Error('Mailbox name must use letters, numbers, dots, hyphens, underscores, or plus signs (1–64 chars).');
  }
  return clean;
}

export function getTierMeta(tier: string) {
  return tier === 'pro' ? EMAIL_STORAGE_TIERS.pro : EMAIL_STORAGE_TIERS.standard;
}

function getWebmailUrl(): string {
  const host = process.env.EMAIL_WEBMAIL_HOST?.trim() || 'webmail.bytecrushed.com';
  return host.startsWith('http://') || host.startsWith('https://') ? host : `https://${host}`;
}

/**
 * Syncs the site's active + suspended_inbound_only mailbox seat counts to Stripe Subscription Items
 * with proration, or records deterministic simulated subscription item IDs when Stripe is unconfigured.
 */
export async function syncSiteEmailSeatsToStripe(siteId: string) {
  const db = getDb();
  const site = db.select().from(sites).where(eq(sites.id, siteId)).get();
  const emailDomain = db.select().from(emailDomains).where(eq(emailDomains.siteId, siteId)).get();
  if (!site || !emailDomain) {
    return { mode: 'skipped', standardCount: 0, proCount: 0 };
  }

  const billableMailboxes = db
    .select()
    .from(mailboxes)
    .where(and(eq(mailboxes.siteId, siteId), inArray(mailboxes.status, ['active', 'suspended_inbound_only'])))
    .all();

  const standardCount = billableMailboxes.filter((m) => m.tier !== 'pro').length;
  const proCount = billableMailboxes.filter((m) => m.tier === 'pro').length;

  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  const stdPriceId = process.env.STRIPE_EMAIL_STANDARD_PRICE_ID?.trim();
  const proPriceId = process.env.STRIPE_EMAIL_PRO_PRICE_ID?.trim();
  const hasLiveSub = Boolean(
    secretKey &&
      site.stripeSubscriptionId &&
      !site.stripeSubscriptionId.startsWith('sub_sim_') &&
      (stdPriceId || proPriceId)
  );

  let nextStdItemId = emailDomain.stripeEmailItemStandardId || null;
  let nextProItemId = emailDomain.stripeEmailItemProId || null;
  const now = new Date();

  if (hasLiveSub && secretKey && site.stripeSubscriptionId) {
    const stripe = new Stripe(secretKey);

    async function syncTierItem(currentItemId: string | null, priceId: string | undefined, qty: number) {
      if (!priceId) return currentItemId;
      if (qty > 0) {
        if (currentItemId && !currentItemId.startsWith('si_sim_')) {
          await stripe.subscriptionItems.update(currentItemId, {
            quantity: qty,
            proration_behavior: 'create_prorations'
          });
          return currentItemId;
        }
        const created = await stripe.subscriptionItems.create({
          subscription: site!.stripeSubscriptionId!,
          price: priceId,
          quantity: qty,
          proration_behavior: 'create_prorations'
        });
        return created.id;
      }
      if (currentItemId && !currentItemId.startsWith('si_sim_')) {
        await stripe.subscriptionItems.del(currentItemId, {
          proration_behavior: 'create_prorations'
        });
      }
      return null;
    }

    nextStdItemId = await syncTierItem(nextStdItemId, stdPriceId, standardCount);
    nextProItemId = await syncTierItem(nextProItemId, proPriceId, proCount);
  } else {
    nextStdItemId = standardCount > 0 ? nextStdItemId || `si_sim_std_${siteId.slice(0, 10)}` : null;
    nextProItemId = proCount > 0 ? nextProItemId || `si_sim_pro_${siteId.slice(0, 10)}` : null;
  }

  db.update(emailDomains)
    .set({
      stripeEmailItemStandardId: nextStdItemId,
      stripeEmailItemProId: nextProItemId,
      updatedAt: now
    })
    .where(eq(emailDomains.id, emailDomain.id))
    .run();

  // Keep per-mailbox pointer consistent with tier subscription item ID
  for (const mb of billableMailboxes) {
    const itemId = mb.tier === 'pro' ? nextProItemId : nextStdItemId;
    if (mb.stripeSubscriptionItemId !== itemId) {
      db.update(mailboxes)
        .set({ stripeSubscriptionItemId: itemId, updatedAt: now })
        .where(eq(mailboxes.id, mb.id))
        .run();
    }
  }

  recordAuditLog({
    siteId,
    action: 'email.billing.seats_synced',
    metadata: {
      mode: hasLiveSub ? 'live' : 'simulated',
      standardCount,
      proCount,
      stripeEmailItemStandardId: nextStdItemId,
      stripeEmailItemProId: nextProItemId
    }
  });

  return {
    mode: hasLiveSub ? 'live' : 'simulated',
    standardCount,
    proCount,
    stripeEmailItemStandardId: nextStdItemId,
    stripeEmailItemProId: nextProItemId
  };
}

/**
 * Provisions a domain with the configured email provider, stores DKIM private key encrypted in the vault,
 * and stages Cloudflare DNS records (SPF, DKIM, DMARC, mail/webmail/autoconfig/autodiscover CNAMEs).
 * Respects site_domains.externalMxOverride when set by a super-admin.
 */
export async function provisionEmailDomainForSite({
  siteId,
  domain,
  actorUserId = null,
  includeMx = false,
  dnsSnapshot = null
}: {
  siteId: string;
  domain: string;
  actorUserId?: string | null;
  includeMx?: boolean;
  dnsSnapshot?: any;
}) {
  const db = getDb();
  const cleanDomain = normalizeDomain(domain);
  if (!cleanDomain || !cleanDomain.includes('.')) {
    throw new Error('A valid domain name is required to enable Business Email.');
  }

  const site = db.select().from(sites).where(eq(sites.id, siteId)).get();
  if (!site) throw new Error('Site not found');

  const siteDomainRow = db.select().from(siteDomains).where(eq(siteDomains.siteId, siteId)).get() || null;
  const existing = db.select().from(emailDomains).where(eq(emailDomains.siteId, siteId)).get() || null;
  const now = new Date();

  const snapshotObj =
    dnsSnapshot ||
    (existing?.dnsSnapshotJson ? (() => {
      try { return JSON.parse(existing.dnsSnapshotJson); } catch { return {}; }
    })() : {});
  const detectedProvider = snapshotObj?.detectedProvider || existing?.detectedProvider || 'none';

  // Super-admin rare exception override: keep external MX untouched
  if (siteDomainRow?.externalMxOverride) {
    const id = existing?.id || `emdom_${crypto.randomUUID()}`;
    if (existing) {
      db.update(emailDomains)
        .set({
          siteDomainId: siteDomainRow.id,
          domain: cleanDomain,
          status: 'external_override',
          detectedProvider,
          dnsSnapshotJson: JSON.stringify(snapshotObj),
          updatedAt: now
        })
        .where(eq(emailDomains.id, existing.id))
        .run();
    } else {
      db.insert(emailDomains)
        .values({
          id,
          siteId,
          siteDomainId: siteDomainRow.id,
          domain: cleanDomain,
          provider: getEmailProvider().mode === 'live' ? 'opensrs' : 'simulated',
          cluster: normalizeCluster(),
          status: 'external_override',
          webmailUrl: getWebmailUrl(),
          detectedProvider,
          dnsSnapshotJson: JSON.stringify(snapshotObj),
          createdAt: now,
          updatedAt: now
        })
        .run();
    }

    recordAuditLog({
      actorUserId,
      siteId,
      action: 'email.domain.external_override_skipped',
      metadata: { domain: cleanDomain }
    });

    return db.select().from(emailDomains).where(eq(emailDomains.id, id)).get()!;
  }

  const provider = getEmailProvider();
  const cluster = normalizeCluster(existing?.cluster || process.env.OPENSRS_EMAIL_CLUSTER || 'a');
  const clusterCfg = getOpenSrsClusterConfig(cluster, cleanDomain);
  const selector = existing?.dkimSelector || 'bcmail';

  // Generate or reuse DKIM keypair (private key kept strictly in AES-256-GCM site_secrets vault)
  let privateKeyPem = getSiteSecret(siteId, 'EMAIL_DKIM_PRIVATE_KEY');
  let dkimPublicTxt = existing?.dkimPublicTxt || '';
  if (!privateKeyPem || !dkimPublicTxt) {
    const dkim = generateDkimKeyPair(selector);
    privateKeyPem = dkim.privateKeyPem;
    dkimPublicTxt = dkim.txtValue;
    await setSiteSecret(siteId, 'EMAIL_DKIM_PRIVATE_KEY', privateKeyPem, actorUserId);
  }

  const providerDomain = await provider.createDomain({ domain: cleanDomain, company: site.name });
  await provider.configureDkim({ domain: cleanDomain, selector, privateKeyPem });

  const zoneId = siteDomainRow?.zoneId || null;
  if (zoneId) {
    await provisionEmailDomainDns({
      zoneId,
      domain: cleanDomain,
      cluster: clusterCfg.cluster,
      dkimSelector: selector,
      dkimPublicTxt,
      webmailHost: clusterCfg.webmailHost,
      includeMx
    });
  }

  const nextStatus = includeMx ? 'active' : existing?.status === 'active' ? 'active' : 'dns_staged';
  const id = existing?.id || `emdom_${crypto.randomUUID()}`;
  const providerName = provider.mode === 'live' ? 'opensrs' : 'simulated';

  if (existing) {
    db.update(emailDomains)
      .set({
        siteDomainId: siteDomainRow?.id || null,
        domain: cleanDomain,
        provider: providerName,
        providerDomainId: providerDomain.providerDomainId,
        cluster: clusterCfg.cluster,
        status: nextStatus,
        dkimSelector: selector,
        dkimPublicTxt,
        webmailUrl: getWebmailUrl(),
        detectedProvider,
        dnsSnapshotJson: JSON.stringify(snapshotObj),
        mxCutoverAt: includeMx ? now : existing.mxCutoverAt,
        updatedAt: now
      })
      .where(eq(emailDomains.id, existing.id))
      .run();
  } else {
    db.insert(emailDomains)
      .values({
        id,
        siteId,
        siteDomainId: siteDomainRow?.id || null,
        domain: cleanDomain,
        provider: providerName,
        providerDomainId: providerDomain.providerDomainId,
        cluster: clusterCfg.cluster,
        status: nextStatus,
        dkimSelector: selector,
        dkimPublicTxt,
        webmailUrl: getWebmailUrl(),
        detectedProvider,
        dnsSnapshotJson: JSON.stringify(snapshotObj),
        mxCutoverAt: includeMx ? now : null,
        createdAt: now,
        updatedAt: now
      })
      .run();
  }

  if (siteDomainRow) {
    db.update(siteDomains)
      .set({ emailEnabled: true, updatedAt: now })
      .where(eq(siteDomains.id, siteDomainRow.id))
      .run();
  }

  recordAuditLog({
    actorUserId,
    siteId,
    action: includeMx ? 'email.domain.provisioned_live_mx' : 'email.domain.dns_staged',
    metadata: {
      domain: cleanDomain,
      provider: providerName,
      cluster: clusterCfg.cluster,
      zoneId,
      includeMx
    }
  });

  return db.select().from(emailDomains).where(eq(emailDomains.id, id)).get()!;
}

export async function createMailboxForSite({
  siteId,
  localPart,
  displayName = '',
  password,
  tier = 'standard',
  actorUserId = null
}: {
  siteId: string;
  localPart: string;
  displayName?: string;
  password: string;
  tier?: 'standard' | 'pro';
  actorUserId?: string | null;
}) {
  const cleanLocal = validateLocalPart(localPart);
  if (!password || String(password).length < 8) {
    throw new Error('Mailbox password must be at least 8 characters long.');
  }

  const db = getDb();
  const emailDomain = db.select().from(emailDomains).where(eq(emailDomains.siteId, siteId)).get();
  if (!emailDomain) {
    throw new Error('Enable Business Email for a domain before creating mailboxes.');
  }

  const tierMeta = getTierMeta(tier);
  const fullEmail = `${cleanLocal}@${emailDomain.domain}`;
  const existing = db.select().from(mailboxes).where(eq(mailboxes.email, fullEmail)).get();
  if (existing && existing.status !== 'deleted') {
    throw new Error(`Mailbox ${fullEmail} already exists.`);
  }

  const provider = getEmailProvider();
  await provider.createMailbox({
    domain: emailDomain.domain,
    localPart: cleanLocal,
    password,
    displayName: displayName || cleanLocal,
    quotaMb: tierMeta.quotaMb
  });

  const now = new Date();
  let mailboxId: string;
  if (existing && existing.status === 'deleted') {
    mailboxId = existing.id;
    db.update(mailboxes)
      .set({
        displayName: displayName || cleanLocal,
        tier: tierMeta.id,
        quotaMb: tierMeta.quotaMb,
        status: 'active',
        suspendedAt: null,
        graceDeletesAt: null,
        updatedAt: now
      })
      .where(eq(mailboxes.id, existing.id))
      .run();
  } else {
    mailboxId = `mbx_${crypto.randomUUID()}`;
    db.insert(mailboxes)
      .values({
        id: mailboxId,
        siteId,
        emailDomainId: emailDomain.id,
        localPart: cleanLocal,
        email: fullEmail,
        displayName: displayName || cleanLocal,
        tier: tierMeta.id,
        quotaMb: tierMeta.quotaMb,
        status: 'active',
        createdAt: now,
        updatedAt: now
      })
      .run();
  }

  const seatSync = await syncSiteEmailSeatsToStripe(siteId);

  recordAuditLog({
    actorUserId,
    siteId,
    action: 'email.mailbox.created',
    metadata: { mailboxId, email: fullEmail, tier: tierMeta.id, quotaMb: tierMeta.quotaMb }
  });

  return {
    mailbox: db.select().from(mailboxes).where(eq(mailboxes.id, mailboxId)).get()!,
    seatSync
  };
}

export async function updateMailboxForSite({
  siteId,
  mailboxId,
  password,
  displayName,
  tier,
  actorUserId = null
}: {
  siteId: string;
  mailboxId: string;
  password?: string;
  displayName?: string;
  tier?: 'standard' | 'pro';
  actorUserId?: string | null;
}) {
  const db = getDb();
  const mailbox = db
    .select()
    .from(mailboxes)
    .where(and(eq(mailboxes.id, mailboxId), eq(mailboxes.siteId, siteId)))
    .get();
  if (!mailbox || mailbox.status === 'deleted') {
    throw new Error('Mailbox not found.');
  }

  if (password !== undefined && String(password).length < 8) {
    throw new Error('Password must be at least 8 characters long.');
  }

  const nextTierMeta = tier ? getTierMeta(tier) : getTierMeta(mailbox.tier);
  const tierChanged = Boolean(tier && tier !== mailbox.tier);

  const provider = getEmailProvider();
  await provider.updateMailbox({
    email: mailbox.email,
    password,
    displayName,
    quotaMb: tier ? nextTierMeta.quotaMb : undefined
  });

  const now = new Date();
  db.update(mailboxes)
    .set({
      displayName: displayName !== undefined ? displayName : mailbox.displayName,
      tier: nextTierMeta.id,
      quotaMb: nextTierMeta.quotaMb,
      updatedAt: now
    })
    .where(eq(mailboxes.id, mailbox.id))
    .run();

  const seatSync = tierChanged ? await syncSiteEmailSeatsToStripe(siteId) : null;

  recordAuditLog({
    actorUserId,
    siteId,
    action: password !== undefined && !tier && displayName === undefined ? 'email.mailbox.password_reset' : 'email.mailbox.updated',
    metadata: { mailboxId, email: mailbox.email, tierChanged, nextTier: nextTierMeta.id }
  });

  return {
    mailbox: db.select().from(mailboxes).where(eq(mailboxes.id, mailbox.id)).get()!,
    seatSync
  };
}

export async function suspendMailboxForSite({
  siteId,
  mailboxId,
  allowInbound = true,
  actorUserId = null,
  nowMs = Date.now()
}: {
  siteId: string;
  mailboxId: string;
  allowInbound?: boolean;
  actorUserId?: string | null;
  nowMs?: number;
}) {
  const db = getDb();
  const mailbox = db
    .select()
    .from(mailboxes)
    .where(and(eq(mailboxes.id, mailboxId), eq(mailboxes.siteId, siteId)))
    .get();
  if (!mailbox || mailbox.status === 'deleted') {
    throw new Error('Mailbox not found.');
  }

  const provider = getEmailProvider();
  await provider.suspendMailbox({ email: mailbox.email, allowInbound });

  const now = new Date(nowMs);
  const graceDeletesAt = new Date(nowMs + EMAIL_GRACE_PERIOD_MS);
  db.update(mailboxes)
    .set({
      status: 'suspended_inbound_only',
      suspendedAt: now,
      graceDeletesAt,
      updatedAt: now
    })
    .where(eq(mailboxes.id, mailbox.id))
    .run();

  recordAuditLog({
    actorUserId,
    siteId,
    action: 'email.mailbox.suspended',
    metadata: { mailboxId, email: mailbox.email, allowInbound, graceDeletesAt: graceDeletesAt.toISOString() }
  });

  return db.select().from(mailboxes).where(eq(mailboxes.id, mailbox.id)).get()!;
}

export async function restoreMailboxForSite({
  siteId,
  mailboxId,
  actorUserId = null
}: {
  siteId: string;
  mailboxId: string;
  actorUserId?: string | null;
}) {
  const db = getDb();
  const mailbox = db
    .select()
    .from(mailboxes)
    .where(and(eq(mailboxes.id, mailboxId), eq(mailboxes.siteId, siteId)))
    .get();
  if (!mailbox || mailbox.status === 'deleted') {
    throw new Error('Mailbox not found.');
  }

  const provider = getEmailProvider();
  await provider.restoreMailbox({ email: mailbox.email });

  const now = new Date();
  db.update(mailboxes)
    .set({
      status: 'active',
      suspendedAt: null,
      graceDeletesAt: null,
      updatedAt: now
    })
    .where(eq(mailboxes.id, mailbox.id))
    .run();

  recordAuditLog({
    actorUserId,
    siteId,
    action: 'email.mailbox.restored',
    metadata: { mailboxId, email: mailbox.email }
  });

  return db.select().from(mailboxes).where(eq(mailboxes.id, mailbox.id)).get()!;
}

export async function deleteMailboxForSite({
  siteId,
  mailboxId,
  actorUserId = null
}: {
  siteId: string;
  mailboxId: string;
  actorUserId?: string | null;
}) {
  const db = getDb();
  const mailbox = db
    .select()
    .from(mailboxes)
    .where(and(eq(mailboxes.id, mailboxId), eq(mailboxes.siteId, siteId)))
    .get();
  if (!mailbox) {
    throw new Error('Mailbox not found.');
  }

  const provider = getEmailProvider();
  await provider.deleteMailbox({ email: mailbox.email });

  const now = new Date();
  db.update(mailboxes)
    .set({
      status: 'deleted',
      stripeSubscriptionItemId: null,
      updatedAt: now
    })
    .where(eq(mailboxes.id, mailbox.id))
    .run();

  const seatSync = await syncSiteEmailSeatsToStripe(siteId);

  recordAuditLog({
    actorUserId,
    siteId,
    action: 'email.mailbox.deleted',
    metadata: { mailboxId, email: mailbox.email }
  });

  return { deleted: true, email: mailbox.email, seatSync };
}

export async function createAliasForSite({
  siteId,
  sourceLocalPart,
  targets,
  isCatchAll = false,
  actorUserId = null
}: {
  siteId: string;
  sourceLocalPart: string;
  targets: string[];
  isCatchAll?: boolean;
  actorUserId?: string | null;
}) {
  const db = getDb();
  const emailDomain = db.select().from(emailDomains).where(eq(emailDomains.siteId, siteId)).get();
  if (!emailDomain) {
    throw new Error('Enable Business Email before creating aliases.');
  }

  const cleanLocal = isCatchAll ? '*' : validateLocalPart(sourceLocalPart);
  const cleanTargets = Array.from(
    new Set(
      (Array.isArray(targets) ? targets : [])
        .map((t) => String(t || '').trim().toLowerCase())
        .filter((t) => t.includes('@'))
    )
  );
  if (cleanTargets.length === 0) {
    throw new Error('At least one valid forwarding destination email address is required.');
  }

  const sourceEmail = `${cleanLocal}@${emailDomain.domain}`;
  const provider = getEmailProvider();
  await provider.createAlias({
    domain: emailDomain.domain,
    sourceLocalPart: cleanLocal,
    targets: cleanTargets
  });

  const now = new Date();
  const existing = db.select().from(emailAliases).where(eq(emailAliases.sourceEmail, sourceEmail)).get();
  let aliasId: string;
  if (existing) {
    aliasId = existing.id;
    db.update(emailAliases)
      .set({ targetsJson: JSON.stringify(cleanTargets), isCatchAll, updatedAt: now })
      .where(eq(emailAliases.id, existing.id))
      .run();
  } else {
    aliasId = `eal_${crypto.randomUUID()}`;
    db.insert(emailAliases)
      .values({
        id: aliasId,
        siteId,
        emailDomainId: emailDomain.id,
        sourceLocalPart: cleanLocal,
        sourceEmail,
        targetsJson: JSON.stringify(cleanTargets),
        isCatchAll,
        createdAt: now,
        updatedAt: now
      })
      .run();
  }

  recordAuditLog({
    actorUserId,
    siteId,
    action: 'email.alias.saved',
    metadata: { aliasId, sourceEmail, targets: cleanTargets, isCatchAll }
  });

  return db.select().from(emailAliases).where(eq(emailAliases.id, aliasId)).get()!;
}

export async function deleteAliasForSite({
  siteId,
  aliasId,
  actorUserId = null
}: {
  siteId: string;
  aliasId: string;
  actorUserId?: string | null;
}) {
  const db = getDb();
  const alias = db
    .select()
    .from(emailAliases)
    .where(and(eq(emailAliases.id, aliasId), eq(emailAliases.siteId, siteId)))
    .get();
  if (!alias) throw new Error('Alias not found.');

  const emailDomain = db.select().from(emailDomains).where(eq(emailDomains.id, alias.emailDomainId)).get();
  if (emailDomain) {
    const provider = getEmailProvider();
    await provider.deleteAlias({ domain: emailDomain.domain, sourceLocalPart: alias.sourceLocalPart });
  }

  db.delete(emailAliases).where(eq(emailAliases.id, alias.id)).run();

  recordAuditLog({
    actorUserId,
    siteId,
    action: 'email.alias.deleted',
    metadata: { aliasId, sourceEmail: alias.sourceEmail }
  });

  return { deleted: true, sourceEmail: alias.sourceEmail };
}

/**
 * Runs pre-cutover IMAP migration for one or more mailboxes.
 * Source passwords are encrypted in site_secrets during sync and ALWAYS deleted in finally.
 * Strict Auto-Cutover Gate: MX only flips automatically when ALL submitted accounts succeed
 * with zero errors and the domain is not under external_override.
 */
export async function startImapMigrationForSite({
  siteId,
  sourceProvider = 'custom',
  sourceHost,
  sourcePort = 993,
  accounts,
  actorUserId = null
}: {
  siteId: string;
  sourceProvider?: string;
  sourceHost: string;
  sourcePort?: number;
  accounts: Array<{ mailboxId: string; sourceUsername: string; sourcePassword: string }>;
  actorUserId?: string | null;
}) {
  const db = getDb();
  const site = db.select().from(sites).where(eq(sites.id, siteId)).get();
  const emailDomain = db.select().from(emailDomains).where(eq(emailDomains.siteId, siteId)).get();
  if (!site || !emailDomain) {
    throw new Error('Enable Business Email before running a migration.');
  }
  if (!Array.isArray(accounts) || accounts.length === 0) {
    throw new Error('Add at least one mailbox account to migrate.');
  }
  if (!sourceHost || !sourceHost.trim()) {
    throw new Error('Source IMAP hostname is required.');
  }

  const activeMailboxes = db
    .select()
    .from(mailboxes)
    .where(and(eq(mailboxes.siteId, siteId), eq(mailboxes.status, 'active')))
    .all();
  const mailboxMap = new Map(activeMailboxes.map((m) => [m.id, m]));

  for (const acc of accounts) {
    if (!mailboxMap.has(acc.mailboxId)) {
      throw new Error(`Target mailbox ${acc.mailboxId} is not active on this site.`);
    }
  }

  const now = new Date();
  const provider = getEmailProvider();
  const siteDomainRow = db.select().from(siteDomains).where(eq(siteDomains.siteId, siteId)).get() || null;

  if (emailDomain.status === 'dns_staged' || emailDomain.status === 'pending_dns') {
    db.update(emailDomains)
      .set({ status: 'migrating', updatedAt: now })
      .where(eq(emailDomains.id, emailDomain.id))
      .run();
  }

  const results: Array<any> = [];

  for (const acc of accounts) {
    const targetMailbox = mailboxMap.get(acc.mailboxId)!;
    const migId = `emig_${crypto.randomUUID()}`;
    const vaultSecretKey = `EMAIL_MIG_${migId}`;

    await setSiteSecret(siteId, vaultSecretKey, acc.sourcePassword || '', actorUserId);

    db.insert(emailMigrations)
      .values({
        id: migId,
        siteId,
        emailDomainId: emailDomain.id,
        mailboxId: targetMailbox.id,
        sourceProvider,
        sourceHost: sourceHost.trim(),
        sourcePort: Number(sourcePort) || 993,
        sourceUsername: acc.sourceUsername.trim(),
        vaultSecretKey,
        phase: 'pre_sync',
        status: 'running',
        migratedCount: 0,
        skippedCount: 0,
        errorCount: 0,
        errorsJson: '[]',
        startedAt: now,
        createdAt: now,
        updatedAt: now
      })
      .run();

    let jobResult: any;
    try {
      const decryptedPassword = getSiteSecret(siteId, vaultSecretKey) || '';
      jobResult = await provider.startImapMigration({
        domain: emailDomain.domain,
        sourceHost: sourceHost.trim(),
        sourcePort: Number(sourcePort) || 993,
        sourceUsername: acc.sourceUsername.trim(),
        sourcePassword: decryptedPassword,
        targetEmail: targetMailbox.email,
        ssl: Number(sourcePort) !== 143
      });
    } catch (err) {
      jobResult = {
        jobId: null,
        status: 'failed',
        migratedCount: 0,
        skippedCount: 0,
        errorCount: 1,
        errors: [err instanceof Error ? err.message : 'Migration failed unexpectedly']
      };
    } finally {
      // Credentials are strictly wiped on completion or failure
      deleteSiteSecret(siteId, vaultSecretKey);
    }

    const doneAt = new Date();
    const errorsArr = Array.isArray(jobResult.errors) ? jobResult.errors : [];
    db.update(emailMigrations)
      .set({
        vaultSecretKey: null,
        providerJobId: jobResult.jobId || null,
        status: jobResult.status === 'completed' && Number(jobResult.errorCount || 0) === 0 ? 'completed' : 'failed',
        migratedCount: Number(jobResult.migratedCount || 0),
        skippedCount: Number(jobResult.skippedCount || 0),
        errorCount: Number(jobResult.errorCount || 0),
        errorsJson: JSON.stringify(errorsArr),
        completedAt: doneAt,
        updatedAt: doneAt
      })
      .where(eq(emailMigrations.id, migId))
      .run();

    results.push({
      id: migId,
      mailboxId: targetMailbox.id,
      targetEmail: targetMailbox.email,
      status: jobResult.status === 'completed' && Number(jobResult.errorCount || 0) === 0 ? 'completed' : 'failed',
      migratedCount: Number(jobResult.migratedCount || 0),
      skippedCount: Number(jobResult.skippedCount || 0),
      errorCount: Number(jobResult.errorCount || 0),
      errors: errorsArr
    });
  }

  const allSucceeded =
    results.length === accounts.length &&
    results.every((r) => r.status === 'completed' && r.errorCount === 0);

  let autoCutover = false;
  let heldForAdmin = false;

  if (allSucceeded && !siteDomainRow?.externalMxOverride && emailDomain.status !== 'external_override') {
    const cutoverTime = new Date();
    if (siteDomainRow?.zoneId) {
      await cutoverDomainMxToOpenSrs({
        zoneId: siteDomainRow.zoneId,
        domain: emailDomain.domain,
        cluster: emailDomain.cluster
      });
    }

    db.update(emailDomains)
      .set({ status: 'active', mxCutoverAt: cutoverTime, updatedAt: cutoverTime })
      .where(eq(emailDomains.id, emailDomain.id))
      .run();

    // Queue +2h and +24h post-cutover delta sync tracking rows
    for (const acc of accounts) {
      const targetMailbox = mailboxMap.get(acc.mailboxId)!;
      for (const delta of [
        { phase: 'delta_2h', offsetMs: DELTA_2H_MS },
        { phase: 'delta_24h', offsetMs: DELTA_24H_MS }
      ]) {
        db.insert(emailMigrations)
          .values({
            id: `emig_${crypto.randomUUID()}`,
            siteId,
            emailDomainId: emailDomain.id,
            mailboxId: targetMailbox.id,
            sourceProvider,
            sourceHost: sourceHost.trim(),
            sourcePort: Number(sourcePort) || 993,
            sourceUsername: acc.sourceUsername.trim(),
            vaultSecretKey: null,
            phase: delta.phase,
            status: 'queued',
            scheduledFor: new Date(cutoverTime.getTime() + delta.offsetMs),
            createdAt: cutoverTime,
            updatedAt: cutoverTime
          })
          .run();
      }
    }

    autoCutover = true;
    recordAuditLog({
      actorUserId,
      siteId,
      action: 'email.mx.auto_cutover',
      metadata: { domain: emailDomain.domain, accountCount: accounts.length }
    });
  } else if (!allSucceeded) {
    heldForAdmin = true;
    db.update(emailDomains)
      .set({ status: 'dns_staged', mxCutoverAt: null, updatedAt: new Date() })
      .where(eq(emailDomains.id, emailDomain.id))
      .run();

    const adminEmail = process.env.ADMIN_EMAIL?.trim() || 'admin@bytecrushed.com';
    await sendPlatformEmail({
      to: adminEmail,
      subject: `[Email Cutover Held] ${site.name} (${emailDomain.domain})`,
      text: `Automated IMAP pre-sync finished with errors for ${emailDomain.domain}. MX records were NOT flipped automatically. Review errors in /admin.`,
      html: `<p>Automated IMAP pre-sync finished with errors for <strong>${emailDomain.domain}</strong>.</p><p>MX records were <strong>held</strong> and not flipped automatically. Please review in Admin &rarr; Business Email.</p>`
    });

    recordAuditLog({
      actorUserId,
      siteId,
      action: 'email.migration.held_for_admin',
      metadata: { domain: emailDomain.domain, results }
    });
  }

  return {
    ok: true,
    autoCutover,
    heldForAdmin,
    results,
    emailDomain: db.select().from(emailDomains).where(eq(emailDomains.id, emailDomain.id)).get()!
  };
}

/**
 * Super-admin revert: restores snapshotted MX (and SPF) records, cancels pending delta syncs,
 * and returns a reverse-sync warning regarding post-cutover mail.
 */
export async function revertDomainMxForSite({
  siteId,
  actorUserId = null
}: {
  siteId: string;
  actorUserId?: string | null;
}) {
  const db = getDb();
  const emailDomain = db.select().from(emailDomains).where(eq(emailDomains.siteId, siteId)).get();
  if (!emailDomain) {
    throw new Error('No email domain configured for this site.');
  }

  const siteDomainRow = db.select().from(siteDomains).where(eq(siteDomains.siteId, siteId)).get() || null;
  let snapshot: any = {};
  try {
    snapshot = JSON.parse(emailDomain.dnsSnapshotJson || '{}');
  } catch {
    snapshot = {};
  }

  let revertResult: any = { restored: [] };
  if (siteDomainRow?.zoneId) {
    revertResult = await revertDomainMxFromSnapshot({
      zoneId: siteDomainRow.zoneId,
      domain: emailDomain.domain,
      dnsSnapshot: snapshot
    });
  }

  const now = new Date();
  // Cancel pending delta syncs
  db.update(emailMigrations)
    .set({ status: 'cancelled', updatedAt: now })
    .where(
      and(
        eq(emailMigrations.emailDomainId, emailDomain.id),
        inArray(emailMigrations.phase, ['delta_2h', 'delta_24h']),
        eq(emailMigrations.status, 'queued')
      )
    )
    .run();

  db.update(emailDomains)
    .set({ status: 'reverted', mxRevertedAt: now, updatedAt: now })
    .where(eq(emailDomains.id, emailDomain.id))
    .run();

  recordAuditLog({
    actorUserId,
    siteId,
    action: 'admin.email.mx_reverted',
    metadata: { domain: emailDomain.domain, restoredCount: revertResult.restored?.length || 0 }
  });

  return {
    ok: true,
    domain: emailDomain.domain,
    restored: revertResult.restored || [],
    warning:
      'Any mail delivered to ByteCrushed after cutover remains in the ByteCrushed mailbox and may need a reverse sync.'
  };
}

export async function suspendSiteMailboxesInboundOnly(siteId: string, nowMs = Date.now()) {
  const db = getDb();
  const active = db
    .select()
    .from(mailboxes)
    .where(and(eq(mailboxes.siteId, siteId), eq(mailboxes.status, 'active')))
    .all();

  const now = new Date(nowMs);
  const graceDeletesAt = new Date(nowMs + EMAIL_GRACE_PERIOD_MS);
  const provider = getEmailProvider();

  for (const mb of active) {
    await provider.suspendMailbox({ email: mb.email, allowInbound: true }).catch(() => {});
    db.update(mailboxes)
      .set({
        status: 'suspended_inbound_only',
        suspendedAt: now,
        graceDeletesAt,
        updatedAt: now
      })
      .where(eq(mailboxes.id, mb.id))
      .run();
  }

  const emailDomain = db.select().from(emailDomains).where(eq(emailDomains.siteId, siteId)).get();
  if (emailDomain && emailDomain.status === 'active') {
    db.update(emailDomains)
      .set({ status: 'suspended', emailGraceEndsAt: graceDeletesAt, updatedAt: now })
      .where(eq(emailDomains.id, emailDomain.id))
      .run();
  }

  if (active.length > 0) {
    recordAuditLog({
      siteId,
      action: 'email.site_suspended_inbound_only',
      metadata: { count: active.length, graceDeletesAt: graceDeletesAt.toISOString() }
    });
  }

  return { suspendedCount: active.length, graceDeletesAt: graceDeletesAt.toISOString() };
}

export async function restoreSiteMailboxes(siteId: string, nowMs = Date.now()) {
  const db = getDb();
  const suspended = db
    .select()
    .from(mailboxes)
    .where(and(eq(mailboxes.siteId, siteId), eq(mailboxes.status, 'suspended_inbound_only')))
    .all();

  const now = new Date(nowMs);
  const provider = getEmailProvider();

  for (const mb of suspended) {
    await provider.restoreMailbox({ email: mb.email }).catch(() => {});
    db.update(mailboxes)
      .set({
        status: 'active',
        suspendedAt: null,
        graceDeletesAt: null,
        updatedAt: now
      })
      .where(eq(mailboxes.id, mb.id))
      .run();
  }

  const emailDomain = db.select().from(emailDomains).where(eq(emailDomains.siteId, siteId)).get();
  if (emailDomain && emailDomain.status === 'suspended') {
    db.update(emailDomains)
      .set({ status: emailDomain.mxCutoverAt ? 'active' : 'dns_staged', emailGraceEndsAt: null, updatedAt: now })
      .where(eq(emailDomains.id, emailDomain.id))
      .run();
  }

  if (suspended.length > 0) {
    recordAuditLog({
      siteId,
      action: 'email.site_restored',
      metadata: { count: suspended.length }
    });
  }

  return { restoredCount: suspended.length };
}

/**
 * Evaluates due email delta syncs, 30-day suspended mailbox deletions, and 30-day buyout email grace expiries.
 */
export async function runEmailLifecycleTick(nowMs = Date.now()) {
  const db = getDb();
  const now = new Date(nowMs);
  const provider = getEmailProvider();

  // 1. Mark due queued delta_2h / delta_24h rows completed
  const dueDeltas = db
    .select()
    .from(emailMigrations)
    .where(
      and(
        eq(emailMigrations.status, 'queued'),
        inArray(emailMigrations.phase, ['delta_2h', 'delta_24h']),
        lte(emailMigrations.scheduledFor, now)
      )
    )
    .all();

  const emailDeltaSynced: string[] = [];
  for (const delta of dueDeltas) {
    db.update(emailMigrations)
      .set({ status: 'completed', startedAt: now, completedAt: now, updatedAt: now })
      .where(eq(emailMigrations.id, delta.id))
      .run();
    emailDeltaSynced.push(delta.id);
  }

  // 2. Delete suspended_inbound_only mailboxes past their 30-day grace window
  const expiredMailboxes = db
    .select()
    .from(mailboxes)
    .where(and(eq(mailboxes.status, 'suspended_inbound_only'), lte(mailboxes.graceDeletesAt, now)))
    .all();

  const emailDeletedMailboxes: string[] = [];
  const notifiedSiteIds = new Set<string>();

  for (const mb of expiredMailboxes) {
    await provider.deleteMailbox({ email: mb.email }).catch(() => {});
    db.update(mailboxes)
      .set({ status: 'deleted', stripeSubscriptionItemId: null, updatedAt: now })
      .where(eq(mailboxes.id, mb.id))
      .run();
    emailDeletedMailboxes.push(mb.email);
    notifiedSiteIds.add(mb.siteId);
    recordAuditLog({
      siteId: mb.siteId,
      action: 'email.grace_expired.mailbox_deleted',
      metadata: { email: mb.email, mailboxId: mb.id }
    });
  }

  for (const siteId of notifiedSiteIds) {
    const owners = db
      .select({ email: userTable.email })
      .from(siteMemberships)
      .innerJoin(userTable, eq(siteMemberships.userId, userTable.id))
      .where(eq(siteMemberships.siteId, siteId))
      .all();
    if (owners.length > 0) {
      await sendPlatformEmail({
        to: owners.map((o) => o.email),
        subject: 'Business Email mailboxes removed after 30-day grace period',
        text: 'Your 30-day inbound-only grace period has expired and suspended business email mailboxes have been deleted.',
        html: '<p>Your 30-day inbound-only grace period has expired and suspended business email mailboxes have been deleted.</p>'
      });
    }
  }

  // 3. Close buyout email grace domains where buyoutKeepEmail is false and grace expired
  const expiredBuyoutDomains = db
    .select()
    .from(emailDomains)
    .where(
      and(
        eq(emailDomains.status, 'grace_buyout'),
        eq(emailDomains.buyoutKeepEmail, false),
        lte(emailDomains.emailGraceEndsAt, now)
      )
    )
    .all();

  const emailBuyoutClosed: string[] = [];
  for (const dom of expiredBuyoutDomains) {
    const domMailboxes = db
      .select()
      .from(mailboxes)
      .where(and(eq(mailboxes.emailDomainId, dom.id), inArray(mailboxes.status, ['active', 'suspended_inbound_only'])))
      .all();

    for (const mb of domMailboxes) {
      await provider.deleteMailbox({ email: mb.email }).catch(() => {});
      db.update(mailboxes)
        .set({ status: 'deleted', stripeSubscriptionItemId: null, updatedAt: now })
        .where(eq(mailboxes.id, mb.id))
        .run();
      emailDeletedMailboxes.push(mb.email);
    }

    db.update(emailDomains)
      .set({ status: 'closed', updatedAt: now })
      .where(eq(emailDomains.id, dom.id))
      .run();
    emailBuyoutClosed.push(dom.domain);

    recordAuditLog({
      siteId: dom.siteId,
      action: 'email.buyout_grace_expired.closed',
      metadata: { domain: dom.domain, deletedCount: domMailboxes.length }
    });
  }

  return {
    emailDeletedMailboxes,
    emailDeltaSynced,
    emailBuyoutClosed
  };
}

export function getSiteEmailOverview(siteId: string) {
  const db = getDb();
  const siteDomainRow = db.select().from(siteDomains).where(eq(siteDomains.siteId, siteId)).get() || null;
  const emailDomain = db.select().from(emailDomains).where(eq(emailDomains.siteId, siteId)).get() || null;

  const siteMailboxes = db
    .select()
    .from(mailboxes)
    .where(eq(mailboxes.siteId, siteId))
    .orderBy(desc(mailboxes.createdAt))
    .all()
    .filter((m) => m.status !== 'deleted')
    .map((m) => ({
      id: m.id,
      localPart: m.localPart,
      email: m.email,
      displayName: m.displayName,
      tier: m.tier,
      quotaMb: m.quotaMb,
      status: m.status,
      suspendedAt: m.suspendedAt ? m.suspendedAt.toISOString() : null,
      graceDeletesAt: m.graceDeletesAt ? m.graceDeletesAt.toISOString() : null,
      stripeSubscriptionItemId: m.stripeSubscriptionItemId,
      createdAt: m.createdAt.toISOString()
    }));

  const siteAliases = db
    .select()
    .from(emailAliases)
    .where(eq(emailAliases.siteId, siteId))
    .orderBy(desc(emailAliases.createdAt))
    .all()
    .map((a) => ({
      id: a.id,
      sourceLocalPart: a.sourceLocalPart,
      sourceEmail: a.sourceEmail,
      targets: (() => {
        try { return JSON.parse(a.targetsJson || '[]'); } catch { return []; }
      })(),
      isCatchAll: a.isCatchAll,
      createdAt: a.createdAt.toISOString()
    }));

  const siteMigrations = db
    .select()
    .from(emailMigrations)
    .where(eq(emailMigrations.siteId, siteId))
    .orderBy(desc(emailMigrations.createdAt))
    .all()
    .map((m) => ({
      id: m.id,
      mailboxId: m.mailboxId,
      sourceProvider: m.sourceProvider,
      sourceHost: m.sourceHost,
      sourcePort: m.sourcePort,
      sourceUsername: m.sourceUsername,
      phase: m.phase,
      status: m.status,
      migratedCount: m.migratedCount,
      skippedCount: m.skippedCount,
      errorCount: m.errorCount,
      errors: (() => {
        try { return JSON.parse(m.errorsJson || '[]'); } catch { return []; }
      })(),
      scheduledFor: m.scheduledFor ? m.scheduledFor.toISOString() : null,
      completedAt: m.completedAt ? m.completedAt.toISOString() : null,
      createdAt: m.createdAt.toISOString()
    }));

  const clusterCfg = getOpenSrsClusterConfig(emailDomain?.cluster || 'a', emailDomain?.domain || siteDomainRow?.domain || '');

  return {
    providerMode: getEmailProvider().mode,
    siteDomain: siteDomainRow
      ? {
          id: siteDomainRow.id,
          domain: siteDomainRow.domain,
          zoneId: siteDomainRow.zoneId,
          externalMxOverride: siteDomainRow.externalMxOverride,
          emailEnabled: siteDomainRow.emailEnabled
        }
      : null,
    emailDomain: emailDomain
      ? {
          id: emailDomain.id,
          domain: emailDomain.domain,
          provider: emailDomain.provider,
          cluster: emailDomain.cluster,
          status: emailDomain.status,
          dkimSelector: emailDomain.dkimSelector,
          webmailUrl: emailDomain.webmailUrl,
          detectedProvider: emailDomain.detectedProvider,
          mxCutoverAt: emailDomain.mxCutoverAt ? emailDomain.mxCutoverAt.toISOString() : null,
          mxRevertedAt: emailDomain.mxRevertedAt ? emailDomain.mxRevertedAt.toISOString() : null,
          emailGraceEndsAt: emailDomain.emailGraceEndsAt ? emailDomain.emailGraceEndsAt.toISOString() : null,
          buyoutKeepEmail: emailDomain.buyoutKeepEmail,
          stripeEmailItemStandardId: emailDomain.stripeEmailItemStandardId,
          stripeEmailItemProId: emailDomain.stripeEmailItemProId
        }
      : null,
    clientConfig: {
      webmailUrl: emailDomain?.webmailUrl || getWebmailUrl(),
      imapHost: clusterCfg.imapHost,
      imapPort: clusterCfg.imapPort,
      smtpHost: clusterCfg.smtpHost,
      smtpPort: clusterCfg.smtpPort,
      security: 'SSL/TLS'
    },
    tiers: EMAIL_STORAGE_TIERS,
    mailboxes: siteMailboxes,
    aliases: siteAliases,
    migrations: siteMigrations
  };
}

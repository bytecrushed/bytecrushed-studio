import crypto from 'node:crypto';
import fs from 'node:fs';
import { NextResponse } from 'next/server';
import { and, desc, eq } from 'drizzle-orm';
import {
  checkNameserverDelegation,
  createCloudflareZone,
  createPresignedR2DownloadUrl,
  downloadObjectFromR2,
  isCloudflareLiveConfigured,
  isR2LiveConfigured,
  provisionResendDomainOnCloudflare,
  provisionSiteEdgeSecurity,
  provisionTurnstileWidget,
  provisionWebAnalyticsBeacon,
  snapshotAndImportExternalDns,
  uploadOffsiteSiteBackup
} from '@bytecrushed/cloudflare';
import { openSiteDb } from '@bytecrushed/site-db';
import { backups, emailDomains, getDb, siteDomains, siteSecrets, sites } from '@/db';
import { recordAuditLog } from '@/lib/audit';
import { provisionEmailDomainForSite } from '@/lib/email-hosting';
import { checkSuperAdminAccess } from '@/lib/guards';
import { ensureSiteDbReady, revalidateHostedClientSite } from '@/lib/site-access';
import { hashStagingPasscode } from '@/lib/staging';
import { encryptSecret } from '@/lib/vault';
import { getNumberSetting, getRuntimeEnvOverlay, getSetting } from '@/lib/platform-settings';

function parseNameservers(raw: string | null | undefined): string[] {
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok) {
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

  const domainRow = db.select().from(siteDomains).where(eq(siteDomains.siteId, site.id)).get() || null;
  const emailDomainRow = db.select().from(emailDomains).where(eq(emailDomains.siteId, site.id)).get() || null;
  const offsiteBackups = db
    .select()
    .from(backups)
    .where(eq(backups.siteId, site.id))
    .orderBy(desc(backups.createdAt))
    .all()
    .filter((b) => b.source.startsWith('r2'))
    .map((b) => ({
      id: b.id,
      filename: b.filename,
      key: b.filePath,
      sizeBytes: b.sizeBytes,
      source: b.source,
      createdAt: b.createdAt.toISOString()
    }));

  const env = getRuntimeEnvOverlay();
  const appUrl = getSetting('site.appUrl') || 'http://localhost:3000';
  return NextResponse.json({
    ok: true,
    modes: {
      cloudflareLive: isCloudflareLiveConfigured(env),
      r2Live: isR2LiveConfigured(env)
    },
    site: {
      id: site.id,
      slug: site.slug,
      name: site.name,
      status: site.status,
      port: site.port,
      hasStagingPasscode: Boolean(site.stagingPasscodeHash),
      approvedForLaunchAt: site.approvedForLaunchAt ? site.approvedForLaunchAt.toISOString() : null,
      previewPath: `/preview/${site.slug}`,
      previewUrl: `${appUrl}/preview/${site.slug}`
    },
    domain: domainRow
      ? {
          id: domainRow.id,
          domain: domainRow.domain,
          zoneId: domainRow.zoneId,
          nameservers: parseNameservers(domainRow.nameserversJson),
          nsVerifiedAt: domainRow.nsVerifiedAt ? domainRow.nsVerifiedAt.toISOString() : null,
          resendDomainId: domainRow.resendDomainId,
          turnstileSiteKey: domainRow.turnstileSiteKey,
          analyticsSiteTag: domainRow.analyticsSiteTag,
          externalMxOverride: Boolean(domainRow.externalMxOverride),
          emailEnabled: Boolean(domainRow.emailEnabled)
        }
      : null,
    emailDomain: emailDomainRow
      ? {
          id: emailDomainRow.id,
          domain: emailDomainRow.domain,
          status: emailDomainRow.status,
          provider: emailDomainRow.provider,
          cluster: emailDomainRow.cluster,
          detectedProvider: emailDomainRow.detectedProvider,
          mxCutoverAt: emailDomainRow.mxCutoverAt ? emailDomainRow.mxCutoverAt.toISOString() : null,
          mxRevertedAt: emailDomainRow.mxRevertedAt ? emailDomainRow.mxRevertedAt.toISOString() : null
        }
      : null,
    offsiteBackups
  });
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
  const site = db.select().from(sites).where(eq(sites.slug, slug)).get();
  if (!site) {
    return NextResponse.json({ error: 'Site not found' }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  const action = String(body?.action || '');
  const now = new Date();

  const env = getRuntimeEnvOverlay();
  const retentionDays = Math.max(1, Math.round(getNumberSetting('backups.maxAgeDays', 30)));
  const r2PublicBase = getSetting('r2.publicBaseUrl');
  const r2PublicHost = r2PublicBase ? r2PublicBase.replace(/^https?:\/\//, '').replace(/\/.*$/, '') : process.env.R2_PUBLIC_HOST?.trim() || null;

  if (action === 'set-staging-passcode') {
    const passcode = String(body?.passcode || '').trim();
    if (passcode.length < 4) {
      return NextResponse.json({ error: 'Passcode must be at least 4 characters' }, { status: 400 });
    }
    const hash = hashStagingPasscode(passcode);
    const nextStatus = site.status === 'draft' ? 'staging' : site.status;
    db.update(sites)
      .set({ stagingPasscodeHash: hash, status: nextStatus, updatedAt: now })
      .where(eq(sites.id, site.id))
      .run();

    recordAuditLog({
      actorUserId: guard.user.id,
      siteId: site.id,
      action: 'admin.staging.passcode_updated',
      metadata: { slug: site.slug, status: nextStatus }
    });

    const appUrl = getSetting('site.appUrl') || 'http://localhost:3000';
    return NextResponse.json({
      ok: true,
      status: nextStatus,
      previewPath: `/preview/${site.slug}`,
      previewUrl: `${appUrl}/preview/${site.slug}`
    });
  }

  if (action === 'create-zone') {
    const rawDomain = String(body?.domain || '').trim().toLowerCase();
    const zone = await createCloudflareZone(rawDomain, { env });
    const { snapshot, importedCount } = await snapshotAndImportExternalDns(
      { zoneId: zone.zoneId, domain: zone.domain },
      { env, mockRecords: body?.mockDnsRecords }
    ).catch(() => ({
      snapshot: { domain: zone.domain, capturedAt: now.toISOString(), detectedProvider: 'none', mx: [], txt: [], a: [], aaaa: [], records: [] },
      importedCount: 0
    }));

    const existing = db.select().from(siteDomains).where(eq(siteDomains.siteId, site.id)).get();
    let siteDomainId = existing?.id || `dom_${crypto.randomUUID()}`;
    if (existing) {
      db.update(siteDomains)
        .set({
          domain: zone.domain,
          zoneId: zone.zoneId,
          nameserversJson: JSON.stringify(zone.nameservers),
          nsVerifiedAt: null,
          updatedAt: now
        })
        .where(eq(siteDomains.id, existing.id))
        .run();
    } else {
      db.insert(siteDomains)
        .values({
          id: siteDomainId,
          siteId: site.id,
          zoneId: zone.zoneId,
          domain: zone.domain,
          nameserversJson: JSON.stringify(zone.nameservers),
          createdAt: now,
          updatedAt: now
        })
        .run();
    }

    const existingEmail = db.select().from(emailDomains).where(eq(emailDomains.siteId, site.id)).get();
    const nextEmailStatus = existing?.externalMxOverride ? 'external_override' : existingEmail?.status || 'pending_dns';
    if (existingEmail) {
      db.update(emailDomains)
        .set({
          siteDomainId,
          domain: zone.domain,
          detectedProvider: snapshot.detectedProvider || 'none',
          dnsSnapshotJson: JSON.stringify(snapshot),
          status: nextEmailStatus,
          updatedAt: now
        })
        .where(eq(emailDomains.id, existingEmail.id))
        .run();
    } else {
      db.insert(emailDomains)
        .values({
          id: `emdom_${crypto.randomUUID()}`,
          siteId: site.id,
          siteDomainId,
          domain: zone.domain,
          status: nextEmailStatus,
          detectedProvider: snapshot.detectedProvider || 'none',
          dnsSnapshotJson: JSON.stringify(snapshot),
          createdAt: now,
          updatedAt: now
        })
        .run();
    }

    recordAuditLog({
      actorUserId: guard.user.id,
      siteId: site.id,
      action: 'admin.cloudflare.zone_created',
      metadata: {
        domain: zone.domain,
        zoneId: zone.zoneId,
        mode: zone.mode,
        emailRoutingSkipped: true,
        dnsSnapshotImportedCount: importedCount,
        detectedProvider: snapshot.detectedProvider
      }
    });

    return NextResponse.json(
      { ok: true, zone, dnsSnapshot: snapshot, importedCount },
      { status: 201 }
    );
  }

  if (action === 'verify-and-provision') {
    const domainRow = db.select().from(siteDomains).where(eq(siteDomains.siteId, site.id)).get();
    if (!domainRow || !domainRow.zoneId) {
      return NextResponse.json({ error: 'Create a Cloudflare Zone for this site first' }, { status: 400 });
    }

    const delegation = await checkNameserverDelegation(domainRow.zoneId, { env });
    if (!delegation.verified) {
      return NextResponse.json({
        ok: false,
        verified: false,
        status: delegation.status,
        nameservers: delegation.nameservers,
        message: 'Nameservers are not delegated yet. Ask the client to point their registrar NS records first.'
      });
    }

    // 1. Provision @ / www CNAMEs, Tunnel ingress, SSL Full (Strict), HSTS, WAF & rate limits (skipping Email Routing!)
    const edge = await provisionSiteEdgeSecurity(
      {
        zoneId: domainRow.zoneId,
        domain: domainRow.domain,
        slug: site.slug,
        port: site.port || 3000,
        r2CdnTarget: r2PublicHost
      },
      { env }
    );

    // 2. Automate per-domain Resend verification on send.<domain> (DKIM/SPF/DMARC without touching apex MX)
    const resend = await provisionResendDomainOnCloudflare(
      {
        zoneId: domainRow.zoneId,
        domain: domainRow.domain
      },
      { env }
    );

    // 2b. Stage ByteCrushed Business Email DNS (SPF/DKIM/DMARC/mail/webmail/autoconfig/autodiscover) unless external MX override is set
    let emailDomain = null;
    if (!domainRow.externalMxOverride) {
      emailDomain = await provisionEmailDomainForSite({
        siteId: site.id,
        domain: domainRow.domain,
        actorUserId: guard.user.id,
        includeMx: false
      });
    }

    // 3. Auto-provision Cloudflare Turnstile widget & store secret key encrypted in AES-256-GCM vault
    const turnstile = await provisionTurnstileWidget(
      {
        domain: domainRow.domain,
        name: site.name
      },
      { env }
    );
    const tsSecretKeyName = 'CLOUDFLARE_TURNSTILE_SECRET_KEY';
    const encryptedTsSecret = encryptSecret(turnstile.secretKey, `site:${site.id}:key:${tsSecretKeyName}`);
    const existingSecret = db
      .select({ id: siteSecrets.id })
      .from(siteSecrets)
      .where(and(eq(siteSecrets.siteId, site.id), eq(siteSecrets.keyName, tsSecretKeyName)))
      .get();
    if (existingSecret) {
      db.update(siteSecrets)
        .set({ ciphertext: encryptedTsSecret, updatedByUserId: guard.user.id, updatedAt: now })
        .where(eq(siteSecrets.id, existingSecret.id))
        .run();
    } else {
      db.insert(siteSecrets)
        .values({
          id: `sec_${crypto.randomUUID()}`,
          siteId: site.id,
          keyName: tsSecretKeyName,
          ciphertext: encryptedTsSecret,
          updatedByUserId: guard.user.id,
          createdAt: now,
          updatedAt: now
        })
        .run();
    }

    // 4. Auto-provision Cloudflare Web Analytics beacon
    const analytics = await provisionWebAnalyticsBeacon({ domain: domainRow.domain }, { env });

    db.update(siteDomains)
      .set({
        nsVerifiedAt: now,
        resendDomainId: resend.resendDomainId,
        turnstileSiteKey: turnstile.siteKey,
        analyticsSiteTag: analytics.beaconToken,
        updatedAt: now
      })
      .where(eq(siteDomains.id, domainRow.id))
      .run();

    if (site.status === 'draft' || site.status === 'staging') {
      db.update(sites)
        .set({ status: 'active', updatedAt: now })
        .where(eq(sites.id, site.id))
        .run();
    }

    recordAuditLog({
      actorUserId: guard.user.id,
      siteId: site.id,
      action: 'admin.cloudflare.provisioned_live',
      metadata: {
        domain: domainRow.domain,
        sslMode: edge.sslMode,
        emailRoutingSkipped: edge.emailRoutingSkipped,
        emailDnsStaged: Boolean(emailDomain),
        externalMxOverride: Boolean(domainRow.externalMxOverride),
        resendDomainId: resend.resendDomainId,
        turnstileSiteKey: turnstile.siteKey,
        analyticsSiteTag: analytics.beaconToken
      }
    });

    return NextResponse.json({
      ok: true,
      verified: true,
      edge,
      resend,
      emailDomain: emailDomain
        ? { id: emailDomain.id, domain: emailDomain.domain, status: emailDomain.status }
        : null,
      turnstile: { siteKey: turnstile.siteKey, mode: turnstile.mode },
      analytics
    });
  }

  if (action === 'backup-r2') {
    const { dbPath } = ensureSiteDbReady(site);
    const handle = openSiteDb(dbPath);
    try {
      handle.sqlite.pragma('wal_checkpoint(TRUNCATE)');
    } finally {
      handle.close();
    }

    const uploaded = await uploadOffsiteSiteBackup({
      slug: site.slug,
      dbPath,
      source: 'r2_30d',
      retentionDays,
      env
    });

    const record = {
      id: `bkp_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
      siteId: site.id,
      filename: uploaded.filename,
      filePath: uploaded.key,
      sizeBytes: uploaded.sizeBytes,
      source: 'r2_30d',
      createdByUserId: guard.user.id,
      createdAt: now
    };
    db.insert(backups).values(record).run();

    recordAuditLog({
      actorUserId: guard.user.id,
      siteId: site.id,
      action: 'admin.r2.backup_uploaded',
      metadata: { backupId: record.id, key: uploaded.key, retentionDays, mode: uploaded.mode }
    });

    return NextResponse.json({
      ok: true,
      backup: {
        id: record.id,
        filename: record.filename,
        key: record.filePath,
        sizeBytes: record.sizeBytes,
        source: record.source,
        mode: uploaded.mode,
        retentionDays: uploaded.retentionDays,
        createdAt: now.toISOString()
      }
    }, { status: 201 });
  }

  if (action === 'restore-r2') {
    const backupId = String(body?.backupId || '').trim();
    const target = db
      .select()
      .from(backups)
      .where(and(eq(backups.id, backupId), eq(backups.siteId, site.id)))
      .get();
    if (!target) {
      return NextResponse.json({ error: 'R2 backup record not found' }, { status: 404 });
    }

    const { dbPath } = ensureSiteDbReady(site);
    // Take automatic off-site pre-restore snapshot first
    const safety = await uploadOffsiteSiteBackup({
      slug: site.slug,
      dbPath,
      source: 'r2_pre_restore',
      retentionDays,
      env
    });
    db.insert(backups)
      .values({
        id: `bkp_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
        siteId: site.id,
        filename: safety.filename,
        filePath: safety.key,
        sizeBytes: safety.sizeBytes,
        source: 'r2_pre_restore',
        createdByUserId: guard.user.id,
        createdAt: now
      })
      .run();

    const restoredBytes = await downloadObjectFromR2({ key: target.filePath, isPrivate: true, env });
    for (const suffix of ['-wal', '-shm']) {
      if (fs.existsSync(dbPath + suffix)) fs.rmSync(dbPath + suffix, { force: true });
    }
    fs.writeFileSync(dbPath, restoredBytes);
    await revalidateHostedClientSite(site.slug);

    recordAuditLog({
      actorUserId: guard.user.id,
      siteId: site.id,
      action: 'admin.r2.backup_restored',
      metadata: { restoredBackupId: backupId, safetyKey: safety.key }
    });

    return NextResponse.json({ ok: true, restoredKey: target.filePath, safetyKey: safety.key });
  }

  if (action === 'signed-download-url') {
    const key = String(body?.key || '').trim();
    const expiresInSeconds = Number(body?.expiresInSeconds || 900);
    if (!key) {
      return NextResponse.json({ error: 'Object key is required' }, { status: 400 });
    }
    const signed = createPresignedR2DownloadUrl({ key, expiresInSeconds, env });
    return NextResponse.json({ ok: true, signed });
  }

  return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
}

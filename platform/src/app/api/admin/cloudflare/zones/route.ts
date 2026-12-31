import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import {
  createCloudflareZone,
  createDnsRecord,
  deleteDnsRecord,
  isCloudflareLiveConfigured,
  listCloudflareZones,
  listDnsRecords,
  provisionResendDomainOnCloudflare,
  provisionSiteEdgeSecurity,
  provisionTurnstileWidget,
  provisionWebAnalyticsBeacon,
  updateDnsRecord
} from '@bytecrushed/cloudflare';
import { getDb, siteDomains, sites } from '@/db';
import { checkSuperAdminAccess } from '@/lib/guards';
import { recordAuditLog } from '@/lib/audit';
import {
  applyDomainDerivations,
  getAdminSettingsSnapshot,
  getNumberSetting,
  getRuntimeEnvOverlay,
  getSetting,
  setPlatformSettings
} from '@/lib/platform-settings';

export async function GET(request: Request) {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  try {
    const env = getRuntimeEnvOverlay();
    const url = new URL(request.url);
    const zoneId = url.searchParams.get('zoneId')?.trim();

    if (zoneId) {
      const dns = await listDnsRecords(zoneId, { env });
      return NextResponse.json({ ok: true, ...dns });
    }

    const db = getDb();
    const linked = db
      .select({
        domain: siteDomains.domain,
        zoneId: siteDomains.zoneId,
        slug: sites.slug,
        name: sites.name
      })
      .from(siteDomains)
      .innerJoin(sites, eq(siteDomains.siteId, sites.id))
      .all();

    const byZone = new Map(linked.filter((l) => l.zoneId).map((l) => [l.zoneId!, l]));
    const byDomain = new Map(linked.map((l) => [l.domain.toLowerCase(), l]));
    const canonicalDomain = getSetting('site.canonicalDomain').toLowerCase();

    const res = await listCloudflareZones({ env });
    const zones = res.zones.map((z: any) => {
      const match = byZone.get(z.id) || byDomain.get(String(z.name).toLowerCase()) || null;
      return {
        ...z,
        isPlatform: Boolean(canonicalDomain && String(z.name).toLowerCase() === canonicalDomain),
        linkedSite: match ? { slug: match.slug, name: match.name } : null
      };
    });

    return NextResponse.json({ ok: true, mode: res.mode, zones });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load Cloudflare zones' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok || !guard.user) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const action = String(body?.action || '').trim();
  const env = getRuntimeEnvOverlay();

  try {
    if (action === 'provision-platform-domain') {
      const domain = String(body?.domain || getSetting('site.canonicalDomain'))
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .replace(/\/.*$/, '');
      if (!domain || !domain.includes('.')) {
        return NextResponse.json({ error: 'Valid platform domain is required' }, { status: 400 });
      }
      const platformPort = Math.max(80, Math.min(65535, Math.round(getNumberSetting('cloudflare.platformPort', 3000))));
      const zone = await createCloudflareZone(domain, { env });
      const edge = await provisionSiteEdgeSecurity(
        {
          zoneId: zone.zoneId,
          domain: zone.domain,
          slug: 'platform',
          port: platformPort
        },
        { env }
      );
      applyDomainDerivations(zone.domain, guard.user.id);

      if (isCloudflareLiveConfigured(env)) {
        const extraUpdates: Record<string, string> = {};
        if (!getSetting('site.turnstileSiteKey')) {
          const ts = await provisionTurnstileWidget({ domain: zone.domain, name: zone.domain }, { env }).catch(() => null);
          if (ts?.siteKey) extraUpdates['site.turnstileSiteKey'] = ts.siteKey;
          if (ts?.secretKey) extraUpdates['site.turnstileSecretKey'] = ts.secretKey;
        }
        if (!getSetting('site.cfAnalyticsToken')) {
          const rum = await provisionWebAnalyticsBeacon({ domain: zone.domain }, { env }).catch(() => null);
          if (rum?.beaconToken) extraUpdates['site.cfAnalyticsToken'] = rum.beaconToken;
        }
        if (Object.keys(extraUpdates).length > 0) {
          setPlatformSettings(extraUpdates, [], guard.user.id);
        }
        if (getSetting('email.resendApiKey')) {
          const resend = await provisionResendDomainOnCloudflare(
            { zoneId: zone.zoneId, domain: zone.domain },
            { env }
          ).catch(() => null);
          if (resend?.domain && resend.domain !== zone.domain) {
            const currentFrom = getSetting('email.fromAddress');
            if (
              !currentFrom ||
              currentFrom === 'bytecrushed <noreply@bytecrushed.com>' ||
              currentFrom === `bytecrushed <noreply@${zone.domain}>`
            ) {
              setPlatformSettings(
                { 'email.fromAddress': `bytecrushed <noreply@${resend.domain}>` },
                [],
                guard.user.id
              );
            }
          }
        }
      }

      recordAuditLog({
        actorUserId: guard.user.id,
        action: 'admin.cloudflare.platform_domain_provisioned',
        metadata: { domain: zone.domain, zoneId: zone.zoneId, mode: edge.mode }
      });
      return NextResponse.json({
        ok: true,
        zone,
        edge,
        snapshot: getAdminSettingsSnapshot()
      });
    }

    if (action === 'create-record') {
      const zoneId = String(body?.zoneId || '').trim();
      const record = body?.record;
      if (!zoneId || !record?.type || !record?.name || !record?.content) {
        return NextResponse.json({ error: 'zoneId and record (type, name, content) are required' }, { status: 400 });
      }
      const res = await createDnsRecord(
        zoneId,
        {
          type: String(record.type).toUpperCase(),
          name: String(record.name).trim(),
          content: String(record.content).trim(),
          ttl: Number(record.ttl || 1),
          proxied: Boolean(record.proxied),
          ...(record.priority !== undefined && record.priority !== null && record.priority !== ''
            ? { priority: Number(record.priority) }
            : {})
        },
        { env }
      );
      recordAuditLog({
        actorUserId: guard.user.id,
        action: 'admin.cloudflare.dns_created',
        metadata: { zoneId, type: record.type, name: record.name }
      });
      return NextResponse.json({ ok: true, ...res }, { status: 201 });
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Cloudflare operation failed' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok || !guard.user) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const zoneId = String(body?.zoneId || '').trim();
  const recordId = String(body?.recordId || '').trim();
  const record = body?.record;
  if (!zoneId || !recordId || !record?.type || !record?.name || !record?.content) {
    return NextResponse.json({ error: 'zoneId, recordId, and record fields are required' }, { status: 400 });
  }

  try {
    const env = getRuntimeEnvOverlay();
    const res = await updateDnsRecord(
      zoneId,
      recordId,
      {
        type: String(record.type).toUpperCase(),
        name: String(record.name).trim(),
        content: String(record.content).trim(),
        ttl: Number(record.ttl || 1),
        proxied: Boolean(record.proxied),
        ...(record.priority !== undefined && record.priority !== null && record.priority !== ''
          ? { priority: Number(record.priority) }
          : {})
      },
      { env }
    );
    recordAuditLog({
      actorUserId: guard.user.id,
      action: 'admin.cloudflare.dns_updated',
      metadata: { zoneId, recordId, type: record.type, name: record.name }
    });
    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update DNS record' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok || !guard.user) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  const url = new URL(request.url);
  const zoneId = url.searchParams.get('zoneId')?.trim() || '';
  const recordId = url.searchParams.get('recordId')?.trim() || '';
  if (!zoneId || !recordId) {
    return NextResponse.json({ error: 'zoneId and recordId are required' }, { status: 400 });
  }

  try {
    const env = getRuntimeEnvOverlay();
    const res = await deleteDnsRecord(zoneId, recordId, { env });
    recordAuditLog({
      actorUserId: guard.user.id,
      action: 'admin.cloudflare.dns_deleted',
      metadata: { zoneId, recordId }
    });
    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete DNS record' },
      { status: 500 }
    );
  }
}

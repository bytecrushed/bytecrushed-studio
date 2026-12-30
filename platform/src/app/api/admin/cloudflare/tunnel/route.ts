import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getTunnelConfiguration, putTunnelConfiguration } from '@bytecrushed/cloudflare';
import { getDb, siteDomains, sites } from '@/db';
import { checkSuperAdminAccess } from '@/lib/guards';
import { recordAuditLog } from '@/lib/audit';
import { getBoolSetting, getNumberSetting, getRuntimeEnvOverlay, getSetting } from '@/lib/platform-settings';
import { getCloudflaredStatus } from '@/lib/cloudflared-daemon';

export async function GET() {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  try {
    const env = getRuntimeEnvOverlay();
    const tunnel = await getTunnelConfiguration({ env });
    return NextResponse.json({
      ok: true,
      tunnel,
      cloudflared: getCloudflaredStatus()
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Could not fetch tunnel config' },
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

  const body = await request.json().catch(() => null);
  if (!body || !Array.isArray(body.ingress)) {
    return NextResponse.json({ error: 'ingress array is required' }, { status: 400 });
  }

  try {
    const env = getRuntimeEnvOverlay();
    const result = await putTunnelConfiguration(body.ingress, { env });
    recordAuditLog({
      actorUserId: guard.user.id,
      action: 'admin.cloudflare.tunnel_ingress_updated',
      metadata: { mode: result.mode, ruleCount: result.ingress.length - 1 }
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Could not update tunnel ingress' },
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
  if (body?.action !== 'sync-all') {
    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  }

  try {
    const env = getRuntimeEnvOverlay();
    const current = await getTunnelConfiguration({ env });
    const managedRules: Array<{ hostname: string; service: string }> = [];
    const managedHosts = new Set<string>();

    const canonicalDomain = getSetting('site.canonicalDomain').toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    const wwwRedirect = getBoolSetting('site.wwwRedirect');
    const platformPort = Math.max(80, Math.min(65535, Math.round(getNumberSetting('cloudflare.platformPort', 3000))));

    if (canonicalDomain) {
      managedRules.push({ hostname: canonicalDomain, service: `http://127.0.0.1:${platformPort}` });
      managedHosts.add(canonicalDomain);
      if (wwwRedirect) {
        const www = canonicalDomain.startsWith('www.') ? canonicalDomain : `www.${canonicalDomain}`;
        managedRules.push({ hostname: www, service: `http://127.0.0.1:${platformPort}` });
        managedHosts.add(www);
      }
    }

    const db = getDb();
    const rows = db
      .select({
        domain: siteDomains.domain,
        port: sites.port,
        slug: sites.slug
      })
      .from(siteDomains)
      .innerJoin(sites, eq(siteDomains.siteId, sites.id))
      .all();

    for (const row of rows) {
      const host = String(row.domain || '').trim().toLowerCase();
      if (!host) continue;
      const targetPort = row.port || platformPort;
      managedRules.push({ hostname: host, service: `http://127.0.0.1:${targetPort}` });
      managedHosts.add(host);
      if (!host.startsWith('www.')) {
        managedRules.push({ hostname: `www.${host}`, service: `http://127.0.0.1:${targetPort}` });
        managedHosts.add(`www.${host}`);
      }
    }

    const preserved = (current.ingress || []).filter(
      (r: any) => r.hostname && !managedHosts.has(String(r.hostname).toLowerCase())
    );
    const result = await putTunnelConfiguration([...managedRules, ...preserved], { env });

    recordAuditLog({
      actorUserId: guard.user.id,
      action: 'admin.cloudflare.tunnel_synced_all',
      metadata: { mode: result.mode, syncedHosts: Array.from(managedHosts) }
    });

    return NextResponse.json({
      ok: true,
      mode: result.mode,
      ingress: result.ingress,
      syncedHosts: Array.from(managedHosts)
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Sync failed' },
      { status: 500 }
    );
  }
}

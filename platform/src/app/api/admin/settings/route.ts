import { NextResponse } from 'next/server';
import { checkSuperAdminAccess } from '@/lib/guards';
import { recordAuditLog } from '@/lib/audit';
import {
  applyDomainDerivations,
  getAdminSettingsSnapshot,
  getBoolSetting,
  getSetting,
  isValidSettingKey,
  normalizeDomainInput,
  setPlatformSettings,
  type PlatformSettingKey
} from '@/lib/platform-settings';
import { getCloudflaredStatus } from '@/lib/cloudflared-daemon';
import { getVapidPublicKey } from '@/lib/push';
import { verifyCloudflareAccessJwt } from '@/lib/zero-trust';

function buildMetaWithVapid(meta: ReturnType<typeof getAdminSettingsSnapshot>['meta']) {
  let vapidConfigured = false;
  try {
    vapidConfigured = Boolean(getVapidPublicKey());
  } catch {
    vapidConfigured = false;
  }
  return { ...meta, vapidConfigured };
}

export async function GET() {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  const snapshot = getAdminSettingsSnapshot();
  const appUrl = (getSetting('site.appUrl') || 'http://localhost:3000').replace(/\/+$/, '');

  return NextResponse.json({
    ok: true,
    values: snapshot.values,
    secrets: snapshot.secrets,
    meta: buildMetaWithVapid(snapshot.meta),
    cloudflared: getCloudflaredStatus(),
    webhooks: {
      platformBilling: `${appUrl}/api/billing/webhook`,
      stripeConnect: `${appUrl}/api/portal/stripe-connect/callback`
    }
  });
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
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid settings payload' }, { status: 400 });
  }

  const rawValues = (body.values && typeof body.values === 'object' ? body.values : {}) as Record<
    string,
    string | number | boolean | null
  >;
  const clearSecrets = Array.isArray(body.clearSecrets)
    ? body.clearSecrets.map(String).filter(isValidSettingKey)
    : [];
  const confirmZeroTrustOverride = Boolean(body.confirmZeroTrustOverride);

  // Zero Trust lockout protection when toggling enforcement ON
  const wasEnforced = getBoolSetting('security.cfAccessRequired');
  const requestedEnforce =
    rawValues['security.cfAccessRequired'] === true ||
    rawValues['security.cfAccessRequired'] === 'true';

  if (!wasEnforced && requestedEnforce && !confirmZeroTrustOverride) {
    const proposedTeamDomain =
      String(rawValues['security.cfAccessTeamDomain'] ?? getSetting('security.cfAccessTeamDomain')).trim();
    const proposedAud =
      String(rawValues['security.cfAccessAud'] ?? getSetting('security.cfAccessAud')).trim();
    const proposedEmails = String(
      rawValues['security.cfAccessAllowedEmails'] ?? getSetting('security.cfAccessAllowedEmails')
    )
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);

    const jwt =
      request.headers.get('cf-access-jwt-assertion')?.trim() ||
      request.headers
        .get('cookie')
        ?.match(/(?:^|;\s*)CF_Authorization=([^;]+)/)?.[1]
        ?.trim() ||
      '';

    let verified = false;
    if (guard.zeroTrust.enforced && guard.zeroTrust.allowed) {
      verified = true;
    } else if (jwt && proposedTeamDomain && proposedAud) {
      const check = await verifyCloudflareAccessJwt(jwt, {
        teamDomain: proposedTeamDomain,
        aud: proposedAud,
        allowedEmails: proposedEmails
      });
      verified = check.allowed;
    }

    if (!verified) {
      return NextResponse.json(
        {
          error:
            'Enabling Cloudflare Zero Trust without a valid CF Access header on this request may lock you out of /admin. Confirm to override.',
          code: 'ZERO_TRUST_LOCKOUT_WARNING'
        },
        { status: 400 }
      );
    }
  }

  const prevAppUrl = getSetting('site.appUrl');
  const cleanUpdates: Partial<Record<PlatformSettingKey, string | number | boolean | null>> = {};
  for (const [k, v] of Object.entries(rawValues)) {
    if (isValidSettingKey(k)) {
      cleanUpdates[k] = v;
    }
  }

  const { changedKeys } = setPlatformSettings(cleanUpdates, clearSecrets, guard.user.id);
  const allChanged = new Set(changedKeys);

  // Domain derivations: keep Primary Domain, App URL, From Address, and VAPID subject aligned
  const rawCanonical = cleanUpdates['site.canonicalDomain'];
  const explicitAppUrl =
    typeof cleanUpdates['site.appUrl'] === 'string' &&
    cleanUpdates['site.appUrl'].trim() !== '' &&
    cleanUpdates['site.appUrl'].trim() !== prevAppUrl;

  if (typeof rawCanonical === 'string' && rawCanonical.trim()) {
    const cleanDomain = normalizeDomainInput(rawCanonical);
    if (cleanDomain && cleanDomain.includes('.')) {
      const derived = applyDomainDerivations(cleanDomain, guard.user.id, {
        preserveExplicitAppUrl: explicitAppUrl
      });
      for (const k of derived.changedKeys) allChanged.add(k);
    }
  } else if (
    typeof cleanUpdates['site.appUrl'] === 'string' &&
    cleanUpdates['site.appUrl'].trim().startsWith('https://') &&
    !getSetting('site.canonicalDomain')
  ) {
    try {
      const parsed = new URL(cleanUpdates['site.appUrl'].trim());
      if (parsed.hostname && parsed.hostname.includes('.') && !parsed.hostname.includes('localhost')) {
        const derived = applyDomainDerivations(parsed.hostname, guard.user.id, {
          preserveExplicitAppUrl: true
        });
        for (const k of derived.changedKeys) allChanged.add(k);
      }
    } catch {
      // ignore invalid URL
    }
  }

  const finalChangedKeys = Array.from(allChanged);

  recordAuditLog({
    actorUserId: guard.user.id,
    action: 'admin.settings.updated',
    metadata: { changedKeys: finalChangedKeys, clearedSecrets: clearSecrets }
  });

  const snapshot = getAdminSettingsSnapshot();
  const appUrl = (getSetting('site.appUrl') || 'http://localhost:3000').replace(/\/+$/, '');

  return NextResponse.json({
    ok: true,
    changedKeys: finalChangedKeys,
    values: snapshot.values,
    secrets: snapshot.secrets,
    meta: buildMetaWithVapid(snapshot.meta),
    cloudflared: getCloudflaredStatus(),
    webhooks: {
      platformBilling: `${appUrl}/api/billing/webhook`,
      stripeConnect: `${appUrl}/api/portal/stripe-connect/callback`
    }
  });
}

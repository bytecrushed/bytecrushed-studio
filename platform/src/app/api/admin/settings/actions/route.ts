import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import {
  listHostedSites,
  startHostedSite,
  stopAllHostedSites,
  stopHostedSite
} from '@bytecrushed/hosting';
import {
  createCloudflareZone,
  ensureCloudflareTunnel,
  ensureR2Buckets,
  getCloudflareTunnelToken,
  isCloudflareLiveConfigured,
  listCloudflareAccounts,
  listCloudflareTunnels,
  listCloudflareZones,
  provisionResendDomainOnCloudflare,
  provisionTurnstileWidget,
  provisionWebAnalyticsBeacon,
  testR2Connection,
  verifyCloudflareToken
} from '@bytecrushed/cloudflare';
import { checkSuperAdminAccess } from '@/lib/guards';
import { recordAuditLog } from '@/lib/audit';
import { sendPlatformEmail } from '@/lib/email';
import { generateAndSaveVapidKeys } from '@/lib/push';
import {
  getAdminSettingsSnapshot,
  getRuntimeEnvOverlay,
  getSetting,
  normalizeDomainInput,
  setPlatformSettings
} from '@/lib/platform-settings';
import {
  checkCloudflaredBinary,
  getCloudflaredStatus,
  installCloudflaredBinary,
  restartCloudflared,
  startCloudflared,
  stopCloudflared
} from '@/lib/cloudflared-daemon';

function buildWebhooks() {
  const appUrl = (getSetting('site.appUrl') || 'http://localhost:3000').replace(/\/+$/, '');
  return {
    platformBilling: `${appUrl}/api/billing/webhook`,
    stripeConnect: `${appUrl}/api/portal/stripe-connect/callback`
  };
}

function isLocalUrl(rawUrl: string): boolean {
  const s = String(rawUrl || '').trim().toLowerCase();
  return !s || s.includes('localhost') || s.includes('127.0.0.1') || s.includes('0.0.0.0');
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
  let env = getRuntimeEnvOverlay();

  try {
    if (action === 'test-cloudflare') {
      const apiTokenInput = String(body?.apiToken || '').trim();
      if (apiTokenInput) {
        setPlatformSettings({ 'cloudflare.apiToken': apiTokenInput }, [], guard.user.id);
        env = getRuntimeEnvOverlay();
      }
      const result = await verifyCloudflareToken({ env });
      if (result.mode === 'live' && result.ok && result.accountId && !getSetting('cloudflare.accountId')) {
        setPlatformSettings({ 'cloudflare.accountId': result.accountId }, [], guard.user.id);
      }
      return NextResponse.json({
        ok: true,
        result,
        snapshot: getAdminSettingsSnapshot(),
        cloudflared: getCloudflaredStatus()
      });
    }

    if (action === 'cloudflare-auto-setup') {
      const pendingUpdates: Record<string, string> = {};
      const apiTokenInput = String(body?.apiToken || '').trim();
      const accountIdInput = String(body?.accountId || '').trim();
      if (apiTokenInput) pendingUpdates['cloudflare.apiToken'] = apiTokenInput;
      if (accountIdInput) pendingUpdates['cloudflare.accountId'] = accountIdInput;
      if (Object.keys(pendingUpdates).length > 0) {
        setPlatformSettings(pendingUpdates, [], guard.user.id);
        env = getRuntimeEnvOverlay();
      }

      if (!env.CLOUDFLARE_API_TOKEN?.trim()) {
        return NextResponse.json({ error: 'Cloudflare API Token is required.' }, { status: 400 });
      }

      const accountsRes = await listCloudflareAccounts({ env });
      const accounts = Array.isArray(accountsRes.accounts) ? accountsRes.accounts : [];
      let accountId = getSetting('cloudflare.accountId');

      if (!accountId) {
        if (accounts.length === 1) {
          accountId = accounts[0].id;
          setPlatformSettings({ 'cloudflare.accountId': accountId }, [], guard.user.id);
          env = getRuntimeEnvOverlay();
        } else if (accounts.length > 1) {
          return NextResponse.json({
            ok: true,
            needsAccountSelection: true,
            accounts,
            snapshot: getAdminSettingsSnapshot(),
            cloudflared: getCloudflaredStatus()
          });
        } else {
          return NextResponse.json(
            {
              error:
                'Could not auto-detect Cloudflare Account ID. Ensure the API Token has Account Settings: Read permission, or enter Account ID manually under Advanced.'
            },
            { status: 400 }
          );
        }
      }

      const account = accounts.find((a: any) => a.id === accountId) || { id: accountId, name: accountId };
      const preferredTunnelId = String(body?.tunnelId || getSetting('cloudflare.tunnelId') || '').trim();
      const ensured = await ensureCloudflareTunnel(
        { name: 'bytecrushed-studio', preferredTunnelId },
        { env }
      );

      const tunnelUpdates: Record<string, string> = {
        'cloudflare.tunnelAutoStart': 'true'
      };
      if (ensured.tunnel?.id) tunnelUpdates['cloudflare.tunnelId'] = ensured.tunnel.id;
      if (ensured.token) tunnelUpdates['cloudflare.tunnelToken'] = ensured.token;
      setPlatformSettings(tunnelUpdates, [], guard.user.id);

      let installWarning: string | null = null;
      if (!checkCloudflaredBinary().installed) {
        try {
          await installCloudflaredBinary();
        } catch (err) {
          installWarning = err instanceof Error ? err.message : 'Could not install cloudflared automatically.';
        }
      }

      const currentStatus = getCloudflaredStatus();
      const binInstalled = checkCloudflaredBinary().installed;
      const hasToken = Boolean(getSetting('cloudflare.tunnelToken'));
      const externalConnections = Number(ensured.tunnel?.connections || 0);

      if (binInstalled && hasToken && externalConnections === 0) {
        try {
          if (currentStatus.state === 'running') {
            await restartCloudflared();
          } else {
            startCloudflared();
          }
        } catch (err) {
          installWarning = installWarning || (err instanceof Error ? err.message : 'Could not start cloudflared.');
        }
      }

      recordAuditLog({
        actorUserId: guard.user.id,
        action: 'admin.cloudflare.auto_setup',
        metadata: {
          accountId,
          tunnelId: ensured.tunnel?.id || null,
          created: Boolean(ensured.created),
          mode: ensured.mode
        }
      });

      return NextResponse.json({
        ok: true,
        mode: ensured.mode,
        account,
        accounts,
        tunnel: ensured.tunnel,
        tunnels: ensured.tunnels || [],
        created: Boolean(ensured.created),
        installWarning,
        cloudflared: getCloudflaredStatus(),
        snapshot: getAdminSettingsSnapshot()
      });
    }

    if (action === 'cloudflare-install-binary') {
      const cloudflared = await installCloudflaredBinary();
      recordAuditLog({
        actorUserId: guard.user.id,
        action: 'admin.cloudflared.installed',
        metadata: { binary: cloudflared.binary, version: cloudflared.version }
      });
      return NextResponse.json({ ok: true, cloudflared });
    }

    if (action === 'cloudflare-list-tunnels') {
      const res = await listCloudflareTunnels({ env });
      return NextResponse.json({ ok: true, ...res });
    }

    if (action === 'cloudflare-select-tunnel') {
      const tunnelId = String(body?.tunnelId || '').trim();
      if (!tunnelId) {
        return NextResponse.json({ error: 'tunnelId is required' }, { status: 400 });
      }
      const tokenRes = await getCloudflareTunnelToken(tunnelId, { env });
      const updates: Record<string, string> = { 'cloudflare.tunnelId': tunnelId };
      if (tokenRes.token) updates['cloudflare.tunnelToken'] = tokenRes.token;
      setPlatformSettings(updates, [], guard.user.id);

      const currentStatus = getCloudflaredStatus();
      if (currentStatus.state === 'running' && tokenRes.token && checkCloudflaredBinary().installed) {
        await restartCloudflared();
      }
      recordAuditLog({
        actorUserId: guard.user.id,
        action: 'admin.cloudflare.tunnel_selected',
        metadata: { tunnelId, hasToken: Boolean(tokenRes.token) }
      });
      return NextResponse.json({
        ok: true,
        cloudflared: getCloudflaredStatus(),
        snapshot: getAdminSettingsSnapshot()
      });
    }

    if (action === 'cloudflare-provision-web-extras') {
      let domain = normalizeDomainInput(body?.domain || getSetting('site.canonicalDomain'));
      if (!domain) {
        try {
          const parsed = new URL(getSetting('site.appUrl'));
          if (parsed.hostname && !parsed.hostname.includes('localhost')) {
            domain = normalizeDomainInput(parsed.hostname);
          }
        } catch {
          // ignore
        }
      }
      if (!domain || !domain.includes('.') || isLocalUrl(domain)) {
        return NextResponse.json(
          { error: 'Set a valid Primary Domain (e.g. bytecrushed.com) first.' },
          { status: 400 }
        );
      }

      const [tsRes, rumRes] = await Promise.allSettled([
        provisionTurnstileWidget({ domain, name: domain }, { env }),
        provisionWebAnalyticsBeacon({ domain }, { env })
      ]);

      const updates: Record<string, string> = {};
      const warnings: string[] = [];
      let turnstile: any = null;
      let analytics: any = null;

      if (tsRes.status === 'fulfilled') {
        turnstile = tsRes.value;
        if (turnstile.siteKey) updates['site.turnstileSiteKey'] = turnstile.siteKey;
        if (turnstile.secretKey) updates['site.turnstileSecretKey'] = turnstile.secretKey;
      } else {
        warnings.push(`Turnstile: ${tsRes.reason instanceof Error ? tsRes.reason.message : 'failed'}`);
      }

      if (rumRes.status === 'fulfilled') {
        analytics = rumRes.value;
        if (analytics.beaconToken) updates['site.cfAnalyticsToken'] = analytics.beaconToken;
      } else {
        warnings.push(`Analytics: ${rumRes.reason instanceof Error ? rumRes.reason.message : 'failed'}`);
      }

      if (Object.keys(updates).length > 0) {
        setPlatformSettings(updates, [], guard.user.id);
      }

      recordAuditLog({
        actorUserId: guard.user.id,
        action: 'admin.cloudflare.web_extras_provisioned',
        metadata: { domain, turnstile: Boolean(turnstile), analytics: Boolean(analytics), warnings }
      });

      return NextResponse.json({
        ok: true,
        domain,
        turnstile,
        analytics,
        warnings,
        snapshot: getAdminSettingsSnapshot()
      });
    }

    if (action === 'cloudflare-provision-r2-buckets') {
      const publicBucket = String(body?.publicBucket || getSetting('r2.publicBucket') || 'bytecrushed-public').trim();
      const privateBucket = String(body?.privateBucket || getSetting('r2.privateBucket') || 'bytecrushed-private').trim();
      const result = await ensureR2Buckets({ publicBucket, privateBucket }, { env });

      const updates: Record<string, string> = {
        'r2.publicBucket': result.publicBucket,
        'r2.privateBucket': result.privateBucket
      };
      const cfAccountId = getSetting('cloudflare.accountId');
      if (!getSetting('r2.accountId') && cfAccountId) {
        updates['r2.accountId'] = cfAccountId;
      }
      const canonicalDomain = normalizeDomainInput(getSetting('site.canonicalDomain'));
      if (!getSetting('r2.publicBaseUrl') && canonicalDomain && canonicalDomain.includes('.')) {
        updates['r2.publicBaseUrl'] = `https://cdn.${canonicalDomain}`;
      }
      setPlatformSettings(updates, [], guard.user.id);

      recordAuditLog({
        actorUserId: guard.user.id,
        action: 'admin.cloudflare.r2_buckets_provisioned',
        metadata: { mode: result.mode, publicBucket, privateBucket, created: result.created }
      });

      return NextResponse.json({
        ok: true,
        result,
        snapshot: getAdminSettingsSnapshot()
      });
    }

    if (action === 'stripe-auto-setup') {
      const secretKeyInput = String(body?.secretKey || '').trim();
      if (secretKeyInput) {
        setPlatformSettings({ 'stripe.secretKey': secretKeyInput }, [], guard.user.id);
      }
      const key = getSetting('stripe.secretKey');
      if (!key) {
        return NextResponse.json({ error: 'Stripe Secret Key is required.' }, { status: 400 });
      }
      const stripe = new Stripe(key);
      const acct = await stripe.accounts.retrieve();
      const mode = key.startsWith('sk_live_') || key.startsWith('rk_live_') ? 'live' : 'test';
      const accountName =
        acct.business_profile?.name || acct.settings?.dashboard?.display_name || acct.email || acct.id;

      const canonicalDomain = normalizeDomainInput(getSetting('site.canonicalDomain'));
      let appUrl = getSetting('site.appUrl').replace(/\/+$/, '');
      if (isLocalUrl(appUrl) && canonicalDomain && canonicalDomain.includes('.')) {
        appUrl = `https://${canonicalDomain}`;
      }

      let webhookStatus: 'configured' | 'created' | 'exists_on_stripe' | 'needs_https_domain' = 'needs_https_domain';
      let webhookUrl = `${appUrl || 'http://localhost:3000'}/api/billing/webhook`;

      if (appUrl.startsWith('https://') && !isLocalUrl(appUrl)) {
        webhookUrl = `${appUrl}/api/billing/webhook`;
        const list = await stripe.webhookEndpoints.list({ limit: 100 });
        const existing = list.data.find((ep) => ep.url === webhookUrl && ep.status === 'enabled');
        const recreate = Boolean(body?.recreateWebhook);

        if (!existing || recreate) {
          if (existing && recreate) {
            await stripe.webhookEndpoints.del(existing.id).catch(() => {});
          }
          const created = await stripe.webhookEndpoints.create({
            url: webhookUrl,
            enabled_events: ['invoice.payment_failed', 'invoice.paid', 'customer.subscription.deleted'],
            description: 'bytecrushed studios platform billing'
          });
          if (created.secret) {
            setPlatformSettings({ 'stripe.platformWebhookSecret': created.secret }, [], guard.user.id);
          }
          webhookStatus = 'created';
        } else {
          webhookStatus = getSetting('stripe.platformWebhookSecret') ? 'configured' : 'exists_on_stripe';
        }
      }

      recordAuditLog({
        actorUserId: guard.user.id,
        action: 'admin.stripe.auto_setup',
        metadata: { mode, accountId: acct.id, webhookStatus, webhookUrl }
      });

      return NextResponse.json({
        ok: true,
        mode,
        accountName,
        webhookStatus,
        webhookUrl,
        webhooks: buildWebhooks(),
        snapshot: getAdminSettingsSnapshot()
      });
    }

    if (action === 'test-stripe') {
      const key = String(body?.secretKey || '').trim() || getSetting('stripe.secretKey');
      if (!key) {
        return NextResponse.json({
          ok: true,
          result: { mode: 'unset', ok: false, message: 'Stripe secret key is not configured' }
        });
      }
      const stripe = new Stripe(key);
      const acct = await stripe.accounts.retrieve();
      const mode = key.startsWith('sk_live_') || key.startsWith('rk_live_') ? 'live' : 'test';
      return NextResponse.json({
        ok: true,
        result: {
          mode,
          ok: true,
          accountId: acct.id,
          name: acct.business_profile?.name || acct.settings?.dashboard?.display_name || acct.email || acct.id
        }
      });
    }

    if (action === 'test-r2') {
      const result = await testR2Connection({ env });
      return NextResponse.json({ ok: true, result });
    }

    if (action === 'email-auto-setup') {
      const keyInput = String(body?.resendApiKey || '').trim();
      if (keyInput) {
        setPlatformSettings({ 'email.resendApiKey': keyInput }, [], guard.user.id);
        env = getRuntimeEnvOverlay();
      }
      const key = getSetting('email.resendApiKey');
      if (!key) {
        return NextResponse.json({ error: 'Resend API Key is required.' }, { status: 400 });
      }

      const canonicalDomain = normalizeDomainInput(getSetting('site.canonicalDomain'));
      if (canonicalDomain && canonicalDomain.includes('.') && isCloudflareLiveConfigured(env)) {
        const zonesRes = await listCloudflareZones({ env });
        const existingZone = (zonesRes.zones || []).find(
          (z: any) => String(z.name || '').toLowerCase() === canonicalDomain
        );
        const zoneId = existingZone?.id || (await createCloudflareZone(canonicalDomain, { env })).zoneId;

        const resend = await provisionResendDomainOnCloudflare(
          {
            zoneId,
            domain: canonicalDomain,
            sendingDomain: body?.sendingDomain ? String(body.sendingDomain).trim() : undefined
          },
          { env }
        );

        const currentFrom = getSetting('email.fromAddress');
        if (
          resend?.domain &&
          (!currentFrom ||
            currentFrom === 'bytecrushed <noreply@bytecrushed.com>' ||
            currentFrom === `bytecrushed <noreply@${canonicalDomain}>`)
        ) {
          setPlatformSettings(
            { 'email.fromAddress': `bytecrushed <noreply@${resend.domain}>` },
            [],
            guard.user.id
          );
        }

        recordAuditLog({
          actorUserId: guard.user.id,
          action: 'admin.email.auto_setup',
          metadata: {
            mode: resend.mode,
            domain: resend.domain,
            reused: Boolean(resend.reused),
            verified: Boolean(resend.verified),
            recordsInserted: resend.recordsInserted
          }
        });

        return NextResponse.json({
          ok: true,
          resend,
          snapshot: getAdminSettingsSnapshot()
        });
      }

      // No Cloudflare or no Primary Domain yet: just validate the Resend API key
      const verifyRes = await fetch('https://api.resend.com/domains', {
        headers: { Authorization: `Bearer ${key}` }
      });
      const verifyJson = await verifyRes.json().catch(() => ({}));
      if (!verifyRes.ok) {
        return NextResponse.json(
          { error: verifyJson?.message || `Resend API key check failed (HTTP ${verifyRes.status})` },
          { status: 400 }
        );
      }
      const domainsCount = Array.isArray(verifyJson?.data) ? verifyJson.data.length : 0;
      recordAuditLog({
        actorUserId: guard.user.id,
        action: 'admin.email.auto_setup',
        metadata: { mode: 'key_only', domainsCount }
      });
      return NextResponse.json({
        ok: true,
        resend: { mode: 'key_only', verified: false, domainsCount },
        snapshot: getAdminSettingsSnapshot()
      });
    }

    if (action === 'test-email') {
      const to = String(body?.to || getSetting('site.notificationEmail') || guard.user.email).trim();
      if (!to) {
        return NextResponse.json({ error: 'Recipient email is required' }, { status: 400 });
      }
      const result = await sendPlatformEmail({
        to,
        subject: 'bytecrushed studios — test email',
        text: `This is a test email sent from bytecrushed studios Admin at ${new Date().toISOString()}.`,
        html: `<div style="font-family:system-ui,sans-serif;padding:24px"><h2 style="margin:0 0 8px">bytecrushed studios</h2><p style="margin:0;color:#444">Test email delivery is working (${new Date().toISOString()}).</p></div>`
      });
      return NextResponse.json({ ok: true, result: { ...result, to } });
    }

    if (action === 'generate-vapid') {
      const result = generateAndSaveVapidKeys(guard.user.id);
      recordAuditLog({
        actorUserId: guard.user.id,
        action: 'admin.settings.vapid_regenerated',
        metadata: {}
      });
      return NextResponse.json({ ok: true, result });
    }

    if (action === 'fleet-stop-all') {
      await stopAllHostedSites();
      recordAuditLog({
        actorUserId: guard.user.id,
        action: 'admin.fleet.stop_all',
        metadata: {}
      });
      return NextResponse.json({ ok: true, result: { stopped: true } });
    }

    if (action === 'fleet-restart-running') {
      const running = listHostedSites().filter((s) => s.state === 'running');
      const restarted: string[] = [];
      for (const site of running) {
        try {
          await stopHostedSite(site.slug);
          await startHostedSite(site.slug, {
            projectDir: site.projectDir,
            status: site.status,
            port: site.port
          });
          restarted.push(site.slug);
        } catch {
          // continue restarting remaining sites
        }
      }
      recordAuditLog({
        actorUserId: guard.user.id,
        action: 'admin.fleet.restart_running',
        metadata: { restarted }
      });
      return NextResponse.json({ ok: true, result: { restarted } });
    }

    if (action === 'cloudflared-status') {
      return NextResponse.json({ ok: true, cloudflared: getCloudflaredStatus() });
    }

    if (action === 'cloudflared-start') {
      const cloudflared = startCloudflared();
      recordAuditLog({ actorUserId: guard.user.id, action: 'admin.cloudflared.started', metadata: { pid: cloudflared.pid } });
      return NextResponse.json({ ok: true, cloudflared });
    }

    if (action === 'cloudflared-stop') {
      const cloudflared = await stopCloudflared();
      recordAuditLog({ actorUserId: guard.user.id, action: 'admin.cloudflared.stopped', metadata: {} });
      return NextResponse.json({ ok: true, cloudflared });
    }

    if (action === 'cloudflared-restart') {
      const cloudflared = await restartCloudflared();
      recordAuditLog({ actorUserId: guard.user.id, action: 'admin.cloudflared.restarted', metadata: { pid: cloudflared.pid } });
      return NextResponse.json({ ok: true, cloudflared });
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Action failed' },
      { status: 500 }
    );
  }
}

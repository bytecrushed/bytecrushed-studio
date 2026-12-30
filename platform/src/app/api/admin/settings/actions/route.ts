import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import {
  listHostedSites,
  startHostedSite,
  stopAllHostedSites,
  stopHostedSite
} from '@bytecrushed/hosting';
import { testR2Connection, verifyCloudflareToken } from '@bytecrushed/cloudflare';
import { checkSuperAdminAccess } from '@/lib/guards';
import { recordAuditLog } from '@/lib/audit';
import { sendPlatformEmail } from '@/lib/email';
import { generateAndSaveVapidKeys } from '@/lib/push';
import { getRuntimeEnvOverlay, getSetting } from '@/lib/platform-settings';
import {
  getCloudflaredStatus,
  restartCloudflared,
  startCloudflared,
  stopCloudflared
} from '@/lib/cloudflared-daemon';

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
    if (action === 'test-cloudflare') {
      const result = await verifyCloudflareToken({ env });
      return NextResponse.json({ ok: true, result });
    }

    if (action === 'test-stripe') {
      const key = getSetting('stripe.secretKey');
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

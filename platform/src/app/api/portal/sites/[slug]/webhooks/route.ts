import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { getDb, siteSecrets } from '@/db';
import { recordAuditLog } from '@/lib/audit';
import { checkPortalSiteAccess, withPortalSiteDb } from '@/lib/site-access';
import { encryptSecret } from '@/lib/vault';

const VALID_EVENTS = [
  'order.paid',
  'order.return_requested',
  'booking.created',
  'contact.submitted',
  'newsletter.subscribed',
  'user.registered',
  'job.applied'
];

function upsertSiteSecret(siteId: string, keyName: string, plaintext: string, userId: string) {
  const db = getDb();
  const now = new Date();
  const ciphertext = encryptSecret(plaintext, `site:${siteId}:key:${keyName}`);
  const existing = db
    .select({ id: siteSecrets.id })
    .from(siteSecrets)
    .where(and(eq(siteSecrets.siteId, siteId), eq(siteSecrets.keyName, keyName)))
    .get();
  if (existing) {
    db.update(siteSecrets)
      .set({ ciphertext, updatedByUserId: userId, updatedAt: now })
      .where(eq(siteSecrets.id, existing.id))
      .run();
  } else {
    db.insert(siteSecrets)
      .values({
        id: `sec_${crypto.randomUUID()}`,
        siteId,
        keyName,
        ciphertext,
        updatedByUserId: userId,
        createdAt: now,
        updatedAt: now
      })
      .run();
  }
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug, undefined, { ownerOnly: false });
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const db = getDb();
  const secretKeys = new Set(
    db
      .select({ keyName: siteSecrets.keyName })
      .from(siteSecrets)
      .where(eq(siteSecrets.siteId, access.site.id))
      .all()
      .map((r) => r.keyName)
  );

  const data = withPortalSiteDb(access.site, ({ sqlite }) => {
    const webhooks = sqlite.prepare('SELECT * FROM outbound_webhooks ORDER BY created_at DESC').all().map((w: any) => ({
      id: w.id,
      targetUrl: w.target_url,
      events: JSON.parse(w.events_json || '[]'),
      signingSecretPreview: `${String(w.signing_secret || '').slice(0, 10)}…`,
      active: Boolean(w.active),
      createdAt: w.created_at
    }));
    const deliveries = sqlite.prepare('SELECT * FROM webhook_deliveries ORDER BY created_at DESC LIMIT 50').all();
    return { webhooks, deliveries };
  });

  return NextResponse.json({
    ok: true,
    availableEvents: VALID_EVENTS,
    integrations: {
      resendAudienceConfigured: secretKeys.has('RESEND_AUDIENCE_ID'),
      calcomConfigured: secretKeys.has('CALCOM_API_KEY'),
      googleCalendarConfigured: secretKeys.has('GOOGLE_CALENDAR_ID'),
      turnstileConfigured: secretKeys.has('CLOUDFLARE_TURNSTILE_SECRET_KEY')
    },
    ...data
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug, undefined, { requireWrite: true, ownerOnly: true });
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const body = await request.json().catch(() => ({}));
  const action = String(body?.action || 'create-webhook');
  const now = Date.now();

  if (action === 'save-integrations') {
    if (typeof body.resendAudienceId === 'string' && body.resendAudienceId.trim()) {
      upsertSiteSecret(access.site.id, 'RESEND_AUDIENCE_ID', body.resendAudienceId.trim(), access.user.id);
    }
    if (typeof body.calcomApiKey === 'string' && body.calcomApiKey.trim()) {
      upsertSiteSecret(access.site.id, 'CALCOM_API_KEY', body.calcomApiKey.trim(), access.user.id);
    }
    if (typeof body.googleCalendarId === 'string' && body.googleCalendarId.trim()) {
      upsertSiteSecret(access.site.id, 'GOOGLE_CALENDAR_ID', body.googleCalendarId.trim(), access.user.id);
    }
    recordAuditLog({
      actorUserId: access.user.id,
      siteId: access.site.id,
      action: 'portal.integrations.updated'
    });
    return NextResponse.json({ ok: true });
  }

  if (action === 'test-webhook') {
    const webhookId = String(body.webhookId || '').trim();
    const hook = withPortalSiteDb(access.site, ({ sqlite }) =>
      sqlite.prepare('SELECT * FROM outbound_webhooks WHERE id = ?').get(webhookId)
    );
    if (!hook) {
      return NextResponse.json({ error: 'Webhook not found' }, { status: 404 });
    }

    const payload = JSON.stringify({
      id: `evt_test_${crypto.randomBytes(6).toString('hex')}`,
      event: 'webhook.test',
      timestamp: new Date().toISOString(),
      data: { site: access.site.slug, message: 'Signed ByteCrushed test webhook ping' }
    });
    const ts = Math.floor(Date.now() / 1000);
    const sig = crypto.createHmac('sha256', hook.signing_secret).update(`${ts}.${payload}`).digest('hex');

    let statusCode = 0;
    let responseBody = '';
    try {
      const res = await fetch(hook.target_url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-ByteCrushed-Event': 'webhook.test',
          'X-ByteCrushed-Signature': `t=${ts},v1=${sig}`
        },
        body: payload,
        signal: AbortSignal.timeout(5000)
      });
      statusCode = res.status;
      responseBody = (await res.text().catch(() => '')).slice(0, 400);
    } catch (err) {
      responseBody = err instanceof Error ? err.message.slice(0, 400) : 'Network error';
    }

    withPortalSiteDb(access.site, ({ sqlite }) => {
      sqlite
        .prepare(
          `INSERT INTO webhook_deliveries (id, webhook_id, event_name, status_code, response_body, created_at)
           VALUES (?, ?, 'webhook.test', ?, ?, ?)`
        )
        .run(`wd_${crypto.randomBytes(6).toString('hex')}`, hook.id, statusCode, responseBody, now);
    });

    return NextResponse.json({ ok: true, statusCode, responseBody });
  }

  // Default: create-webhook
  const targetUrl = String(body.targetUrl || '').trim();
  if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://')) {
    return NextResponse.json({ error: 'Valid http(s) webhook target URL is required' }, { status: 400 });
  }
  const rawEvents = Array.isArray(body.events) ? body.events : VALID_EVENTS;
  const cleanEvents = rawEvents.filter((e: string) => e === '*' || VALID_EVENTS.includes(e));
  if (cleanEvents.length === 0) {
    return NextResponse.json({ error: 'Select at least one webhook event' }, { status: 400 });
  }

  const id = `wh_${crypto.randomBytes(6).toString('hex')}`;
  const signingSecret = `whsec_${crypto.randomBytes(20).toString('hex')}`;

  withPortalSiteDb(access.site, ({ sqlite }) => {
    sqlite
      .prepare(
        `INSERT INTO outbound_webhooks (id, target_url, events_json, signing_secret, active, created_at)
         VALUES (?, ?, ?, ?, 1, ?)`
      )
      .run(id, targetUrl, JSON.stringify(cleanEvents), signingSecret, now);
  });

  recordAuditLog({
    actorUserId: access.user.id,
    siteId: access.site.id,
    action: 'portal.webhooks.created',
    metadata: { webhookId: id, targetUrl, events: cleanEvents }
  });

  return NextResponse.json({ ok: true, id, targetUrl, events: cleanEvents, signingSecret }, { status: 201 });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug, undefined, { requireWrite: true, ownerOnly: true });
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id') || '';
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

  withPortalSiteDb(access.site, ({ sqlite }) => {
    sqlite.prepare('DELETE FROM outbound_webhooks WHERE id = ?').run(id);
  });
  return NextResponse.json({ ok: true });
}

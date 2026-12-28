import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { withSiteDb } from '../../../../lib/site-loader.js';
import { dispatchOutboundWebhooks, verifyTurnstileToken } from '../../../../lib/integrations.js';

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const name = String(body?.name || '').trim();
  const email = String(body?.email || '').trim().toLowerCase();
  const phone = String(body?.phone || '').trim();
  const message = String(body?.message || '').trim();

  if (!name || !email.includes('@') || !message) {
    return NextResponse.json({ error: 'Name, valid email, and message are required.' }, { status: 400 });
  }

  const ts = await verifyTurnstileToken(body?.turnstileToken);
  if (!ts.verified) {
    return NextResponse.json({ error: ts.error || 'Turnstile check failed' }, { status: 400 });
  }

  const id = `ct_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const deliveries = await withSiteDb(async ({ sqlite }) => {
    sqlite
      .prepare(
        `INSERT INTO contact_submissions (id, name, email, phone, message, status, created_at)
         VALUES (?, ?, ?, ?, ?, 'new', ?)`
      )
      .run(id, name, email, phone, message, Date.now());

    return dispatchOutboundWebhooks(sqlite, 'contact.submitted', {
      id,
      name,
      email,
      phone,
      message
    });
  });

  return NextResponse.json({ ok: true, id, webhookDeliveries: deliveries.length }, { status: 201 });
}

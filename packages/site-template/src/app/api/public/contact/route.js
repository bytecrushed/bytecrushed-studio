import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { withSiteDb } from '../../../../lib/site-loader.js';

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const name = String(body?.name || '').trim();
  const email = String(body?.email || '').trim().toLowerCase();
  const phone = String(body?.phone || '').trim();
  const message = String(body?.message || '').trim();

  if (!name || !email.includes('@') || !message) {
    return NextResponse.json({ error: 'Name, valid email, and message are required.' }, { status: 400 });
  }

  const id = `ct_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  withSiteDb(({ sqlite }) => {
    sqlite
      .prepare(
        `INSERT INTO contact_submissions (id, name, email, phone, message, status, created_at)
         VALUES (?, ?, ?, ?, ?, 'new', ?)`
      )
      .run(id, name, email, phone, message, Date.now());
  });

  return NextResponse.json({ ok: true, id }, { status: 201 });
}

import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { withSiteDb } from '../../../../lib/site-loader.js';

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const email = String(body?.email || '').trim().toLowerCase();
  if (!email.includes('@')) {
    return NextResponse.json({ error: 'Valid email is required.' }, { status: 400 });
  }

  const id = `sub_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  withSiteDb(({ sqlite }) => {
    sqlite
      .prepare(
        `INSERT INTO newsletter_subscribers (id, email, status, created_at)
         VALUES (?, ?, 'active', ?)
         ON CONFLICT(email) DO UPDATE SET status = 'active'`
      )
      .run(id, email, Date.now());
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}

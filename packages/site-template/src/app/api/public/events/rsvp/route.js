import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { withSiteDb } from '../../../../../lib/site-loader.js';

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const eventId = String(body?.eventId || '').trim();
  const name = String(body?.name || '').trim();
  const email = String(body?.email || '').trim().toLowerCase();
  const guests = Math.max(1, Number(body?.guests || 1));

  if (!eventId || !name || !email.includes('@')) {
    return NextResponse.json({ error: 'Event, name, and email are required.' }, { status: 400 });
  }

  const id = `rsvp_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  withSiteDb(({ sqlite }) => {
    sqlite
      .prepare(
        `INSERT INTO event_rsvps (id, event_id, name, email, guests, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(id, eventId, name, email, guests, Date.now());
  });

  return NextResponse.json({ ok: true, id }, { status: 201 });
}

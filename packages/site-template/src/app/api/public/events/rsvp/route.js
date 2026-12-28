import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { withSiteDb } from '../../../../../lib/site-loader.js';
import { verifyTurnstileToken } from '../../../../../lib/integrations.js';

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const eventId = String(body?.eventId || '').trim();
  const name = String(body?.name || '').trim();
  const email = String(body?.email || '').trim().toLowerCase();
  const guests = Math.max(1, Math.min(20, Number(body?.guests || 1)));

  if (!eventId || !name || !email.includes('@')) {
    return NextResponse.json({ error: 'Event, name, and email are required.' }, { status: 400 });
  }

  const ts = await verifyTurnstileToken(body?.turnstileToken);
  if (!ts.verified) {
    return NextResponse.json({ error: ts.error || 'Turnstile check failed' }, { status: 400 });
  }

  const id = `rsvp_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const outcome = withSiteDb(({ sqlite }) => {
    const ev = sqlite.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
    if (!ev) return { error: 'Event not found', status: 404 };

    const reserved = Number(
      sqlite.prepare('SELECT COALESCE(SUM(guests), 0) AS total FROM event_rsvps WHERE event_id = ?').get(eventId)?.total || 0
    );
    if (reserved + guests > Number(ev.capacity || 20)) {
      return { error: 'Not enough seats remaining for this event.', status: 409 };
    }

    sqlite
      .prepare(
        `INSERT INTO event_rsvps (id, event_id, name, email, guests, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(id, eventId, name, email, guests, Date.now());

    const ticketTotalGbp = Number((Number(ev.price || 0) * guests).toFixed(2));
    return {
      id,
      eventTitle: ev.title,
      guests,
      seatsRemaining: Math.max(0, Number(ev.capacity) - reserved - guests),
      ticketTotalGbp,
      requiresStripePayment: ticketTotalGbp > 0
    };
  });

  if (outcome.error) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.status || 400 });
  }
  return NextResponse.json({ ok: true, ...outcome }, { status: 201 });
}

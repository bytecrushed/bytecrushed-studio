import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { withSiteDb } from '../../../../lib/site-loader.js';

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const name = String(body?.name || '').trim();
  const email = String(body?.email || '').trim().toLowerCase();
  const phone = String(body?.phone || '').trim();
  const date = String(body?.date || '').trim();
  const time = String(body?.time || '10:00').trim();
  const serviceId = String(body?.serviceId || '').trim();
  const notes = String(body?.notes || '').trim();

  if (!name || !email.includes('@') || !date) {
    return NextResponse.json({ error: 'Name, email, and preferred date are required.' }, { status: 400 });
  }

  const id = `bk_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  withSiteDb(({ sqlite }) => {
    sqlite
      .prepare(
        `INSERT INTO bookings (id, service_id, customer_name, customer_email, customer_phone, requested_date, requested_time, notes, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`
      )
      .run(id, serviceId || null, name, email, phone, date, time, notes, Date.now());
  });

  return NextResponse.json({ ok: true, id }, { status: 201 });
}

import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { withSiteDb } from '../../../../lib/site-loader.js';
import { buildBookingIcs, dispatchOutboundWebhooks, verifyTurnstileToken } from '../../../../lib/integrations.js';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const bookingId = searchParams.get('ics') || '';
  if (!bookingId) {
    return NextResponse.json({ error: 'ics booking id required' }, { status: 400 });
  }

  const ics = withSiteDb(({ sqlite }) => {
    const booking = sqlite.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
    if (!booking) return null;
    const settings = sqlite.prepare("SELECT business_name, address FROM site_settings WHERE id = 'default'").get() || {};
    const srv = booking.service_id
      ? sqlite.prepare('SELECT name, duration_mins FROM booking_services WHERE id = ?').get(booking.service_id)
      : null;

    return buildBookingIcs({
      bookingId: booking.id,
      businessName: settings.business_name || 'Appointment',
      serviceName: srv?.name || 'Appointment',
      date: booking.requested_date,
      time: booking.requested_time,
      durationMins: srv?.duration_mins || 60,
      customerName: booking.customer_name,
      location: settings.address || ''
    });
  });

  if (!ics) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  }

  return new NextResponse(ics, {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="booking-${bookingId}.ics"`
    }
  });
}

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

  const ts = await verifyTurnstileToken(body?.turnstileToken);
  if (!ts.verified) {
    return NextResponse.json({ error: ts.error || 'Turnstile check failed' }, { status: 400 });
  }

  const id = `bk_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const outcome = await withSiteDb(async ({ sqlite }) => {
    const srv = serviceId
      ? sqlite.prepare('SELECT * FROM booking_services WHERE id = ?').get(serviceId)
      : null;

    sqlite
      .prepare(
        `INSERT INTO bookings (id, service_id, customer_name, customer_email, customer_phone, requested_date, requested_time, notes, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`
      )
      .run(id, serviceId || null, name, email, phone, date, time, notes, Date.now());

    const depositGbp = srv && Number(srv.price) > 0 ? Number((Number(srv.price) * 0.25).toFixed(2)) : 0;

    const deliveries = await dispatchOutboundWebhooks(sqlite, 'booking.created', {
      bookingId: id,
      serviceId: serviceId || null,
      serviceName: srv?.name || 'General Appointment',
      customerName: name,
      customerEmail: email,
      date,
      time,
      depositGbp
    });

    return { depositGbp, webhookDeliveries: deliveries.length };
  });

  return NextResponse.json(
    {
      ok: true,
      id,
      icsUrl: `/api/public/booking?ics=${encodeURIComponent(id)}`,
      depositGbp: outcome.depositGbp,
      webhookDeliveries: outcome.webhookDeliveries
    },
    { status: 201 }
  );
}

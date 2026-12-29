import crypto from 'node:crypto';

export const WEBHOOK_EVENTS = [
  'order.paid',
  'order.return_requested',
  'booking.created',
  'contact.submitted',
  'newsletter.subscribed',
  'user.registered',
  'job.applied'
];

export function signWebhookPayload(rawJson, signingSecret, timestampSec = Math.floor(Date.now() / 1000)) {
  const sig = crypto
    .createHmac('sha256', String(signingSecret))
    .update(`${timestampSec}.${rawJson}`)
    .digest('hex');
  return {
    timestamp: timestampSec,
    header: `t=${timestampSec},v1=${sig}`,
    signature: sig
  };
}

export function verifyWebhookSignature(rawJson, headerValue, signingSecret) {
  if (!headerValue || !signingSecret) return false;
  const parts = Object.fromEntries(
    String(headerValue)
      .split(',')
      .map((kv) => {
        const [k, v] = kv.split('=');
        return [k?.trim(), v?.trim()];
      })
  );
  if (!parts.t || !parts.v1) return false;
  const expected = signWebhookPayload(rawJson, signingSecret, Number(parts.t)).signature;
  const a = Buffer.from(expected);
  const b = Buffer.from(parts.v1);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Dispatches signed JSON webhooks with up to 3 retry attempts and persists
 * every delivery status & response snippet to `webhook_deliveries` in site.db.
 */
export async function dispatchOutboundWebhooks(sqlite, eventName, data, { maxAttempts = 3, fetchImpl = fetch } = {}) {
  const hooks = sqlite
    .prepare('SELECT * FROM outbound_webhooks WHERE active = 1')
    .all()
    .filter((hook) => {
      try {
        const list = JSON.parse(hook.events_json || '[]');
        return Array.isArray(list) && (list.includes('*') || list.includes(eventName));
      } catch {
        return false;
      }
    });

  const deliveries = [];
  for (const hook of hooks) {
    const payload = {
      id: `evt_${crypto.randomBytes(8).toString('hex')}`,
      event: eventName,
      timestamp: new Date().toISOString(),
      data
    };
    const rawJson = JSON.stringify(payload);
    let lastStatus = 0;
    let lastBody = '';
    let delivered = false;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const signed = signWebhookPayload(rawJson, hook.signing_secret);
      try {
        const res = await fetchImpl(hook.target_url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-bytecrushed-event': eventName,
            'x-bytecrushed-signature': signed.header,
            'x-bytecrushed-attempt': String(attempt)
          },
          body: rawJson,
          signal: AbortSignal.timeout(5000)
        });
        lastStatus = res.status;
        lastBody = (await res.text().catch(() => '')).slice(0, 400);
        if (res.ok) {
          delivered = true;
          break;
        }
        if (res.status < 500) break; // Do not retry 4xx client errors
      } catch (err) {
        lastStatus = 0;
        lastBody = err instanceof Error ? err.message.slice(0, 400) : 'Network error';
      }
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 80 * attempt));
      }
    }

    const delivId = `wd_${crypto.randomBytes(6).toString('hex')}`;
    sqlite
      .prepare(
        `INSERT INTO webhook_deliveries (id, webhook_id, event_name, status_code, response_body, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(delivId, hook.id, eventName, lastStatus, lastBody, Date.now());

    deliveries.push({
      id: delivId,
      webhookId: hook.id,
      targetUrl: hook.target_url,
      statusCode: lastStatus,
      delivered
    });
  }

  return deliveries;
}

/**
 * Verifies Cloudflare Turnstile response token when CLOUDFLARE_TURNSTILE_SECRET_KEY is configured.
 */
export async function verifyTurnstileToken(token, { env = process.env, fetchImpl = fetch } = {}) {
  const secret = env.CLOUDFLARE_TURNSTILE_SECRET_KEY?.trim();
  if (!secret) {
    return { verified: true, enforced: false };
  }
  const cleanToken = String(token || '').trim();
  if (!cleanToken) {
    return { verified: false, enforced: true, error: 'Please complete the human verification check.' };
  }
  // Support deterministic test token when running local E2E with Turnstile enabled
  if (secret.startsWith('test_') && cleanToken === 'turnstile_test_pass') {
    return { verified: true, enforced: true };
  }

  const form = new URLSearchParams({ secret, response: cleanToken });
  const res = await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: form
  });
  const json = await res.json().catch(() => ({ success: false }));
  return {
    verified: Boolean(json.success),
    enforced: true,
    error: json.success ? null : 'Turnstile verification failed. Please try again.'
  };
}

/**
 * Generates an RFC 5545 .ics calendar invitation for a customer booking.
 */
export function buildBookingIcs({
  bookingId,
  businessName = 'bytecrushed Client',
  serviceName = 'Appointment',
  date,
  time = '10:00',
  durationMins = 60,
  customerName = '',
  location = ''
}) {
  const cleanDate = String(date || '2027-01-01').replace(/-/g, '');
  const [hh, mm] = String(time || '10:00').split(':').map((n) => Number(n || 0));
  const startDt = new Date(
    Date.UTC(
      Number(cleanDate.slice(0, 4)),
      Number(cleanDate.slice(4, 6)) - 1,
      Number(cleanDate.slice(6, 8)),
      hh,
      mm,
      0
    )
  );
  const endDt = new Date(startDt.getTime() + Math.max(15, Number(durationMins || 60)) * 60 * 1000);
  const fmt = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//bytecrushed studios//Booking Calendar//EN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${bookingId}@bytecrushed.local`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(startDt)}`,
    `DTEND:${fmt(endDt)}`,
    `SUMMARY:${serviceName} — ${businessName}`,
    `DESCRIPTION:Appointment for ${customerName || 'Guest'} (${serviceName}).`,
    location ? `LOCATION:${location}` : null,
    'END:VEVENT',
    'END:VCALENDAR'
  ]
    .filter(Boolean)
    .join('\r\n');
}

/**
 * Syncs confirmed double opt-in newsletter subscriber into Resend Audiences when configured.
 */
export async function syncSubscriberToResendAudience(email, { env = process.env, fetchImpl = fetch } = {}) {
  const apiKey = env.RESEND_API_KEY?.trim();
  const audienceId = env.RESEND_AUDIENCE_ID?.trim();
  if (!apiKey || !audienceId) {
    return { synced: false, provider: 'local-only' };
  }
  const res = await fetchImpl(`https://api.resend.com/audiences/${encodeURIComponent(audienceId)}/contacts`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email, unsubscribed: false })
  });
  return { synced: res.ok, provider: 'resend-audiences', status: res.status };
}

import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { parsePushEvent, verifyGithubSignature } from '@bytecrushed/hosting';
import { customApps, getDb } from '@/db';
import { getSetting } from '@/lib/platform-settings';
import { deployCustomApp } from '@/lib/deploy';

// Recent delivery ids, so GitHub redeliveries do not trigger a second deploy.
const seenDeliveries = new Set<string>();

export async function POST(request: Request) {
  const secret = getSetting('github.webhookSecret');
  if (!secret) return NextResponse.json({ error: 'GitHub webhook is not configured' }, { status: 503 });

  const raw = Buffer.from(await request.arrayBuffer());
  if (!verifyGithubSignature(secret, raw, request.headers.get('x-hub-signature-256'))) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  const event = request.headers.get('x-github-event');
  if (event === 'ping') return NextResponse.json({ ok: true, pong: true });
  if (event !== 'push') return NextResponse.json({ ok: true, ignored: `event ${event}` });

  const delivery = request.headers.get('x-github-delivery') || '';
  if (delivery) {
    if (seenDeliveries.has(delivery)) return NextResponse.json({ ok: true, ignored: 'duplicate delivery' });
    seenDeliveries.add(delivery);
    if (seenDeliveries.size > 500) seenDeliveries.delete(seenDeliveries.values().next().value as string);
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw.toString('utf8'));
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const push = parsePushEvent(payload);
  if (!push) return NextResponse.json({ ok: true, ignored: 'not a branch push' });

  const app = getDb().select().from(customApps).where(eq(customApps.repo, push.repo)).get();
  if (!app || !app.autoDeploy || app.branch !== push.branch) {
    return NextResponse.json({ ok: true, ignored: 'no auto-deploy app for this repo and branch' });
  }

  // Deploys run in the background; GitHub expects a reply within 10 seconds.
  void deployCustomApp(app, push.sha);
  return NextResponse.json({ ok: true, deploying: app.slug }, { status: 202 });
}

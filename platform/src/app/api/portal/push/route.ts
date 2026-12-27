import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, pushSubscriptions } from '@/db';
import { getServerAuthContext } from '@/lib/guards';
import { getVapidPublicKey } from '@/lib/push';

const subscribeSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(10),
    auth: z.string().min(6)
  })
});

export async function GET() {
  const { user } = await getServerAuthContext();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  const db = getDb();
  const subs = db
    .select({ id: pushSubscriptions.id, endpoint: pushSubscriptions.endpoint, createdAt: pushSubscriptions.createdAt })
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.userId, user.id))
    .all();

  return NextResponse.json({
    ok: true,
    vapidPublicKey: getVapidPublicKey(),
    subscribedCount: subs.length,
    subscriptions: subs
  });
}

export async function POST(request: Request) {
  const { user, headers: reqHeaders } = await getServerAuthContext();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = subscribeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid push subscription payload' }, { status: 400 });
  }

  const db = getDb();
  const existing = db
    .select({ id: pushSubscriptions.id })
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.endpoint, parsed.data.endpoint))
    .get();

  const now = new Date();
  if (existing) {
    db.update(pushSubscriptions)
      .set({
        userId: user.id,
        p256dh: parsed.data.keys.p256dh,
        auth: parsed.data.keys.auth,
        userAgent: reqHeaders.get('user-agent') || ''
      })
      .where(eq(pushSubscriptions.id, existing.id))
      .run();
    return NextResponse.json({ ok: true, id: existing.id });
  }

  const id = `push_${crypto.randomUUID()}`;
  db.insert(pushSubscriptions)
    .values({
      id,
      userId: user.id,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
      userAgent: reqHeaders.get('user-agent') || '',
      createdAt: now
    })
    .run();

  return NextResponse.json({ ok: true, id }, { status: 201 });
}

export async function DELETE(request: Request) {
  const { user } = await getServerAuthContext();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const endpoint = searchParams.get('endpoint') || '';
  if (!endpoint) {
    return NextResponse.json({ error: 'endpoint query param required' }, { status: 400 });
  }
  const db = getDb();
  db.delete(pushSubscriptions)
    .where(and(eq(pushSubscriptions.userId, user.id), eq(pushSubscriptions.endpoint, endpoint)))
    .run();
  return NextResponse.json({ ok: true });
}

import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/guard';
import { getDb } from '@/lib/server';

export async function POST(req: Request) {
  const a = await requireUser();
  if ('error' in a) return a.error;
  const sub = await req.json().catch(() => ({}));
  if (!/^https:\/\//.test(sub.endpoint ?? '') || !sub.keys?.p256dh || !sub.keys?.auth) {
    return NextResponse.json({ error: 'invalid subscription' }, { status: 400 });
  }
  // An endpoint belongs to whoever subscribed last (shared devices), so re-subscribing reassigns it.
  getDb().prepare(
    `INSERT INTO push_subscriptions (id, user_id, endpoint, keys_json) VALUES (?, ?, ?, ?)
     ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, keys_json = excluded.keys_json`
  ).run(crypto.randomUUID(), a.user.id, sub.endpoint, JSON.stringify(sub.keys));
  return NextResponse.json({ ok: true });
}

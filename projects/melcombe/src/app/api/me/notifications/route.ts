import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/guard';
import { getDb } from '@/lib/server';

export async function GET() {
  const a = await requireUser();
  if ('error' in a) return a.error;
  const rows = getDb().prepare(
    'SELECT id, title, body, read_at AS readAt, created_at AS createdAt FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50'
  ).all(a.user.id);
  return NextResponse.json({ notifications: rows });
}

export async function POST() {
  const a = await requireUser();
  if ('error' in a) return a.error;
  getDb().prepare("UPDATE notifications SET read_at = datetime('now') WHERE user_id = ? AND read_at IS NULL").run(a.user.id);
  return NextResponse.json({ ok: true });
}

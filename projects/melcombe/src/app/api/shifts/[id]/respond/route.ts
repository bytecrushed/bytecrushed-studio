import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/guard';
import { getDb } from '@/lib/server';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await requireUser();
  if ('error' in a) return a.error;
  const { response } = await req.json().catch(() => ({}));
  if (!['accepted', 'declined'].includes(response)) return NextResponse.json({ error: 'response must be accepted or declined' }, { status: 400 });
  const r = getDb().prepare('UPDATE shift_assignments SET response = ? WHERE shift_id = ? AND user_id = ?').run(response, (await ctx.params).id, a.user.id);
  return r.changes ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'Not found' }, { status: 404 });
}

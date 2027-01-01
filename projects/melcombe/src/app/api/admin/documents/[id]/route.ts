import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/guard';
import { getDb } from '@/lib/server';

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await requireUser('admin');
  if ('error' in a) return a.error;
  const { verified } = await req.json().catch(() => ({}));
  const r = getDb().prepare('UPDATE documents SET verified = ? WHERE id = ?').run(verified ? 1 : 0, (await ctx.params).id);
  return r.changes ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'Not found' }, { status: 404 });
}

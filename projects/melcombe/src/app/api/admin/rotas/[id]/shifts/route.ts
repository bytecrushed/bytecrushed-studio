import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/guard';
import { getDb } from '@/lib/server';
import { addShiftToRota, assignStaff } from '@/lib/services/rota';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await requireUser('admin');
  if ('error' in a) return a.error;
  const b = await req.json().catch(() => ({}));
  const db = getDb();
  const r = addShiftToRota(db, (await ctx.params).id, b);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 });
  for (const uid of Array.isArray(b.staffIds) ? b.staffIds : []) assignStaff(db, r.id, String(uid));
  return NextResponse.json({ id: r.id }, { status: 201 });
}

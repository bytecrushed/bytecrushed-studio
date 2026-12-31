import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/guard';
import { getDb } from '@/lib/server';
import { clockIn, clockOut } from '@/lib/services/attendance';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await requireUser();
  if ('error' in a) return a.error;
  const { action, lat, lng } = await req.json().catch(() => ({}));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !['in', 'out'].includes(action)) {
    return NextResponse.json({ error: 'action (in|out), lat and lng required' }, { status: 400 });
  }
  const fn = action === 'in' ? clockIn : clockOut;
  const r = fn(getDb(), a.user.id, (await ctx.params).id, { lat, lng });
  return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: r.code, distanceM: r.distanceM }, { status: 422 });
}

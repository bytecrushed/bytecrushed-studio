import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/guard';
import { getDb } from '@/lib/server';
import { changeStatus, type StaffStatus } from '@/lib/services/staff';

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await requireUser('admin');
  if ('error' in a) return a.error;
  const { status } = await req.json().catch(() => ({}));
  const r = changeStatus(getDb(), (await ctx.params).id, status as StaffStatus);
  return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: r.error }, { status: 409 });
}

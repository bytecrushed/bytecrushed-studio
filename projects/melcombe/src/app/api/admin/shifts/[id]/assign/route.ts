import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/guard';
import { getDb } from '@/lib/server';
import { assignStaff, unassignStaff } from '@/lib/services/rota';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await requireUser('admin');
  if ('error' in a) return a.error;
  const { userId } = await req.json().catch(() => ({}));
  const r = assignStaff(getDb(), (await ctx.params).id, String(userId ?? ''));
  return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: r.error }, { status: 400 });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await requireUser('admin');
  if ('error' in a) return a.error;
  const { userId } = await req.json().catch(() => ({}));
  unassignStaff(getDb(), (await ctx.params).id, String(userId ?? ''));
  return NextResponse.json({ ok: true });
}

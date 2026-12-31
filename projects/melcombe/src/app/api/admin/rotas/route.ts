import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/guard';
import { getDb } from '@/lib/server';
import { createRota } from '@/lib/services/rota';

export async function POST(req: Request) {
  const a = await requireUser('admin');
  if ('error' in a) return a.error;
  const { weekStart } = await req.json().catch(() => ({}));
  const r = createRota(getDb(), String(weekStart ?? ''));
  return r.ok ? NextResponse.json({ id: r.id }, { status: 201 }) : NextResponse.json({ error: r.error }, { status: 400 });
}

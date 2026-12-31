import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/guard';
import { getDb } from '@/lib/server';
import { setPublished } from '@/lib/services/rota';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await requireUser('admin');
  if ('error' in a) return a.error;
  const { published = true } = await req.json().catch(() => ({}));
  return NextResponse.json({ notified: setPublished(getDb(), (await ctx.params).id, Boolean(published)) });
}

import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/guard';
import { getDb } from '@/lib/server';
import { readDocument } from '@/lib/services/documents';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await requireUser();
  if ('error' in a) return a.error;
  const d = readDocument(getDb(), (await ctx.params).id, a.user);
  if (!d) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return new Response(new Uint8Array(d.data), {
    headers: { 'content-type': d.mime, 'content-disposition': 'inline', 'x-content-type-options': 'nosniff', 'cache-control': 'private, no-store' }
  });
}

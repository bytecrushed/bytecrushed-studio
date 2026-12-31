import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/guard';
import { getDb } from '@/lib/server';
import { MAX_UPLOAD_BYTES, saveDocument } from '@/lib/services/documents';

export async function GET() {
  const a = await requireUser();
  if ('error' in a) return a.error;
  return NextResponse.json({ documents: getDb().prepare('SELECT id, kind, verified FROM documents WHERE user_id = ?').all(a.user.id) });
}

export async function POST(req: Request) {
  const a = await requireUser();
  if ('error' in a) return a.error;
  if (Number(req.headers.get('content-length') ?? 0) > MAX_UPLOAD_BYTES + 4096) return NextResponse.json({ error: 'file too large' }, { status: 413 });
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: 'file required' }, { status: 400 });
  const r = saveDocument(getDb(), a.user.id, String(form?.get('kind') ?? ''), Buffer.from(await file.arrayBuffer()));
  return r.ok ? NextResponse.json({ id: r.id }, { status: 201 }) : NextResponse.json({ error: r.error }, { status: 400 });
}

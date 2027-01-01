import { NextResponse } from 'next/server';
import { getDb } from '@/lib/server';
import { acceptToken } from '@/lib/services/passwords';

export async function POST(req: Request) {
  const { token, password } = await req.json().catch(() => ({}));
  const r = acceptToken(getDb(), String(token ?? ''), String(password ?? ''));
  return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: r.error }, { status: 400 });
}

import { NextResponse } from 'next/server';
import { resolveDataDir } from '@/lib/data-dir';
import { completeSetup } from '@/lib/setup';
import { SESSION_COOKIE, cookieOptions } from '@/lib/server';

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const r = completeSetup(resolveDataDir(), body);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, r.token, cookieOptions);
  return res;
}

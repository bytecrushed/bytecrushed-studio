import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getDb, SESSION_COOKIE } from '@/lib/server';
import { destroySession } from '@/lib/auth/sessions';

export async function POST() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) destroySession(getDb(), token);
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}

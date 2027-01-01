import { NextResponse } from 'next/server';
import { getDb, SESSION_COOKIE, cookieOptions } from '@/lib/server';
import { verifyPassword } from '@/lib/auth/password';
import { createSession } from '@/lib/auth/sessions';

export async function POST(req: Request) {
  const { email, password } = await req.json().catch(() => ({}));
  const db = getDb();
  const user = db.prepare("SELECT id, password_hash, status FROM users WHERE email = ?").get(String(email ?? '').trim()) as
    { id: string; password_hash: string | null; status: string } | undefined;
  // Same work and response whether or not the account exists.
  const ok = verifyPassword(String(password ?? ''), user?.password_hash ?? null);
  if (!user || !ok || user.status !== 'active') return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
  db.prepare("UPDATE users SET first_login_at = COALESCE(first_login_at, datetime('now')) WHERE id = ?").run(user.id);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, createSession(db, user.id), cookieOptions);
  return res;
}

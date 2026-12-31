import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getDb, SESSION_COOKIE } from './server.ts';
import { getSessionUser } from './auth/sessions.ts';

type User = NonNullable<ReturnType<typeof getSessionUser>>;

/** Server-side authorisation for every route: returns the user or a ready 401/403 response. */
export async function requireUser(role?: 'admin'): Promise<{ user: User } | { error: NextResponse }> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const user = getSessionUser(getDb(), token);
  if (!user) return { error: NextResponse.json({ error: 'Unauthorised' }, { status: 401 }) };
  if (role && user.role !== role) return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  return { user };
}

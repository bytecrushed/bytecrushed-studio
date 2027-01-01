import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { inspectInstallation } from '@/lib/data-dir';
import { getDb, SESSION_COOKIE } from '@/lib/server';
import { getSessionUser } from '@/lib/auth/sessions';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const state = inspectInstallation();
  if (state.status === 'uninitialized') redirect('/setup');
  if (state.status === 'invalid') return <main><h1>Melcombe Portal</h1><p className="err">Data directory problem: {state.reason}</p></main>;
  const user = getSessionUser(getDb(), (await cookies()).get(SESSION_COOKIE)?.value);
  redirect(!user ? '/login' : user.role === 'admin' ? '/admin' : '/staff');
}

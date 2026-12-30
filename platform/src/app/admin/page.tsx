import { redirect } from 'next/navigation';
import { checkSuperAdminAccess } from '@/lib/guards';

export const dynamic = 'force-dynamic';

/** Legacy entry point: staff tools now live inside the shared /workspace. */
export default async function AdminPage() {
  const guard = await checkSuperAdminAccess();
  if (guard.reason === 'unauthenticated') redirect('/sign-in?next=/workspace');
  if (guard.reason === 'two-factor-required') redirect('/admin/security-setup');
  redirect('/workspace');
}

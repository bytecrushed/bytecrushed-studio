import Link from 'next/link';
import { redirect } from 'next/navigation';
import { checkSuperAdminAccess } from '@/lib/guards';
import { AdminCustomApps } from '@/components/AdminCustomApps';

export const dynamic = 'force-dynamic';

export default async function AdminAppsPage() {
  const guard = await checkSuperAdminAccess();
  if (guard.reason === 'unauthenticated') redirect('/sign-in?next=/admin/apps');
  if (guard.reason === 'two-factor-required') redirect('/admin/security-setup');
  if (!guard.ok || !guard.user) redirect('/workspace');

  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="font-display text-3xl">Custom apps</h1>
        <Link href="/workspace" className="bc-btn-outline">
          Workspace
        </Link>
      </div>
      <AdminCustomApps />
    </div>
  );
}

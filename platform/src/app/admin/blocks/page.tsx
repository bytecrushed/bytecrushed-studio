import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { desc } from 'drizzle-orm';
import { ShieldAlert } from 'lucide-react';
import { getDb, sites } from '@/db';
import { checkSuperAdminAccess } from '@/lib/guards';
import { AdminBlockLibrary } from '@/components/AdminBlockLibrary';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Block Library — Admin Studio'
};

export default async function AdminBlocksPage() {
  const guard = await checkSuperAdminAccess();

  if (guard.reason === 'unauthenticated') {
    redirect('/sign-in?next=/admin/blocks');
  }

  if (guard.reason === 'two-factor-required') {
    redirect('/admin/security-setup');
  }

  if (!guard.ok || !guard.user) {
    return (
      <div className="flex min-h-screen items-center justify-center px-5">
        <div className="bc-surface max-w-md rounded-xl p-8 text-center">
          <ShieldAlert className="mx-auto h-8 w-8 text-[var(--danger)]" />
          <h1 className="font-display mt-3 text-3xl text-[var(--ink)]">Admin Access Restricted</h1>
          <p className="mt-2 text-sm text-[var(--ink-muted)]">
            {guard.detail || 'You do not have permission to access the Block Library.'}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/workspace" className="bc-btn-primary">
              Back to Admin
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const db = getDb();
  const siteRows = db
    .select({ slug: sites.slug, name: sites.name })
    .from(sites)
    .orderBy(desc(sites.createdAt))
    .all();

  return <AdminBlockLibrary sites={siteRows} />;
}

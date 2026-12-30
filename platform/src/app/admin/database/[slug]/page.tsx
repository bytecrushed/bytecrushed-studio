import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { ShieldAlert } from 'lucide-react';
import { getDb, sites } from '@/db';
import { checkSuperAdminAccess } from '@/lib/guards';
import { AdminDatabaseInspector } from '@/components/AdminDatabaseInspector';

export const dynamic = 'force-dynamic';

export default async function AdminDatabasePage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guard = await checkSuperAdminAccess();

  if (guard.reason === 'unauthenticated') {
    redirect(`/sign-in?next=/admin/database/${encodeURIComponent(slug)}`);
  }
  if (guard.reason === 'two-factor-required') {
    redirect('/admin/security-setup');
  }
  if (!guard.ok) {
    return (
      <div className="flex min-h-screen items-center justify-center px-5">
        <div className="bc-surface max-w-md rounded-xl p-8 text-center">
          <ShieldAlert className="mx-auto h-8 w-8 text-[var(--danger)]" />
          <h1 className="font-display mt-3 text-3xl text-[var(--ink)]">Admin Access Restricted</h1>
          <Link href="/workspace" className="bc-btn-primary mt-6 inline-flex">
            Back to Admin
          </Link>
        </div>
      </div>
    );
  }

  const db = getDb();
  const site = db.select().from(sites).where(eq(sites.slug, slug)).get();
  if (!site) notFound();

  return <AdminDatabaseInspector site={{ id: site.id, slug: site.slug, name: site.name }} />;
}

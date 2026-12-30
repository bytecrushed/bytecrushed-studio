import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { and, eq } from 'drizzle-orm';
import { Lock } from 'lucide-react';
import { readFullSiteState } from '@bytecrushed/site-db';
import { getDb, siteMemberships, sites } from '@/db';
import { getServerAuthContext } from '@/lib/guards';
import { withPortalSiteDb } from '@/lib/site-access';
import { BrandLockup, BrandWatermark } from '@/components/BrandMark';
import { StagingReviewShell } from '@/components/StagingPreviewClient';

export const dynamic = 'force-dynamic';

export default async function ClientStagingPreviewPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const db = getDb();
  const site = db.select().from(sites).where(eq(sites.slug, slug)).get();
  if (!site) notFound();

  const { user } = await getServerAuthContext();
  if (!user) {
    redirect(`/sign-in?next=${encodeURIComponent(`/preview/${site.slug}`)}`);
  }

  const isSuperAdmin = user.role === 'super_admin';
  const isOwner = isSuperAdmin
    ? true
    : Boolean(
        db
          .select({ id: siteMemberships.id })
          .from(siteMemberships)
          .where(
            and(
              eq(siteMemberships.siteId, site.id),
              eq(siteMemberships.userId, user.id),
              eq(siteMemberships.role, 'owner')
            )
          )
          .get()
      );

  if (!isOwner) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[var(--bg)] px-5">
        <BrandWatermark size={480} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
        <div className="bc-surface relative z-10 w-full max-w-md rounded-2xl p-8">
          <div className="mb-6 flex items-center justify-between border-b border-[var(--border)] pb-4">
            <BrandLockup href="/workspace" compact />
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--accent-text)]">
              <Lock className="h-3 w-3" />
              Access Restricted
            </span>
          </div>
          <h1 className="font-display text-3xl text-[var(--ink)]">{site.name}</h1>
          <p className="mt-2 text-sm text-[var(--ink-muted)]">
            This preview is only available to the account that owns this site.
          </p>
          <div className="mt-6">
            <Link href="/workspace" className="bc-btn-accent inline-flex w-full justify-center">
              Back to Workspace
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const state = withPortalSiteDb(site, (handle) => readFullSiteState(handle));

  return (
    <StagingReviewShell
      slug={site.slug}
      siteName={site.name}
      state={state}
    />
  );
}

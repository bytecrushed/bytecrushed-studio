import fs from 'node:fs';
import path from 'node:path';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { ShieldAlert } from 'lucide-react';
import { generateClientSite, resolveSiteDir } from '@bytecrushed/generator';
import { getHostedSiteStatus } from '@bytecrushed/hosting';
import { openSiteDb, readFullSiteState } from '@bytecrushed/site-db';
import { getDb, sites } from '@/db';
import { checkSuperAdminAccess } from '@/lib/guards';
import { SectionBuilder } from '@/components/SectionBuilder';

export const dynamic = 'force-dynamic';

export default async function AdminBuilderPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guard = await checkSuperAdminAccess();

  if (guard.reason === 'unauthenticated') {
    redirect(`/sign-in?next=/admin/builder/${encodeURIComponent(slug)}`);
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
            {guard.detail || 'You do not have permission to access the Studio Builder.'}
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
  const site = db.select().from(sites).where(eq(sites.slug, slug)).get();
  if (!site) {
    notFound();
  }

  const siteDir = resolveSiteDir(site.slug);
  const dbPath = path.join(siteDir, 'data', 'site.db');
  if (!fs.existsSync(dbPath)) {
    generateClientSite({
      slug: site.slug,
      name: site.name,
      industry: site.industry === 'general' ? 'trade' : site.industry
    });
  }

  const handle = openSiteDb(dbPath);
  let initialState;
  try {
    initialState = readFullSiteState(handle);
  } finally {
    handle.close();
  }

  const initialRuntime = getHostedSiteStatus(site.slug);

  return (
    <SectionBuilder
      site={{
        id: site.id,
        slug: site.slug,
        name: site.name,
        industry: site.industry,
        status: site.status,
        planTier: site.planTier,
        isTemplate: Boolean(site.isTemplate)
      }}
      initialState={initialState}
      initialRuntime={initialRuntime}
    />
  );
}

import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { readFullSiteState } from '@bytecrushed/site-db';
import { getDb, sites } from '@/db';
import { getServerAuthContext } from '@/lib/guards';
import { withPortalSiteDb } from '@/lib/site-access';
import { stagingCookieName, verifyStagingToken } from '@/lib/staging';
import { StagingPasscodeGate, StagingReviewShell } from '@/components/StagingPreviewClient';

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
  const cookieStore = await cookies();
  const token = cookieStore.get(stagingCookieName(site.slug))?.value;
  const isSuperAdmin = user?.role === 'super_admin';
  const unlocked = isSuperAdmin || verifyStagingToken(token, site.slug, site.stagingPasscodeHash);

  if (!unlocked) {
    return <StagingPasscodeGate slug={site.slug} siteName={site.name} />;
  }

  const state = withPortalSiteDb(site, (handle) => readFullSiteState(handle));

  return (
    <StagingReviewShell
      slug={site.slug}
      siteName={site.name}
      initialApprovedAt={site.approvedForLaunchAt ? site.approvedForLaunchAt.toISOString() : null}
      state={state}
    />
  );
}

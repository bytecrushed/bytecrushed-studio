import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { desc, eq } from 'drizzle-orm';
import { ShieldAlert } from 'lucide-react';
import { readFullSiteState } from '@bytecrushed/site-db';
import { backups, getDb } from '@/db';
import { checkPortalSiteAccess, withPortalSiteDb } from '@/lib/site-access';
import { PortalWorkspace } from '@/components/portal/PortalWorkspace';
import { listUserSites } from '@/lib/guards';

export const dynamic = 'force-dynamic';

export default async function PortalSitePage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const access = await checkPortalSiteAccess(slug);

  if (!access.ok) {
    if (access.status === 401) {
      redirect(`/sign-in?next=/workspace/${encodeURIComponent(slug)}`);
    }
    if (access.status === 404) {
      notFound();
    }
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <div className="bc-surface rounded-xl p-8">
          <ShieldAlert className="mx-auto h-8 w-8 text-[var(--danger)]" />
          <h1 className="font-display mt-3 text-3xl text-[var(--ink)]">Access Restricted</h1>
          <p className="mt-2 text-sm text-[var(--ink-muted)]">{access.error}</p>
          <Link href="/workspace" className="bc-btn-primary mt-6 inline-flex">
            Back to Workspace
          </Link>
        </div>
      </div>
    );
  }

  const data = withPortalSiteDb(access.site, (handle) => {
    const state = readFullSiteState(handle);
    const { sqlite } = handle;
    const counts = {
      pages: state.pages.length,
      products: sqlite.prepare('SELECT COUNT(*) AS c FROM products').get().c,
      orders: sqlite.prepare('SELECT COUNT(*) AS c FROM orders').get().c,
      revenueGbp: Number(
        sqlite.prepare("SELECT COALESCE(SUM(total), 0) AS s FROM orders WHERE status IN ('paid','shipped','completed')").get().s || 0
      ),
      bookings: sqlite.prepare('SELECT COUNT(*) AS c FROM bookings').get().c,
      enquiries: sqlite.prepare('SELECT COUNT(*) AS c FROM contact_submissions').get().c,
      subscribers: sqlite.prepare('SELECT COUNT(*) AS c FROM newsletter_subscribers').get().c,
      blogPosts: sqlite.prepare('SELECT COUNT(*) AS c FROM blog_posts').get().c,
      events: sqlite.prepare('SELECT COUNT(*) AS c FROM events').get().c,
      jobs: sqlite.prepare('SELECT COUNT(*) AS c FROM jobs').get().c,
      mediaAssets: sqlite.prepare('SELECT COUNT(*) AS c FROM media_assets').get().c
    };

    const today = new Date();
    const chart = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date(today);
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - offset);
      const startMs = d.getTime();
      const endMs = startMs + 86400000;
      chart.push({
        day: d.toLocaleDateString('en-GB', { weekday: 'short' }),
        orders: sqlite.prepare('SELECT COUNT(*) AS c FROM orders WHERE created_at >= ? AND created_at < ?').get(startMs, endMs).c,
        enquiries: sqlite.prepare('SELECT COUNT(*) AS c FROM contact_submissions WHERE created_at >= ? AND created_at < ?').get(startMs, endMs).c,
        bookings: sqlite.prepare('SELECT COUNT(*) AS c FROM bookings WHERE created_at >= ? AND created_at < ?').get(startMs, endMs).c
      });
    }
    return { state, counts, chart };
  });

  const db = getDb();
  const recentBackups = db
    .select({
      id: backups.id,
      filename: backups.filename,
      sizeBytes: backups.sizeBytes,
      source: backups.source,
      createdAt: backups.createdAt
    })
    .from(backups)
    .where(eq(backups.siteId, access.site.id))
    .orderBy(desc(backups.createdAt))
    .limit(5)
    .all()
    .map((b) => ({ ...b, createdAt: b.createdAt.toISOString() }));

  return (
    <PortalWorkspace
      key={access.site.slug}
      slug={access.site.slug}
      sites={listUserSites(access.user.id, false).map(({ slug: siteSlug, name }) => ({ slug: siteSlug, name }))}
      initialOverview={{
        ok: true,
        site: {
          id: access.site.id,
          slug: access.site.slug,
          name: access.site.name,
          industry: access.site.industry,
          status: access.site.status,
          planTier: access.site.planTier
        },
        access: {
          role: access.role,
          permissions: access.permissions
        },
        state: data.state,
        counts: data.counts,
        chart: data.chart,
        backups: recentBackups
      }}
    />
  );
}

import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { readFullSiteState } from '@bytecrushed/site-db';
import { backups, getDb } from '@/db';
import { checkPortalSiteAccess, withPortalSiteDb } from '@/lib/site-access';

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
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

    // Build 7-day activity series for Recharts overview chart
    const today = new Date();
    const chart = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date(today);
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - offset);
      const startMs = d.getTime();
      const endMs = startMs + 86400000;
      const dayLabel = d.toLocaleDateString('en-GB', { weekday: 'short' });
      const dayOrders = sqlite
        .prepare('SELECT COUNT(*) AS c FROM orders WHERE created_at >= ? AND created_at < ?')
        .get(startMs, endMs).c;
      const dayEnquiries = sqlite
        .prepare('SELECT COUNT(*) AS c FROM contact_submissions WHERE created_at >= ? AND created_at < ?')
        .get(startMs, endMs).c;
      const dayBookings = sqlite
        .prepare('SELECT COUNT(*) AS c FROM bookings WHERE created_at >= ? AND created_at < ?')
        .get(startMs, endMs).c;
      chart.push({
        day: dayLabel,
        orders: dayOrders,
        enquiries: dayEnquiries,
        bookings: dayBookings
      });
    }

    return { state, counts, chart };
  });

  const platformDb = getDb();
  const recentBackups = platformDb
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

  return NextResponse.json({
    ok: true,
    site: {
      id: access.site.id,
      slug: access.site.slug,
      name: access.site.name,
      industry: access.site.industry,
      status: access.site.status,
      planTier: access.site.planTier,
      projectKind: access.site.projectKind,
      appUrl: access.site.appUrl
    },
    access: {
      role: access.role,
      permissions: access.permissions,
      capabilities: access.capabilities
    },
    state: data.state,
    counts: data.counts,
    chart: data.chart,
    backups: recentBackups
  });
}

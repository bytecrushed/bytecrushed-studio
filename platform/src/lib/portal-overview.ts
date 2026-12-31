import { desc, eq } from 'drizzle-orm';
import { readFullSiteState } from '@bytecrushed/site-db';
import { backups, getDb } from '@/db';
import { syncGuestOrdersForUser } from '@/lib/orders';
import { withPortalSiteDb } from '@/lib/site-access';

export interface ClientOrderSummary {
  id: string;
  businessName: string;
  industry: string;
  presetId: string;
  planTier: string;
  buildPriceGbp: number;
  monthlyPriceGbp: number;
  dueTodayGbp: number;
  paymentStatus: string;
  selectedModules: string[];
  businessSummary: string;
  customRequest: string;
  domainPreference: string;
  isShared: boolean;
  publicSiteSlug: string | null;
  createdAtIso: string;
}

export interface AccountUserSummary {
  name: string;
  email: string;
  emailVerified: boolean;
  role: string;
  twoFactorEnabled: boolean;
}

export function serializeClientOrders(userId: string, email: string): ClientOrderSummary[] {
  return syncGuestOrdersForUser(userId, email).map((ord) => ({
    id: ord.id,
    businessName: ord.businessName,
    industry: ord.industry,
    presetId: ord.presetId,
    planTier: ord.planTier,
    buildPriceGbp: ord.buildPriceGbp,
    monthlyPriceGbp: ord.monthlyPriceGbp,
    dueTodayGbp: ord.dueTodayGbp,
    paymentStatus: ord.paymentStatus,
    selectedModules: Array.isArray(ord.selectedModules) ? ord.selectedModules : [],
    businessSummary: ord.businessSummary || '',
    customRequest: ord.customRequest || '',
    domainPreference: ord.domainPreference || '',
    isShared: Boolean(ord.isShared),
    publicSiteSlug: ord.publicSiteSlug || null,
    createdAtIso: ord.createdAtIso
  }));
}

export function loadPortalSiteOverview(access: {
  site: {
    id: string;
    slug: string;
    name: string;
    industry: string;
    status: string;
    planTier: string;
  };
  role: string;
  permissions: string[];
}) {
  const data = withPortalSiteDb(access.site, (handle) => {
    const state = readFullSiteState(handle);
    const { sqlite } = handle;
    const counts = {
      pages: state.pages.length,
      products: sqlite.prepare('SELECT COUNT(*) AS c FROM products').get().c,
      orders: sqlite.prepare('SELECT COUNT(*) AS c FROM orders').get().c,
      revenueGbp: Number(
        sqlite
          .prepare("SELECT COALESCE(SUM(total), 0) AS s FROM orders WHERE status IN ('paid','shipped','completed')")
          .get().s || 0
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
        orders: sqlite
          .prepare('SELECT COUNT(*) AS c FROM orders WHERE created_at >= ? AND created_at < ?')
          .get(startMs, endMs).c,
        enquiries: sqlite
          .prepare('SELECT COUNT(*) AS c FROM contact_submissions WHERE created_at >= ? AND created_at < ?')
          .get(startMs, endMs).c,
        bookings: sqlite
          .prepare('SELECT COUNT(*) AS c FROM bookings WHERE created_at >= ? AND created_at < ?')
          .get(startMs, endMs).c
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

  return {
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
  };
}

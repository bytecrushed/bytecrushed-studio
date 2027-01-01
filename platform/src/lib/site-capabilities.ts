import { desc, eq } from 'drizzle-orm';
import { getDb, projectOrders, siteDomains, sites } from '@/db';
import { parseOverrides, resolveCapabilities } from '@/lib/capabilities';

/** Resolves a project's Workspace capabilities from its order, email setup and admin overrides. */
export function getSiteCapabilities(site: Pick<typeof sites.$inferSelect, 'id' | 'planTier' | 'projectKind' | 'capabilityOverridesJson'>) {
  const db = getDb();
  const order = db
    .select({ selectedModulesJson: projectOrders.selectedModulesJson, emailSeatsStandard: projectOrders.emailSeatsStandard, emailSeatsPro: projectOrders.emailSeatsPro })
    .from(projectOrders)
    .where(eq(projectOrders.siteId, site.id))
    .orderBy(desc(projectOrders.createdAt))
    .limit(1)
    .get();
  const domain = db.select({ emailEnabled: siteDomains.emailEnabled }).from(siteDomains).where(eq(siteDomains.siteId, site.id)).all();

  let modules: string[] | null = null;
  if (order) {
    try {
      const parsed = JSON.parse(order.selectedModulesJson || '[]');
      modules = Array.isArray(parsed) ? parsed.filter((m): m is string => typeof m === 'string') : [];
    } catch {
      modules = [];
    }
  }

  return resolveCapabilities({
    projectKind: site.projectKind,
    modules,
    planTier: site.planTier,
    emailEnabled: domain.some((d) => d.emailEnabled) || Boolean(order && (order.emailSeatsStandard > 0 || order.emailSeatsPro > 0)),
    overrides: parseOverrides(site.capabilityOverridesJson)
  });
}

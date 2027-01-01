import { desc, eq } from 'drizzle-orm';
import { getDb, projectOrders, siteDomains, sites } from '@/db';
import { parseOverrides, resolveCapabilities } from '@/lib/capabilities';
import { getSiteAddons } from '@/lib/project-billing';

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

  // Add-ons are staff-managed rows. Legacy sites with neither rows nor an order keep everything visible.
  const addons = getSiteAddons(site.id);
  const modules: string[] | null = addons.known || order ? addons.ids : null;

  return resolveCapabilities({
    projectKind: site.projectKind,
    modules,
    emailEnabled: domain.some((d) => d.emailEnabled) || Boolean(order && (order.emailSeatsStandard > 0 || order.emailSeatsPro > 0)),
    overrides: parseOverrides(site.capabilityOverridesJson)
  });
}

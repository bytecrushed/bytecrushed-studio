import fs from 'node:fs';
import path from 'node:path';
import { resolveSiteDir } from '@bytecrushed/generator';
import { buildAddonModulePatch } from '@bytecrushed/recipes';
import { addModulePagesToSiteDb, openSiteDb } from '@bytecrushed/site-db';

/**
 * Adds the public pages and starter content for add-ons switched on after the site was generated.
 * Only touches sites that already have a database, and never changes existing pages.
 */
export function provisionAddonPages(siteSlug: string, addonIds: string[]) {
  const dbPath = path.join(resolveSiteDir(siteSlug), 'data', 'site.db');
  if (!addonIds.length || !fs.existsSync(dbPath)) return { pagesAdded: 0 };

  const handle = openSiteDb(dbPath);
  try {
    const settings = handle.sqlite.prepare('SELECT * FROM site_settings LIMIT 1').get() as Record<string, string> | undefined;
    if (!settings) return { pagesAdded: 0 };
    const existingPageSlugs = (handle.sqlite.prepare('SELECT slug FROM pages').all() as Array<{ slug: string }>).map((r) => r.slug);
    const existingModuleIds = (handle.sqlite.prepare('SELECT DISTINCT module_id FROM page_sections').all() as Array<{ module_id: string }>).map(
      (r) => r.module_id
    );
    const patch = buildAddonModulePatch({
      slug: siteSlug,
      name: settings.business_name,
      industry: settings.industry,
      email: settings.contact_email,
      phone: settings.contact_phone,
      address: settings.address,
      moduleIds: addonIds,
      existingPageSlugs,
      existingModuleIds
    });
    return addModulePagesToSiteDb(handle, patch);
  } finally {
    handle.close();
  }
}

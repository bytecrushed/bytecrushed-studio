export const MODULE_ROUTE_BY_ID = {
  hero: '/hero',
  features: '/features',
  text: '/text',
  stats: '/stats',
  testimonials: '/testimonials',
  team: '/team',
  pricing: '/pricing',
  faq: '/faq',
  cta: '/cta',
  blog: '/blog',
  gallery: '/gallery',
  about: '/about',
  contact: '/contact',
  booking: '/book',
  store: '/shop',
  events: '/events',
  quotes: '/quotes',
  jobs: '/careers',
  login: '/login'
};

const ROUTE_TO_MODULE_ID = Object.fromEntries(
  Object.entries(MODULE_ROUTE_BY_ID).map(([id, href]) => [href, id])
);

const PAGE_MODULE_IDS = Object.keys(MODULE_ROUTE_BY_ID);
const DEFAULT_HOME_MODULE_IDS = new Set(['hero', 'features', 'text', 'stats', 'testimonials', 'team', 'pricing', 'faq', 'cta']);

export function normalizeHomepageConfig(input = null, installedModuleIds = null) {
  const installed = Array.isArray(installedModuleIds) && installedModuleIds.length > 0
    ? new Set(installedModuleIds)
    : null;
  const available = installed
    ? PAGE_MODULE_IDS.filter((id) => installed.has(id))
    : PAGE_MODULE_IDS;

  let source;
  if (input?.mode === 'single-page') {
    source = [];
  } else if (input?.mode === 'multi-page') {
    source = available.filter((id) => !DEFAULT_HOME_MODULE_IDS.has(id));
  } else if (input?.mode === 'custom') {
    source = Array.isArray(input.separatePages) ? input.separatePages : [];
  } else if (Array.isArray(input?.separatePages)) {
    source = input.separatePages;
  } else {
    source = available.filter((id) => !DEFAULT_HOME_MODULE_IDS.has(id));
  }

  const allowed = new Set(available);
  const separatePages = Array.from(
    new Set(source.filter((id) => typeof id === 'string' && id.trim() && allowed.has(id)))
  );
  return { separatePages };
}

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

/**
 * Extract schema-defined defaults for a module's registration config (e.g. default layout, stickyHeader).
 */
export function getSchemaDefaultsForModule(mod) {
  const defaults = {};
  if (isPlainObject(mod?.configSchema)) {
    for (const [key, field] of Object.entries(mod.configSchema)) {
      if (field && field.default !== undefined) {
        defaults[key] = structuredClone(field.default);
      }
    }
  }
  if (mod?.id === 'base' && Array.isArray(mod.layouts) && mod.layouts.length > 0) {
    const headerLayout =
      mod.layouts.find((layout) => (layout.group || 'header') === 'header' && layout.default) ||
      mod.layouts.find((layout) => (layout.group || 'header') === 'header');
    const footerLayout =
      mod.layouts.find((layout) => layout.group === 'footer' && layout.default) ||
      mod.layouts.find((layout) => layout.group === 'footer');
    const mobileLayout =
      mod.layouts.find((layout) => layout.group === 'mobile' && layout.default) ||
      mod.layouts.find((layout) => layout.group === 'mobile');
    if (!defaults.headerLayout && headerLayout?.id) defaults.headerLayout = headerLayout.id;
    if (!defaults.footerLayout && footerLayout?.id) defaults.footerLayout = footerLayout.id;
    if (!defaults.mobileLayout && mobileLayout?.id) defaults.mobileLayout = mobileLayout.id;
  } else if (!defaults.layout && Array.isArray(mod?.layouts) && mod.layouts.length > 0) {
    const defLayout = mod.layouts.find((l) => l.default) || mod.layouts[0];
    if (defLayout?.id) defaults.layout = defLayout.id;
  }
  return defaults;
}

/**
 * Build the seeded data/<moduleId>.json object for a module.
 * Filters stale navigation/footer links if optional modules are not installed.
 */
export function buildModuleSeedData({
  mod,
  projectName = '',
  installedModuleIds = [],
  moduleConfig = {}
}) {
  const merged = structuredClone(mod.defaultConfig || {});

  if (mod.id === 'base') {
    const installedSet = new Set(installedModuleIds);
    const keepHref = (href) => {
      if (!href || href === '/' || href.startsWith('#') || href.startsWith('/#') || href.startsWith('http')) return true;
      const ownerMod = ROUTE_TO_MODULE_ID[href];
      if (ownerMod) return installedSet.has(ownerMod);
      return true;
    };

    const safeName = String(projectName || '').trim();
    merged.header = merged.header || {};
    merged.footer = merged.footer || {};

    if (safeName) {
      merged.header.brandName = safeName;
      merged.footer.copyrightText = `© ${new Date().getFullYear()} ${safeName}. All rights reserved.`;
    }
    if (typeof moduleConfig.stickyHeader === 'boolean') {
      merged.header.sticky = moduleConfig.stickyHeader;
    }
    if (typeof moduleConfig.showSocials === 'boolean') {
      merged.footer.showSocials = moduleConfig.showSocials;
    }
    if (Array.isArray(merged.header.navItems)) {
      merged.header.navItems = merged.header.navItems.filter((item) => keepHref(item.href));
    }
    if (Array.isArray(merged.footer.links)) {
      merged.footer.links = merged.footer.links.filter((link) => keepHref(link.href));
    }
  }

  return merged;
}

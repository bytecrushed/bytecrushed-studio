export const MODULE_ROUTE_BY_ID = {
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

export function normalizeHomepageConfig(input = null) {
  const mode =
    input?.mode === 'single-page' || input?.mode === 'custom' || input?.mode === 'multi-page'
      ? input.mode
      : 'multi-page';
  const separatePages = Array.isArray(input?.separatePages)
    ? Array.from(new Set(input.separatePages.filter((id) => typeof id === 'string' && id.trim())))
    : [];
  return { mode, separatePages };
}

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

export function deepMerge(base, override) {
  if (!isPlainObject(base)) return structuredClone(override);
  if (!isPlainObject(override)) return structuredClone(override !== undefined ? override : base);

  const out = structuredClone(base);
  for (const [key, val] of Object.entries(override)) {
    if (isPlainObject(val) && isPlainObject(out[key])) {
      out[key] = deepMerge(out[key], val);
    } else if (val !== undefined) {
      out[key] = structuredClone(val);
    }
  }
  return out;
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

  if (mod.id === 'home') {
    const installedSet = new Set(installedModuleIds);
    const isHrefAvailable = (href) => {
      if (!href || href === '/' || href.startsWith('#') || href.startsWith('/#') || href.startsWith('http')) return true;
      const ownerMod = ROUTE_TO_MODULE_ID[href];
      if (ownerMod) return installedSet.has(ownerMod);
      return true;
    };

    if (merged.hero) {
      if (merged.hero.primaryCtaHref && !isHrefAvailable(merged.hero.primaryCtaHref)) {
        merged.hero.primaryCtaLabel = '';
        merged.hero.primaryCtaHref = '';
      }
      if (merged.hero.secondaryCtaHref && !isHrefAvailable(merged.hero.secondaryCtaHref)) {
        merged.hero.secondaryCtaLabel = '';
        merged.hero.secondaryCtaHref = '';
      }
    }
    if (merged['media-split']?.ctaHref && !isHrefAvailable(merged['media-split'].ctaHref)) {
      merged['media-split'].ctaLabel = '';
      merged['media-split'].ctaHref = '';
    }
    if (merged['cta-banner']) {
      if (merged['cta-banner'].primaryHref && !isHrefAvailable(merged['cta-banner'].primaryHref)) {
        merged['cta-banner'].primaryLabel = '';
        merged['cta-banner'].primaryHref = '';
      }
      if (merged['cta-banner'].secondaryHref && !isHrefAvailable(merged['cta-banner'].secondaryHref)) {
        merged['cta-banner'].secondaryLabel = '';
        merged['cta-banner'].secondaryHref = '';
      }
    }
  }

  return merged;
}

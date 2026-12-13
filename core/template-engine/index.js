import path from 'node:path';
import { CONFIG_DIR, logWarn, readJson, writeJson } from '../configuration/index.js';
import { discoverModules } from '../module-engine/index.js';
import { DEFAULT_THEME_PALETTE, DEFAULT_THEME_SEEDS } from '../theme-engine/index.js';

const TEMPLATES_FILE = path.join(CONFIG_DIR, 'templates.json');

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

const MODULE_ROUTE_LABELS = {
  blog: 'Blog',
  gallery: 'Gallery',
  about: 'About',
  contact: 'Contact',
  booking: 'Book',
  store: 'Shop',
  events: 'Events',
  quotes: 'Quotes',
  jobs: 'Careers',
  login: 'Account'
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

export function getTemplatePreviewRoutes(template) {
  const routes = [{ label: 'Home', path: '/' }];
  const seen = new Set(['/']);
  const hc = normalizeHomepageConfig(template?.homepageConfig);

  const isModSeparate = (modId) => {
    if (!modId || !MODULE_ROUTE_BY_ID[modId]) return false;
    if (hc.mode === 'single-page') return false;
    if (hc.mode === 'custom') return hc.separatePages.includes(modId);
    return true;
  };

  for (const modId of template?.modules || []) {
    const href = MODULE_ROUTE_BY_ID[modId];
    if (!href) continue;
    const targetPath = isModSeparate(modId) ? href : `/#section-${modId}`;
    if (!seen.has(targetPath)) {
      routes.push({ label: MODULE_ROUTE_LABELS[modId] || modId, path: targetPath });
      seen.add(targetPath);
    }
  }

  return routes;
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

export function validateTemplate(template, modulesById = null) {
  const errors = [];
  if (!isPlainObject(template)) {
    return { valid: false, errors: ['Template must be an object'] };
  }
  if (!template.id || !/^[a-z0-9-]+$/.test(template.id)) {
    errors.push(`Invalid template id "${template.id}": must be lowercase alphanumeric and hyphens`);
  }
  if (!template.name || !String(template.name).trim()) {
    errors.push('Template must define a non-empty "name"');
  }
  if (!Array.isArray(template.modules) || template.modules.length === 0) {
    errors.push('Template must define a non-empty "modules" array');
  }

  const byId = modulesById || new Map(discoverModules().modules.map((m) => [m.id, m]));

  if (Array.isArray(template.modules)) {
    for (const modId of template.modules) {
      if (!byId.has(modId)) {
        errors.push(`Unknown module "${modId}" referenced in template "${template.id}"`);
      }
    }
  }

  if (template.moduleConfig !== undefined) {
    if (!isPlainObject(template.moduleConfig)) {
      errors.push('Template "moduleConfig" must be an object');
    } else {
      for (const [modId, cfg] of Object.entries(template.moduleConfig)) {
        const mod = byId.get(modId);
        if (!mod) {
          errors.push(`moduleConfig references unknown module "${modId}"`);
          continue;
        }
        if (cfg?.layout && Array.isArray(mod.layouts) && mod.layouts.length > 0) {
          const validLayouts = new Set(mod.layouts.map((l) => l.id));
          if (!validLayouts.has(cfg.layout)) {
            errors.push(`Invalid layout "${cfg.layout}" for module "${modId}" in template "${template.id}"`);
          }
        }
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

export function getTemplatesConfig() {
  return readJson(TEMPLATES_FILE, { templates: {} });
}

export function saveTemplatesConfig(config) {
  writeJson(TEMPLATES_FILE, config);
  return config;
}

export function discoverTemplates() {
  const config = getTemplatesConfig();
  const { modules } = discoverModules();
  const byId = new Map(modules.map((m) => [m.id, m]));

  const templates = [];
  const invalid = [];

  for (const raw of Object.values(config.templates || {})) {
    const validation = validateTemplate(raw, byId);
    if (validation.valid) {
      const hasFunctional = raw.modules.some((id) => byId.get(id)?.moduleType === 'functional');
      templates.push({
        ...raw,
        category: raw.category || 'general',
        bestFor: raw.bestFor || '',
        order: typeof raw.order === 'number' ? raw.order : 999,
        themeId: raw.themeId || 'site-theme',
        themeMode: raw.themeMode === 'dark' ? 'dark' : 'light',
        accents: Array.isArray(raw.accents) ? raw.accents : DEFAULT_THEME_SEEDS.accents,
        backgrounds: Array.isArray(raw.backgrounds)
          ? raw.backgrounds
          : DEFAULT_THEME_SEEDS.backgrounds,
        light: isPlainObject(raw.light) ? raw.light : DEFAULT_THEME_PALETTE.light,
        dark: isPlainObject(raw.dark) ? raw.dark : DEFAULT_THEME_PALETTE.dark,
        foundationStyleId: raw.foundationStyleId || 'minimal',
        typeStyleId: raw.typeStyleId || 'editorial-contrast',
        themeTokens: isPlainObject(raw.themeTokens) ? raw.themeTokens : {},
        homepageConfig: normalizeHomepageConfig(raw.homepageConfig),
        moduleConfig: raw.moduleConfig || {},
        moduleData: raw.moduleData || {},
        recommendedFor: Array.isArray(raw.recommendedFor) ? raw.recommendedFor : [],
        hasFunctionalModules: hasFunctional,
        previewRoutes: getTemplatePreviewRoutes(raw)
      });
    } else {
      logWarn(`Invalid site template "${raw?.id || 'unknown'}"`, validation.errors);
      invalid.push({ id: raw?.id || 'unknown', errors: validation.errors });
    }
  }

  templates.sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    return a.name.localeCompare(b.name);
  });

  return { templates, invalid };
}

export function getTemplateById(templateId) {
  if (!templateId) return null;
  const { templates } = discoverTemplates();
  return templates.find((t) => t.id === templateId) || null;
}

export function upsertTemplate(template) {
  const validation = validateTemplate(template);
  if (!validation.valid) {
    throw new Error(`Invalid template: ${validation.errors.join('; ')}`);
  }
  const config = getTemplatesConfig();
  const existing = config.templates?.[template.id];
  if (existing?.builtIn) {
    throw new Error(`Cannot overwrite built-in template "${template.id}"`);
  }
  config.templates = config.templates || {};
  config.templates[template.id] = {
    id: template.id,
    name: String(template.name).trim(),
    category: template.category || 'custom',
    description: String(template.description || '').trim(),
    builtIn: false,
    themeId: template.themeId || 'site-theme',
    themeMode: template.themeMode === 'dark' ? 'dark' : 'light',
    accents: Array.isArray(template.accents) ? template.accents : DEFAULT_THEME_SEEDS.accents,
    backgrounds: Array.isArray(template.backgrounds)
      ? template.backgrounds
      : DEFAULT_THEME_SEEDS.backgrounds,
    light: isPlainObject(template.light) ? template.light : DEFAULT_THEME_PALETTE.light,
    dark: isPlainObject(template.dark) ? template.dark : DEFAULT_THEME_PALETTE.dark,
    foundationStyleId: template.foundationStyleId || 'minimal',
    typeStyleId: template.typeStyleId || 'editorial-contrast',
    themeTokens: isPlainObject(template.themeTokens) ? template.themeTokens : {},
    homepageConfig: normalizeHomepageConfig(template.homepageConfig),
    recommendedFor: Array.isArray(template.recommendedFor) ? template.recommendedFor : [],
    modules: Array.from(new Set(['base', ...template.modules])),
    moduleConfig: isPlainObject(template.moduleConfig) ? template.moduleConfig : {},
    moduleData: isPlainObject(template.moduleData) ? template.moduleData : {}
  };
  saveTemplatesConfig(config);
  return getTemplateById(template.id);
}

export function deleteTemplate(templateId) {
  const config = getTemplatesConfig();
  const target = config.templates?.[templateId];
  if (!target) {
    throw new Error(`Template "${templateId}" not found`);
  }
  if (target.builtIn) {
    throw new Error(`Cannot delete built-in template "${templateId}"`);
  }
  delete config.templates[templateId];
  saveTemplatesConfig(config);
  return { deleted: templateId };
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
 * Build the seeded data/<moduleId>.json object for a module when applying a template.
 * Filters stale navigation/footer links if the user removed optional modules during creation.
 */
export function buildModuleSeedData({
  mod,
  template = null,
  projectName = '',
  installedModuleIds = [],
  moduleConfig = {},
  allModuleConfigs = {}
}) {
  const baseDefaults = structuredClone(mod.defaultConfig || {});
  const templateOverride = template?.moduleData?.[mod.id];
  const merged = templateOverride ? deepMerge(baseDefaults, templateOverride) : baseDefaults;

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

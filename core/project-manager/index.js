import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  PROJECTS_DIR,
  ensureDir,
  logInfo,
  readJson,
  writeJson
} from '../configuration/index.js';
import {
  copyModuleIntoProject,
  getModuleById,
  getModuleDependents,
  readStudioManifest,
  resolveModules,
  sha256
} from '../module-engine/index.js';
import {
  buildModuleSeedData,
  getSchemaDefaultsForModule,
  getTemplateById,
  normalizeHomepageConfig
} from '../template-engine/index.js';
import {
  DEFAULT_THEME_PALETTE,
  DEFAULT_THEME_SEEDS,
  generateThemeColors,
  getFoundationStyle,
  getPalette
} from '../theme-engine/index.js';
function normalizeThemeMode(value, fallback = 'auto') {
  return value === 'light' || value === 'dark' || value === 'auto' ? value : fallback;
}

function decorateProjectTheme(project) {
  const legacyPalette = project.paletteId ? getPalette(project.paletteId) : null;
  return {
    ...project,
    foundationStyleId: project.foundationStyleId || 'minimal',
    typeStyleId: project.typeStyleId || 'editorial-contrast',
    themeAccents: project.themeAccents || DEFAULT_THEME_SEEDS.accents,
    themeBackgrounds: project.themeBackgrounds || DEFAULT_THEME_SEEDS.backgrounds,
    themeLight: project.themeLight || legacyPalette?.light || DEFAULT_THEME_PALETTE.light,
    themeDark: project.themeDark || legacyPalette?.dark || DEFAULT_THEME_PALETTE.dark,
    themeTokens: project.themeTokens || {},
    themeMode: normalizeThemeMode(project.themeMode)
  };
}

export function slugify(input) {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'untitled-project';
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function persistBrandLogoAsset(projectDir, brandLogo) {
  const logo = brandLogo && typeof brandLogo === 'object' ? brandLogo : {};
  const next = {
    url: String(logo.url || '').trim(),
    alt: String(logo.alt || '').trim(),
    includesBrandName: Boolean(logo.includesBrandName)
  };
  const match = next.url.match(
    /^data:(image\/(?:png|jpe?g|webp|gif|svg\+xml));base64,([a-z0-9+/=\s]+)$/i
  );
  if (!match) return next;

  const mime = match[1].toLowerCase();
  const ext =
    {
      'image/png': 'png',
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/webp': 'webp',
      'image/gif': 'gif',
      'image/svg+xml': 'svg'
    }[mime] || 'png';
  const buffer = Buffer.from(match[2].replace(/\s/g, ''), 'base64');
  if (!buffer.length) throw new Error('Logo image could not be read');
  if (buffer.length > 8 * 1024 * 1024) throw new Error('Logo image must be 8 MB or smaller');

  const uploadDir = path.join(projectDir, 'public', 'uploads', 'brand');
  ensureDir(uploadDir);
  const filename = `logo-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(uploadDir, filename), buffer);
  next.url = `/uploads/brand/${filename}`;
  return next;
}

export function getProjectDir(slug) {
  const safeSlug = slugify(slug);
  return path.join(PROJECTS_DIR, safeSlug);
}

export function normalizeProjectModules(modulesMap = {}, preferredOrder = null) {
  const keys = Object.keys(modulesMap || {});
  const keySet = new Set(keys);
  const nonBaseOrder = [];

  // Home is ALWAYS first in site module order when installed
  if (keySet.has('home')) {
    nonBaseOrder.push('home');
  }

  const candidateOrder = Array.isArray(preferredOrder) ? preferredOrder : keys;
  for (const id of candidateOrder) {
    if (id === 'base' || id === 'home') continue;
    if (keySet.has(id) && !nonBaseOrder.includes(id)) {
      nonBaseOrder.push(id);
    }
  }
  for (const id of keys) {
    if (id === 'base' || id === 'home') continue;
    if (!nonBaseOrder.includes(id)) {
      nonBaseOrder.push(id);
    }
  }

  const orderedModules = {};
  if (keySet.has('base')) {
    orderedModules.base = modulesMap.base;
  }
  for (const id of nonBaseOrder) {
    orderedModules[id] = modulesMap[id];
  }

  return { modules: orderedModules, moduleOrder: nonBaseOrder };
}

export function normalizeBusinessDetails(input = null, project = null, fallbackBase = null, fallbackContact = null) {
  const src = input && typeof input === 'object' ? input : {};
  const baseHeader = fallbackBase?.header || {};
  const baseFooter = fallbackBase?.footer || {};
  const contactSettings = fallbackContact?.settings || {};
  const siteTitle = project?.siteSettings?.siteTitle || project?.name || 'Website';
  const defaultBrand = baseHeader.brandName && baseHeader.brandName !== 'Lorem Studio' ? baseHeader.brandName : siteTitle;

  const pickLogo = (logo) => {
    if (!logo || typeof logo !== 'object') return { url: '', alt: '' };
    return {
      url: String(logo.url || '').trim(),
      alt: String(logo.alt || '').trim(),
      includesBrandName: Boolean(logo.includesBrandName)
    };
  };

  const brandLogo =
    src.brandLogo && typeof src.brandLogo === 'object'
      ? pickLogo(src.brandLogo)
      : pickLogo(baseHeader.brandLogo || { url: baseHeader.logoUrl || '', alt: '' });

  const socialLinks = Array.isArray(src.socialLinks)
    ? src.socialLinks
    : Array.isArray(baseFooter.socialLinks)
      ? baseFooter.socialLinks
      : [];

  return {
    businessName: String(src.businessName ?? defaultBrand ?? '').trim() || siteTitle,
    tagline: String(src.tagline ?? baseFooter.brandDescription ?? project?.siteSettings?.tagline ?? '').trim(),
    brandLogo,
    contactEmail: String(src.contactEmail ?? contactSettings.contactEmail ?? baseFooter.contactEmail ?? '').trim(),
    contactPhone: String(src.contactPhone ?? contactSettings.contactPhone ?? baseFooter.contactPhone ?? '').trim(),
    address: String(src.address ?? contactSettings.address ?? baseFooter.address ?? '').trim(),
    openingHours: String(src.openingHours ?? contactSettings.openingHours ?? '').trim(),
    copyrightText:
      String(src.copyrightText ?? baseFooter.copyrightText ?? '').trim() ||
      `© ${new Date().getFullYear()} ${siteTitle}. All rights reserved.`,
    showSocials:
      typeof src.showSocials === 'boolean'
        ? src.showSocials
        : baseFooter.showSocials !== false,
    socialLinks
  };
}

function syncBusinessDetailsToModuleData(projectDir, businessDetails) {
  const baseFile = path.join(projectDir, 'data', 'base.json');
  if (fs.existsSync(baseFile)) {
    const baseData = readJson(baseFile, {});
    writeJson(baseFile, {
      ...baseData,
      header: {
        ...(baseData.header || {}),
        brandName: businessDetails.businessName,
        brandLogo: businessDetails.brandLogo
      },
      footer: {
        ...(baseData.footer || {}),
        brandDescription: businessDetails.tagline,
        contactEmail: businessDetails.contactEmail,
        contactPhone: businessDetails.contactPhone,
        address: businessDetails.address,
        copyrightText: businessDetails.copyrightText,
        showSocials: businessDetails.showSocials,
        socialLinks: businessDetails.socialLinks
      }
    });
  }

  const contactFile = path.join(projectDir, 'data', 'contact.json');
  if (fs.existsSync(contactFile)) {
    const contactData = readJson(contactFile, {});
    writeJson(contactFile, {
      ...contactData,
      settings: {
        ...(contactData.settings || {}),
        contactEmail: businessDetails.contactEmail,
        contactPhone: businessDetails.contactPhone,
        address: businessDetails.address,
        openingHours: businessDetails.openingHours
      }
    });
  }
}

export function listProjects() {
  ensureDir(PROJECTS_DIR);
  const dirs = fs.readdirSync(PROJECTS_DIR, { withFileTypes: true });
  const projects = [];

  for (const dir of dirs) {
    if (!dir.isDirectory()) continue;
    const projectDir = path.join(PROJECTS_DIR, dir.name);
    const projectFile = path.join(projectDir, 'project.json');
    if (!fs.existsSync(projectFile)) continue;
    const data = readJson(projectFile);
    if (data) {
      // Never leak passwordHash to general project listings
      const { ownerAuth, ...safeProject } = data;
      const normalized = normalizeProjectModules(safeProject.modules, safeProject.moduleOrder);
      const baseData = safeProject.businessDetails ? null : readJson(path.join(projectDir, 'data', 'base.json'), null);
      const contactData = safeProject.businessDetails ? null : readJson(path.join(projectDir, 'data', 'contact.json'), null);
      projects.push(
        decorateProjectTheme({
          ...safeProject,
          modules: normalized.modules,
          moduleOrder: normalized.moduleOrder,
          homepageConfig: normalizeHomepageConfig(safeProject.homepageConfig),
          businessDetails: normalizeBusinessDetails(safeProject.businessDetails, safeProject, baseData, contactData)
        })
      );
    }
  }

  projects.sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
  return projects;
}

export function getProject(slug) {
  const projectDir = getProjectDir(slug);
  const projectFile = path.join(projectDir, 'project.json');
  const data = readJson(projectFile);
  if (!data) return null;
  const { ownerAuth, ...safeProject } = data;
  const normalized = normalizeProjectModules(safeProject.modules, safeProject.moduleOrder);
  const baseData = safeProject.businessDetails ? null : readJson(path.join(projectDir, 'data', 'base.json'), null);
  const contactData = safeProject.businessDetails ? null : readJson(path.join(projectDir, 'data', 'contact.json'), null);
  return decorateProjectTheme({
    ...safeProject,
    modules: normalized.modules,
    moduleOrder: normalized.moduleOrder,
    homepageConfig: normalizeHomepageConfig(safeProject.homepageConfig),
    businessDetails: normalizeBusinessDetails(safeProject.businessDetails, safeProject, baseData, contactData),
    projectDir
  });
}

export function createProject({
  name,
  slug,
  description = '',
  templateId = null,
  modules = null,
  moduleOrder = null,
  moduleConfig = {},
  homepageConfig = null,
  foundationStyleId = null,
  typeStyleId = null,
  themeAccents = null,
  themeBackgrounds = null,
  themeLight = null,
  themeDark = null,
  themeTokens = null,
  themeId = null,
  themeMode = null,
  businessDetails = null,
  ownerPassword = 'changeme123'
}) {
  if (!name || !name.trim()) {
    throw new Error('Project name is required');
  }

  let template = null;
  if (templateId) {
    template = getTemplateById(templateId);
    if (!template) {
      throw new Error(`Template "${templateId}" not found`);
    }
  }

  const projectSlug = slug ? slugify(slug) : slugify(name);
  const RESERVED_SLUGS = new Set(['api', 'assets', 'health', 'favicon-ico', 'robots-txt']);
  if (RESERVED_SLUGS.has(projectSlug)) {
    throw new Error(`Project slug "${projectSlug}" is reserved by ByteCrushed Studio`);
  }
  const projectDir = getProjectDir(projectSlug);

  if (fs.existsSync(path.join(projectDir, 'project.json'))) {
    throw new Error(`Project with slug "${projectSlug}" already exists`);
  }

  const requestedModules =
    Array.isArray(modules) && modules.length > 0
      ? modules
      : template
        ? template.modules
        : ['base'];

  const effectiveHomeSections =
    moduleConfig?.home?.sections || template?.moduleConfig?.home?.sections || null;
  const resolved = resolveModules(requestedModules, {
    moduleConfig: effectiveHomeSections ? { home: { sections: effectiveHomeSections } } : moduleConfig
  });
  if (resolved.errors.length > 0) {
    throw new Error(`Module resolution failed: ${resolved.errors.join('; ')}`);
  }

  ensureDir(projectDir);
  ensureDir(path.join(projectDir, 'data'));
  ensureDir(path.join(projectDir, 'modules'));

  const now = new Date().toISOString();
  const trimmedName = name.trim();
  const effectiveThemeId = themeId || template?.themeId || 'site-theme';
  const effectiveFoundationStyleId =
    foundationStyleId || template?.foundationStyleId || 'minimal';
  const effectiveTypeStyleId =
    typeStyleId || template?.typeStyleId || 'editorial-contrast';
  const effectiveThemeMode = normalizeThemeMode(themeMode, 'auto');
  const effectiveThemeAccents =
    themeAccents || template?.accents || DEFAULT_THEME_SEEDS.accents;
  const effectiveThemeBackgrounds =
    themeBackgrounds || template?.backgrounds || DEFAULT_THEME_SEEDS.backgrounds;
  const generatedColors =
    themeAccents || themeBackgrounds
      ? generateThemeColors({
          accents: effectiveThemeAccents,
          backgrounds: effectiveThemeBackgrounds,
          foundation: getFoundationStyle(effectiveFoundationStyleId)
        })
      : null;
  const effectiveThemeLight =
    generatedColors?.light ||
    themeLight ||
    template?.light ||
    DEFAULT_THEME_PALETTE.light;
  const effectiveThemeDark =
    generatedColors?.dark ||
    themeDark ||
    template?.dark ||
    DEFAULT_THEME_PALETTE.dark;
  const effectiveThemeTokens = {
    ...structuredClone(template?.themeTokens || {}),
    ...(themeTokens && typeof themeTokens === 'object' ? structuredClone(themeTokens) : {})
  };
  const installedModules = {};

  for (const mod of resolved.modules) {
    copyModuleIntoProject(mod.id, projectDir);
    const schemaDefaults = getSchemaDefaultsForModule(mod);
    const mergedConfig = {
      ...structuredClone(mod.defaultConfig || {}),
      ...schemaDefaults,
      ...(template?.moduleConfig?.[mod.id] ? structuredClone(template.moduleConfig[mod.id]) : {}),
      ...(moduleConfig?.[mod.id] ? structuredClone(moduleConfig[mod.id]) : {})
    };
    installedModules[mod.id] = {
      id: mod.id,
      name: mod.name,
      version: mod.version,
      required: Boolean(mod.required),
      enabled: true,
      installedAt: now,
      config: mergedConfig
    };

    const seedData = buildModuleSeedData({
      mod,
      template,
      projectName: trimmedName,
      installedModuleIds: resolved.moduleIds,
      moduleConfig: mergedConfig,
      allModuleConfigs: moduleConfig
    });
    writeJson(path.join(projectDir, 'data', `${mod.id}.json`), seedData);
  }

  const normalized = normalizeProjectModules(installedModules, moduleOrder);
  const seededBase = readJson(path.join(projectDir, 'data', 'base.json'), null);
  const seededContact = readJson(path.join(projectDir, 'data', 'contact.json'), null);
  const providedBusinessDetails =
    businessDetails && typeof businessDetails === 'object' ? structuredClone(businessDetails) : {};
  const brandLogo = persistBrandLogoAsset(
    projectDir,
    providedBusinessDetails.brandLogo || seededBase?.header?.brandLogo || null
  );

  const projectConfig = {
    id: projectSlug,
    name: trimmedName,
    slug: projectSlug,
    description: description.trim(),
    templateId: template?.id || null,
    themeId: effectiveThemeId,
    themeMode: effectiveThemeMode,
    foundationStyleId: effectiveFoundationStyleId,
    typeStyleId: effectiveTypeStyleId,
    themeAccents: effectiveThemeAccents,
    themeBackgrounds: effectiveThemeBackgrounds,
    themeLight: effectiveThemeLight,
    themeDark: effectiveThemeDark,
    themeTokens: effectiveThemeTokens,
    homepageConfig: normalizeHomepageConfig(homepageConfig),
    siteSettings: {
      siteTitle: trimmedName,
      tagline: description.trim() || 'Built with ByteCrushed Studio',
      language: 'en'
    },
    businessDetails: normalizeBusinessDetails(
      {
        ...providedBusinessDetails,
        businessName: trimmedName,
        tagline:
          providedBusinessDetails.tagline ||
          description.trim() ||
          seededBase?.footer?.brandDescription ||
          'Built with ByteCrushed Studio',
        brandLogo
      },
      { name: trimmedName, siteSettings: { siteTitle: trimmedName, tagline: description.trim() } },
      seededBase,
      seededContact
    ),
    ownerAuth: {
      passwordHash: hashPassword(ownerPassword),
      role: 'owner'
    },
    moduleOrder: normalized.moduleOrder,
    modules: normalized.modules,
    createdAt: now,
    updatedAt: now,
    lastGeneratedAt: null
  };

  writeJson(path.join(projectDir, 'project.json'), projectConfig);
  logInfo(`Created project "${projectSlug}"${template ? ` from template "${template.id}"` : ''}`);
  return getProject(projectSlug);
}

export function applyTemplateToProject(
  slug,
  { templateId, applyTheme = true, overwriteData = false } = {}
) {
  const projectDir = getProjectDir(slug);
  const projectFile = path.join(projectDir, 'project.json');
  const existing = readJson(projectFile);
  if (!existing) throw new Error(`Project "${slug}" not found`);

  const template = getTemplateById(templateId);
  if (!template) throw new Error(`Template "${templateId}" not found`);

  const existingIds = Object.keys(existing.modules || {});
  const orderedRequested = [
    ...template.modules,
    ...existingIds.filter((id) => !template.modules.includes(id))
  ];
  const effectiveHomeSections =
    template.moduleConfig?.home?.sections || existing.modules?.home?.config?.sections || null;
  const resolved = resolveModules(orderedRequested, {
    moduleConfig: effectiveHomeSections ? { home: { sections: effectiveHomeSections } } : {}
  });
  if (resolved.errors.length > 0) {
    throw new Error(`Module resolution failed: ${resolved.errors.join('; ')}`);
  }

  ensureDir(path.join(projectDir, 'data'));
  ensureDir(path.join(projectDir, 'modules'));

  const now = new Date().toISOString();
  const nextModules = {};
  const addedModules = [];

  for (const mod of resolved.modules) {
    const prev = existing.modules?.[mod.id];
    if (!prev) {
      copyModuleIntoProject(mod.id, projectDir);
      addedModules.push(mod.id);
    }

    const schemaDefaults = getSchemaDefaultsForModule(mod);
    const templateCfg = template.moduleConfig?.[mod.id]
      ? structuredClone(template.moduleConfig[mod.id])
      : {};
    const mergedConfig = prev
      ? { ...schemaDefaults, ...(prev.config || {}), ...templateCfg }
      : { ...structuredClone(mod.defaultConfig || {}), ...schemaDefaults, ...templateCfg };

    nextModules[mod.id] = prev
      ? { ...prev, config: mergedConfig }
      : {
          id: mod.id,
          name: mod.name,
          version: mod.version,
          required: Boolean(mod.required),
          enabled: true,
          installedAt: now,
          config: mergedConfig
        };

    const dataFile = path.join(projectDir, 'data', `${mod.id}.json`);
    if (overwriteData || !fs.existsSync(dataFile)) {
      const seedData = buildModuleSeedData({
        mod,
        template,
        projectName: existing.siteSettings?.siteTitle || existing.name,
        installedModuleIds: resolved.moduleIds,
        moduleConfig: mergedConfig
      });
      writeJson(dataFile, seedData);
    }
  }

  const normalized = normalizeProjectModules(nextModules, existing.moduleOrder);
  existing.modules = normalized.modules;
  existing.moduleOrder = normalized.moduleOrder;
  existing.templateId = template.id;
  if (applyTheme) {
    existing.themeId = template.themeId || existing.themeId;
    existing.foundationStyleId = template.foundationStyleId || existing.foundationStyleId || 'minimal';
    existing.typeStyleId = template.typeStyleId || existing.typeStyleId || 'editorial-contrast';
    existing.themeAccents = template.accents || existing.themeAccents || DEFAULT_THEME_SEEDS.accents;
    existing.themeBackgrounds =
      template.backgrounds || existing.themeBackgrounds || DEFAULT_THEME_SEEDS.backgrounds;
    const generated = generateThemeColors({
      accents: existing.themeAccents,
      backgrounds: existing.themeBackgrounds,
      foundation: getFoundationStyle(existing.foundationStyleId)
    });
    existing.themeLight = generated.light;
    existing.themeDark = generated.dark;
    existing.themeTokens = {
      ...(existing.themeTokens || {}),
      ...(template.themeTokens || {})
    };
    existing.themeMode = template.themeMode || existing.themeMode;
  }
  existing.updatedAt = now;
  writeJson(projectFile, existing);
  logInfo(`Applied template "${template.id}" to project "${slug}"`, { addedModules });

  return {
    project: getProject(slug),
    template,
    addedModules
  };
}

export function updateProject(slug, updates = {}) {
  const projectDir = getProjectDir(slug);
  const projectFile = path.join(projectDir, 'project.json');
  const existing = readJson(projectFile);
  if (!existing) {
    throw new Error(`Project "${slug}" not found`);
  }

  const normalized = normalizeProjectModules(
    existing.modules,
    updates.moduleOrder !== undefined ? updates.moduleOrder : existing.moduleOrder
  );

  const baseData = existing.businessDetails ? null : readJson(path.join(projectDir, 'data', 'base.json'), null);
  const contactData = existing.businessDetails ? null : readJson(path.join(projectDir, 'data', 'contact.json'), null);
  const currentBiz = normalizeBusinessDetails(existing.businessDetails, existing, baseData, contactData);
  const nextBiz = updates.businessDetails
    ? normalizeBusinessDetails(
        { ...currentBiz, ...updates.businessDetails },
        { ...existing, siteSettings: updates.siteSettings ? { ...existing.siteSettings, ...updates.siteSettings } : existing.siteSettings },
        baseData,
        contactData
      )
    : currentBiz;

  const nextThemeId = updates.themeId !== undefined ? updates.themeId : existing.themeId;
  const nextFoundationStyleId =
    updates.foundationStyleId !== undefined
      ? updates.foundationStyleId
      : existing.foundationStyleId || 'minimal';
  const nextThemeAccents =
    updates.themeAccents !== undefined
      ? updates.themeAccents
      : existing.themeAccents || DEFAULT_THEME_SEEDS.accents;
  const nextThemeBackgrounds =
    updates.themeBackgrounds !== undefined
      ? updates.themeBackgrounds
      : existing.themeBackgrounds || DEFAULT_THEME_SEEDS.backgrounds;
  const shouldRegenerateColors =
    updates.themeAccents !== undefined ||
    updates.themeBackgrounds !== undefined ||
    nextFoundationStyleId !== (existing.foundationStyleId || 'minimal');
  const generatedColors = shouldRegenerateColors
    ? generateThemeColors({
        accents: nextThemeAccents,
        backgrounds: nextThemeBackgrounds,
        foundation: getFoundationStyle(nextFoundationStyleId)
      })
    : null;

  const next = {
    ...existing,
    name: updates.name !== undefined ? updates.name : existing.name,
    description: updates.description !== undefined ? updates.description : existing.description,
    themeId: nextThemeId,
    themeMode: normalizeThemeMode(
      updates.themeMode !== undefined ? updates.themeMode : existing.themeMode,
      'auto'
    ),
    foundationStyleId: nextFoundationStyleId,
    typeStyleId:
      updates.typeStyleId !== undefined
        ? updates.typeStyleId
        : existing.typeStyleId || 'editorial-contrast',
    themeAccents: nextThemeAccents,
    themeBackgrounds: nextThemeBackgrounds,
    themeLight:
      generatedColors?.light ||
      (updates.themeLight !== undefined
        ? { ...(existing.themeLight || {}), ...structuredClone(updates.themeLight) }
        : existing.themeLight || DEFAULT_THEME_PALETTE.light),
    themeDark:
      generatedColors?.dark ||
      (updates.themeDark !== undefined
        ? { ...(existing.themeDark || {}), ...structuredClone(updates.themeDark) }
        : existing.themeDark || DEFAULT_THEME_PALETTE.dark),
    themeTokens:
      updates.themeTokens !== undefined
        ? { ...(existing.themeTokens || {}), ...structuredClone(updates.themeTokens) }
        : existing.themeTokens || {},
    moduleOrder: normalized.moduleOrder,
    modules: normalized.modules,
    homepageConfig:
      updates.homepageConfig !== undefined
        ? normalizeHomepageConfig(updates.homepageConfig)
        : normalizeHomepageConfig(existing.homepageConfig),
    siteSettings: updates.siteSettings
      ? { ...existing.siteSettings, ...updates.siteSettings }
      : existing.siteSettings,
    businessDetails: nextBiz,
    updatedAt: new Date().toISOString()
  };

  if (updates.ownerPassword) {
    next.ownerAuth = { ...next.ownerAuth, passwordHash: hashPassword(updates.ownerPassword) };
  }

  writeJson(projectFile, next);
  if (updates.businessDetails) {
    syncBusinessDetailsToModuleData(projectDir, nextBiz);
  }
  return getProject(slug);
}

export function installModuleInProject(slug, moduleId) {
  const projectDir = getProjectDir(slug);
  const projectFile = path.join(projectDir, 'project.json');
  const existing = readJson(projectFile);
  if (!existing) throw new Error(`Project "${slug}" not found`);

  const mod = getModuleById(moduleId);
  if (!mod) throw new Error(`Module "${moduleId}" not found`);

  const currentIds = Object.keys(existing.modules || {});
  const existingHomeSections = existing.modules?.home?.config?.sections || null;
  const resolved = resolveModules([...currentIds, moduleId], {
    moduleConfig: existingHomeSections ? { home: { sections: existingHomeSections } } : {}
  });
  if (resolved.errors.length > 0) {
    throw new Error(resolved.errors.join('; '));
  }

  const now = new Date().toISOString();
  const installReports = [];

  for (const m of resolved.modules) {
    if (!existing.modules[m.id]) {
      const report = copyModuleIntoProject(m.id, projectDir);
      const schemaDefaults = getSchemaDefaultsForModule(m);
      const mergedConfig = {
        ...structuredClone(m.defaultConfig || {}),
        ...schemaDefaults
      };
      existing.modules[m.id] = {
        id: m.id,
        name: m.name,
        version: m.version,
        required: Boolean(m.required),
        enabled: true,
        installedAt: now,
        config: mergedConfig
      };
      const dataFile = path.join(projectDir, 'data', `${m.id}.json`);
      if (!fs.existsSync(dataFile)) {
        const seedData = buildModuleSeedData({
          mod: m,
          template: null,
          projectName: existing.siteSettings?.siteTitle || existing.name,
          installedModuleIds: resolved.moduleIds,
          moduleConfig: mergedConfig
        });
        writeJson(dataFile, seedData);
      }
      installReports.push({ moduleId: m.id, ...report.results });
    }
  }

  const normalized = normalizeProjectModules(existing.modules, existing.moduleOrder);
  existing.modules = normalized.modules;
  existing.moduleOrder = normalized.moduleOrder;
  existing.updatedAt = now;
  writeJson(projectFile, existing);
  return { project: getProject(slug), installReports };
}

export function removeModuleFromProject(slug, moduleId) {
  const projectDir = getProjectDir(slug);
  const projectFile = path.join(projectDir, 'project.json');
  const existing = readJson(projectFile);
  if (!existing) throw new Error(`Project "${slug}" not found`);

  const installed = existing.modules?.[moduleId];
  if (!installed) throw new Error(`Module "${moduleId}" is not installed in "${slug}"`);
  if (installed.required) {
    throw new Error(`Cannot remove required module "${moduleId}"`);
  }

  // Check if any other installed module OR enabled Home section depends on this module
  const dependents = getModuleDependents(existing.modules, moduleId);
  if (dependents.modules.length > 0) {
    const names = dependents.modules.map((m) => `"${m.name}"`).join(', ');
    throw new Error(`Cannot remove "${moduleId}" because installed module(s) ${names} require it`);
  }
  if (dependents.homeSections.length > 0) {
    const names = dependents.homeSections.map((s) => `"${s}"`).join(', ');
    throw new Error(
      `Cannot remove "${moduleId}" because enabled Home section(s) ${names} require it. Disable those Home sections first.`
    );
  }

  delete existing.modules[moduleId];
  const normalized = normalizeProjectModules(existing.modules, existing.moduleOrder);
  existing.modules = normalized.modules;
  existing.moduleOrder = normalized.moduleOrder;
  existing.updatedAt = new Date().toISOString();
  writeJson(projectFile, existing);

  return { project: getProject(slug), removedModuleId: moduleId };
}

export function updateProjectModuleConfig(slug, moduleId, configUpdates) {
  const projectDir = getProjectDir(slug);
  const projectFile = path.join(projectDir, 'project.json');
  const existing = readJson(projectFile);
  if (!existing) throw new Error(`Project "${slug}" not found`);
  if (!existing.modules?.[moduleId]) {
    throw new Error(`Module "${moduleId}" is not installed in "${slug}"`);
  }

  existing.modules[moduleId].config = {
    ...existing.modules[moduleId].config,
    ...configUpdates
  };

  // Seed independent data for extra Home section instances. A duplicated
  // section starts with a copy of its type's content and can then diverge.
  if (moduleId === 'home' && Array.isArray(existing.modules.home.config?.sections)) {
    const homeDataFile = path.join(projectDir, 'data', 'home.json');
    const homeData = readJson(homeDataFile, null);
    if (homeData && typeof homeData === 'object' && !Array.isArray(homeData)) {
      let changed = false;
      for (const section of existing.modules.home.config.sections) {
        const instanceId = section?.id;
        const sectionType = section?.type || instanceId;
        if (!instanceId || !sectionType || instanceId === sectionType) continue;
        if (homeData[instanceId] || !homeData[sectionType]) continue;
        homeData[instanceId] = structuredClone(homeData[sectionType]);
        changed = true;
      }
      if (changed) writeJson(homeDataFile, homeData);
    }
  }

  // If updating Home sections enables a section that requires other modules (e.g. Pricing / CTA Banner -> Contact),
  // automatically install those required modules so links never break.
  if (moduleId === 'home' && Array.isArray(existing.modules.home.config?.sections)) {
    const currentIds = Object.keys(existing.modules || {});
    const resolved = resolveModules(currentIds, {
      moduleConfig: { home: existing.modules.home.config }
    });
    if (resolved.errors.length === 0) {
      const now = new Date().toISOString();
      for (const m of resolved.modules) {
        if (!existing.modules[m.id]) {
          copyModuleIntoProject(m.id, projectDir);
          const schemaDefaults = getSchemaDefaultsForModule(m);
          const mergedConfig = {
            ...structuredClone(m.defaultConfig || {}),
            ...schemaDefaults
          };
          existing.modules[m.id] = {
            id: m.id,
            name: m.name,
            version: m.version,
            required: Boolean(m.required),
            enabled: true,
            installedAt: now,
            config: mergedConfig
          };
          const dataFile = path.join(projectDir, 'data', `${m.id}.json`);
          if (!fs.existsSync(dataFile)) {
            const seedData = buildModuleSeedData({
              mod: m,
              template: null,
              projectName: existing.siteSettings?.siteTitle || existing.name,
              installedModuleIds: resolved.moduleIds,
              moduleConfig: mergedConfig
            });
            writeJson(dataFile, seedData);
          }
        }
      }
      const normalized = normalizeProjectModules(existing.modules, existing.moduleOrder);
      existing.modules = normalized.modules;
      existing.moduleOrder = normalized.moduleOrder;
    }
  }

  existing.updatedAt = new Date().toISOString();
  writeJson(projectFile, existing);
  return getProject(slug);
}

export function deleteProject(slug) {
  const projectDir = getProjectDir(slug);
  if (!fs.existsSync(projectDir)) {
    throw new Error(`Project "${slug}" not found`);
  }
  fs.rmSync(projectDir, { recursive: true, force: true });
  logInfo(`Deleted project "${slug}"`);
  return { deleted: slug };
}

// --- Developer Access: File Inspection & Direct Editing ---

function resolveSafeProjectPath(projectDir, relPath) {
  const normalized = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
  const full = path.resolve(projectDir, normalized);
  if (!full.startsWith(path.resolve(projectDir) + path.sep) && full !== path.resolve(projectDir)) {
    throw new Error('Invalid file path: path traversal is not allowed');
  }
  return { full, rel: path.relative(projectDir, full) };
}

export function listProjectFiles(slug) {
  const projectDir = getProjectDir(slug);
  if (!fs.existsSync(projectDir)) throw new Error(`Project "${slug}" not found`);
  const studioManifest = readStudioManifest(projectDir);
  const results = [];

  function walk(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      const full = path.join(dir, entry.name);
      const rel = path.relative(projectDir, full);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        const trackedHash = studioManifest.files?.[rel];
        let status = 'custom';
        if (trackedHash) {
          const currentHash = sha256(fs.readFileSync(full));
          status = currentHash === trackedHash ? 'generated' : 'modified';
        }
        results.push({
          path: rel,
          size: fs.statSync(full).size,
          status
        });
      }
    }
  }

  walk(projectDir);
  results.sort((a, b) => a.path.localeCompare(b.path));
  return results;
}

export function readProjectFile(slug, relPath) {
  const projectDir = getProjectDir(slug);
  const { full, rel } = resolveSafeProjectPath(projectDir, relPath);
  if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    throw new Error(`File "${rel}" not found`);
  }
  const content = fs.readFileSync(full, 'utf-8');
  const studioManifest = readStudioManifest(projectDir);
  const trackedHash = studioManifest.files?.[rel];
  const currentHash = sha256(Buffer.from(content, 'utf-8'));
  const status = !trackedHash ? 'custom' : currentHash === trackedHash ? 'generated' : 'modified';

  return { path: rel, content, status };
}

export function writeProjectFile(slug, relPath, content) {
  const projectDir = getProjectDir(slug);
  const { full, rel } = resolveSafeProjectPath(projectDir, relPath);
  ensureDir(path.dirname(full));
  fs.writeFileSync(full, content, 'utf-8');
  return { path: rel, saved: true };
}

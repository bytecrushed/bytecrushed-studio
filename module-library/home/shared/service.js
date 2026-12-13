export const DEFAULT_HOME_SECTIONS = [
  { id: 'hero', type: 'hero', enabled: true, layout: 'editorial-frame' },
  { id: 'features', type: 'features', enabled: true, layout: 'feature-wall' },
  { id: 'about', type: 'about', enabled: true, layout: 'story-split' },
  { id: 'images', type: 'images', enabled: false, layout: 'image-grid' },
  { id: 'text', type: 'text', enabled: false, layout: 'text-centered' },
  { id: 'stats', type: 'stats', enabled: false, layout: 'stat-bar' },
  { id: 'testimonials', type: 'testimonials', enabled: false, layout: 'quote-wall' },
  { id: 'team', type: 'team', enabled: false, layout: 'team-grid' },
  { id: 'pricing', type: 'pricing', enabled: false, layout: 'pricing-cards' },
  { id: 'faq', type: 'faq', enabled: false, layout: 'faq-list' },
  { id: 'cta-banner', type: 'cta-banner', enabled: false, layout: 'cta-band' }
];

function getCatalog(ctx) {
  return Array.isArray(ctx.getModule?.('home')?.manifest?.sectionCatalog)
    ? ctx.getModule('home').manifest.sectionCatalog
    : [];
}

function defaultLayoutFor(meta) {
  return meta?.layouts?.find((layout) => layout.default)?.id || meta?.layouts?.[0]?.id || 'default';
}

function normalizeSections(ctx, input) {
  const catalog = getCatalog(ctx);
  const metaByType = new Map(catalog.map((meta) => [meta.id, meta]));
  const knownTypes = new Set([
    ...DEFAULT_HOME_SECTIONS.map((section) => section.type),
    ...metaByType.keys()
  ]);
  const result = [];
  const seenIds = new Set();

  const uniqueId = (baseId, type) => {
    let candidate = baseId || type;
    if (!seenIds.has(candidate)) return candidate;
    let index = 2;
    while (seenIds.has(`${type}-${index}`)) index += 1;
    return `${type}-${index}`;
  };

  for (const item of input || []) {
    // Sections are either present or absent. Disabled legacy entries are
    // treated as removed rather than as hidden sections.
    if (item?.enabled === false) continue;
    const type = item?.type || item?.id;
    if (!type || !knownTypes.has(type)) continue;
    const meta = metaByType.get(type);
    const id = uniqueId(item.id || type, type);
    seenIds.add(id);
    const validLayoutIds = Array.isArray(meta?.layouts) ? new Set(meta.layouts.map((l) => l.id)) : null;
    const layout = item.layout && (!validLayoutIds || validLayoutIds.has(item.layout))
      ? item.layout
      : defaultLayoutFor(meta);
    result.push({
      id,
      type,
      enabled: true,
      layout
    });
  }

  return result;
}

export function getHomeSectionsConfig(ctx) {
  const homeMod = ctx.getModule?.('home');
  const configured = homeMod?.registration?.config?.sections;
  if (Array.isArray(configured)) {
    return normalizeSections(ctx, configured);
  }
  return normalizeSections(
    ctx,
    DEFAULT_HOME_SECTIONS.filter((section) => section.enabled)
  );
}

export function saveHomeSectionsConfig(ctx, sections) {
  if (!Array.isArray(sections)) return getHomeSectionsConfig(ctx);
  const normalized = normalizeSections(ctx, sections);
  if (typeof ctx.saveModuleConfig === 'function') {
    ctx.saveModuleConfig('home', { sections: normalized });
  }
  return normalized;
}

export function getHomeData(ctx) {
  return ctx.readModuleData('home', {});
}

export function saveHomeData(ctx, payload) {
  if (Array.isArray(payload?.__sectionsConfig)) {
    saveHomeSectionsConfig(ctx, payload.__sectionsConfig);
  }
  const current = getHomeData(ctx);
  const next = { ...current };
  for (const [sectionId, sectionVal] of Object.entries(payload || {})) {
    if (sectionId === '__sectionsConfig') continue;
    if (sectionVal && typeof sectionVal === 'object' && !Array.isArray(sectionVal)) {
      next[sectionId] = { ...(current[sectionId] || {}), ...sectionVal };
    }
  }
  return ctx.writeModuleData('home', next);
}

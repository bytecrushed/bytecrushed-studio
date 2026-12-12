export function getPagesData(ctx) {
  return ctx.readModuleData('pages', { pages: [] });
}

export function findPublishedPage(ctx, pathname) {
  const data = getPagesData(ctx);
  return (data.pages || []).find((p) => p.published !== false && p.slug === pathname) || null;
}

export function savePagesList(ctx, pages) {
  return ctx.writeModuleData('pages', { pages });
}

export function upsertPage(ctx, pageInput) {
  const data = getPagesData(ctx);
  const pages = [...(data.pages || [])];
  let slug = String(pageInput.slug || '/').trim();
  if (!slug.startsWith('/')) slug = '/' + slug;

  const id = pageInput.id || 'page-' + Date.now();
  const idx = pages.findIndex((p) => p.id === id);
  const existing = idx >= 0 ? pages[idx] : {};

  const record = {
    id,
    title: String(pageInput.title ?? existing.title ?? 'Untitled').trim(),
    slug,
    eyebrow: String(pageInput.eyebrow ?? existing.eyebrow ?? ''),
    heading: String(pageInput.heading ?? existing.heading ?? pageInput.title ?? ''),
    subheading: String(pageInput.subheading ?? existing.subheading ?? ''),
    body: String(pageInput.body ?? existing.body ?? ''),
    ctaLabel: String(pageInput.ctaLabel ?? existing.ctaLabel ?? ''),
    ctaHref: String(pageInput.ctaHref ?? existing.ctaHref ?? ''),
    secondaryCtaLabel: String(pageInput.secondaryCtaLabel ?? existing.secondaryCtaLabel ?? ''),
    secondaryCtaHref: String(pageInput.secondaryCtaHref ?? existing.secondaryCtaHref ?? ''),
    featureImage: pageInput.featureImage ?? existing.featureImage ?? { url: '', alt: '' },
    supportingImage: pageInput.supportingImage ?? existing.supportingImage ?? { url: '', alt: '' },
    published: pageInput.published !== undefined ? pageInput.published !== false : existing.published !== false,
    showInNav: pageInput.showInNav !== undefined ? pageInput.showInNav !== false : existing.showInNav !== false,
    order: idx >= 0 ? existing.order : pages.length
  };

  if (idx >= 0) pages[idx] = record;
  else pages.push(record);

  savePagesList(ctx, pages);
  return record;
}

export function deletePage(ctx, id) {
  const data = getPagesData(ctx);
  const pages = (data.pages || []).filter((p) => p.id !== id);
  savePagesList(ctx, pages);
  return { deleted: id };
}

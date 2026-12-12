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

  const record = {
    id,
    title: String(pageInput.title || 'Untitled').trim(),
    slug,
    layout: pageInput.layout === 'hero' ? 'hero' : 'default',
    heading: String(pageInput.heading || pageInput.title || ''),
    subheading: String(pageInput.subheading || ''),
    body: String(pageInput.body || ''),
    ctaLabel: String(pageInput.ctaLabel || ''),
    ctaHref: String(pageInput.ctaHref || ''),
    published: pageInput.published !== false,
    showInNav: pageInput.showInNav !== false,
    order: idx >= 0 ? pages[idx].order : pages.length
  };

  if (idx >= 0) {
    pages[idx] = record;
  } else {
    pages.push(record);
  }
  savePagesList(ctx, pages);
  return record;
}

export function deletePage(ctx, id) {
  const data = getPagesData(ctx);
  const pages = (data.pages || []).filter((p) => p.id !== id);
  savePagesList(ctx, pages);
  return { deleted: id };
}

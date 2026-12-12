export function getBaseData(ctx) {
  const siteTitle = ctx.project?.siteSettings?.siteTitle || ctx.project?.name || 'Website';
  const defaults = {
    header: {
      brandName: siteTitle,
      logoUrl: '',
      sticky: true,
      showCta: true,
      ctaLabel: 'Contact Us',
      ctaHref: '/contact',
      navItems: []
    },
    footer: {
      brandDescription: '',
      copyrightText: `© ${new Date().getFullYear()} ${siteTitle}. All rights reserved.`,
      contactEmail: '',
      contactPhone: '',
      address: '',
      showSocials: true,
      links: [],
      socialLinks: []
    }
  };
  return ctx.readModuleData('base', defaults);
}

export function saveBaseData(ctx, payload) {
  const current = getBaseData(ctx);
  const next = {
    header: payload.header ? { ...current.header, ...payload.header } : current.header,
    footer: payload.footer ? { ...current.footer, ...payload.footer } : current.footer
  };
  return ctx.writeModuleData('base', next);
}

/**
 * Integrates navigation items from Base config with routes registered by
 * installed modules (Pages, Blog, Gallery, Contact, etc.).
 */
export function getEffectiveNavigation(ctx) {
  const { header } = getBaseData(ctx);
  const items = [...(header?.navItems || [])];
  const existingHrefs = new Set(items.map((i) => i.href));

  if (ctx.getModule('pages')) {
    const pagesData = ctx.readModuleData('pages', { pages: [] });
    const navPages = (pagesData.pages || [])
      .filter((p) => p.published !== false && p.showInNav)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    for (const page of navPages) {
      if (!existingHrefs.has(page.slug)) {
        items.push({ id: `page-${page.id}`, label: page.title, href: page.slug, children: [] });
        existingHrefs.add(page.slug);
      }
    }
  }

  for (const mod of ctx.modules || []) {
    if (mod.id === 'base' || mod.id === 'pages') continue;
    const modNav = mod.manifest?.navigation || (
      mod.id === 'blog' ? { label: 'Blog', href: '/blog' } :
      mod.id === 'gallery' ? { label: 'Gallery', href: '/gallery' } :
      mod.id === 'contact' ? { label: 'Contact', href: '/contact' } :
      null
    );
    if (modNav && !existingHrefs.has(modNav.href)) {
      items.push({ id: `mod-${mod.id}`, label: modNav.label, href: modNav.href, children: [] });
      existingHrefs.add(modNav.href);
    }
  }

  return items;
}

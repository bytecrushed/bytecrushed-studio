const MODULE_NAV = {
  about: { label: 'About', href: '/about' },
  blog: { label: 'Blog', href: '/blog' },
  gallery: { label: 'Gallery', href: '/gallery' },
  contact: { label: 'Contact', href: '/contact' },
  booking: { label: 'Book', href: '/book' },
  store: { label: 'Shop', href: '/shop' },
  events: { label: 'Events', href: '/events' },
  quotes: { label: 'Quotes', href: '/quotes' },
  jobs: { label: 'Careers', href: '/careers' }
};

export function getBaseData(ctx) {
  const biz = typeof ctx.getBusinessDetails === 'function' ? ctx.getBusinessDetails() : null;
  const siteTitle = biz?.businessName || ctx.project?.siteSettings?.siteTitle || ctx.project?.name || 'Lorem Studio';
  const defaults = {
    header: {
      brandName: siteTitle,
      brandLogo: { url: '', alt: '' },
      sticky: true,
      navItems: []
    },
    footer: {
      brandDescription: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.',
      copyrightText: `© ${new Date().getFullYear()} ${siteTitle}. All rights reserved.`,
      contactEmail: '',
      contactPhone: '',
      address: '',
      showSocials: true,
      links: [],
      socialLinks: []
    }
  };
  const data = ctx.readModuleData('base', defaults);
  if (!biz) return data;
  return {
    ...data,
    header: {
      ...(data.header || {}),
      brandName: biz.businessName || data.header?.brandName || siteTitle,
      brandLogo: (() => {
        const logo =
          biz.brandLogo?.url || biz.brandLogo?.alt
            ? biz.brandLogo
            : data.header?.brandLogo || { url: '', alt: '' };
        return {
          url: logo.url || '',
          alt: logo.alt || '',
          includesBrandName: Boolean(logo.includesBrandName)
        };
      })()
    },
    footer: {
      ...(data.footer || {}),
      brandDescription: biz.tagline || data.footer?.brandDescription || '',
      contactEmail: biz.contactEmail || data.footer?.contactEmail || '',
      contactPhone: biz.contactPhone || data.footer?.contactPhone || '',
      address: biz.address || data.footer?.address || '',
      copyrightText: biz.copyrightText || data.footer?.copyrightText || '',
      showSocials: typeof biz.showSocials === 'boolean' ? biz.showSocials : data.footer?.showSocials !== false,
      socialLinks: Array.isArray(biz.socialLinks) && biz.socialLinks.length > 0 ? biz.socialLinks : (data.footer?.socialLinks || [])
    }
  };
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
 * Resolve installed modules in single-source-of-truth order:
 * Home is ALWAYS first, followed by project.moduleOrder / installed module order.
 */
function getOrderedContentModules(ctx) {
  const mods = (ctx.modules || []).filter((m) => m && m.id !== 'base');
  const byId = new Map(mods.map((m) => [m.id, m]));
  const ordered = [];
  const seen = new Set();

  if (byId.has('home')) {
    ordered.push(byId.get('home'));
    seen.add('home');
  }

  const explicitOrder = Array.isArray(ctx.project?.moduleOrder) ? ctx.project.moduleOrder : [];
  for (const id of explicitOrder) {
    if (id === 'base' || seen.has(id) || !byId.has(id)) continue;
    ordered.push(byId.get(id));
    seen.add(id);
  }

  for (const m of mods) {
    if (!seen.has(m.id)) {
      ordered.push(m);
      seen.add(m.id);
    }
  }

  return ordered;
}

/**
 * Single source of truth for site navigation (Header & Footer).
 * Automatically generated from installed modules in moduleOrder, with Home always first.
 * Home sub-sections never add header items, and Login/Basket render as right-aligned utility buttons.
 */
export function getEffectiveNavigation(ctx) {
  const resolveHref = (href) =>
    typeof ctx.resolveModuleHref === 'function' ? ctx.resolveModuleHref(href) : href;
  const items = [];
  const existingHrefs = new Set();
  const byId = new Map((ctx.modules || []).map((m) => [m && m.id, m]));
  const hasHome = byId.has('home');

  const pushItem = (item) => {
    const resolved = resolveHref(item.href);
    if (existingHrefs.has(resolved)) return;
    existingHrefs.add(resolved);
    items.push({ ...item, href: resolved, children: [] });
  };

  // Home is first in navigation when the Home module is installed.
  if (hasHome) {
    pushItem({ id: 'home', label: 'Home', href: '/' });
  }

  const orderedModules = getOrderedContentModules(ctx);
  let landingAssigned = hasHome;
  for (const mod of orderedModules) {
    // Home is already first; login renders exclusively as a right-aligned header utility button
    if (mod.id === 'home' || mod.id === 'login') continue;

    const modNav = MODULE_NAV[mod.id] || mod.manifest?.nav || null;
    if (!modNav || !modNav.href) continue;
    const label = modNav.label || mod.manifest?.name || mod.id;

    // Without Home, the first content module takes over the "/" landing slot.
    if (!landingAssigned) {
      pushItem({ id: `mod-${mod.id}`, label, href: '/' });
      landingAssigned = true;
      continue;
    }

    pushItem({ id: `mod-${mod.id}`, label, href: modNav.href });
  }

  return items;
}

export function getEffectiveFooterLinks(ctx) {
  return getEffectiveNavigation(ctx).map((item) => ({
    label: item.label,
    href: item.href
  }));
}

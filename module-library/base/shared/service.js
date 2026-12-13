const MODULE_NAV = {
  hero: { label: 'Hero', href: '/hero' },
  features: { label: 'Features', href: '/features' },
  text: { label: 'Text', href: '/text' },
  stats: { label: 'Stats', href: '/stats' },
  testimonials: { label: 'Testimonials', href: '/testimonials' },
  team: { label: 'Team', href: '/team' },
  pricing: { label: 'Pricing', href: '/pricing' },
  faq: { label: 'FAQ', href: '/faq' },
  cta: { label: 'CTA', href: '/cta' },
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
 * Resolve installed modules in single-source-of-truth order.
 */
function getOrderedContentModules(ctx) {
  const mods = (ctx.modules || []).filter((m) => m && m.id !== 'base');
  const byId = new Map(mods.map((m) => [m.id, m]));
  const ordered = [];
  const seen = new Set();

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
 * Installed modules generate navigation items in moduleOrder when they are not
 * placed on Home. Modules placed on Home link to their on-page section.
 */
export function getEffectiveNavigation(ctx, target = 'header') {
  const resolveHref = (href) =>
    typeof ctx.resolveModuleHref === 'function' ? ctx.resolveModuleHref(href) : href;
  const items = [];
  const existingHrefs = new Set();
  const orderedModules = getOrderedContentModules(ctx);
  const hasHomeContent = orderedModules.some(
    (m) => m.id !== 'login' && (typeof ctx.isModuleSeparatePage !== 'function' || !ctx.isModuleSeparatePage(m.id))
  );

  const pushItem = (item) => {
    const resolved = resolveHref(item.href);
    if (existingHrefs.has(resolved)) return;
    existingHrefs.add(resolved);
    items.push({ ...item, href: resolved, children: [] });
  };

  if (hasHomeContent) {
    pushItem({ id: 'home', label: 'Home', href: '/' });
  }

  let landingAssigned = hasHomeContent;
  for (const mod of orderedModules) {
    if (mod.id === 'login') continue;

    const modNav = MODULE_NAV[mod.id] || mod.manifest?.nav || null;
    if (!modNav || !modNav.href) continue;
    const label = modNav.label || mod.manifest?.name || mod.id;
    const config = mod.registration?.config || {};
    const visible = target === 'footer'
      ? config.showInFooter !== false
      : config.showInHeader !== false;

    // Without section modules, the first page module takes over the "/" landing slot.
    if (!landingAssigned) {
      landingAssigned = true;
      if (visible) pushItem({ id: `mod-${mod.id}`, label, href: '/' });
      continue;
    }

    if (visible) pushItem({ id: `mod-${mod.id}`, label, href: modNav.href });
  }

  return items;
}

export function getEffectiveFooterLinks(ctx) {
  return getEffectiveNavigation(ctx, 'footer').map((item) => ({
    label: item.label,
    href: item.href
  }));
}

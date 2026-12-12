export function getBaseData(ctx) {
  const siteTitle = ctx.project?.siteSettings?.siteTitle || ctx.project?.name || 'Lorem Studio';
  const defaults = {
    header: {
      brandName: siteTitle,
      brandLogo: { url: '', alt: '' },
      sticky: true,
      showCta: true,
      ctaLabel: 'Get Started',
      ctaHref: '/contact',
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

export function getEffectiveNavigation(ctx) {
  const { header } = getBaseData(ctx);
  const items = [...(header?.navItems || [])];
  const existingHrefs = new Set(items.map((i) => i.href));

  for (const mod of ctx.modules || []) {
    if (mod.id === 'base') continue;
    const modNav =
      mod.id === 'blog' ? { label: 'Blog', href: '/blog' } :
      mod.id === 'gallery' ? { label: 'Gallery', href: '/gallery' } :
      mod.id === 'contact' ? { label: 'Contact', href: '/contact' } :
      mod.id === 'booking' ? { label: 'Book', href: '/book' } :
      mod.id === 'store' ? { label: 'Shop', href: '/shop' } :
      mod.id === 'events' ? { label: 'Events', href: '/events' } :
      mod.id === 'quotes' ? { label: 'Quotes', href: '/quotes' } :
      mod.id === 'jobs' ? { label: 'Careers', href: '/careers' } :
      mod.id === 'newsletter' ? { label: 'Updates', href: '/newsletter' } :
      mod.id === 'about' ? { label: 'About', href: '/about' } :
      mod.id === 'faq' ? { label: 'FAQ', href: '/faq' } :
      mod.id === 'team' ? { label: 'Team', href: '/team' } :
      mod.id === 'pricing' ? { label: 'Pricing', href: '/pricing' } :
      mod.id === 'login' ? { label: 'Account', href: '/login' } :
      null;
    if (modNav && !existingHrefs.has(modNav.href)) {
      items.push({ id: `mod-${mod.id}`, label: modNav.label, href: modNav.href, children: [] });
      existingHrefs.add(modNav.href);
    }
  }

  return items;
}

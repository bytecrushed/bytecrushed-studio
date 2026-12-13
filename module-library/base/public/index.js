import { getBaseData, getEffectiveFooterLinks, getEffectiveNavigation } from '../shared/service.js';

export function renderHeader({ req, pathname, ctx, ownerNav = null }) {
  const isOwner = Boolean(ownerNav);
  const { header = {} } = getBaseData(ctx);
  const navItems = isOwner ? ownerNav.items || [] : getEffectiveNavigation(ctx);
  const shell = (typeof ctx.getFoundationStyle === 'function' ? ctx.getFoundationStyle() : null)?.shell || {};
  const headerType = isOwner ? 'minimal-bar' : shell.header || 'minimal-bar';
  const isCenteredHeader = !isOwner && ['centered-stack', 'editorial-rule', 'overlay-hero', 'fullscreen'].includes(headerType);
  const isSplitHeader = !isOwner && headerType === 'split-brand';
  const transparentHeader = !isOwner && Boolean(shell.transparentOverHero) && pathname === '/';
  const esc = ctx.escapeHtml;
  const moduleIcon = (item, className = 'bc-public-nav-icon') => {
    if (item?.iconHtml) return item.iconHtml;
    if (isOwner || typeof ctx.renderModuleIcon !== 'function') return '';
    const rawId = String(item?.id || '');
    const moduleId = rawId === 'home' ? 'home' : rawId.startsWith('mod-') ? rawId.slice(4) : '';
    if (!moduleId) return '';
    return ctx.renderModuleIcon(moduleId, className) || '';
  };

  // Only Login (account/sign-in) and Store (basket) may render unique right-aligned header buttons.
  // Home and all other modules appear strictly as standard navigation items.
  const HEADER_UTILITY_MODULES = new Set(['store', 'login']);
  const headerActionParts = [];
  if (!isOwner) {
    for (const mod of ctx.modules || []) {
      if (!HEADER_UTILITY_MODULES.has(mod.id)) continue;
      if (typeof mod.public?.renderHeaderAction === 'function') {
        const part = mod.public.renderHeaderAction({ req, pathname, ctx });
        if (part) headerActionParts.push(part);
      }
    }
  }
  const headerActionsHtml = isOwner
    ? ownerNav.actionsHtml || ''
    : headerActionParts.length
      ? `<div class="bc-header-module-actions">${headerActionParts.join('')}</div>`
      : '';

  const logoUrl = header.brandLogo?.url || header.logoUrl || '';
  const logoAlt = header.brandLogo?.alt || header.brandName || 'Brand';
  const logoIncludesBrandName = Boolean(header.brandLogo?.includesBrandName);
  const brandName = header.brandName || 'Website';

  const brandHref = isOwner ? ownerNav.brandHref || '/manage/settings' : '/';
  const brandHtml = `
    <a href="${esc(brandHref)}" class="bc-brand" aria-label="${esc(brandName)}">
      ${logoUrl ? `<img src="${esc(logoUrl)}" alt="${esc(logoAlt)}" class="bc-brand-img" />` : `<span class="bc-brand-mark" aria-hidden="true"></span>`}
      ${logoUrl && logoIncludesBrandName ? '' : `<span>${esc(brandName)}</span>`}
      ${isOwner ? '<span class="bc-owner-brand-badge">Owner Portal</span>' : ''}
    </a>`;

  const navHtml = navItems
    .map((item) => {
      const isActive = isOwner ? Boolean(item.active) : pathname === item.href;
      const children = Array.isArray(item.children) ? item.children : [];
      if (children.length > 0) {
        const subLinks = children
          .map((c) => `<a href="${esc(c.href)}" class="bc-dropdown-item">${esc(c.label)}</a>`)
          .join('');
        return `<div class="bc-nav-dropdown">
          <a href="${esc(item.href)}" class="bc-nav-link ${isActive ? 'active' : ''}" title="${esc(item.label)}">${moduleIcon(item)}<span class="bc-nav-label">${esc(item.label)}</span><span class="bc-nav-caret">▾</span></a>
          <div class="bc-dropdown-menu">${subLinks}</div>
        </div>`;
      }
      return `<a href="${esc(item.href)}" class="bc-nav-link ${isActive ? 'active' : ''}" title="${esc(item.label)}">${moduleIcon(item)}<span class="bc-nav-label">${esc(item.label)}</span></a>`;
    })
    .join('');

  const mobileNavHtml = navItems
    .map(
      (item) =>
        `<a href="${esc(item.href)}" class="bc-mobile-link ${isOwner ? (item.active ? 'active' : '') : pathname === item.href ? 'active' : ''}">${moduleIcon(item)}${esc(item.label)}</a>`
    )
    .join('');
  const mobileExtraHtml = isOwner ? ownerNav.mobileExtraHtml || '' : '';

  const headerInner =
    isCenteredHeader
      ? `
        <div class="bc-container bc-header-centered">
          <div class="bc-header-centered-top">
            ${brandHtml}
            <div class="bc-header-centered-utils">
              ${headerActionsHtml}
              <button type="button" class="bc-hamburger" data-bc-nav-toggle aria-label="Toggle Menu">☰</button>
            </div>
          </div>
          <div class="bc-header-centered-bar">
            <nav class="bc-desktop-nav">${navHtml}</nav>
          </div>
        </div>`
      : `
        <div class="bc-container bc-header-inner ${headerType === 'minimal-bar' ? 'bc-header-minimal' : ''}">
          ${brandHtml}
          <nav class="bc-desktop-nav">${navHtml}</nav>
          <div class="bc-header-right">
            ${headerActionsHtml}
            <button type="button" class="bc-hamburger" data-bc-nav-toggle aria-label="Toggle Menu">☰</button>
          </div>
        </div>`;

  return `
  <style>
    .bc-site-header {
      ${header.sticky !== false && (isOwner || shell.stickyHeader !== false) ? 'position: sticky; top: 0; z-index: 40;' : ''}
      background: hsl(var(--background) / 0.92);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid hsl(var(--border));
    }
    .bc-owner-header-bar .bc-container { max-width: 1600px; margin: 0 auto; padding: 0 1.5rem; }
    .bc-owner-header-bar .bc-header-inner { height: 64px; }
    .bc-owner-header-bar .bc-desktop-nav { gap: 1rem; }
    .bc-owner-header-bar .bc-nav-label,
    .bc-owner-header-bar .bc-nav-caret { display: none; }
    .bc-owner-header-bar .bc-nav-link { padding: 0.25rem; }
    .bc-owner-brand-badge {
      font-size: 0.68rem; font-weight: 600; letter-spacing: 0.02em;
      color: hsl(var(--muted-foreground)); border: 1px solid hsl(var(--border));
      border-radius: 999px; padding: 0.14rem 0.4rem; white-space: nowrap;
    }
    .bc-owner-header-actions { display: flex; align-items: center; gap: 0.5rem; }
    .bc-owner-header-actions .bc-btn { padding: 0.4rem 0.7rem; font-size: 0.8rem; }
    .bc-owner-mobile-signout {
      display: flex; align-items: center; gap: 0.55rem; width: 100%;
      background: transparent; border: 0; padding: 0.4rem 0; cursor: pointer;
      color: hsl(var(--foreground)); font: inherit; font-weight: 500; text-align: left;
    }
    .bc-header-inner { display: flex; align-items: center; justify-content: space-between; height: 72px; gap: 1.5rem; }
    .bc-header-split .bc-desktop-nav { flex: 1; justify-content: center; }
    .bc-header-transparent { background: transparent !important; border-bottom-color: transparent !important; backdrop-filter: none !important; }
    .bc-header-minimal { height: 60px; }
    .bc-header-centered { padding-top: 1rem; padding-bottom: 0.75rem; }
    .bc-header-centered-top { display: flex; align-items: center; justify-content: center; position: relative; margin-bottom: 0.65rem; }
    .bc-header-centered-utils { position: absolute; right: 0; display: flex; align-items: center; gap: 0.5rem; }
    .bc-header-module-actions { display: inline-flex; align-items: center; gap: 0.45rem; }
    .bc-header-centered-bar { display: flex; align-items: center; justify-content: center; gap: 1.75rem; padding-top: 0.5rem; border-top: 1px solid hsl(var(--border) / 0.6); }
    .bc-brand { display: inline-flex; align-items: center; gap: 0.65rem; font-weight: 700; font-size: 1.15rem; letter-spacing: -0.02em; text-decoration: none; color: hsl(var(--foreground)); }
    .bc-brand-img { height: 32px; width: auto; max-width: 140px; object-fit: contain; }
    .bc-brand-mark { width: 10px; height: 10px; border-radius: 3px; background: hsl(var(--primary)); display: inline-block; }
    .bc-desktop-nav { display: flex; align-items: center; gap: 1.5rem; }
    .bc-nav-link { display: inline-flex; align-items: center; gap: 0.4rem; text-decoration: none; color: hsl(var(--muted-foreground)); font-size: 0.925rem; font-weight: 500; transition: color 0.15s ease; }
    .bc-public-nav-icon { width: 1rem; height: 1rem; display: block; flex: 0 0 auto; }
    .bc-nav-label { white-space: nowrap; }
    .bc-nav-caret { font-size: 0.65rem; opacity: 0.7; margin-left: -0.15rem; }
    .bc-nav-link:hover, .bc-nav-link.active { color: hsl(var(--foreground)); }
    .bc-nav-dropdown { position: relative; }
    .bc-dropdown-menu {
      display: none; position: absolute; top: 100%; left: 0; min-width: 190px;
      background: hsl(var(--popover)); border: 1px solid hsl(var(--border));
      border-radius: var(--radius, 0.5rem); padding: 0.4rem; box-shadow: var(--shadow-md);
    }
    .bc-nav-dropdown:hover .bc-dropdown-menu { display: flex; flex-direction: column; }
    .bc-dropdown-item { padding: 0.5rem 0.75rem; text-decoration: none; color: hsl(var(--foreground)); font-size: 0.875rem; border-radius: calc(var(--radius, 0.5rem) - 2px); }
    .bc-dropdown-item:hover { background: hsl(var(--accent)); }
    .bc-header-right { display: flex; align-items: center; gap: 0.75rem; }
    .bc-hamburger {
      display: none; background: transparent; border: 1px solid hsl(var(--border));
      border-radius: var(--radius, 0.5rem); padding: 0.4rem 0.65rem; cursor: pointer;
      color: hsl(var(--foreground)); font-size: 1.1rem;
    }
    .bc-mobile-nav { display: none; flex-direction: column; padding: 0.75rem 1.5rem 1.25rem; border-top: 1px solid hsl(var(--border)); gap: 0.65rem; }
    .bc-mobile-nav.open { display: flex; }
    .bc-mobile-link { display: flex; align-items: center; gap: 0.55rem; text-decoration: none; color: hsl(var(--foreground)); padding: 0.4rem 0; font-weight: 500; }
    .bc-mobile-link .bc-public-nav-icon { width: 1.1rem; height: 1.1rem; }
    @media (max-width: 1200px) {
      .bc-desktop-nav { gap: 0.9rem; }
      .bc-desktop-nav .bc-nav-label,
      .bc-desktop-nav .bc-nav-caret { display: none; }
      .bc-desktop-nav .bc-nav-link { padding: 0.25rem; }
      .bc-desktop-nav .bc-public-nav-icon { width: 1.1rem; height: 1.1rem; }
    }
    @media (max-width: 1100px) {
      .bc-owner-header-bar .bc-desktop-nav { display: none; }
      .bc-owner-header-bar .bc-hamburger { display: inline-flex; }
    }
    @media (max-width: 768px) {
      .bc-desktop-nav, .bc-header-cta, .bc-header-centered-bar { display: none; }
      .bc-header-centered-top { justify-content: space-between; margin-bottom: 0; }
      .bc-header-centered-utils { position: static; }
      .bc-owner-header-actions { display: none; }
      .bc-hamburger { display: inline-flex; }
    }
  </style>
  <header class="bc-site-header ${transparentHeader ? 'bc-header-transparent' : ''} ${isSplitHeader ? 'bc-header-split' : ''} ${isOwner ? 'bc-owner-header-bar' : ''}">
    ${headerInner}
    <nav class="bc-mobile-nav" data-bc-mobile-nav>
      ${mobileNavHtml}
      ${mobileExtraHtml}
    </nav>
  </header>`;
}

export function renderFooter({ ctx }) {
  const { header = {}, footer = {} } = getBaseData(ctx);
  const shell = (typeof ctx.getFoundationStyle === 'function' ? ctx.getFoundationStyle() : null)?.shell || {};
  const footerType = shell.footer || 'editorial-columns';
  const isMinimalFooter = ['minimal-links', 'compact-bar'].includes(footerType);
  const isCenteredFooter = ['centered-editorial', 'wide-brand', 'large-statement'].includes(footerType);
  const esc = ctx.escapeHtml;
  const title = header.brandName || ctx.project?.siteSettings?.siteTitle || ctx.project?.name || 'Website';
  const brandLogoUrl = header.brandLogo?.url || '';
  const brandLogoAlt = header.brandLogo?.alt || title;
  const showFooterTitle = !(brandLogoUrl && header.brandLogo?.includesBrandName);
  const footerLogo = brandLogoUrl
    ? `<img src="${esc(brandLogoUrl)}" alt="${esc(brandLogoAlt)}" style="display:block; max-height:38px; max-width:150px; width:auto; object-fit:contain; margin-bottom:0.65rem;" />`
    : '';
  const footerLogoCentered = brandLogoUrl
    ? `<img src="${esc(brandLogoUrl)}" alt="${esc(brandLogoAlt)}" style="display:block; max-height:38px; max-width:150px; width:auto; object-fit:contain; margin:0 auto 0.75rem;" />`
    : '';

  const footerLinks = getEffectiveFooterLinks(ctx);
  const linksHtml = footerLinks
    .map((l) => `<a href="${esc(l.href)}" class="bc-footer-link">${esc(l.label)}</a>`)
    .join('');

  const socialHtml =
    footer.showSocials !== false
      ? (footer.socialLinks || [])
          .map((s) => `<a href="${esc(s.href)}" target="_blank" rel="noopener" class="bc-footer-link">${esc(s.platform)}</a>`)
          .join('')
      : '';

  let bodyInner = '';
  if (isMinimalFooter) {
    bodyInner = `
      <div class="bc-footer-minimal-top">
        ${footerLogo}
        ${showFooterTitle ? `<div class="bc-footer-title" style="margin:0;">${esc(title)}</div>` : ''}
        <div class="bc-footer-inline-links">${linksHtml}</div>
        <div class="bc-footer-inline-links">${socialHtml}</div>
      </div>`;
  } else if (isCenteredFooter) {
    bodyInner = `
      <div class="bc-footer-editorial">
        ${footerLogoCentered}
        ${showFooterTitle ? `<div class="bc-footer-editorial-brand">${esc(title)}</div>` : ''}
        <p class="bc-muted" style="max-width:48ch; margin:0.5rem auto 1.5rem; font-size:0.95rem;">${esc(footer.brandDescription || '')}</p>
        <div class="bc-footer-inline-links" style="justify-content:center; margin-bottom:1.5rem;">${linksHtml}</div>
        ${socialHtml ? `<div class="bc-footer-inline-links" style="justify-content:center;">${socialHtml}</div>` : ''}
      </div>`;
  } else {
    bodyInner = `
      <div class="bc-footer-grid">
        <div class="bc-footer-col">
          ${footerLogo}
          ${showFooterTitle ? `<div class="bc-footer-title">${esc(title)}</div>` : ''}
          <p class="bc-muted" style="margin:0; font-size:0.9rem; line-height:1.6;">${esc(footer.brandDescription || '')}</p>
        </div>
        <div class="bc-footer-col">
          <div class="bc-footer-title">Navigation</div>
          ${linksHtml}
        </div>
        <div class="bc-footer-col">
          <div class="bc-footer-title">Contact</div>
          ${footer.contactEmail ? `<span class="bc-muted" style="font-size:0.9rem;">${esc(footer.contactEmail)}</span>` : ''}
          ${footer.contactPhone ? `<span class="bc-muted" style="font-size:0.9rem;">${esc(footer.contactPhone)}</span>` : ''}
          ${footer.address ? `<span class="bc-muted" style="font-size:0.9rem;">${esc(footer.address)}</span>` : ''}
        </div>
        ${socialHtml ? `<div class="bc-footer-col"><div class="bc-footer-title">Connect</div>${socialHtml}</div>` : ''}
      </div>`;
  }

  return `
  <style>
    .bc-site-footer { border-top: 1px solid hsl(var(--border)); background: hsl(var(--muted) / 0.35); padding: 4rem 0 2.25rem; margin-top: auto; }
    .bc-footer-grid { display: grid; grid-template-columns: 1.5fr 1fr 1.1fr 0.9fr; gap: 2.5rem; margin-bottom: 2.5rem; }
    .bc-footer-title { font-weight: 600; font-size: 0.95rem; margin-bottom: 0.85rem; letter-spacing: -0.01em; }
    .bc-footer-col { display: flex; flex-direction: column; gap: 0.5rem; }
    .bc-footer-link { color: hsl(var(--muted-foreground)); text-decoration: none; font-size: 0.9rem; transition: color 0.15s ease; }
    .bc-footer-link:hover { color: hsl(var(--foreground)); }
    .bc-footer-minimal-top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 1.25rem; margin-bottom: 2rem; }
    .bc-footer-inline-links { display: flex; flex-wrap: wrap; gap: 1.25rem; }
    .bc-footer-editorial { text-align: center; padding-bottom: 2rem; }
    .bc-footer-editorial-brand { font-size: clamp(1.5rem, 3vw, 2.25rem); font-weight: 700; letter-spacing: -0.02em; }
    .bc-footer-bottom {
      padding-top: 1.5rem; border-top: 1px solid hsl(var(--border));
      display: flex; justify-content: space-between; flex-wrap: wrap; gap: 1rem;
      font-size: 0.85rem; color: hsl(var(--muted-foreground));
    }
    @media (max-width: 860px) { .bc-footer-grid { grid-template-columns: 1fr 1fr; } }
    @media (max-width: 540px) { .bc-footer-grid { grid-template-columns: 1fr; } }
  </style>
  <footer class="bc-site-footer">
    <div class="bc-container">
      ${bodyInner}
      <div class="bc-footer-bottom">
        <span>${esc(footer.copyrightText || '')}</span>
      </div>
    </div>
  </footer>`;
}

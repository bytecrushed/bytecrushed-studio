import { getBaseData, getEffectiveNavigation } from '../shared/service.js';

export function renderHeader({ pathname, ctx }) {
  const { header = {} } = getBaseData(ctx);
  const navItems = getEffectiveNavigation(ctx);
  const layout = ctx.getModuleLayout('base');
  const esc = ctx.escapeHtml;

  const logoUrl = header.brandLogo?.url || header.logoUrl || '';
  const logoAlt = header.brandLogo?.alt || header.brandName || 'Brand';

  const brandHtml = `
    <a href="/" class="bc-brand">
      ${logoUrl ? `<img src="${esc(logoUrl)}" alt="${esc(logoAlt)}" class="bc-brand-img" />` : `<span class="bc-brand-mark" aria-hidden="true"></span>`}
      <span>${esc(header.brandName || 'Website')}</span>
    </a>`;

  const navHtml = navItems
    .map((item) => {
      const isActive = pathname === item.href;
      const children = Array.isArray(item.children) ? item.children : [];
      if (children.length > 0) {
        const subLinks = children
          .map((c) => `<a href="${esc(c.href)}" class="bc-dropdown-item">${esc(c.label)}</a>`)
          .join('');
        return `<div class="bc-nav-dropdown">
          <a href="${esc(item.href)}" class="bc-nav-link ${isActive ? 'active' : ''}">${esc(item.label)} ▾</a>
          <div class="bc-dropdown-menu">${subLinks}</div>
        </div>`;
      }
      return `<a href="${esc(item.href)}" class="bc-nav-link ${isActive ? 'active' : ''}">${esc(item.label)}</a>`;
    })
    .join('');

  const mobileNavHtml = navItems
    .map((item) => `<a href="${esc(item.href)}" class="bc-mobile-link ${pathname === item.href ? 'active' : ''}">${esc(item.label)}</a>`)
    .join('');

  const ctaHtml =
    header.showCta && header.ctaLabel
      ? `<a href="${esc(header.ctaHref || '/contact')}" class="bc-btn bc-btn-primary bc-header-cta">${esc(header.ctaLabel)}</a>`
      : '';

  const headerInner =
    layout === 'centered-editorial'
      ? `
        <div class="bc-container bc-header-centered">
          <div class="bc-header-centered-top">
            ${brandHtml}
            <button type="button" class="bc-hamburger" data-bc-nav-toggle aria-label="Toggle Menu">☰</button>
          </div>
          <div class="bc-header-centered-bar">
            <nav class="bc-desktop-nav">${navHtml}</nav>
            ${ctaHtml}
          </div>
        </div>`
      : `
        <div class="bc-container bc-header-inner ${layout === 'minimal-bar' ? 'bc-header-minimal' : ''}">
          ${brandHtml}
          <nav class="bc-desktop-nav">${navHtml}</nav>
          <div class="bc-header-right">
            ${ctaHtml}
            <button type="button" class="bc-hamburger" data-bc-nav-toggle aria-label="Toggle Menu">☰</button>
          </div>
        </div>`;

  return `
  <style>
    .bc-site-header {
      ${header.sticky !== false ? 'position: sticky; top: 0; z-index: 40;' : ''}
      background: hsl(var(--background) / 0.92);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid hsl(var(--border));
    }
    .bc-header-inner { display: flex; align-items: center; justify-content: space-between; height: 72px; gap: 1.5rem; }
    .bc-header-minimal { height: 60px; }
    .bc-header-centered { padding-top: 1rem; padding-bottom: 0.75rem; }
    .bc-header-centered-top { display: flex; align-items: center; justify-content: center; position: relative; margin-bottom: 0.65rem; }
    .bc-header-centered-top .bc-hamburger { position: absolute; right: 0; }
    .bc-header-centered-bar { display: flex; align-items: center; justify-content: center; gap: 1.75rem; padding-top: 0.5rem; border-top: 1px solid hsl(var(--border) / 0.6); }
    .bc-brand { display: inline-flex; align-items: center; gap: 0.65rem; font-weight: 700; font-size: 1.15rem; letter-spacing: -0.02em; text-decoration: none; color: hsl(var(--foreground)); }
    .bc-brand-img { height: 32px; width: auto; max-width: 140px; object-fit: contain; }
    .bc-brand-mark { width: 10px; height: 10px; border-radius: 3px; background: hsl(var(--primary)); display: inline-block; }
    .bc-desktop-nav { display: flex; align-items: center; gap: 1.5rem; }
    .bc-nav-link { text-decoration: none; color: hsl(var(--muted-foreground)); font-size: 0.925rem; font-weight: 500; transition: color 0.15s ease; }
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
    .bc-mobile-link { text-decoration: none; color: hsl(var(--foreground)); padding: 0.4rem 0; font-weight: 500; }
    @media (max-width: 768px) {
      .bc-desktop-nav, .bc-header-cta, .bc-header-centered-bar { display: none; }
      .bc-header-centered-top { justify-content: space-between; margin-bottom: 0; }
      .bc-header-centered-top .bc-hamburger { position: static; }
      .bc-hamburger { display: inline-flex; }
    }
  </style>
  <header class="bc-site-header">
    ${headerInner}
    <nav class="bc-mobile-nav" data-bc-mobile-nav>
      ${mobileNavHtml}
      ${ctaHtml}
    </nav>
  </header>`;
}

export function renderFooter({ ctx }) {
  const { header = {}, footer = {} } = getBaseData(ctx);
  const layout = ctx.getModuleLayout('base');
  const esc = ctx.escapeHtml;
  const title = header.brandName || ctx.project?.siteSettings?.siteTitle || ctx.project?.name || 'Website';

  const linksHtml = (footer.links || [])
    .map((l) => `<a href="${esc(l.href)}" class="bc-footer-link">${esc(l.label)}</a>`)
    .join('');

  const socialHtml =
    footer.showSocials !== false
      ? (footer.socialLinks || [])
          .map((s) => `<a href="${esc(s.href)}" target="_blank" rel="noopener" class="bc-footer-link">${esc(s.platform)}</a>`)
          .join('')
      : '';

  let bodyInner = '';
  if (layout === 'minimal-bar') {
    bodyInner = `
      <div class="bc-footer-minimal-top">
        <div class="bc-footer-title" style="margin:0;">${esc(title)}</div>
        <div class="bc-footer-inline-links">${linksHtml}</div>
        <div class="bc-footer-inline-links">${socialHtml}</div>
      </div>`;
  } else if (layout === 'centered-editorial') {
    bodyInner = `
      <div class="bc-footer-editorial">
        <div class="bc-footer-editorial-brand">${esc(title)}</div>
        <p class="bc-muted" style="max-width:48ch; margin:0.5rem auto 1.5rem; font-size:0.95rem;">${esc(footer.brandDescription || '')}</p>
        <div class="bc-footer-inline-links" style="justify-content:center; margin-bottom:1.5rem;">${linksHtml}</div>
        ${socialHtml ? `<div class="bc-footer-inline-links" style="justify-content:center;">${socialHtml}</div>` : ''}
      </div>`;
  } else {
    bodyInner = `
      <div class="bc-footer-grid">
        <div class="bc-footer-col">
          <div class="bc-footer-title">${esc(title)}</div>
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
        <a href="/manage" class="bc-footer-link">Owner Portal</a>
      </div>
    </div>
  </footer>`;
}

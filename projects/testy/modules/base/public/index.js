import { getBaseData, getEffectiveNavigation } from '../shared/service.js';

export function renderHeader({ pathname, ctx }) {
  const { header = {} } = getBaseData(ctx);
  const navItems = getEffectiveNavigation(ctx);
  const esc = ctx.escapeHtml;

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

  return `
  <style>
    .bc-site-header {
      ${header.sticky !== false ? 'position: sticky; top: 0; z-index: 40;' : ''}
      background: hsl(var(--background) / 0.95);
      backdrop-filter: blur(8px);
      border-bottom: 1px solid hsl(var(--border));
    }
    .bc-header-inner { display: flex; align-items: center; justify-content: space-between; height: 64px; gap: 1rem; }
    .bc-brand { display: inline-flex; align-items: center; gap: 0.6rem; font-weight: 700; font-size: 1.15rem; text-decoration: none; color: hsl(var(--foreground)); }
    .bc-brand img { height: 32px; width: auto; border-radius: 4px; }
    .bc-desktop-nav { display: flex; align-items: center; gap: 1.25rem; }
    .bc-nav-link { text-decoration: none; color: hsl(var(--muted-foreground)); font-size: 0.925rem; font-weight: 500; transition: color 0.15s; }
    .bc-nav-link:hover, .bc-nav-link.active { color: hsl(var(--foreground)); }
    .bc-nav-dropdown { position: relative; }
    .bc-dropdown-menu {
      display: none; position: absolute; top: 100%; left: 0; min-width: 180px;
      background: hsl(var(--popover)); border: 1px solid hsl(var(--border));
      border-radius: var(--radius, 0.5rem); padding: 0.35rem; box-shadow: var(--shadow-md);
    }
    .bc-nav-dropdown:hover .bc-dropdown-menu { display: flex; flex-direction: column; }
    .bc-dropdown-item { padding: 0.45rem 0.75rem; text-decoration: none; color: hsl(var(--foreground)); font-size: 0.875rem; border-radius: calc(var(--radius, 0.5rem) - 2px); }
    .bc-dropdown-item:hover { background: hsl(var(--accent)); }
    .bc-header-right { display: flex; align-items: center; gap: 0.75rem; }
    .bc-hamburger {
      display: none; background: transparent; border: 1px solid hsl(var(--border));
      border-radius: var(--radius, 0.5rem); padding: 0.4rem 0.6rem; cursor: pointer;
      color: hsl(var(--foreground)); font-size: 1.1rem;
    }
    .bc-mobile-nav { display: none; flex-direction: column; padding: 0.75rem 1.25rem 1rem; border-top: 1px solid hsl(var(--border)); gap: 0.5rem; }
    .bc-mobile-nav.open { display: flex; }
    .bc-mobile-link { text-decoration: none; color: hsl(var(--foreground)); padding: 0.4rem 0; font-weight: 500; }
    @media (max-width: 768px) {
      .bc-desktop-nav, .bc-header-cta { display: none; }
      .bc-hamburger { display: inline-flex; }
    }
  </style>
  <header class="bc-site-header">
    <div class="bc-container bc-header-inner">
      <a href="/" class="bc-brand">
        ${header.logoUrl ? `<img src="${esc(header.logoUrl)}" alt="${esc(header.brandName)}" />` : ''}
        <span>${esc(header.brandName || 'Website')}</span>
      </a>
      <nav class="bc-desktop-nav">${navHtml}</nav>
      <div class="bc-header-right">
        ${header.showCta && header.ctaLabel ? `<a href="${esc(header.ctaHref || '/contact')}" class="bc-btn bc-btn-primary bc-header-cta">${esc(header.ctaLabel)}</a>` : ''}
        <button type="button" class="bc-hamburger" data-bc-nav-toggle aria-label="Toggle Menu">☰</button>
      </div>
    </div>
    <nav class="bc-mobile-nav" data-bc-mobile-nav>
      ${mobileNavHtml}
      ${header.showCta && header.ctaLabel ? `<a href="${esc(header.ctaHref || '/contact')}" class="bc-btn bc-btn-primary">${esc(header.ctaLabel)}</a>` : ''}
    </nav>
  </header>`;
}

export function renderFooter({ ctx }) {
  const { footer = {} } = getBaseData(ctx);
  const esc = ctx.escapeHtml;
  const title = ctx.project?.siteSettings?.siteTitle || ctx.project?.name || 'Website';

  const linksHtml = (footer.links || [])
    .map((l) => `<a href="${esc(l.href)}" class="bc-footer-link">${esc(l.label)}</a>`)
    .join('');

  const socialHtml = footer.showSocials !== false
    ? (footer.socialLinks || [])
        .map((s) => `<a href="${esc(s.href)}" target="_blank" rel="noopener" class="bc-footer-link">${esc(s.platform)}</a>`)
        .join('')
    : '';

  return `
  <style>
    .bc-site-footer { border-top: 1px solid hsl(var(--border)); background: hsl(var(--muted) / 0.4); padding: 3rem 0 2rem; margin-top: auto; }
    .bc-footer-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 2rem; margin-bottom: 2rem; }
    .bc-footer-title { font-weight: 700; font-size: 1rem; margin-bottom: 0.75rem; }
    .bc-footer-col { display: flex; flex-direction: column; gap: 0.45rem; }
    .bc-footer-link { color: hsl(var(--muted-foreground)); text-decoration: none; font-size: 0.9rem; }
    .bc-footer-link:hover { color: hsl(var(--foreground)); }
    .bc-footer-bottom {
      padding-top: 1.25rem; border-top: 1px solid hsl(var(--border));
      display: flex; justify-content: space-between; flex-wrap: wrap; gap: 1rem;
      font-size: 0.85rem; color: hsl(var(--muted-foreground));
    }
  </style>
  <footer class="bc-site-footer">
    <div class="bc-container">
      <div class="bc-footer-grid">
        <div class="bc-footer-col">
          <div class="bc-footer-title">${esc(title)}</div>
          <p class="bc-muted" style="margin:0; font-size:0.9rem;">${esc(footer.brandDescription || '')}</p>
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
        ${socialHtml ? `<div class="bc-footer-col"><div class="bc-footer-title">Follow</div>${socialHtml}</div>` : ''}
      </div>
      <div class="bc-footer-bottom">
        <span>${esc(footer.copyrightText || '')}</span>
        <a href="/manage" class="bc-footer-link">Owner Portal</a>
      </div>
    </div>
  </footer>`;
}

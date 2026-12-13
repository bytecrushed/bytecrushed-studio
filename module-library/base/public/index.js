import { getBaseData, getEffectiveFooterLinks, getEffectiveNavigation } from '../shared/service.js';

const HEADER_LAYOUTS = {
  'header-classic': {
    header: 'minimal-bar',
    mobileNav: 'sheet',
    navStyle: 'text-only',
    shellWidth: 'wide',
    stickyHeader: true,
    transparentOverHero: false,
    headerHeight: '64px',
    headerAlign: 'left',
    logoStyle: 'text'
  },
  'header-centered': {
    header: 'centered-stack',
    mobileNav: 'drawer',
    navStyle: 'text-only',
    shellWidth: 'contained',
    stickyHeader: true,
    transparentOverHero: false,
    headerHeight: '92px',
    headerAlign: 'center',
    logoStyle: 'text'
  },
  'header-split': {
    header: 'split-brand',
    mobileNav: 'drawer',
    navStyle: 'both',
    shellWidth: 'full',
    stickyHeader: true,
    transparentOverHero: false,
    headerHeight: '96px',
    headerAlign: 'left',
    logoStyle: 'bold'
  },
  'header-overlay': {
    header: 'overlay-hero',
    mobileNav: 'sheet',
    navStyle: 'icons-only',
    shellWidth: 'full',
    stickyHeader: true,
    transparentOverHero: true,
    headerHeight: '82px',
    headerAlign: 'left',
    logoStyle: 'text'
  },
  'header-utility': {
    header: 'utility-bar',
    mobileNav: 'sheet',
    navStyle: 'adaptive',
    shellWidth: 'full',
    stickyHeader: true,
    transparentOverHero: false,
    headerHeight: '72px',
    headerAlign: 'left',
    logoStyle: 'text'
  },
  'header-masthead': {
    header: 'fullscreen',
    mobileNav: 'fullscreen',
    navStyle: 'text-only',
    shellWidth: 'edge',
    stickyHeader: true,
    transparentOverHero: false,
    headerHeight: '128px',
    headerAlign: 'left',
    logoStyle: 'bold'
  }
};

const FOOTER_LAYOUTS = {
  'footer-none': { footer: 'none', shellWidth: 'contained' },
  'footer-line': { footer: 'line', shellWidth: 'full' },
  'footer-minimal': { footer: 'minimal-links', shellWidth: 'wide' },
  'footer-compact': { footer: 'compact-bar', shellWidth: 'contained' },
  'footer-centered': { footer: 'centered-editorial', shellWidth: 'contained' },
  'footer-statement': { footer: 'large-statement', shellWidth: 'full' },
  'footer-columns': { footer: 'editorial-columns', shellWidth: 'full' },
  'footer-wide': { footer: 'wide-brand', shellWidth: 'full' }
};

const MOBILE_LAYOUTS = {
  'mobile-sheet': { mobileNav: 'sheet' },
  'mobile-drawer': { mobileNav: 'drawer' },
  'mobile-fullscreen': { mobileNav: 'fullscreen' },
  'mobile-bottom': { mobileNav: 'bottom' },
  'mobile-compact': { mobileNav: 'compact' }
};

const DEFAULT_HEADER_LAYOUT = 'header-classic';
const DEFAULT_FOOTER_LAYOUT = 'footer-minimal';
const DEFAULT_MOBILE_LAYOUT = 'mobile-sheet';

const LEGACY_HEADER_LAYOUTS = {
  'foundation-default': DEFAULT_HEADER_LAYOUT,
  'classic-bar': 'header-classic',
  'centered-editorial': 'header-centered',
  'split-statement': 'header-split',
  'overlay-masthead': 'header-overlay',
  'utility-rail': 'header-utility',
  'fullscreen-masthead': 'header-masthead'
};

const LEGACY_FOOTER_LAYOUTS = {
  'foundation-default': DEFAULT_FOOTER_LAYOUT,
  'classic-bar': 'footer-compact',
  'centered-editorial': 'footer-centered',
  'split-statement': 'footer-statement',
  'overlay-masthead': 'footer-wide',
  'utility-rail': 'footer-columns',
  'fullscreen-masthead': 'footer-statement'
};

function normalizeLayoutId(layoutId, group) {
  if (group === 'header' && layoutId === 'header-foundation') return DEFAULT_HEADER_LAYOUT;
  if (group === 'footer' && layoutId === 'footer-foundation') return DEFAULT_FOOTER_LAYOUT;
  if (group === 'mobile' && layoutId === 'mobile-foundation') return DEFAULT_MOBILE_LAYOUT;
  return layoutId;
}

function baseShellConfig(ctx) {
  const mod = typeof ctx.getModule === 'function' ? ctx.getModule('base') : null;
  return mod?.registration?.config || {};
}

function resolveHeaderLayout(ctx) {
  const config = baseShellConfig(ctx);
  const layoutId = normalizeLayoutId(
    config.headerLayout || LEGACY_HEADER_LAYOUTS[config.layout] || DEFAULT_HEADER_LAYOUT,
    'header'
  );
  return HEADER_LAYOUTS[layoutId] || HEADER_LAYOUTS[DEFAULT_HEADER_LAYOUT];
}

function resolveFooterLayout(ctx) {
  const config = baseShellConfig(ctx);
  const layoutId = normalizeLayoutId(
    config.footerLayout || LEGACY_FOOTER_LAYOUTS[config.layout] || DEFAULT_FOOTER_LAYOUT,
    'footer'
  );
  return FOOTER_LAYOUTS[layoutId] || FOOTER_LAYOUTS[DEFAULT_FOOTER_LAYOUT];
}

function resolveMobileLayout(ctx) {
  const config = baseShellConfig(ctx);
  const layoutId = normalizeLayoutId(config.mobileLayout || DEFAULT_MOBILE_LAYOUT, 'mobile');
  return MOBILE_LAYOUTS[layoutId] || null;
}

export function renderHeader({ req, pathname, ctx, ownerNav = null }) {
  const isOwner = Boolean(ownerNav);
  const baseData = getBaseData(ctx);
  const { header = {}, footer = {} } = baseData;
  const navItems = isOwner ? ownerNav.items || [] : getEffectiveNavigation(ctx);
  const headerLayout = !isOwner ? resolveHeaderLayout(ctx) : HEADER_LAYOUTS[DEFAULT_HEADER_LAYOUT];
  const shell = headerLayout;
  const mobileLayout = !isOwner ? resolveMobileLayout(ctx) : null;
  const navStyle = isOwner ? 'adaptive' : shell.navStyle || 'adaptive';
  const shellWidth = isOwner ? 'contained' : shell.shellWidth || 'contained';
  const headerType = isOwner ? 'minimal-bar' : shell.header || 'minimal-bar';
  const isCenteredHeader = !isOwner && ['centered-stack', 'editorial-rule'].includes(headerType);
  const isSplitHeader = !isOwner && headerType === 'split-brand';
  const isUtilityHeader = !isOwner && headerType === 'utility-bar';
  const isFullscreenHeader = !isOwner && headerType === 'fullscreen';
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
  const mobileNavType = isOwner ? 'sheet' : mobileLayout?.mobileNav || shell.mobileNav || 'sheet';
  const overlayMobileNav = ['drawer', 'fullscreen', 'bottom'].includes(mobileNavType);
  const needsBackdrop = ['drawer', 'bottom'].includes(mobileNavType);
  const hamburgerHtml = '<button type="button" class="bc-hamburger" data-bc-nav-toggle aria-label="Toggle Menu">☰</button>';

  const utilityContact = [
    footer.contactEmail ? `<span>${esc(footer.contactEmail)}</span>` : '',
    footer.contactPhone ? `<span>${esc(footer.contactPhone)}</span>` : ''
  ].filter(Boolean).join('');
  const utilitySocial =
    footer.showSocials !== false && Array.isArray(footer.socialLinks)
      ? footer.socialLinks
          .map(
            (social) =>
              `<a href="${esc(social.href)}" target="_blank" rel="noopener" class="bc-header-utility-link">${esc(social.platform)}</a>`
          )
          .join('')
      : '';
  const utilityLeft =
    utilityContact ||
    (footer.brandDescription ? `<span class="bc-header-utility-tagline">${esc(footer.brandDescription)}</span>` : '');
  const showUtility = Boolean(utilityLeft || utilitySocial);

  let headerInner = '';
  if (isUtilityHeader) {
    headerInner = `
      <div class="bc-container bc-header-utility-wrap">
        ${showUtility ? `<div class="bc-header-utility">
          <div class="bc-header-utility-contact">${utilityLeft}</div>
          ${utilitySocial ? `<div class="bc-header-utility-social">${utilitySocial}</div>` : ''}
        </div>` : ''}
        <div class="bc-header-inner bc-header-utility-main">
          ${brandHtml}
          <nav class="bc-desktop-nav">${navHtml}</nav>
          <div class="bc-header-right">
            ${headerActionsHtml}
            ${hamburgerHtml}
          </div>
        </div>
      </div>`;
  } else if (isFullscreenHeader) {
    headerInner = `
      <div class="bc-container bc-header-fullscreen">
        <div class="bc-header-fullscreen-top">
          ${brandHtml}
          <div class="bc-header-right">
            ${headerActionsHtml}
            ${hamburgerHtml}
          </div>
        </div>
        <nav class="bc-desktop-nav bc-header-fullscreen-nav">${navHtml}</nav>
      </div>`;
  } else if (isCenteredHeader) {
    headerInner = `
      <div class="bc-container bc-header-centered">
        <div class="bc-header-centered-top">
          ${brandHtml}
          <div class="bc-header-centered-utils">
            ${headerActionsHtml}
            ${hamburgerHtml}
          </div>
        </div>
        <div class="bc-header-centered-bar">
          <nav class="bc-desktop-nav">${navHtml}</nav>
        </div>
      </div>`;
  } else {
    headerInner = `
      <div class="bc-container bc-header-inner ${headerType === 'minimal-bar' ? 'bc-header-minimal' : ''}">
        ${brandHtml}
        <nav class="bc-desktop-nav">${navHtml}</nav>
        <div class="bc-header-right">
          ${headerActionsHtml}
          ${hamburgerHtml}
        </div>
      </div>`;
  }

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
    .bc-header-editorial-rule .bc-header-centered-bar { border-top: 3px double hsl(var(--border)); padding-top: 0.7rem; }
    .bc-header-editorial-rule .bc-brand { letter-spacing: 0.04em; text-transform: uppercase; font-size: 1rem; }
    .bc-header-utility-wrap { display: flex; flex-direction: column; }
    .bc-header-utility { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 0.45rem 0; border-bottom: 1px solid hsl(var(--border) / 0.6); font-size: 0.74rem; color: hsl(var(--muted-foreground)); }
    .bc-header-utility-contact { display: flex; align-items: center; gap: 1rem; min-width: 0; }
    .bc-header-utility-contact > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .bc-header-utility-tagline { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .bc-header-utility-social { display: flex; align-items: center; gap: 0.85rem; flex-shrink: 0; }
    .bc-header-utility-link { color: hsl(var(--muted-foreground)); text-decoration: none; font-weight: 500; }
    .bc-header-utility-link:hover { color: hsl(var(--foreground)); }
    .bc-header-utility-main { height: 64px; }
    .bc-header-overlay-hero { background: transparent !important; backdrop-filter: none !important; border-bottom-color: transparent !important; }
    .bc-header-fullscreen { padding-top: 1.8rem; padding-bottom: 1.4rem; }
    .bc-header-fullscreen-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 1.5rem; }
    .bc-header-fullscreen .bc-brand { font-size: clamp(2rem, 4.5vw, 3.6rem); font-weight: 800; letter-spacing: -0.045em; line-height: 0.95; }
    .bc-header-fullscreen .bc-brand-img { height: 52px; max-width: 220px; }
    .bc-header-fullscreen .bc-brand-mark { width: 14px; height: 14px; border-radius: 4px; }
    .bc-header-fullscreen-nav { margin-top: 1.5rem; padding-top: 0.9rem; border-top: 1px solid hsl(var(--border)); gap: 1.25rem; flex-wrap: wrap; }
    .bc-header-fullscreen .bc-nav-link { font-size: 0.78rem; letter-spacing: 0.09em; text-transform: uppercase; }
    .bc-brand { display: inline-flex; align-items: center; gap: 0.65rem; font-weight: 700; font-size: 1.15rem; letter-spacing: -0.02em; text-decoration: none; color: hsl(var(--foreground)); }
    .bc-brand-img { height: 32px; width: auto; max-width: 140px; object-fit: contain; }
    .bc-brand-mark { width: 10px; height: 10px; border-radius: 3px; background: hsl(var(--primary)); display: inline-block; }
    .bc-desktop-nav { display: flex; align-items: center; gap: 1.5rem; }
    .bc-nav-link { display: inline-flex; align-items: center; gap: 0.4rem; text-decoration: none; color: hsl(var(--muted-foreground)); font-size: 0.925rem; font-weight: 500; transition: color 0.15s ease; }
    .bc-public-nav-icon { width: 1rem; height: 1rem; display: block; flex: 0 0 auto; }
    .bc-nav-label { white-space: nowrap; }
    .bc-nav-caret { font-size: 0.65rem; opacity: 0.7; margin-left: -0.15rem; }
    .bc-nav-text-only .bc-desktop-nav .bc-public-nav-icon,
    .bc-nav-text-only .bc-mobile-nav .bc-public-nav-icon { display: none; }
    .bc-nav-text-only .bc-nav-link { gap: 0; }
    .bc-nav-icons-only .bc-desktop-nav .bc-nav-label,
    .bc-nav-icons-only .bc-desktop-nav .bc-nav-caret { display: none; }
    .bc-nav-icons-only .bc-desktop-nav .bc-nav-link { padding: 0.25rem; }
    .bc-nav-both .bc-desktop-nav .bc-nav-link { gap: 0.35rem; }
    .bc-shell-width-wide .bc-container { max-width: min(1800px, 100%); }
    .bc-shell-width-full .bc-container { max-width: none; width: 100%; padding-left: 1.25rem; padding-right: 1.25rem; }
    .bc-shell-width-edge .bc-container { max-width: none; width: 100%; padding-left: 0; padding-right: 0; }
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
    .bc-mobile-nav-fullscreen { padding: 4.5rem 2rem 2rem; gap: 1rem; }
    .bc-mobile-nav-fullscreen.open {
      display: flex; position: fixed; inset: 0; z-index: 70;
      background: hsl(var(--background)); overflow-y: auto;
      border-top: 0;
    }
    .bc-mobile-nav-fullscreen .bc-mobile-link { font-size: 1.35rem; font-weight: 650; padding: 0.65rem 0; border-bottom: 1px solid hsl(var(--border) / 0.5); }
    .bc-mobile-nav-drawer.open {
      display: flex; position: fixed; top: 0; right: 0; bottom: 0; z-index: 70;
      width: min(360px, 88vw); padding: 4.5rem 1.5rem 2rem;
      background: hsl(var(--background)); border-left: 1px solid hsl(var(--border));
      border-top: 0; overflow-y: auto;
    }
    .bc-mobile-nav-bottom.open {
      display: flex; position: fixed; left: 0; right: 0; bottom: 0; z-index: 70;
      max-height: 82vh; padding: 3.5rem 1.5rem 2rem;
      background: hsl(var(--background)); border-top: 1px solid hsl(var(--border));
      border-radius: 1.25rem 1.25rem 0 0; overflow-y: auto;
    }
    .bc-mobile-nav-bottom .bc-mobile-nav-close { position: absolute; top: 0.9rem; right: 1rem; }
    .bc-mobile-nav-compact.open {
      display: grid; grid-template-columns: 1fr 1fr; gap: 0.35rem 1rem;
      padding: 0.9rem 1.25rem 1.25rem;
    }
    .bc-mobile-nav-compact .bc-mobile-link { padding: 0.5rem 0; border-bottom: 1px solid hsl(var(--border) / 0.5); }
    .bc-mobile-backdrop { display: none; position: fixed; inset: 0; z-index: 65; background: rgba(0, 0, 0, 0.45); }
    .bc-mobile-nav.open + .bc-mobile-backdrop { display: block; }
    body.bc-mobile-nav-locked { overflow: hidden; }
    .bc-mobile-nav-close {
      position: fixed; top: 1.1rem; right: 1.25rem; z-index: 71;
      width: 42px; height: 42px; border-radius: 9999px;
      border: 1px solid hsl(var(--border)); background: hsl(var(--background));
      color: hsl(var(--foreground)); font-size: 1.4rem; line-height: 1; cursor: pointer;
    }
    .bc-mobile-link { display: flex; align-items: center; gap: 0.55rem; text-decoration: none; color: hsl(var(--foreground)); padding: 0.4rem 0; font-weight: 500; }
    .bc-mobile-link .bc-public-nav-icon { width: 1.1rem; height: 1.1rem; }
    @media (max-width: 1200px) {
      .bc-nav-adaptive .bc-desktop-nav { gap: 0.9rem; }
      .bc-nav-adaptive .bc-desktop-nav .bc-nav-label,
      .bc-nav-adaptive .bc-desktop-nav .bc-nav-caret { display: none; }
      .bc-nav-adaptive .bc-desktop-nav .bc-nav-link { padding: 0.25rem; }
      .bc-nav-adaptive .bc-desktop-nav .bc-public-nav-icon { width: 1.1rem; height: 1.1rem; }
      .bc-nav-both .bc-desktop-nav { gap: 0.7rem; }
      .bc-nav-both .bc-desktop-nav .bc-nav-link { font-size: 0.82rem; }
    }
    @media (max-width: 1024px) {
      .bc-header-module-actions .bc-header-action-label { display: none; }
      .bc-header-module-actions .bc-header-icon-btn { padding: 0 0.55rem; }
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
      .bc-shell-width-edge .bc-container { padding-left: 1rem; padding-right: 1rem; }
      .bc-mobile-nav-compact.open { grid-template-columns: 1fr; }
    }
  </style>
  <header class="bc-site-header bc-header-${headerType} bc-nav-${navStyle} bc-shell-width-${shellWidth} ${transparentHeader ? 'bc-header-transparent' : ''} ${isSplitHeader ? 'bc-header-split' : ''} ${isOwner ? 'bc-owner-header-bar' : ''}">
    ${headerInner}
    <nav class="bc-mobile-nav bc-mobile-nav-${mobileNavType}" data-bc-mobile-nav>
      ${overlayMobileNav ? '<button type="button" class="bc-mobile-nav-close" data-bc-nav-toggle aria-label="Close menu">×</button>' : ''}
      ${mobileNavHtml}
      ${mobileExtraHtml}
    </nav>
    ${needsBackdrop ? '<div class="bc-mobile-backdrop" data-bc-nav-close></div>' : ''}
  </header>`;
}

export function renderFooter({ ctx }) {
  const { header = {}, footer = {} } = getBaseData(ctx);
  const shell = resolveFooterLayout(ctx);
  const shellWidth = shell.shellWidth || 'contained';
  const footerType = shell.footer || 'editorial-columns';
  if (footerType === 'none') return '';
  const isMinimalFooter = footerType === 'minimal-links';
  const isCenteredFooter = footerType === 'centered-editorial';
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
  const footerLogoInline = brandLogoUrl
    ? `<img src="${esc(brandLogoUrl)}" alt="${esc(brandLogoAlt)}" style="display:block; max-height:26px; max-width:110px; width:auto; object-fit:contain;" />`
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
  let showFooterBottom = true;
  if (footerType === 'line') {
    bodyInner = `
      <div class="bc-footer-line">
        <span>${esc(footer.copyrightText || '')}</span>
        <nav class="bc-footer-line-links">${linksHtml}</nav>
      </div>`;
    showFooterBottom = false;
  } else if (footerType === 'compact-bar') {
    bodyInner = `
      <div class="bc-footer-compact">
        <div class="bc-footer-compact-brand">
          ${footerLogo}
          <div>
            ${showFooterTitle ? `<div class="bc-footer-compact-title">${esc(title)}</div>` : ''}
            <p class="bc-footer-compact-desc">${esc(footer.brandDescription || '')}</p>
          </div>
        </div>
        <div class="bc-footer-compact-side">
          <nav class="bc-footer-compact-links">${linksHtml}</nav>
          ${socialHtml ? `<div class="bc-footer-compact-social">${socialHtml}</div>` : ''}
        </div>
      </div>`;
  } else if (footerType === 'large-statement') {
    bodyInner = `
      <div class="bc-footer-statement">
        ${footerLogo}
        ${showFooterTitle ? `<div class="bc-footer-statement-brand">${esc(title)}</div>` : ''}
        <p class="bc-footer-statement-text">${esc(footer.brandDescription || '')}</p>
        <div class="bc-footer-statement-links">${linksHtml}</div>
        ${socialHtml ? `<div class="bc-footer-inline-links" style="margin-top:0.85rem;">${socialHtml}</div>` : ''}
      </div>`;
  } else if (footerType === 'wide-brand') {
    bodyInner = `
      <div class="bc-footer-wide">
        <div class="bc-footer-wide-brand">
          ${footerLogo}
          ${showFooterTitle ? `<div class="bc-footer-wide-title">${esc(title)}</div>` : ''}
        </div>
        <div class="bc-footer-wide-side">
          <p class="bc-muted" style="margin:0; font-size:0.95rem; line-height:1.65;">${esc(footer.brandDescription || '')}</p>
          <div class="bc-footer-inline-links">${linksHtml}</div>
          ${socialHtml ? `<div class="bc-footer-inline-links">${socialHtml}</div>` : ''}
        </div>
      </div>`;
  } else if (isMinimalFooter) {
    bodyInner = `
      <div class="bc-footer-minimal-row">
        ${footerLogoInline}
        ${showFooterTitle ? `<span class="bc-footer-minimal-brand">${esc(title)}</span>` : ''}
        <nav class="bc-footer-inline-links">${linksHtml}</nav>
        <span class="bc-footer-minimal-copy">${esc(footer.copyrightText || '')}</span>
      </div>`;
    showFooterBottom = false;
  } else if (isCenteredFooter) {
    bodyInner = `
      <div class="bc-footer-editorial">
        ${footerLogoCentered}
        ${showFooterTitle ? `<div class="bc-footer-editorial-brand">${esc(title)}</div>` : ''}
        <div class="bc-footer-inline-links" style="justify-content:center; margin:1rem 0;">${linksHtml}</div>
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
    .bc-site-footer.bc-footer-line { padding: 1rem 0; }
    .bc-site-footer.bc-footer-minimal-links { padding: 1.75rem 0 1.5rem; }
    .bc-site-footer.bc-footer-compact-bar { padding: 2.75rem 0 1.75rem; }
    .bc-site-footer.bc-footer-centered-editorial { padding: 3rem 0 2rem; }
    .bc-footer-grid { display: grid; grid-template-columns: 1.5fr 1fr 1.1fr 0.9fr; gap: 2.5rem; margin-bottom: 2.5rem; }
    .bc-footer-title { font-weight: 600; font-size: 0.95rem; margin-bottom: 0.85rem; letter-spacing: -0.01em; }
    .bc-footer-col { display: flex; flex-direction: column; gap: 0.5rem; }
    .bc-footer-link { color: hsl(var(--muted-foreground)); text-decoration: none; font-size: 0.9rem; transition: color 0.15s ease; }
    .bc-footer-link:hover { color: hsl(var(--foreground)); }
    .bc-footer-line { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.75rem 1.5rem; font-size: 0.78rem; color: hsl(var(--muted-foreground)); }
    .bc-footer-line-links { display: flex; flex-wrap: wrap; gap: 1.25rem; }
    .bc-footer-minimal-row { display: flex; align-items: center; flex-wrap: wrap; gap: 0.75rem 1.25rem; font-size: 0.85rem; }
    .bc-footer-minimal-brand { font-weight: 700; }
    .bc-footer-minimal-copy { margin-left: auto; font-size: 0.78rem; color: hsl(var(--muted-foreground)); }
    .bc-footer-inline-links { display: flex; flex-wrap: wrap; gap: 1.25rem; }
    .bc-footer-editorial { text-align: center; padding-bottom: 1.5rem; }
    .bc-footer-editorial-brand { font-size: clamp(1.5rem, 3vw, 2.25rem); font-weight: 700; letter-spacing: -0.02em; }
    .bc-footer-compact { display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 1.5rem; padding-bottom: 1.75rem; }
    .bc-footer-compact-brand { display: flex; align-items: flex-start; gap: 0.75rem; max-width: 52ch; }
    .bc-footer-compact-title { font-weight: 700; font-size: 1.05rem; }
    .bc-footer-compact-desc { margin: 0.35rem 0 0; font-size: 0.85rem; line-height: 1.5; color: hsl(var(--muted-foreground)); }
    .bc-footer-compact-side { display: flex; flex-direction: column; align-items: flex-end; gap: 0.75rem; }
    .bc-footer-compact-links,
    .bc-footer-compact-social,
    .bc-footer-statement-links { display: flex; flex-wrap: wrap; gap: 1.15rem; }
    .bc-footer-statement { padding: 0.5rem 0 2.5rem; }
    .bc-footer-statement-brand { font-size: clamp(2.6rem, 7vw, 6rem); font-weight: 800; letter-spacing: -0.055em; line-height: 0.92; max-width: 14ch; margin-bottom: 1.25rem; }
    .bc-footer-statement-text { max-width: 56ch; font-size: 1.05rem; line-height: 1.65; color: hsl(var(--muted-foreground)); margin: 0 0 1.5rem; }
    .bc-footer-wide { display: grid; grid-template-columns: 1.25fr 0.75fr; gap: 3rem; padding-bottom: 2.5rem; }
    .bc-footer-wide-title { font-size: clamp(2rem, 5vw, 4.25rem); font-weight: 800; letter-spacing: -0.045em; line-height: 0.94; }
    .bc-footer-wide-side { display: flex; flex-direction: column; gap: 1rem; justify-content: flex-end; }
    .bc-footer-bottom {
      padding-top: 1.5rem; border-top: 1px solid hsl(var(--border));
      display: flex; justify-content: space-between; flex-wrap: wrap; gap: 1rem;
      font-size: 0.85rem; color: hsl(var(--muted-foreground));
    }
    @media (max-width: 860px) {
      .bc-footer-grid { grid-template-columns: 1fr 1fr; }
      .bc-footer-wide { grid-template-columns: 1fr; gap: 1.5rem; }
      .bc-footer-statement-brand { font-size: clamp(2.2rem, 10vw, 3.6rem); }
      .bc-footer-compact-side { align-items: flex-start; }
      .bc-footer-minimal-copy { margin-left: 0; width: 100%; }
    }
    @media (max-width: 540px) { .bc-footer-grid { grid-template-columns: 1fr; } }
  </style>
  <footer class="bc-site-footer bc-footer-${footerType} bc-shell-width-${shellWidth}">
    <div class="bc-container">
      ${bodyInner}
      ${showFooterBottom ? `<div class="bc-footer-bottom">
        <span>${esc(footer.copyrightText || '')}</span>
      </div>` : ''}
    </div>
  </footer>`;
}

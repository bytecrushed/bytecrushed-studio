import { getAboutData } from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/about';
}

export function render({ ctx }) {
  const esc = ctx.escapeHtml;
  const data = getAboutData(ctx);
  const layout = ctx.getModuleLayout('about');
  const slots = ctx.getModule('about')?.manifest?.imageSlots || {};
  const featureDef = slots.featureImage || { aspectRatio: '16 / 10', label: 'Lead Image' };
  const secondaryDef = slots.secondaryImage || { aspectRatio: '4 / 3', label: 'Supporting Image' };
  const biz = typeof ctx.getBusinessDetails === 'function' ? ctx.getBusinessDetails() : null;
  const brandLogo = biz?.brandLogo || {};
  const logoHtml = brandLogo.url
    ? `<img src="${esc(brandLogo.url)}" alt="${esc(brandLogo.alt || biz?.businessName || 'Brand')}" style="display:block; max-height:44px; max-width:180px; width:auto; object-fit:contain; margin:0 0 1rem;" />`
    : '';
  const logoCentered = brandLogo.url
    ? `<img src="${esc(brandLogo.url)}" alt="${esc(brandLogo.alt || biz?.businessName || 'Brand')}" style="display:block; max-height:44px; max-width:180px; width:auto; object-fit:contain; margin:0 auto 1rem;" />`
    : '';

  const eyebrow = data.eyebrow ? `<span class="bc-eyebrow">${esc(data.eyebrow)}</span>` : '';
  const heading = `<h1 class="bc-display">${esc(data.heading || 'About Us')}</h1>`;
  const intro = data.intro ? `<p class="bc-lead">${esc(data.intro)}</p>` : '';
  const prose = String(data.body || '')
    .split(/\n+/)
    .filter(Boolean)
    .map((p) => `<p>${esc(p)}</p>`)
    .join('');
  const values = Array.isArray(data.values) ? data.values : [];
  const feature = ctx.renderImageSlot(data.featureImage, featureDef);
  const secondary = ctx.renderImageSlot(data.secondaryImage, secondaryDef);
  const bgFeature = ctx.renderImageSlot(
    data.featureImage,
    { ...featureDef, aspectRatio: 'auto' },
    'bc-bg-image'
  );

  const valuesGrid = values.length
    ? `<div class="bc-grid" data-bc-no-edit="1">${values
        .map(
          (value, index) => `<div class="bc-card">
            <span style="display:block; font-family:var(--font-mono); font-size:0.72rem; color:hsl(var(--muted-foreground)); margin-bottom:0.35rem;">${String(index + 1).padStart(2, '0')}</span>
            <h2 class="bc-h2" style="margin:0.15rem 0 0.45rem;">${esc(value.title)}</h2>
            <p class="bc-muted" style="margin:0;">${esc(value.description)}</p>
          </div>`
        )
        .join('')}</div>`
    : '';

  if (layout === 'about-split' || layout === 'editorial-split') {
    return {
      title: data.heading || 'About Us',
      description: data.intro || '',
      html: `<section class="bc-block bc-block-about-split bc-section" data-bc-source="hyperui:marketing/sections/1">
        <div class="bc-container bc-split bc-about-split">
          <div>
            ${logoHtml}
            ${eyebrow}
            ${heading}
            ${intro}
            <div class="bc-prose">${prose}</div>
          </div>
          <div>${feature}</div>
        </div>
        ${valuesGrid ? `<div class="bc-container bc-about-values">${valuesGrid}</div>` : ''}
      </section>`
    };
  }

  if (layout === 'about-wide') {
    return {
      title: data.heading || 'About Us',
      description: data.intro || '',
      html: `<section class="bc-block bc-block-about-wide bc-section" data-bc-source="hyperui:marketing/sections/2">
        <div class="bc-container bc-about-wide">
          <div class="bc-about-wide-copy">
            ${logoHtml}
            ${eyebrow}
            ${heading}
            ${intro}
            <div class="bc-prose">${prose}</div>
          </div>
          <div class="bc-about-wide-media">${feature}</div>
        </div>
        ${valuesGrid ? `<div class="bc-container bc-about-values">${valuesGrid}</div>` : ''}
      </section>`
    };
  }

  if (layout === 'about-stacked') {
    return {
      title: data.heading || 'About Us',
      description: data.intro || '',
      html: `<section class="bc-block bc-block-about-stacked bc-section" data-bc-source="hyperui:marketing/sections/4">
        <div class="bc-container bc-about-stacked">
          <div class="bc-about-stacked-copy">
            ${logoHtml}
            ${eyebrow}
            ${heading}
            ${intro}
            <div class="bc-prose">${prose}</div>
          </div>
          <div>${feature}</div>
        </div>
        ${valuesGrid ? `<div class="bc-container bc-about-values">${valuesGrid}</div>` : ''}
      </section>`
    };
  }

  if (layout === 'centered-story') {
    return {
      title: data.heading || 'About Us',
      description: data.intro || '',
      html: `<section class="bc-section">
        <div class="bc-container" style="max-width:900px;">
          <div style="text-align:center; max-width:720px; margin:0 auto 2rem;">
            ${logoCentered}
            ${eyebrow}
            ${heading}
            ${intro}
          </div>
          <div style="margin-bottom:2rem;">${feature}</div>
          <div class="bc-prose" style="max-width:720px; margin:0 auto;">${prose}</div>
        </div>
        ${valuesGrid ? `<div class="bc-container" style="margin-top:3rem;">${valuesGrid}</div>` : ''}
      </section>`
    };
  }

  if (layout === 'image-led') {
    return {
      title: data.heading || 'About Us',
      description: data.intro || '',
      html: `<section class="bc-section bc-bg-section" style="padding:0;">
        <div class="bc-bg-section" style="min-height:68vh; display:flex; align-items:flex-end; padding:clamp(4rem, 10vw, 8rem) 0;">
          ${bgFeature}
          <div class="bc-bg-overlay"></div>
          <div class="bc-container bc-bg-content" style="max-width:900px;">
            ${eyebrow}
            ${heading}
            ${intro}
          </div>
        </div>
        <div class="bc-container" style="padding-top:3rem;">
          <div class="bc-prose" style="max-width:760px;">${prose}</div>
          ${valuesGrid ? `<div style="margin-top:2.5rem;">${valuesGrid}</div>` : ''}
        </div>
      </section>`
    };
  }

  if (layout === 'timeline-story') {
    return {
      title: data.heading || 'About Us',
      description: data.intro || '',
      html: `<section class="bc-section"><div class="bc-container bc-split" style="align-items:start;">
        <div>
          ${logoHtml}
          ${eyebrow}
          ${heading}
          ${intro}
          <div style="margin-top:2rem;">${secondary}</div>
        </div>
        <div>
          <div class="bc-prose">${prose}</div>
          ${values.length ? `<div data-bc-no-edit="1" style="margin-top:2rem; border-top:1px solid hsl(var(--border));">` : ''}${values.length ? `
            ${values
              .map(
                (value, index) => `<div style="display:grid; grid-template-columns:56px 1fr; gap:1rem; padding:1.25rem 0; border-bottom:1px solid hsl(var(--border));">
                  <span style="display:block; font-family:var(--font-mono); font-size:0.72rem; color:hsl(var(--muted-foreground)); margin-bottom:0.35rem;">${String(index + 1).padStart(2, '0')}</span>
                  <div><strong style="display:block; margin-bottom:0.25rem;">${esc(value.title)}</strong><p class="bc-muted" style="margin:0;">${esc(value.description)}</p></div>
                </div>`
              )
              .join('')}
          </div>` : ''}
        </div>
      </div></section>`
    };
  }

  return {
    title: data.heading || 'About Us',
    description: data.intro || '',
    html: `<section class="bc-section"><div class="bc-container">
      <div class="bc-split" style="align-items:start;">
        <div>
          ${logoHtml}
          ${eyebrow}
          ${heading}
          ${intro}
          <div class="bc-prose">${prose}</div>
        </div>
        <div>${feature}</div>
      </div>
      ${valuesGrid ? `<div style="margin-top:3rem;">${valuesGrid}</div>` : ''}
    </div></section>`
  };
}

import { getHomeData } from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/';
}

export function render({ ctx }) {
  const data = getHomeData(ctx);
  const esc = ctx.escapeHtml;
  const layout = ctx.getModuleLayout('home');
  const manifest = ctx.getModule('home')?.manifest;
  const heroDef = manifest?.imageSlots?.heroImage || { aspectRatio: '16 / 10', label: 'Hero Image' };
  const aboutDef = manifest?.imageSlots?.aboutImage || { aspectRatio: '4 / 3', label: 'About Image' };

  const heroSlot = ctx.renderImageSlot(data.heroImage, heroDef);
  const aboutSlot = ctx.renderImageSlot(data.aboutImage, aboutDef);

  const actionsHtml =
    data.primaryCtaLabel || data.secondaryCtaLabel
      ? `<div class="bc-hero-actions">
          ${data.primaryCtaLabel ? `<a href="${esc(data.primaryCtaHref || '/contact')}" class="bc-btn bc-btn-primary">${esc(data.primaryCtaLabel)}</a>` : ''}
          ${data.secondaryCtaLabel ? `<a href="${esc(data.secondaryCtaHref || '#about')}" class="bc-btn bc-btn-outline">${esc(data.secondaryCtaLabel)}</a>` : ''}
        </div>`
      : '';

  const highlightsHtml = (data.highlights || [])
    .map(
      (h, idx) => `
      <div class="bc-card bc-card-interactive">
        <span class="bc-eyebrow">0${idx + 1}</span>
        <h3 style="margin:0 0 0.5rem; font-size:1.15rem;">${esc(h.title)}</h3>
        <p class="bc-muted" style="margin:0; font-size:0.95rem;">${esc(h.description)}</p>
      </div>`
    )
    .join('');

  const aboutParagraphs = String(data.aboutBody || '')
    .split(/\n+/)
    .filter(Boolean)
    .map((p) => `<p>${esc(p)}</p>`)
    .join('');

  if (layout === 'centered-editorial') {
    return {
      title: 'Home',
      html: `
        <section class="bc-hero">
          <div class="bc-container" style="text-align:center; max-width:860px;">
            ${data.heroEyebrow ? `<span class="bc-eyebrow">${esc(data.heroEyebrow)}</span>` : ''}
            <h1 class="bc-display">${esc(data.heroHeading)}</h1>
            ${data.heroSubtitle ? `<p class="bc-lead" style="margin-left:auto; margin-right:auto;">${esc(data.heroSubtitle)}</p>` : ''}
            <div style="display:flex; justify-content:center; margin-bottom:2.5rem;">${actionsHtml}</div>
            ${heroSlot}
          </div>
        </section>
        <section id="about" class="bc-section">
          <div class="bc-container bc-split" style="align-items:start;">
            <div>
              ${data.aboutEyebrow ? `<span class="bc-eyebrow">${esc(data.aboutEyebrow)}</span>` : ''}
              <h2 class="bc-h2">${esc(data.aboutHeading)}</h2>
              <div class="bc-prose">${aboutParagraphs}</div>
            </div>
            <div>${aboutSlot}</div>
          </div>
        </section>
        ${highlightsHtml ? `<section class="bc-section bc-section-muted"><div class="bc-container"><h2 class="bc-h2" style="margin-bottom:2rem;">${esc(data.highlightsHeading || 'Highlights')}</h2><div class="bc-grid">${highlightsHtml}</div></div></section>` : ''}
      `
    };
  }

  if (layout === 'layered-showcase') {
    return {
      title: 'Home',
      html: `
        <section class="bc-hero">
          <div class="bc-container">
            ${data.heroEyebrow ? `<span class="bc-eyebrow">${esc(data.heroEyebrow)}</span>` : ''}
            <h1 class="bc-display" style="max-width:20ch;">${esc(data.heroHeading)}</h1>
            ${data.heroSubtitle ? `<p class="bc-lead">${esc(data.heroSubtitle)}</p>` : ''}
            ${actionsHtml}
          </div>
        </section>
        ${highlightsHtml ? `<section class="bc-section" style="padding-top:3rem;"><div class="bc-container"><div class="bc-grid">${highlightsHtml}</div></div></section>` : ''}
        <section id="about" class="bc-section bc-section-muted">
          <div class="bc-container bc-split">
            <div>${aboutSlot}</div>
            <div>
              ${data.aboutEyebrow ? `<span class="bc-eyebrow">${esc(data.aboutEyebrow)}</span>` : ''}
              <h2 class="bc-h2">${esc(data.aboutHeading)}</h2>
              <div class="bc-prose">${aboutParagraphs}</div>
            </div>
          </div>
        </section>
      `
    };
  }

  // Default: split-agency
  return {
    title: 'Home',
    html: `
      <section class="bc-hero">
        <div class="bc-container bc-split">
          <div>
            ${data.heroEyebrow ? `<span class="bc-eyebrow">${esc(data.heroEyebrow)}</span>` : ''}
            <h1 class="bc-display">${esc(data.heroHeading)}</h1>
            ${data.heroSubtitle ? `<p class="bc-lead">${esc(data.heroSubtitle)}</p>` : ''}
            ${actionsHtml}
          </div>
          <div>${heroSlot}</div>
        </div>
      </section>
      ${highlightsHtml ? `<section class="bc-section"><div class="bc-container"><h2 class="bc-h2" style="margin-bottom:2rem;">${esc(data.highlightsHeading || 'What We Offer')}</h2><div class="bc-grid">${highlightsHtml}</div></div></section>` : ''}
      <section id="about" class="bc-section bc-section-muted">
        <div class="bc-container bc-split">
          <div>${aboutSlot}</div>
          <div>
            ${data.aboutEyebrow ? `<span class="bc-eyebrow">${esc(data.aboutEyebrow)}</span>` : ''}
            <h2 class="bc-h2">${esc(data.aboutHeading)}</h2>
            <div class="bc-prose">${aboutParagraphs}</div>
          </div>
        </div>
      </section>
    `
  };
}

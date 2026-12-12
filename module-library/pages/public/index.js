import { findPublishedPage } from '../shared/service.js';

export function matchRoute(pathname, ctx) {
  return Boolean(findPublishedPage(ctx, pathname));
}

export function render({ pathname, ctx }) {
  const page = findPublishedPage(ctx, pathname);
  if (!page) return { title: 'Not Found', html: '' };
  const esc = ctx.escapeHtml;
  const layout = ctx.getModuleLayout('pages');
  const manifest = ctx.getModule('pages')?.manifest;
  const featureDef = manifest?.imageSlots?.featureImage || { aspectRatio: '16 / 10', label: 'Feature Image' };
  const supportDef = manifest?.imageSlots?.supportingImage || { aspectRatio: '4 / 3', label: 'Supporting Image' };

  const paragraphs = String(page.body || '')
    .split(/\n+/)
    .filter(Boolean)
    .map((p) => `<p>${esc(p)}</p>`)
    .join('');

  const actionsHtml =
    page.ctaLabel || page.secondaryCtaLabel
      ? `<div class="bc-hero-actions">
          ${page.ctaLabel ? `<a href="${esc(page.ctaHref || '/')}" class="bc-btn bc-btn-primary">${esc(page.ctaLabel)}</a>` : ''}
          ${page.secondaryCtaLabel ? `<a href="${esc(page.secondaryCtaHref || '/contact')}" class="bc-btn bc-btn-outline">${esc(page.secondaryCtaLabel)}</a>` : ''}
        </div>`
      : '';

  const featureSlotHtml = ctx.renderImageSlot(page.featureImage, featureDef);
  const supportSlotHtml = ctx.renderImageSlot(page.supportingImage, supportDef);

  if (layout === 'editorial') {
    return {
      title: page.title,
      html: `
        <section class="bc-section">
          <div class="bc-container" style="max-width:900px;">
            <div style="text-align:center; margin-bottom:2.5rem;">
              ${page.eyebrow ? `<span class="bc-eyebrow">${esc(page.eyebrow)}</span>` : ''}
              <h1 class="bc-display">${esc(page.heading || page.title)}</h1>
              ${page.subheading ? `<p class="bc-lead" style="margin-left:auto; margin-right:auto;">${esc(page.subheading)}</p>` : ''}
              <div style="display:flex; justify-content:center;">${actionsHtml}</div>
            </div>
            <div style="margin-bottom:3rem;">${featureSlotHtml}</div>
            <div class="bc-prose" style="margin:0 auto;">${paragraphs}</div>
            ${page.supportingImage?.url ? `<div style="max-width:680px; margin:2.5rem auto 0;">${supportSlotHtml}</div>` : ''}
          </div>
        </section>
      `
    };
  }

  if (layout === 'card-sections') {
    return {
      title: page.title,
      html: `
        <section class="bc-hero">
          <div class="bc-container">
            ${page.eyebrow ? `<span class="bc-eyebrow">${esc(page.eyebrow)}</span>` : ''}
            <h1 class="bc-display" style="max-width:22ch;">${esc(page.heading || page.title)}</h1>
            ${page.subheading ? `<p class="bc-lead">${esc(page.subheading)}</p>` : ''}
            ${actionsHtml}
          </div>
        </section>
        <section class="bc-section">
          <div class="bc-container">
            <div class="bc-split" style="align-items:start;">
              <div class="bc-card">
                <span class="bc-eyebrow">Overview</span>
                <div class="bc-prose">${paragraphs}</div>
              </div>
              <div style="display:flex; flex-direction:column; gap:1.5rem;">
                ${featureSlotHtml}
                ${page.supportingImage?.url ? supportSlotHtml : ''}
              </div>
            </div>
          </div>
        </section>
      `
    };
  }

  // Default: split-hero
  return {
    title: page.title,
    html: `
      <section class="bc-hero">
        <div class="bc-container bc-split">
          <div>
            ${page.eyebrow ? `<span class="bc-eyebrow">${esc(page.eyebrow)}</span>` : ''}
            <h1 class="bc-display">${esc(page.heading || page.title)}</h1>
            ${page.subheading ? `<p class="bc-lead">${esc(page.subheading)}</p>` : ''}
            ${actionsHtml}
          </div>
          <div>
            ${featureSlotHtml}
          </div>
        </div>
      </section>
      ${
        paragraphs || page.supportingImage?.url
          ? `<section class="bc-section">
              <div class="bc-container bc-split" style="align-items:start;">
                <div class="bc-prose">${paragraphs}</div>
                <div>${supportSlotHtml}</div>
              </div>
            </section>`
          : ''
      }
    `
  };
}

import { findPublishedPage } from '../shared/service.js';

export function matchRoute(pathname, ctx) {
  return Boolean(findPublishedPage(ctx, pathname));
}

export function render({ pathname, ctx }) {
  const page = findPublishedPage(ctx, pathname);
  if (!page) return { title: 'Not Found', html: '' };
  const esc = ctx.escapeHtml;

  const paragraphs = String(page.body || '')
    .split(/\n+/)
    .filter(Boolean)
    .map((p) => `<p>${esc(p)}</p>`)
    .join('');

  const ctaHtml = page.ctaLabel
    ? `<div class="bc-hero-actions"><a href="${esc(page.ctaHref || '/')}" class="bc-btn bc-btn-primary">${esc(page.ctaLabel)}</a></div>`
    : '';

  if (page.layout === 'hero') {
    return {
      title: page.title,
      html: `
        <section class="bc-hero">
          <div class="bc-container">
            <h1>${esc(page.heading || page.title)}</h1>
            ${page.subheading ? `<p class="bc-hero-sub">${esc(page.subheading)}</p>` : ''}
            ${ctaHtml}
          </div>
        </section>
        ${paragraphs ? `<section class="bc-section"><div class="bc-container">${paragraphs}</div></section>` : ''}
      `
    };
  }

  return {
    title: page.title,
    html: `
      <section class="bc-section">
        <div class="bc-container" style="max-width:800px;">
          <h1 style="font-size:2.25rem; margin:0 0 0.5rem;">${esc(page.heading || page.title)}</h1>
          ${page.subheading ? `<p class="bc-muted" style="font-size:1.15rem; margin:0 0 1.5rem;">${esc(page.subheading)}</p>` : ''}
          <div style="font-size:1.05rem;">${paragraphs}</div>
          ${ctaHtml ? `<div style="margin-top:2rem;">${ctaHtml}</div>` : ''}
        </div>
      </section>
    `
  };
}

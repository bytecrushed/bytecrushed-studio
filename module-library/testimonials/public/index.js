import { getTestimonialsData } from '../shared/service.js';

export function renderSection({ ctx }) {
  const d = getTestimonialsData(ctx);
  const esc = ctx.escapeHtml;
  const layout = ctx.getModuleLayout('testimonials');
  const quotes = d.quotes || [];

  const card = (q) => `
    <blockquote class="bc-card" style="margin:0; display:flex; flex-direction:column; justify-content:space-between; gap:1.25rem;">
      <p style="margin:0; font-size:1.025rem; line-height:1.65;">“${esc(q.quote)}”</p>
      <footer>
        <strong style="display:block; font-size:0.95rem;">${esc(q.author)}</strong>
        <span class="bc-muted" style="font-size:0.825rem;">${esc(q.role || '')}</span>
      </footer>
    </blockquote>`;

  let body = '';
  if (layout === 'featured-quote' && quotes.length > 0) {
    const [lead, ...rest] = quotes;
    body = `
      <blockquote class="bc-card" style="margin:0 0 1.75rem; padding:2.5rem; text-align:center;">
        <p style="margin:0 auto 1.25rem; max-width:48ch; font-size:clamp(1.25rem, 2.2vw, 1.65rem); font-weight:500; line-height:1.45;">“${esc(lead.quote)}”</p>
        <footer><strong>${esc(lead.author)}</strong> <span class="bc-muted">• ${esc(lead.role || '')}</span></footer>
      </blockquote>
      ${rest.length ? `<div class="bc-grid">${rest.map(card).join('')}</div>` : ''}`;
  } else if (layout === 'minimal-quotes') {
    body = `<div style="border-top:1px solid hsl(var(--border));">${quotes.map((q) => `
      <div style="padding:1.5rem 0; border-bottom:1px solid hsl(var(--border)); display:grid; grid-template-columns:2fr 1fr; gap:1.5rem; align-items:center;">
        <p style="margin:0; font-size:1.05rem;">“${esc(q.quote)}”</p>
        <div><strong>${esc(q.author)}</strong><div class="bc-muted" style="font-size:0.85rem;">${esc(q.role || '')}</div></div>
      </div>`).join('')}</div>`;
  } else {
    body = `<div class="bc-grid">${quotes.map(card).join('')}</div>`;
  }

  return `<section class="bc-section bc-section-muted"><div class="bc-container">
    <div style="max-width:640px; margin-bottom:2.5rem;">
      ${d.eyebrow ? `<span class="bc-eyebrow">${esc(d.eyebrow)}</span>` : ''}
      <h2 class="bc-h1">${esc(d.heading)}</h2>
    </div>
    ${body}
  </div></section>`;
}

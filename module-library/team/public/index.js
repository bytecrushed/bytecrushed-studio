import { getTeamData } from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/team';
}

export function renderSection({ ctx }) {
  const d = getTeamData(ctx);
  const esc = ctx.escapeHtml;
  const layout = ctx.getModuleLayout('team');
  const members = d.members || [];
  const pDef = ctx.getModule('team')?.manifest?.imageSlots?.portrait || { aspectRatio: '4 / 5', label: 'Portrait' };

  const card = (m) => `
    <article class="bc-card" style="padding:0; overflow:hidden;">
      ${ctx.renderImageSlot(m.portrait, pDef)}
      <div style="padding:1.35rem;">
        <h3 style="margin:0 0 0.2rem; font-size:1.15rem;">${esc(m.name)}</h3>
        <div class="bc-eyebrow" style="margin-bottom:0.5rem;">${esc(m.role)}</div>
        <p class="bc-muted" style="margin:0; font-size:0.9rem;">${esc(m.bio || '')}</p>
      </div>
    </article>`;

  let body = '';
  if (layout === 'featured-founder' && members.length > 0) {
    const [lead, ...rest] = members;
    body = `
      <div class="bc-card bc-split" style="margin-bottom:2rem;">
        ${ctx.renderImageSlot(lead.portrait, pDef)}
        <div>
          <span class="bc-eyebrow">${esc(lead.role)}</span>
          <h3 class="bc-h2">${esc(lead.name)}</h3>
          <p class="bc-lead">${esc(lead.bio || '')}</p>
        </div>
      </div>
      ${rest.length ? `<div class="bc-grid">${rest.map(card).join('')}</div>` : ''}`;
  } else if (layout === 'compact-directory') {
    body = `<div class="bc-grid">${members.map((m) => `
      <div class="bc-card" style="display:grid; grid-template-columns:84px 1fr; gap:1rem; align-items:center;">
        ${ctx.renderImageSlot(m.portrait, { ...pDef, aspectRatio: '1 / 1' })}
        <div>
          <strong style="display:block;">${esc(m.name)}</strong>
          <div class="bc-muted" style="font-size:0.85rem;">${esc(m.role)}</div>
        </div>
      </div>`).join('')}</div>`;
  } else {
    body = `<div class="bc-grid">${members.map(card).join('')}</div>`;
  }

  return `<section class="bc-section"><div class="bc-container">
    <div style="max-width:640px; margin-bottom:2.5rem;">${d.eyebrow ? `<span class="bc-eyebrow">${esc(d.eyebrow)}</span>` : ''}<h2 class="bc-h1">${esc(d.heading)}</h2></div>
    ${body}
  </div></section>`;
}

export function render({ ctx }) {
  return { title: 'Team', html: renderSection({ ctx }) };
}

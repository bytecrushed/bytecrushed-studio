import { getFeaturesData, saveFeaturesData } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const d = getFeaturesData(ctx);
  const esc = ctx.escapeHtml;
  return `
    <div class="bc-owner-header"><h1>Features & Highlights Grid</h1><p class="bc-muted">Manage section copy, feature items, and showcase image slot.</p></div>
    <div class="bc-panel">
      <form id="bc-feat-form" class="bc-form">
        <div style="display:grid; grid-template-columns:1fr 2fr; gap:1rem;">
          <label class="bc-label"><span>Eyebrow</span><input type="text" name="eyebrow" class="bc-input" value="${esc(d.eyebrow || '')}" /></label>
          <label class="bc-label"><span>Heading</span><input type="text" name="heading" class="bc-input" value="${esc(d.heading || '')}" required /></label>
        </div>
        <label class="bc-label"><span>Description</span><textarea name="description" rows="2" class="bc-textarea">${esc(d.description || '')}</textarea></label>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
          <strong>Items</strong>
          <button type="button" id="bc-add-fi" class="bc-btn bc-btn-outline">+ Add Item</button>
        </div>
        <div id="bc-fi-list" style="display:flex; flex-direction:column; gap:0.5rem;"></div>
        <div class="bc-form-actions"><button type="submit" class="bc-btn bc-btn-primary">Save Changes</button><span id="bc-fi-st" class="bc-status-msg"></span></div>
      </form>
    </div>
    <script>
      (function(){
        let items = ${JSON.stringify(d.items || [])};
        const el = document.getElementById('bc-fi-list');
        function render(){ el.innerHTML = items.map((it, idx) => \`<div style="display:grid; grid-template-columns:1fr 2fr auto; gap:0.5rem;"><input type="text" class="bc-input" value="\${(it.title||'').replace(/"/g,'&quot;')}" data-i="\${idx}" data-f="title" /><input type="text" class="bc-input" value="\${(it.description||'').replace(/"/g,'&quot;')}" data-i="\${idx}" data-f="description" /><button type="button" class="bc-btn bc-btn-danger" data-d="\${idx}">×</button></div>\`).join(''); }
        el.addEventListener('input', e => { if(e.target.dataset.f) items[Number(e.target.dataset.i)][e.target.dataset.f]=e.target.value; });
        el.addEventListener('click', e => { if(e.target.dataset.d!==undefined){ items.splice(Number(e.target.dataset.d),1); render(); }});
        document.getElementById('bc-add-fi').addEventListener('click', () => { items.push({ title: 'Lorem Ipsum', description: 'Dolor sit amet.' }); render(); });
        document.getElementById('bc-feat-form').addEventListener('submit', async e => {
          e.preventDefault(); const fd = new FormData(e.target);
          await window.bcOwnerFetch('/api/owner/features', 'POST', { ...Object.fromEntries(fd.entries()), items });
          document.getElementById('bc-fi-st').textContent = 'Saved!';
        });
        render();
      })();
    </script>`;
}
export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getFeaturesData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') return { ok: true, data: saveFeaturesData(ctx, body) };
  return { status: 405, data: { error: 'Method not allowed' } };
}

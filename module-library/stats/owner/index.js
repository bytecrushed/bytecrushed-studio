import { getStatsData, saveStatsData } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const d = getStatsData(ctx);
  const esc = ctx.escapeHtml;
  return `
    <div class="bc-owner-header"><h1>Metrics & Stats Bar</h1><p class="bc-muted">Edit section heading and key metrics.</p></div>
    <div class="bc-panel">
      <form id="bc-stats-form" class="bc-form">
        <div style="display:grid; grid-template-columns:1fr 2fr; gap:1rem;">
          <label class="bc-label"><span>Eyebrow</span><input type="text" name="eyebrow" class="bc-input" value="${esc(d.eyebrow || '')}" /></label>
          <label class="bc-label"><span>Heading</span><input type="text" name="heading" class="bc-input" value="${esc(d.heading || '')}" /></label>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
          <strong>Metrics</strong><button type="button" id="bc-add-m" class="bc-btn bc-btn-outline">+ Add Metric</button>
        </div>
        <div id="bc-m-list" style="display:flex; flex-direction:column; gap:0.5rem;"></div>
        <div class="bc-form-actions"><button type="submit" class="bc-btn bc-btn-primary">Save Changes</button><span id="bc-m-st" class="bc-status-msg"></span></div>
      </form>
    </div>
    <script>
      (function(){
        let metrics = ${JSON.stringify(d.metrics || [])};
        const el = document.getElementById('bc-m-list');
        function render(){ el.innerHTML = metrics.map((m, idx) => \`<div style="display:grid; grid-template-columns:140px 1fr auto; gap:0.5rem;"><input type="text" class="bc-input" value="\${(m.value||'').replace(/"/g,'&quot;')}" data-i="\${idx}" data-f="value" placeholder="Value" /><input type="text" class="bc-input" value="\${(m.label||'').replace(/"/g,'&quot;')}" data-i="\${idx}" data-f="label" placeholder="Label" /><button type="button" class="bc-btn bc-btn-danger" data-d="\${idx}">×</button></div>\`).join(''); }
        el.addEventListener('input', e => { if(e.target.dataset.f) metrics[Number(e.target.dataset.i)][e.target.dataset.f]=e.target.value; });
        el.addEventListener('click', e => { if(e.target.dataset.d!==undefined){ metrics.splice(Number(e.target.dataset.d),1); render(); }});
        document.getElementById('bc-add-m').addEventListener('click', () => { metrics.push({ value: '100+', label: 'Lorem Metric' }); render(); });
        document.getElementById('bc-stats-form').addEventListener('submit', async e => {
          e.preventDefault(); const fd = new FormData(e.target);
          await window.bcOwnerFetch('/api/owner/stats', 'POST', { ...Object.fromEntries(fd.entries()), metrics });
          document.getElementById('bc-m-st').textContent = 'Saved!';
        });
        render();
      })();
    </script>`;
}
export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getStatsData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') return { ok: true, data: saveStatsData(ctx, body) };
  return { status: 405, data: { error: 'Method not allowed' } };
}

import { getTestimonialsData, saveTestimonialsData } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const d = getTestimonialsData(ctx);
  const esc = ctx.escapeHtml;
  return `
    <div class="bc-owner-header"><h1>Testimonials & Quotes</h1><p class="bc-muted">Edit section heading and client quotes.</p></div>
    <div class="bc-panel">
      <form id="bc-test-form" class="bc-form">
        <div style="display:grid; grid-template-columns:1fr 2fr; gap:1rem;">
          <label class="bc-label"><span>Eyebrow</span><input type="text" name="eyebrow" class="bc-input" value="${esc(d.eyebrow || '')}" /></label>
          <label class="bc-label"><span>Heading</span><input type="text" name="heading" class="bc-input" value="${esc(d.heading || '')}" required /></label>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
          <strong>Quotes</strong><button type="button" id="bc-add-q" class="bc-btn bc-btn-outline">+ Add Quote</button>
        </div>
        <div id="bc-q-list" style="display:flex; flex-direction:column; gap:0.5rem;"></div>
        <div class="bc-form-actions"><button type="submit" class="bc-btn bc-btn-primary">Save Changes</button><span id="bc-q-st" class="bc-status-msg"></span></div>
      </form>
    </div>
    <script>
      (function(){
        let quotes = ${JSON.stringify(d.quotes || [])};
        const el = document.getElementById('bc-q-list');
        function render(){ el.innerHTML = quotes.map((q, idx) => \`<div style="display:grid; grid-template-columns:2fr 1fr 1fr auto; gap:0.5rem;"><input type="text" class="bc-input" value="\${(q.quote||'').replace(/"/g,'&quot;')}" data-i="\${idx}" data-f="quote" placeholder="Quote" /><input type="text" class="bc-input" value="\${(q.author||'').replace(/"/g,'&quot;')}" data-i="\${idx}" data-f="author" placeholder="Author" /><input type="text" class="bc-input" value="\${(q.role||'').replace(/"/g,'&quot;')}" data-i="\${idx}" data-f="role" placeholder="Role" /><button type="button" class="bc-btn bc-btn-danger" data-d="\${idx}">×</button></div>\`).join(''); }
        el.addEventListener('input', e => { if(e.target.dataset.f) quotes[Number(e.target.dataset.i)][e.target.dataset.f]=e.target.value; });
        el.addEventListener('click', e => { if(e.target.dataset.d!==undefined){ quotes.splice(Number(e.target.dataset.d),1); render(); }});
        document.getElementById('bc-add-q').addEventListener('click', () => { quotes.push({ quote: 'Lorem ipsum dolor sit amet.', author: 'Client Name', role: 'Company' }); render(); });
        document.getElementById('bc-test-form').addEventListener('submit', async e => {
          e.preventDefault(); const fd = new FormData(e.target);
          await window.bcOwnerFetch('/api/owner/testimonials', 'POST', { ...Object.fromEntries(fd.entries()), quotes });
          document.getElementById('bc-q-st').textContent = 'Saved!';
        });
        render();
      })();
    </script>`;
}
export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getTestimonialsData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') return { ok: true, data: saveTestimonialsData(ctx, body) };
  return { status: 405, data: { error: 'Method not allowed' } };
}

import { getFaqData, saveFaqData } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const d = getFaqData(ctx);
  const esc = ctx.escapeHtml;
  return `
    <div class="bc-owner-header"><h1>FAQ Accordion</h1><p class="bc-muted">Manage questions and answers.</p></div>
    <div class="bc-panel">
      <form id="bc-faq-form" class="bc-form">
        <div style="display:grid; grid-template-columns:1fr 2fr; gap:1rem;">
          <label class="bc-label"><span>Eyebrow</span><input type="text" name="eyebrow" class="bc-input" value="${esc(d.eyebrow || '')}" /></label>
          <label class="bc-label"><span>Heading</span><input type="text" name="heading" class="bc-input" value="${esc(d.heading || '')}" required /></label>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
          <strong>Questions</strong><button type="button" id="bc-add-fq" class="bc-btn bc-btn-outline">+ Add Question</button>
        </div>
        <div id="bc-fq-list" style="display:flex; flex-direction:column; gap:0.5rem;"></div>
        <div class="bc-form-actions"><button type="submit" class="bc-btn bc-btn-primary">Save Changes</button><span id="bc-fq-st" class="bc-status-msg"></span></div>
      </form>
    </div>
    <script>
      (function(){
        let items = ${JSON.stringify(d.items || [])};
        const el = document.getElementById('bc-fq-list');
        function render(){ el.innerHTML = items.map((it, idx) => \`<div style="display:grid; grid-template-columns:1fr 1.5fr auto; gap:0.5rem;"><input type="text" class="bc-input" value="\${(it.question||'').replace(/"/g,'&quot;')}" data-i="\${idx}" data-f="question" placeholder="Question" /><input type="text" class="bc-input" value="\${(it.answer||'').replace(/"/g,'&quot;')}" data-i="\${idx}" data-f="answer" placeholder="Answer" /><button type="button" class="bc-btn bc-btn-danger" data-d="\${idx}">×</button></div>\`).join(''); }
        el.addEventListener('input', e => { if(e.target.dataset.f) items[Number(e.target.dataset.i)][e.target.dataset.f]=e.target.value; });
        el.addEventListener('click', e => { if(e.target.dataset.d!==undefined){ items.splice(Number(e.target.dataset.d),1); render(); }});
        document.getElementById('bc-add-fq').addEventListener('click', () => { items.push({ question: 'Lorem ipsum?', answer: 'Dolor sit amet.' }); render(); });
        document.getElementById('bc-faq-form').addEventListener('submit', async e => {
          e.preventDefault(); const fd = new FormData(e.target);
          await window.bcOwnerFetch('/api/owner/faq', 'POST', { ...Object.fromEntries(fd.entries()), items });
          document.getElementById('bc-fq-st').textContent = 'Saved!';
        });
        render();
      })();
    </script>`;
}
export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getFaqData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') return { ok: true, data: saveFaqData(ctx, body) };
  return { status: 405, data: { error: 'Method not allowed' } };
}

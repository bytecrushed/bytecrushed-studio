import { getQuotesData, saveQuotesSettings, updateQuoteStatus } from '../shared/service.js';

export function renderEditPage({ ctx }) {
  const { settings = {} } = getQuotesData(ctx);
  const esc = ctx.escapeHtml;

  return `
    <div class="bc-owner-header">
      <h1>Quote Estimator Text &amp; Options</h1>
      <p class="bc-muted">Edit the estimator headings, base fee, and pricing options. Incoming quote requests are managed on the Quotes feature page.</p>
    </div>

    <div class="bc-panel">
      <form id="bc-quotes-settings-form" class="bc-form">
        <div style="display:grid; grid-template-columns:1fr 2fr 120px; gap:1rem;">
          <label class="bc-label"><span>Eyebrow</span><input type="text" name="eyebrow" class="bc-input" value="${esc(settings.eyebrow || '')}" /></label>
          <label class="bc-label"><span>Heading</span><input type="text" name="heading" class="bc-input" value="${esc(settings.heading || '')}" required /></label>
          <label class="bc-label"><span>Base Fee ($)</span><input type="number" name="baseFee" class="bc-input" value="${Number(settings.baseFee || 0)}" /></label>
        </div>
        <label class="bc-label"><span>Description</span><textarea name="description" rows="2" class="bc-textarea">${esc(settings.description || '')}</textarea></label>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
          <strong>Pricing Options</strong>
          <button type="button" id="bc-add-qopt" class="bc-btn bc-btn-outline">+ Add Option</button>
        </div>
        <div id="bc-qopt-list" style="display:flex; flex-direction:column; gap:0.5rem;"></div>
        <div class="bc-form-actions">
          <button type="submit" class="bc-btn bc-btn-primary">Save Settings</button>
          <span id="bc-qt-status" class="bc-status-msg"></span>
        </div>
      </form>
    </div>

    <script>
      (function() {
        let options = ${JSON.stringify(settings.options || [])};
        const optEl = document.getElementById('bc-qopt-list');

        function renderOpts() {
          optEl.innerHTML = options.map((o, idx) => \`
            <div style="display:grid; grid-template-columns:1fr 100px 1.5fr auto; gap:0.5rem;">
              <input type="text" class="bc-input" value="\${(o.label || '').replace(/"/g, '&quot;')}" data-idx="\${idx}" data-field="label" placeholder="Option Label" />
              <input type="number" class="bc-input" value="\${Number(o.price || 0)}" data-idx="\${idx}" data-field="price" placeholder="Price" />
              <input type="text" class="bc-input" value="\${(o.description || '').replace(/"/g, '&quot;')}" data-idx="\${idx}" data-field="description" placeholder="Description" />
              <button type="button" class="bc-btn bc-btn-danger" data-del="\${idx}">×</button>
            </div>
          \`).join('');
        }

        optEl.addEventListener('input', (e) => {
          const idx = Number(e.target.dataset.idx);
          const field = e.target.dataset.field;
          if (!Number.isNaN(idx) && field) options[idx][field] = field === 'price' ? Number(e.target.value) : e.target.value;
        });
        optEl.addEventListener('click', (e) => {
          if (e.target.dataset.del !== undefined) { options.splice(Number(e.target.dataset.del), 1); renderOpts(); }
        });
        document.getElementById('bc-add-qopt').addEventListener('click', () => {
          options.push({ id: 'opt-' + Date.now(), label: 'New Option', price: 100, description: '' });
          renderOpts();
        });

        document.getElementById('bc-quotes-settings-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          await window.bcOwnerFetch('/api/owner/quotes', 'POST', {
            eyebrow: fd.get('eyebrow'),
            heading: fd.get('heading'),
            description: fd.get('description'),
            baseFee: Number(fd.get('baseFee') || 0),
            options
          });
          document.getElementById('bc-qt-status').textContent = 'Saved!';
        });

        renderOpts();
      })();
    </script>
  `;
}

export function renderOwnerPage({ ctx }) {
  const { settings = {}, requests = [] } = getQuotesData(ctx);
  const esc = ctx.escapeHtml;

  return `
    <div class="bc-owner-header">
      <h1>Quote Builder</h1>
      <p class="bc-muted">Configure estimator pricing and track incoming quote requests. Page headings and intro text are edited in <a href="/manage/edit" class="bc-link">Edit Website</a>.</p>
    </div>

    <div class="bc-panel">
      <h2 style="margin-top:0;">Estimator Configuration</h2>
      <p class="bc-muted" style="margin-top:0; font-size:0.875rem;">Set the base fee and the options customers can select. Totals are calculated automatically.</p>
      <form id="bc-quotes-settings-form" class="bc-form">
        <label class="bc-label" style="max-width:220px;"><span>Base Fee ($)</span><input type="number" name="baseFee" class="bc-input" value="${Number(settings.baseFee || 0)}" /></label>
        <div style="display:flex; justify-content:space-between; align-items:center; margin:0.5rem 0;">
          <strong>Pricing Options</strong>
          <button type="button" id="bc-add-qopt" class="bc-btn bc-btn-outline">+ Add Option</button>
        </div>
        <div id="bc-qopt-list" style="display:flex; flex-direction:column; gap:0.5rem;"></div>
        <div class="bc-form-actions">
          <button type="submit" class="bc-btn bc-btn-primary">Save Configuration</button>
          <span id="bc-qt-status" class="bc-status-msg"></span>
        </div>
      </form>
    </div>

    <div class="bc-panel">
      <h2 style="margin-top:0;">Quote Requests (${requests.length})</h2>
      <div id="bc-qreq-list"></div>
    </div>

    <script>
      (function() {
        let options = ${JSON.stringify(settings.options || [])};
        let requests = ${JSON.stringify(requests)};
        const optEl = document.getElementById('bc-qopt-list');
        const reqEl = document.getElementById('bc-qreq-list');

        function renderOpts() {
          optEl.innerHTML = options.map((o, idx) => \`
            <div style="display:grid; grid-template-columns:1fr 100px 1.5fr auto; gap:0.5rem;">
              <input type="text" class="bc-input" value="\${(o.label || '').replace(/"/g, '&quot;')}" data-idx="\${idx}" data-field="label" placeholder="Option Label" />
              <input type="number" class="bc-input" value="\${Number(o.price || 0)}" data-idx="\${idx}" data-field="price" placeholder="Price" />
              <input type="text" class="bc-input" value="\${(o.description || '').replace(/"/g, '&quot;')}" data-idx="\${idx}" data-field="description" placeholder="Description" />
              <button type="button" class="bc-btn bc-btn-danger" data-del="\${idx}">×</button>
            </div>
          \`).join('');
        }

        function renderReqs() {
          if (!requests.length) { reqEl.innerHTML = '<p class="bc-muted">No quote requests yet.</p>'; return; }
          reqEl.innerHTML = requests.map((r) => \`
            <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:1rem; margin-bottom:0.75rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
              <div>
                <div><strong>\${r.name}</strong> &lt;\${r.email}&gt; <span class="bc-badge">$\${r.estimate}</span> <span class="bc-badge">\${r.status}</span></div>
                <div class="bc-muted" style="font-size:0.85rem;">\${(r.selectedOptions || []).map((o) => o.label).join(', ') || 'Base only'}</div>
              </div>
              <div class="bc-row-actions">
                <button type="button" class="bc-btn bc-btn-outline" data-rstatus="quoted" data-rid="\${r.id}">Mark Quoted</button>
                <button type="button" class="bc-btn bc-btn-primary" data-rstatus="accepted" data-rid="\${r.id}">Accepted</button>
              </div>
            </div>
          \`).join('');
        }

        optEl.addEventListener('input', (e) => {
          const idx = Number(e.target.dataset.idx);
          const field = e.target.dataset.field;
          if (!Number.isNaN(idx) && field) options[idx][field] = field === 'price' ? Number(e.target.value) : e.target.value;
        });
        optEl.addEventListener('click', (e) => {
          if (e.target.dataset.del !== undefined) { options.splice(Number(e.target.dataset.del), 1); renderOpts(); }
        });
        document.getElementById('bc-add-qopt').addEventListener('click', () => {
          options.push({ id: 'opt-' + Date.now(), label: 'New Option', price: 100, description: '' });
          renderOpts();
        });

        reqEl.addEventListener('click', async (e) => {
          const rid = e.target.dataset.rid;
          const rstatus = e.target.dataset.rstatus;
          if (rid && rstatus) {
            const res = await window.bcOwnerFetch('/api/owner/quotes/status', 'POST', { id: rid, status: rstatus });
            const idx = requests.findIndex((r) => r.id === rid);
            if (idx >= 0) requests[idx] = res.data;
            renderReqs();
          }
        });

        document.getElementById('bc-quotes-settings-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          await window.bcOwnerFetch('/api/owner/quotes', 'POST', {
            baseFee: Number(fd.get('baseFee') || 0),
            options
          });
          document.getElementById('bc-qt-status').textContent = 'Saved!';
        });

        renderOpts();
        renderReqs();
      })();
    </script>
  `;
}

export function handleApi({ req, parts, body, ctx }) {
  if (req.method === 'GET') return getQuotesData(ctx);
  if (req.method === 'POST' && parts[3] === 'status') {
    return { ok: true, data: updateQuoteStatus(ctx, body.id, body.status) };
  }
  if (req.method === 'POST' || req.method === 'PUT') return { ok: true, data: saveQuotesSettings(ctx, body) };
  return { status: 405, data: { error: 'Method not allowed' } };
}

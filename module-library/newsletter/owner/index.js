import { deleteSubscriber, getNewsletterData, publishDispatch, saveNewsletterSettings } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const { settings = {}, subscribers = [], dispatches = [] } = getNewsletterData(ctx);
  const esc = ctx.escapeHtml;

  return `
    <div class="bc-owner-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem;">
      <div>
        <h1>Newsletter & Dispatches</h1>
        <p class="bc-muted">Manage subscribers, export CSV, and publish dispatches.</p>
      </div>
      <button type="button" id="bc-export-csv" class="bc-btn bc-btn-outline">Export Subscribers CSV</button>
    </div>

    <div class="bc-panel">
      <h2 style="margin-top:0;">Publish New Dispatch</h2>
      <form id="bc-disp-form" class="bc-form">
        <label class="bc-label"><span>Subject</span><input type="text" name="subject" class="bc-input" required /></label>
        <label class="bc-label"><span>Body</span><textarea name="body" rows="3" class="bc-textarea" required></textarea></label>
        <div class="bc-form-actions">
          <button type="submit" class="bc-btn bc-btn-primary">Publish Dispatch</button>
          <span id="bc-disp-status" class="bc-status-msg"></span>
        </div>
      </form>
    </div>

    <div class="bc-panel">
      <h2 style="margin-top:0;">Subscribers (${subscribers.length})</h2>
      <div id="bc-subs-list"></div>
    </div>

    <div class="bc-panel">
      <h2 style="margin-top:0;">Signup Copy Settings</h2>
      <form id="bc-nl-settings" class="bc-form">
        <div style="display:grid; grid-template-columns:1fr 2fr 1fr; gap:1rem;">
          <label class="bc-label"><span>Eyebrow</span><input type="text" name="eyebrow" class="bc-input" value="${esc(settings.eyebrow || '')}" /></label>
          <label class="bc-label"><span>Heading</span><input type="text" name="heading" class="bc-input" value="${esc(settings.heading || '')}" required /></label>
          <label class="bc-label"><span>Button Label</span><input type="text" name="buttonLabel" class="bc-input" value="${esc(settings.buttonLabel || 'Subscribe')}" /></label>
        </div>
        <label class="bc-label"><span>Description</span><textarea name="description" rows="2" class="bc-textarea">${esc(settings.description || '')}</textarea></label>
        <div class="bc-form-actions">
          <button type="submit" class="bc-btn bc-btn-primary">Save Settings</button>
          <span id="bc-nl-sstatus" class="bc-status-msg"></span>
        </div>
      </form>
    </div>

    <script>
      (function() {
        let subscribers = ${JSON.stringify(subscribers)};
        const subsEl = document.getElementById('bc-subs-list');

        function renderSubs() {
          if (!subscribers.length) { subsEl.innerHTML = '<p class="bc-muted">No subscribers yet.</p>'; return; }
          subsEl.innerHTML = subscribers.map((s) => \`
            <div style="display:flex; justify-content:space-between; align-items:center; padding:0.5rem 0; border-bottom:1px solid hsl(var(--border));">
              <span><strong>\${s.email}</strong> \${s.name ? '(' + s.name + ')' : ''}</span>
              <button type="button" class="bc-btn bc-btn-danger" data-del="\${s.id}">Remove</button>
            </div>
          \`).join('');
        }

        subsEl.addEventListener('click', async (e) => {
          if (e.target.dataset.del) {
            await window.bcOwnerFetch('/api/owner/newsletter/' + encodeURIComponent(e.target.dataset.del), 'DELETE');
            subscribers = subscribers.filter((s) => s.id !== e.target.dataset.del);
            renderSubs();
          }
        });

        document.getElementById('bc-export-csv').addEventListener('click', () => {
          const rows = [['email', 'name', 'subscribedAt'], ...subscribers.map((s) => [s.email, s.name || '', s.subscribedAt])];
          const csv = rows.map((r) => r.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\\n');
          const blob = new Blob([csv], { type: 'text/csv' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'subscribers.csv';
          a.click();
        });

        document.getElementById('bc-disp-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          await window.bcOwnerFetch('/api/owner/newsletter/dispatch', 'POST', Object.fromEntries(fd.entries()));
          document.getElementById('bc-disp-status').textContent = 'Dispatch published!';
          e.target.reset();
        });

        document.getElementById('bc-nl-settings').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          await window.bcOwnerFetch('/api/owner/newsletter', 'POST', Object.fromEntries(fd.entries()));
          document.getElementById('bc-nl-sstatus').textContent = 'Saved!';
        });

        renderSubs();
      })();
    </script>
  `;
}

export function handleApi({ req, parts, body, ctx }) {
  if (req.method === 'GET') return getNewsletterData(ctx);
  if (req.method === 'POST' && parts[3] === 'dispatch') {
    return { status: 201, data: { ok: true, dispatch: publishDispatch(ctx, body) } };
  }
  if (req.method === 'POST' || req.method === 'PUT') return { ok: true, data: saveNewsletterSettings(ctx, body) };
  if (req.method === 'DELETE' && parts[3]) return { ok: true, data: deleteSubscriber(ctx, parts[3]) };
  return { status: 405, data: { error: 'Method not allowed' } };
}

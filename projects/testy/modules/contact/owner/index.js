import { deleteSubmission, getContactData, updateContactSettings } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const { settings, submissions = [] } = getContactData(ctx);
  const esc = ctx.escapeHtml;

  return `
    <div class="bc-owner-header">
      <h1>Contact Form & Submissions</h1>
      <p class="bc-muted">Manage contact page copy and review visitor inquiries.</p>
    </div>

    <div class="bc-panel">
      <h2 style="margin-top:0;">Form Settings</h2>
      <form id="bc-contact-settings-form" class="bc-form">
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem;">
          <label class="bc-label"><span>Heading</span><input type="text" name="heading" class="bc-input" value="${esc(settings.heading)}" required /></label>
          <label class="bc-label"><span>Recipient Email</span><input type="email" name="recipientEmail" class="bc-input" value="${esc(settings.recipientEmail)}" required /></label>
        </div>
        <label class="bc-label"><span>Description</span><textarea name="description" rows="2" class="bc-textarea">${esc(settings.description)}</textarea></label>
        <label class="bc-label"><span>Success Message</span><input type="text" name="successMessage" class="bc-input" value="${esc(settings.successMessage)}" required /></label>
        <div class="bc-form-actions">
          <button type="submit" class="bc-btn bc-btn-primary">Save Settings</button>
          <span id="bc-contact-status" class="bc-status-msg"></span>
        </div>
      </form>
    </div>

    <div class="bc-panel">
      <h2 style="margin-top:0;">Submissions (${submissions.length})</h2>
      <div id="bc-submissions-list"></div>
    </div>

    <script>
      (function() {
        let submissions = ${JSON.stringify(submissions)};
        const listEl = document.getElementById('bc-submissions-list');

        function renderSubmissions() {
          if (!submissions.length) {
            listEl.innerHTML = '<p class="bc-muted">No submissions yet.</p>';
            return;
          }
          listEl.innerHTML = '';
          submissions.forEach((s) => {
            const card = document.createElement('div');
            card.style.cssText = 'border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:1rem; margin-bottom:0.75rem;';
            card.innerHTML = \`
              <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
                <div><strong>\${s.name}</strong> &lt;\${s.email}&gt; <span class="bc-badge">\${new Date(s.createdAt).toLocaleString()}</span></div>
                <button type="button" class="bc-btn bc-btn-danger" data-del="\${s.id}">Delete</button>
              </div>
              \${s.subject ? '<div style="font-weight:500; margin-top:0.4rem;">' + s.subject + '</div>' : ''}
              <p style="margin:0.4rem 0 0; white-space:pre-wrap;">\${s.message}</p>
            \`;
            listEl.appendChild(card);
          });
        }

        listEl.addEventListener('click', async (e) => {
          const delId = e.target.dataset.del;
          if (delId) {
            await window.bcOwnerFetch('/api/owner/contact/' + encodeURIComponent(delId), 'DELETE');
            submissions = submissions.filter((s) => s.id !== delId);
            renderSubmissions();
          }
        });

        document.getElementById('bc-contact-settings-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          await window.bcOwnerFetch('/api/owner/contact', 'POST', Object.fromEntries(fd.entries()));
          document.getElementById('bc-contact-status').textContent = 'Settings saved!';
        });

        renderSubmissions();
      })();
    </script>
  `;
}

export function handleApi({ req, parts, body, ctx }) {
  if (req.method === 'GET') return getContactData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') {
    return { ok: true, data: updateContactSettings(ctx, body) };
  }
  if (req.method === 'DELETE' && parts[3]) {
    return { ok: true, data: deleteSubmission(ctx, parts[3]) };
  }
  return { status: 405, data: { error: 'Method not allowed' } };
}

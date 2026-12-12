import { deleteSubmission, getContactData, updateContactSettings } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const { settings = {}, submissions = [] } = getContactData(ctx);
  const esc = ctx.escapeHtml;
  const locImg = settings.locationImage || { url: '', alt: '' };
  const suppImg = settings.supportingImage || { url: '', alt: '' };

  return `
    <div class="bc-owner-header">
      <h1>Contact Form & Submissions</h1>
      <p class="bc-muted">Manage contact details, opening hours, image slots, form labels, and visitor inquiries.</p>
    </div>

    <div class="bc-panel">
      <h2 style="margin-top:0;">Page Content & Business Details</h2>
      <form id="bc-contact-settings-form" class="bc-form">
        <div style="display:grid; grid-template-columns:1fr 2fr; gap:1rem;">
          <label class="bc-label"><span>Eyebrow Label</span><input type="text" name="eyebrow" class="bc-input" value="${esc(settings.eyebrow || '')}" /></label>
          <label class="bc-label"><span>Heading</span><input type="text" name="heading" class="bc-input" value="${esc(settings.heading || '')}" required /></label>
        </div>
        <label class="bc-label"><span>Description</span><textarea name="description" rows="2" class="bc-textarea">${esc(settings.description || '')}</textarea></label>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem;">
          <label class="bc-label"><span>Public Contact Email</span><input type="email" name="contactEmail" class="bc-input" value="${esc(settings.contactEmail || '')}" /></label>
          <label class="bc-label"><span>Telephone</span><input type="text" name="contactPhone" class="bc-input" value="${esc(settings.contactPhone || '')}" /></label>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem;">
          <label class="bc-label"><span>Address</span><input type="text" name="address" class="bc-input" value="${esc(settings.address || '')}" /></label>
          <label class="bc-label"><span>Opening Hours</span><input type="text" name="openingHours" class="bc-input" value="${esc(settings.openingHours || '')}" /></label>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:1rem;">
          <label class="bc-label"><span>Submit Button Label</span><input type="text" name="submitButtonLabel" class="bc-input" value="${esc(settings.submitButtonLabel || 'Send Inquiry')}" required /></label>
          <label class="bc-label"><span>Notification Email</span><input type="email" name="recipientEmail" class="bc-input" value="${esc(settings.recipientEmail || '')}" required /></label>
          <label class="bc-label"><span>Success Message</span><input type="text" name="successMessage" class="bc-input" value="${esc(settings.successMessage || '')}" required /></label>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem; margin:0.5rem 0;">
          <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:0.85rem;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
              <strong style="font-size:0.875rem;">Location Image Slot</strong>
              <div class="bc-row-actions">
                <label class="bc-btn bc-btn-outline" style="cursor:pointer; padding:0.3rem 0.6rem; font-size:0.75rem;">Upload<input type="file" id="bc-loc-upload" accept="image/*" style="display:none;" /></label>
                <button type="button" id="bc-loc-clear" class="bc-btn bc-btn-ghost" style="padding:0.3rem 0.6rem; font-size:0.75rem;">Remove</button>
              </div>
            </div>
            <input type="text" id="bc-loc-url" class="bc-input" placeholder="Image URL or upload" value="${esc(locImg.url || '')}" style="margin-bottom:0.4rem;" />
            <input type="text" id="bc-loc-alt" class="bc-input" placeholder="Alt text" value="${esc(locImg.alt || '')}" />
          </div>

          <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:0.85rem;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
              <strong style="font-size:0.875rem;">Supporting Image Slot</strong>
              <div class="bc-row-actions">
                <label class="bc-btn bc-btn-outline" style="cursor:pointer; padding:0.3rem 0.6rem; font-size:0.75rem;">Upload<input type="file" id="bc-csupp-upload" accept="image/*" style="display:none;" /></label>
                <button type="button" id="bc-csupp-clear" class="bc-btn bc-btn-ghost" style="padding:0.3rem 0.6rem; font-size:0.75rem;">Remove</button>
              </div>
            </div>
            <input type="text" id="bc-csupp-url" class="bc-input" placeholder="Image URL or upload" value="${esc(suppImg.url || '')}" style="margin-bottom:0.4rem;" />
            <input type="text" id="bc-csupp-alt" class="bc-input" placeholder="Alt text" value="${esc(suppImg.alt || '')}" />
          </div>
        </div>

        <div class="bc-form-actions">
          <button type="submit" class="bc-btn bc-btn-primary">Save Changes</button>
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
        const locUrl = document.getElementById('bc-loc-url');
        const locAlt = document.getElementById('bc-loc-alt');
        const suppUrl = document.getElementById('bc-csupp-url');
        const suppAlt = document.getElementById('bc-csupp-alt');

        function wireUpload(inputId, urlEl, clearId, altEl) {
          document.getElementById(inputId).addEventListener('change', (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => { urlEl.value = reader.result; };
            reader.readAsDataURL(file);
          });
          document.getElementById(clearId).addEventListener('click', () => {
            urlEl.value = '';
            altEl.value = '';
          });
        }
        wireUpload('bc-loc-upload', locUrl, 'bc-loc-clear', locAlt);
        wireUpload('bc-csupp-upload', suppUrl, 'bc-csupp-clear', suppAlt);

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
          const payload = {
            ...Object.fromEntries(fd.entries()),
            locationImage: { url: locUrl.value, alt: locAlt.value },
            supportingImage: { url: suppUrl.value, alt: suppAlt.value }
          };
          await window.bcOwnerFetch('/api/owner/contact', 'POST', payload);
          document.getElementById('bc-contact-status').textContent = 'Saved!';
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

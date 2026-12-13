import { deleteSubmission, getContactData, updateContactSettings } from '../shared/service.js';

export function renderEditPage({ ctx }) {
  const { settings = {} } = getContactData(ctx);
  const esc = ctx.escapeHtml;
  const locImg = settings.locationImage || { url: '', alt: '' };
  const suppImg = settings.supportingImage || { url: '', alt: '' };

  return `
    <div class="bc-owner-header">
      <h1>Contact Page Text &amp; Images</h1>
      <p class="bc-muted">Edit the contact page copy, form labels, and image slots. Incoming inquiries are managed on the Contact feature page.</p>
    </div>

    <div class="bc-panel">
      <form id="bc-contact-settings-form" class="bc-form">
        <div style="display:grid; grid-template-columns:1fr 2fr; gap:1rem;">
          <label class="bc-label"><span>Eyebrow Label</span><input type="text" name="eyebrow" class="bc-input" value="${esc(settings.eyebrow || '')}" /></label>
          <label class="bc-label"><span>Heading</span><input type="text" name="heading" class="bc-input" value="${esc(settings.heading || '')}" required /></label>
        </div>
        <label class="bc-label"><span>Description</span><textarea name="description" rows="2" class="bc-textarea">${esc(settings.description || '')}</textarea></label>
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

    <script>
      (function() {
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
      })();
    </script>
  `;
}

export function renderOwnerPage({ ctx }) {
  const { settings = {}, submissions = [] } = getContactData(ctx);
  const biz = typeof ctx.getBusinessDetails === 'function' ? ctx.getBusinessDetails() : {};
  const esc = ctx.escapeHtml;

  return `
    <div class="bc-owner-header">
      <h1>Contact Inquiries</h1>
      <p class="bc-muted">Read and delete incoming inquiries. Page copy, form labels, and images are managed in <a href="/manage/edit" class="bc-link">Edit Website</a>.</p>
    </div>

    <div class="bc-panel">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem; margin-bottom:0.75rem;">
        <div>
          <h2 style="margin:0;">Business Contact Details</h2>
          <p class="bc-muted" style="margin:0.25rem 0 0; font-size:0.85rem;">Email, telephone, address, and opening hours are shared across all modules.</p>
        </div>
        <a href="/manage/settings" class="bc-btn bc-btn-outline">Edit in Site Settings →</a>
      </div>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:0.75rem; font-size:0.875rem;">
        <div style="padding:0.65rem; border:1px solid hsl(var(--border)); border-radius:var(--radius);"><div class="bc-muted" style="font-size:0.75rem;">Email</div><strong>${esc(biz.contactEmail || settings.contactEmail || 'Not set')}</strong></div>
        <div style="padding:0.65rem; border:1px solid hsl(var(--border)); border-radius:var(--radius);"><div class="bc-muted" style="font-size:0.75rem;">Telephone</div><strong>${esc(biz.contactPhone || settings.contactPhone || 'Not set')}</strong></div>
        <div style="padding:0.65rem; border:1px solid hsl(var(--border)); border-radius:var(--radius);"><div class="bc-muted" style="font-size:0.75rem;">Address</div><strong>${esc(biz.address || settings.address || 'Not set')}</strong></div>
        <div style="padding:0.65rem; border:1px solid hsl(var(--border)); border-radius:var(--radius);"><div class="bc-muted" style="font-size:0.75rem;">Opening Hours</div><strong>${esc(biz.openingHours || settings.openingHours || 'Not set')}</strong></div>
      </div>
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

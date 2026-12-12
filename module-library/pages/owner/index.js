import { deletePage, getPagesData, upsertPage } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const { pages = [] } = getPagesData(ctx);

  return `
    <div class="bc-owner-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem;">
      <div>
        <h1>Pages</h1>
        <p class="bc-muted">Edit page copy, feature & supporting image slots, visibility, and navigation order.</p>
      </div>
      <button type="button" id="bc-new-page-btn" class="bc-btn bc-btn-primary">+ New Page</button>
    </div>

    <div class="bc-panel">
      <table class="bc-table">
        <thead>
          <tr><th>Title</th><th>URL</th><th>Status</th><th>Actions</th></tr>
        </thead>
        <tbody id="bc-pages-tbody"></tbody>
      </table>
    </div>

    <div class="bc-panel" id="bc-page-editor-panel" style="display:none;">
      <h2 id="bc-editor-heading" style="margin-top:0;">Edit Page</h2>
      <form id="bc-page-form" class="bc-form">
        <input type="hidden" name="id" />
        <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:1rem;">
          <label class="bc-label"><span>Page Title</span><input type="text" name="title" class="bc-input" required /></label>
          <label class="bc-label"><span>URL Path</span><input type="text" name="slug" class="bc-input" required placeholder="/services" /></label>
          <label class="bc-label"><span>Eyebrow Label</span><input type="text" name="eyebrow" class="bc-input" placeholder="e.g. Our Story" /></label>
        </div>
        <label class="bc-label"><span>Heading</span><input type="text" name="heading" class="bc-input" /></label>
        <label class="bc-label"><span>Subheading</span><input type="text" name="subheading" class="bc-input" /></label>
        <label class="bc-label"><span>Body Content</span><textarea name="body" rows="6" class="bc-textarea"></textarea></label>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem;">
          <label class="bc-label"><span>Primary CTA Label</span><input type="text" name="ctaLabel" class="bc-input" /></label>
          <label class="bc-label"><span>Primary CTA Link</span><input type="text" name="ctaHref" class="bc-input" /></label>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem;">
          <label class="bc-label"><span>Secondary CTA Label</span><input type="text" name="secondaryCtaLabel" class="bc-input" /></label>
          <label class="bc-label"><span>Secondary CTA Link</span><input type="text" name="secondaryCtaHref" class="bc-input" /></label>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem; margin:0.5rem 0;">
          <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:0.85rem;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
              <strong style="font-size:0.875rem;">Feature Image Slot</strong>
              <div class="bc-row-actions">
                <label class="bc-btn bc-btn-outline" style="cursor:pointer; padding:0.3rem 0.6rem; font-size:0.75rem;">Upload<input type="file" id="bc-feat-upload" accept="image/*" style="display:none;" /></label>
                <button type="button" id="bc-feat-clear" class="bc-btn bc-btn-ghost" style="padding:0.3rem 0.6rem; font-size:0.75rem;">Remove</button>
              </div>
            </div>
            <input type="text" id="bc-feat-url" class="bc-input" placeholder="Image URL or upload" style="margin-bottom:0.4rem;" />
            <input type="text" id="bc-feat-alt" class="bc-input" placeholder="Alt text" />
          </div>

          <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:0.85rem;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
              <strong style="font-size:0.875rem;">Supporting Image Slot</strong>
              <div class="bc-row-actions">
                <label class="bc-btn bc-btn-outline" style="cursor:pointer; padding:0.3rem 0.6rem; font-size:0.75rem;">Upload<input type="file" id="bc-supp-upload" accept="image/*" style="display:none;" /></label>
                <button type="button" id="bc-supp-clear" class="bc-btn bc-btn-ghost" style="padding:0.3rem 0.6rem; font-size:0.75rem;">Remove</button>
              </div>
            </div>
            <input type="text" id="bc-supp-url" class="bc-input" placeholder="Image URL or upload" style="margin-bottom:0.4rem;" />
            <input type="text" id="bc-supp-alt" class="bc-input" placeholder="Alt text" />
          </div>
        </div>

        <div style="display:flex; gap:1.5rem;">
          <label style="display:flex; align-items:center; gap:0.5rem;"><input type="checkbox" name="published" checked /> Published</label>
          <label style="display:flex; align-items:center; gap:0.5rem;"><input type="checkbox" name="showInNav" checked /> Show in Header Navigation</label>
        </div>
        <div class="bc-form-actions">
          <button type="submit" class="bc-btn bc-btn-primary">Save Changes</button>
          <button type="button" id="bc-cancel-page" class="bc-btn bc-btn-outline">Cancel</button>
          <span id="bc-page-status" class="bc-status-msg"></span>
        </div>
      </form>
    </div>

    <script>
      (function() {
        let pages = ${JSON.stringify(pages)};
        const tbody = document.getElementById('bc-pages-tbody');
        const panel = document.getElementById('bc-page-editor-panel');
        const form = document.getElementById('bc-page-form');
        const featUrl = document.getElementById('bc-feat-url');
        const featAlt = document.getElementById('bc-feat-alt');
        const suppUrl = document.getElementById('bc-supp-url');
        const suppAlt = document.getElementById('bc-supp-alt');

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
        wireUpload('bc-feat-upload', featUrl, 'bc-feat-clear', featAlt);
        wireUpload('bc-supp-upload', suppUrl, 'bc-supp-clear', suppAlt);

        function renderTable() {
          tbody.innerHTML = '';
          pages.forEach((p) => {
            const tr = document.createElement('tr');
            tr.innerHTML = \`
              <td><strong>\${p.title}</strong></td>
              <td><code>\${p.slug}</code></td>
              <td><span class="bc-badge">\${p.published !== false ? 'Published' : 'Draft'}</span></td>
              <td class="bc-row-actions">
                <button type="button" class="bc-btn bc-btn-outline" data-edit="\${p.id}">Edit</button>
                <a href="\${p.slug}" target="_blank" class="bc-btn bc-btn-ghost">View ↗</a>
                <button type="button" class="bc-btn bc-btn-danger" data-del="\${p.id}">Delete</button>
              </td>
            \`;
            tbody.appendChild(tr);
          });
        }

        function openEditor(page) {
          panel.style.display = 'block';
          document.getElementById('bc-editor-heading').textContent = page ? 'Edit Page: ' + page.title : 'Create New Page';
          form.id.value = page?.id || '';
          form.title.value = page?.title || '';
          form.slug.value = page?.slug || '/';
          form.eyebrow.value = page?.eyebrow || '';
          form.heading.value = page?.heading || '';
          form.subheading.value = page?.subheading || '';
          form.body.value = page?.body || '';
          form.ctaLabel.value = page?.ctaLabel || '';
          form.ctaHref.value = page?.ctaHref || '';
          form.secondaryCtaLabel.value = page?.secondaryCtaLabel || '';
          form.secondaryCtaHref.value = page?.secondaryCtaHref || '';
          featUrl.value = page?.featureImage?.url || '';
          featAlt.value = page?.featureImage?.alt || '';
          suppUrl.value = page?.supportingImage?.url || '';
          suppAlt.value = page?.supportingImage?.alt || '';
          form.published.checked = page ? page.published !== false : true;
          form.showInNav.checked = page ? page.showInNav !== false : true;
          panel.scrollIntoView({ behavior: 'smooth' });
        }

        document.getElementById('bc-new-page-btn').addEventListener('click', () => openEditor(null));
        document.getElementById('bc-cancel-page').addEventListener('click', () => { panel.style.display = 'none'; });

        tbody.addEventListener('click', async (e) => {
          const editId = e.target.dataset.edit;
          if (editId) openEditor(pages.find((p) => p.id === editId));
          const delId = e.target.dataset.del;
          if (delId) {
            await window.bcOwnerFetch('/api/owner/pages/' + encodeURIComponent(delId), 'DELETE');
            pages = pages.filter((p) => p.id !== delId);
            renderTable();
          }
        });

        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const payload = {
            id: form.id.value || undefined,
            title: form.title.value,
            slug: form.slug.value,
            eyebrow: form.eyebrow.value,
            heading: form.heading.value,
            subheading: form.subheading.value,
            body: form.body.value,
            ctaLabel: form.ctaLabel.value,
            ctaHref: form.ctaHref.value,
            secondaryCtaLabel: form.secondaryCtaLabel.value,
            secondaryCtaHref: form.secondaryCtaHref.value,
            featureImage: { url: featUrl.value, alt: featAlt.value },
            supportingImage: { url: suppUrl.value, alt: suppAlt.value },
            published: form.published.checked,
            showInNav: form.showInNav.checked
          };
          const res = await window.bcOwnerFetch('/api/owner/pages', 'POST', payload);
          const idx = pages.findIndex((p) => p.id === res.data.id);
          if (idx >= 0) pages[idx] = res.data;
          else pages.push(res.data);
          renderTable();
          document.getElementById('bc-page-status').textContent = 'Saved!';
        });

        renderTable();
      })();
    </script>
  `;
}

export function handleApi({ req, parts, body, ctx }) {
  if (req.method === 'GET') return getPagesData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') {
    const saved = upsertPage(ctx, body);
    return { ok: true, data: saved };
  }
  if (req.method === 'DELETE' && parts[3]) {
    return { ok: true, data: deletePage(ctx, parts[3]) };
  }
  return { status: 405, data: { error: 'Method not allowed' } };
}

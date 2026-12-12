import { getHomeData, saveHomeData } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const data = getHomeData(ctx);
  const esc = ctx.escapeHtml;

  return `
    <div class="bc-owner-header">
      <h1>Home Showcase</h1>
      <p class="bc-muted">Edit your homepage hero, about section, service/highlight items, and image slots.</p>
    </div>

    <form id="bc-home-form" class="bc-form">
      <div class="bc-panel">
        <h2 style="margin-top:0;">Hero Section</h2>
        <div style="display:grid; grid-template-columns:1fr 2fr; gap:1rem;">
          <label class="bc-label"><span>Eyebrow Label</span><input type="text" name="heroEyebrow" class="bc-input" value="${esc(data.heroEyebrow || '')}" /></label>
          <label class="bc-label"><span>Hero Heading</span><input type="text" name="heroHeading" class="bc-input" value="${esc(data.heroHeading || '')}" required /></label>
        </div>
        <label class="bc-label"><span>Hero Subtitle</span><textarea name="heroSubtitle" rows="2" class="bc-textarea">${esc(data.heroSubtitle || '')}</textarea></label>
        <div style="display:grid; grid-template-columns:1fr 1fr 1fr 1fr; gap:0.75rem;">
          <label class="bc-label"><span>Primary CTA</span><input type="text" name="primaryCtaLabel" class="bc-input" value="${esc(data.primaryCtaLabel || '')}" /></label>
          <label class="bc-label"><span>Primary Link</span><input type="text" name="primaryCtaHref" class="bc-input" value="${esc(data.primaryCtaHref || '')}" /></label>
          <label class="bc-label"><span>Secondary CTA</span><input type="text" name="secondaryCtaLabel" class="bc-input" value="${esc(data.secondaryCtaLabel || '')}" /></label>
          <label class="bc-label"><span>Secondary Link</span><input type="text" name="secondaryCtaHref" class="bc-input" value="${esc(data.secondaryCtaHref || '')}" /></label>
        </div>
        <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:0.85rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
            <strong style="font-size:0.875rem;">Hero Image Slot</strong>
            <div class="bc-row-actions">
              <label class="bc-btn bc-btn-outline" style="cursor:pointer; padding:0.3rem 0.6rem; font-size:0.75rem;">Upload<input type="file" id="bc-hero-upload" accept="image/*" style="display:none;" /></label>
              <button type="button" id="bc-hero-clear" class="bc-btn bc-btn-ghost" style="padding:0.3rem 0.6rem; font-size:0.75rem;">Remove</button>
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.5rem;">
            <input type="text" id="bc-hero-url" class="bc-input" placeholder="Image URL or upload" value="${esc(data.heroImage?.url || '')}" />
            <input type="text" id="bc-hero-alt" class="bc-input" placeholder="Alt text" value="${esc(data.heroImage?.alt || '')}" />
          </div>
        </div>
      </div>

      <div class="bc-panel">
        <h2 style="margin-top:0;">About Section</h2>
        <div style="display:grid; grid-template-columns:1fr 2fr; gap:1rem;">
          <label class="bc-label"><span>About Eyebrow</span><input type="text" name="aboutEyebrow" class="bc-input" value="${esc(data.aboutEyebrow || '')}" /></label>
          <label class="bc-label"><span>About Heading</span><input type="text" name="aboutHeading" class="bc-input" value="${esc(data.aboutHeading || '')}" /></label>
        </div>
        <label class="bc-label"><span>About Body</span><textarea name="aboutBody" rows="4" class="bc-textarea">${esc(data.aboutBody || '')}</textarea></label>
        <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:0.85rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
            <strong style="font-size:0.875rem;">About Image Slot</strong>
            <div class="bc-row-actions">
              <label class="bc-btn bc-btn-outline" style="cursor:pointer; padding:0.3rem 0.6rem; font-size:0.75rem;">Upload<input type="file" id="bc-about-upload" accept="image/*" style="display:none;" /></label>
              <button type="button" id="bc-about-clear" class="bc-btn bc-btn-ghost" style="padding:0.3rem 0.6rem; font-size:0.75rem;">Remove</button>
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.5rem;">
            <input type="text" id="bc-about-url" class="bc-input" placeholder="Image URL or upload" value="${esc(data.aboutImage?.url || '')}" />
            <input type="text" id="bc-about-alt" class="bc-input" placeholder="Alt text" value="${esc(data.aboutImage?.alt || '')}" />
          </div>
        </div>
      </div>

      <div class="bc-panel">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.75rem;">
          <h2 style="margin:0;">Highlights / Services Overview</h2>
          <button type="button" id="bc-add-highlight" class="bc-btn bc-btn-outline">+ Add Item</button>
        </div>
        <label class="bc-label"><span>Section Heading</span><input type="text" name="highlightsHeading" class="bc-input" value="${esc(data.highlightsHeading || '')}" /></label>
        <div id="bc-highlights-list" style="display:flex; flex-direction:column; gap:0.5rem;"></div>
      </div>

      <div class="bc-form-actions">
        <button type="submit" class="bc-btn bc-btn-primary">Save Changes</button>
        <span id="bc-home-status" class="bc-status-msg"></span>
      </div>
    </form>

    <script>
      (function() {
        let highlights = ${JSON.stringify(data.highlights || [])};
        const listEl = document.getElementById('bc-highlights-list');
        const heroUrl = document.getElementById('bc-hero-url');
        const heroAlt = document.getElementById('bc-hero-alt');
        const aboutUrl = document.getElementById('bc-about-url');
        const aboutAlt = document.getElementById('bc-about-alt');

        function wireUpload(inId, urlEl, clrId, altEl) {
          document.getElementById(inId).addEventListener('change', (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const r = new FileReader();
            r.onload = () => { urlEl.value = r.result; };
            r.readAsDataURL(f);
          });
          document.getElementById(clrId).addEventListener('click', () => { urlEl.value = ''; altEl.value = ''; });
        }
        wireUpload('bc-hero-upload', heroUrl, 'bc-hero-clear', heroAlt);
        wireUpload('bc-about-upload', aboutUrl, 'bc-about-clear', aboutAlt);

        function renderHighlights() {
          listEl.innerHTML = '';
          highlights.forEach((h, idx) => {
            const row = document.createElement('div');
            row.style.cssText = 'display:grid; grid-template-columns:1fr 2fr auto; gap:0.5rem; align-items:center;';
            row.innerHTML = \`
              <input type="text" class="bc-input" placeholder="Title" value="\${(h.title || '').replace(/"/g, '&quot;')}" data-idx="\${idx}" data-field="title" />
              <input type="text" class="bc-input" placeholder="Description" value="\${(h.description || '').replace(/"/g, '&quot;')}" data-idx="\${idx}" data-field="description" />
              <button type="button" class="bc-btn bc-btn-danger" data-del="\${idx}">×</button>
            \`;
            listEl.appendChild(row);
          });
        }

        listEl.addEventListener('input', (e) => {
          const idx = Number(e.target.dataset.idx);
          const field = e.target.dataset.field;
          if (!Number.isNaN(idx) && field) highlights[idx][field] = e.target.value;
        });

        listEl.addEventListener('click', (e) => {
          if (e.target.dataset.del !== undefined) {
            highlights.splice(Number(e.target.dataset.del), 1);
            renderHighlights();
          }
        });

        document.getElementById('bc-add-highlight').addEventListener('click', () => {
          highlights.push({ title: 'Lorem Ipsum', description: 'Dolor sit amet, consectetur adipiscing elit.' });
          renderHighlights();
        });

        document.getElementById('bc-home-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          await window.bcOwnerFetch('/api/owner/home', 'POST', {
            ...Object.fromEntries(fd.entries()),
            heroImage: { url: heroUrl.value, alt: heroAlt.value },
            aboutImage: { url: aboutUrl.value, alt: aboutAlt.value },
            highlights
          });
          document.getElementById('bc-home-status').textContent = 'Saved!';
        });

        renderHighlights();
      })();
    </script>
  `;
}

export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getHomeData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') return { ok: true, data: saveHomeData(ctx, body) };
  return { status: 405, data: { error: 'Method not allowed' } };
}

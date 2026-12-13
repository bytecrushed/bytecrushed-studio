import { getAboutData, saveAboutData } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const esc = ctx.escapeHtml;
  const data = getAboutData(ctx);
  const valuesText = (Array.isArray(data.values) ? data.values : [])
    .map((value) => `${value.title || ''} | ${value.description || ''}`)
    .join('\n');

  return `
    <div class="bc-owner-header">
      <h1>About Us</h1>
      <p class="bc-muted">Edit your story, mission, values, and supporting imagery. Changes appear on the /about page.</p>
    </div>
    <form id="bc-about-form" class="bc-form">
      <div class="bc-panel">
        <h2 style="margin:0 0 0.35rem; font-size:1.1rem;">Story</h2>
        <p class="bc-muted" style="margin:0 0 1rem; font-size:0.85rem;">The introduction and narrative shown on your About page.</p>
        <label class="bc-label"><span>Eyebrow Label</span><input class="bc-input" name="eyebrow" value="${esc(data.eyebrow || '')}" /></label>
        <label class="bc-label" style="margin-top:0.75rem;"><span>Heading</span><input class="bc-input" name="heading" value="${esc(data.heading || '')}" required /></label>
        <label class="bc-label" style="margin-top:0.75rem;"><span>Intro</span><textarea class="bc-textarea" name="intro" rows="2">${esc(data.intro || '')}</textarea></label>
        <label class="bc-label" style="margin-top:0.75rem;"><span>Story</span><textarea class="bc-textarea" name="body" rows="6">${esc(data.body || '')}</textarea></label>
      </div>

      <div class="bc-panel">
        <h2 style="margin:0 0 0.35rem; font-size:1.1rem;">Images</h2>
        <p class="bc-muted" style="margin:0 0 1rem; font-size:0.85rem;">Use the media library URL or an external image URL.</p>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.75rem;">
          <label class="bc-label"><span>Lead Image URL</span><input class="bc-input" name="featureImageUrl" value="${esc(data.featureImage?.url || '')}" /></label>
          <label class="bc-label"><span>Lead Image Alt</span><input class="bc-input" name="featureImageAlt" value="${esc(data.featureImage?.alt || '')}" /></label>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.75rem; margin-top:0.75rem;">
          <label class="bc-label"><span>Supporting Image URL</span><input class="bc-input" name="secondaryImageUrl" value="${esc(data.secondaryImage?.url || '')}" /></label>
          <label class="bc-label"><span>Supporting Image Alt</span><input class="bc-input" name="secondaryImageAlt" value="${esc(data.secondaryImage?.alt || '')}" /></label>
        </div>
      </div>

      <div class="bc-panel">
        <h2 style="margin:0 0 0.35rem; font-size:1.1rem;">Values</h2>
        <p class="bc-muted" style="margin:0 0 1rem; font-size:0.85rem;">One value per line using <code>Title | Description</code>.</p>
        <label class="bc-label"><span>Values</span><textarea class="bc-textarea" name="values" rows="4">${esc(valuesText)}</textarea></label>
      </div>

      <div class="bc-form-actions">
        <button type="submit" class="bc-btn bc-btn-primary">Save About Page</button>
        <span id="bc-about-status" class="bc-status-msg"></span>
      </div>
    </form>
    <script>
      (function() {
        function parseValues(text) {
          return String(text || '').split('\\n').map(function(line) { return line.trim(); }).filter(Boolean).map(function(line) {
            var parts = line.split('|');
            return { title: (parts[0] || '').trim(), description: (parts.slice(1).join('|') || '').trim() };
          });
        }
        document.getElementById('bc-about-form').addEventListener('submit', async function(e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          var status = document.getElementById('bc-about-status');
          status.textContent = 'Saving...';
          var payload = {
            eyebrow: fd.get('eyebrow'),
            heading: fd.get('heading'),
            intro: fd.get('intro'),
            body: fd.get('body'),
            featureImage: { url: fd.get('featureImageUrl'), alt: fd.get('featureImageAlt') },
            secondaryImage: { url: fd.get('secondaryImageUrl'), alt: fd.get('secondaryImageAlt') },
            values: parseValues(fd.get('values'))
          };
          try {
            var res = await fetch('/api/owner/about/settings', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            });
            if (!res.ok) {
              var data = await res.json().catch(function() { return {}; });
              throw new Error(data.error || 'Save failed');
            }
            status.textContent = 'Saved!';
            setTimeout(function() { location.reload(); }, 350);
          } catch (err) {
            status.textContent = err.message || 'Save failed';
          }
        });
      })();
    </script>`;
}

export async function handleApi({ pathname, parts, body, ctx }) {
  if (parts[3] === 'settings') {
    saveAboutData(ctx, body || {});
    return { status: 200, data: { ok: true } };
  }
  return { status: 404, data: { error: 'Not found' } };
}

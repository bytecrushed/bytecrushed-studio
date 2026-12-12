import { addSubmission, getContactData } from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/contact';
}

export function render({ ctx }) {
  const { settings } = getContactData(ctx);
  const esc = ctx.escapeHtml;

  const fieldsHtml = (settings.fields || [])
    .map((f) => {
      if (f.type === 'textarea') {
        return `<label class="bc-label">
          <span>${esc(f.label)}${f.required ? ' *' : ''}</span>
          <textarea name="${esc(f.name)}" rows="4" class="bc-textarea" ${f.required ? 'required' : ''}></textarea>
        </label>`;
      }
      return `<label class="bc-label">
        <span>${esc(f.label)}${f.required ? ' *' : ''}</span>
        <input type="${esc(f.type || 'text')}" name="${esc(f.name)}" class="bc-input" ${f.required ? 'required' : ''} />
      </label>`;
    })
    .join('');

  return {
    title: settings.heading || 'Contact',
    html: `
      <section class="bc-section">
        <div class="bc-container" style="max-width:680px;">
          <h1 style="font-size:2.25rem; margin:0 0 0.5rem;">${esc(settings.heading || 'Contact Us')}</h1>
          <p class="bc-muted" style="margin:0 0 2rem;">${esc(settings.description || '')}</p>
          <div class="bc-card">
            <form id="bc-contact-form">
              ${fieldsHtml}
              <button type="submit" class="bc-btn bc-btn-primary">Send Message</button>
              <div id="bc-contact-result" style="margin-top:1rem; font-size:0.9rem;"></div>
            </form>
          </div>
        </div>
      </section>
      <script>
        document.getElementById('bc-contact-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const resultEl = document.getElementById('bc-contact-result');
          try {
            const res = await fetch('/api/public/contact/submit', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(Object.fromEntries(fd.entries()))
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Submission failed');
            resultEl.textContent = ${JSON.stringify(settings.successMessage || 'Thank you!')};
            resultEl.style.color = 'hsl(var(--primary))';
            e.target.reset();
          } catch (err) {
            resultEl.textContent = err.message;
            resultEl.style.color = 'hsl(var(--destructive))';
          }
        });
      </script>
    `
  };
}

export function handleApi({ req, parts, body, ctx }) {
  if (req.method === 'POST' && parts[3] === 'submit') {
    try {
      const submission = addSubmission(ctx, body);
      return { status: 201, data: { ok: true, id: submission.id } };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }
  return { status: 404, data: { error: 'Not found' } };
}

import { getNewsletterData, subscribeEmail } from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/newsletter';
}

export function render({ ctx }) {
  const { settings = {}, dispatches = [] } = getNewsletterData(ctx);
  const esc = ctx.escapeHtml;
  const layout = ctx.getModuleLayout('newsletter');

  const formCard = `
    <div class="bc-card">
      <h2 class="bc-h2" style="margin-top:0;">Join the List</h2>
      <form id="bc-nl-form">
        <label class="bc-label"><span>Name (optional)</span><input type="text" name="name" class="bc-input" /></label>
        <label class="bc-label"><span>Email Address *</span><input type="email" name="email" class="bc-input" required placeholder="you@example.com" /></label>
        <button type="submit" class="bc-btn bc-btn-primary" style="width:100%;">${esc(settings.buttonLabel || 'Subscribe')}</button>
        <div id="bc-nl-result" style="margin-top:0.75rem; font-size:0.9rem;"></div>
      </form>
    </div>`;

  const dispatchesHtml = dispatches.length
    ? dispatches
        .map(
          (d) => `
        <article class="bc-card">
          <div class="bc-muted" style="font-size:0.8rem; margin-bottom:0.35rem;">${new Date(d.publishedAt).toLocaleDateString()}</div>
          <h3 style="margin:0 0 0.5rem; font-size:1.15rem;">${esc(d.subject)}</h3>
          <p class="bc-muted" style="margin:0; font-size:0.925rem;">${esc(d.body)}</p>
        </article>`
        )
        .join('')
    : '<p class="bc-muted">No dispatches published yet.</p>';

  let bodyHtml = '';
  if (layout === 'centered-card') {
    bodyHtml = `
      <div style="max-width:560px; margin:0 auto 3rem;">${formCard}</div>
      <h2 class="bc-h2" style="margin-bottom:1.25rem;">Recent Dispatches</h2>
      <div class="bc-grid">${dispatchesHtml}</div>`;
  } else if (layout === 'archive-first') {
    bodyHtml = `
      <div class="bc-grid" style="margin-bottom:3rem;">${dispatchesHtml}</div>
      <div style="max-width:560px; margin:0 auto;">${formCard}</div>`;
  } else {
    bodyHtml = `
      <div class="bc-split" style="align-items:start;">
        <div>${formCard}</div>
        <div style="display:flex; flex-direction:column; gap:1rem;">${dispatchesHtml}</div>
      </div>`;
  }

  return {
    title: settings.heading || 'Newsletter',
    html: `
      <section class="bc-section">
        <div class="bc-container">
          <div style="max-width:680px; margin-bottom:2.5rem;">
            ${settings.eyebrow ? `<span class="bc-eyebrow">${esc(settings.eyebrow)}</span>` : ''}
            <h1 class="bc-display">${esc(settings.heading || 'Updates')}</h1>
            ${settings.description ? `<p class="bc-lead">${esc(settings.description)}</p>` : ''}
          </div>
          ${bodyHtml}
        </div>
      </section>
      <script>
        document.getElementById('bc-nl-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const resEl = document.getElementById('bc-nl-result');
          try {
            const res = await fetch('/api/public/newsletter/subscribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(Object.fromEntries(fd.entries()))
            });
            const out = await res.json();
            if (!res.ok) throw new Error(out.error || 'Subscription failed');
            resEl.textContent = 'Subscribed!';
            resEl.style.color = 'hsl(var(--primary))';
            e.target.reset();
          } catch (err) {
            resEl.textContent = err.message;
            resEl.style.color = 'hsl(var(--destructive))';
          }
        });
      </script>
    `
  };
}

export function handleApi({ req, parts, body, ctx }) {
  if (req.method === 'POST' && parts[3] === 'subscribe') {
    try {
      const sub = subscribeEmail(ctx, body);
      return { status: 201, data: { ok: true, subscriber: sub } };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }
  return { status: 404, data: { error: 'Not found' } };
}

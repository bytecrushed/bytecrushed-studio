import { getQuotesData, submitQuoteRequest } from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/quotes';
}

export function render({ ctx }) {
  const { settings = {} } = getQuotesData(ctx);
  const esc = ctx.escapeHtml;
  const layout = ctx.getModuleLayout('quotes');
  const options = settings.options || [];
  const baseFee = Number(settings.baseFee || 0);

  const optionsHtml = options
    .map(
      (o) => `
      <label class="bc-card bc-card-interactive" style="display:flex; justify-content:space-between; align-items:flex-start; gap:1rem; cursor:pointer;">
        <span style="display:flex; gap:0.75rem; align-items:flex-start;">
          <input type="checkbox" class="bc-quote-opt" value="${esc(o.id)}" data-price="${Number(o.price || 0)}" style="margin-top:0.25rem;" />
          <span>
            <strong style="display:block;">${esc(o.label)}</strong>
            <span class="bc-muted" style="font-size:0.875rem;">${esc(o.description || '')}</span>
          </span>
        </span>
        <span class="bc-badge">+$${Number(o.price || 0)}</span>
      </label>`
    )
    .join('');

  const summaryHtml = `
    <div class="bc-card">
      <span class="bc-eyebrow">Live Estimate</span>
      <div style="font-size:2.25rem; font-weight:700; margin-bottom:1rem;">$<span id="bc-quote-total">${baseFee}</span></div>
      <form id="bc-quote-form">
        <label class="bc-label"><span>Full Name *</span><input type="text" name="name" class="bc-input" required /></label>
        <label class="bc-label"><span>Email Address *</span><input type="email" name="email" class="bc-input" required /></label>
        <label class="bc-label"><span>Project Notes</span><textarea name="notes" rows="3" class="bc-textarea"></textarea></label>
        <button type="submit" class="bc-btn bc-btn-primary" style="width:100%;">Request Formal Quote</button>
        <div id="bc-quote-result" style="margin-top:0.75rem; font-size:0.9rem;"></div>
      </form>
    </div>`;

  let bodyHtml = '';
  if (layout === 'card-options') {
    bodyHtml = `
      <div class="bc-grid" style="margin-bottom:2.5rem;">${optionsHtml}</div>
      <div style="max-width:600px; margin:0 auto;">${summaryHtml}</div>`;
  } else if (layout === 'centered-calculator') {
    bodyHtml = `
      <div style="max-width:740px; margin:0 auto; display:flex; flex-direction:column; gap:1rem;">
        ${optionsHtml}
        <div style="margin-top:1rem;">${summaryHtml}</div>
      </div>`;
  } else {
    bodyHtml = `
      <div class="bc-split" style="align-items:start;">
        <div style="display:flex; flex-direction:column; gap:1rem;">${optionsHtml}</div>
        <div>${summaryHtml}</div>
      </div>`;
  }

  return {
    title: 'Request a Quote',
    html: `
      <section class="bc-section">
        <div class="bc-container">
          <div style="max-width:680px; margin-bottom:2.5rem;">
            ${settings.eyebrow ? `<span class="bc-eyebrow">${esc(settings.eyebrow)}</span>` : ''}
            <h1 class="bc-display">${esc(settings.heading || 'Quote Estimator')}</h1>
            ${settings.description ? `<p class="bc-lead">${esc(settings.description)}</p>` : ''}
          </div>
          ${bodyHtml}
        </div>
      </section>
      <script>
        (function() {
          const baseFee = ${baseFee};
          const totalEl = document.getElementById('bc-quote-total');
          const resultEl = document.getElementById('bc-quote-result');

          function recalc() {
            let sum = baseFee;
            document.querySelectorAll('.bc-quote-opt:checked').forEach((el) => {
              sum += Number(el.dataset.price || 0);
            });
            totalEl.textContent = sum;
          }

          document.addEventListener('change', (e) => {
            if (e.target.classList.contains('bc-quote-opt')) recalc();
          });

          document.getElementById('bc-quote-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const selectedIds = Array.from(document.querySelectorAll('.bc-quote-opt:checked')).map((el) => el.value);
            try {
              const res = await fetch('/api/public/quotes/request', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...Object.fromEntries(fd.entries()), selectedIds })
              });
              const out = await res.json();
              if (!res.ok) throw new Error(out.error || 'Request failed');
              resultEl.textContent = 'Quote request submitted! Estimate: $' + out.request.estimate;
              resultEl.style.color = 'hsl(var(--primary))';
              e.target.reset();
            } catch (err) {
              resultEl.textContent = err.message;
              resultEl.style.color = 'hsl(var(--destructive))';
            }
          });
        })();
      </script>
    `
  };
}

export function handleApi({ req, parts, body, ctx }) {
  if (req.method === 'POST' && parts[3] === 'request') {
    try {
      const request = submitQuoteRequest(ctx, body);
      return { status: 201, data: { ok: true, request } };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }
  return { status: 404, data: { error: 'Not found' } };
}

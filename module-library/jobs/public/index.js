import { getJobsData, submitApplication } from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/careers';
}

export function render({ ctx }) {
  const data = getJobsData(ctx);
  const esc = ctx.escapeHtml;
  const layout = ctx.getModuleLayout('jobs');
  const openJobs = (data.jobs || []).filter((j) => j.open !== false);
  const imgDef = ctx.getModule('jobs')?.manifest?.imageSlots?.teamImage || { aspectRatio: '16 / 10', label: 'Team Image' };

  const renderCard = (j) => `
    <article class="bc-card bc-card-interactive" style="display:flex; flex-direction:column; gap:0.6rem;">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
        <span class="bc-badge">${esc(j.department)}</span>
        <span class="bc-muted" style="font-size:0.8rem;">${esc(j.location)} • ${esc(j.type)}</span>
      </div>
      <h2 style="margin:0.15rem 0; font-size:1.2rem;">${esc(j.title)}</h2>
      <p class="bc-muted" style="margin:0; font-size:0.92rem; flex:1;">${esc(j.description)}</p>
      <button type="button" class="bc-btn bc-btn-primary" style="margin-top:0.5rem;" data-apply-id="${esc(j.id)}" data-apply-title="${esc(j.title)}">Apply Now</button>
    </article>`;

  let contentHtml = '';
  if (!openJobs.length) {
    contentHtml = '<p class="bc-muted">No open roles at this time.</p>';
  } else if (layout === 'department-list') {
    contentHtml = `
      <div style="display:flex; flex-direction:column; gap:1rem;">
        ${openJobs
          .map(
            (j) => `
          <div class="bc-card" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem;">
            <div>
              <span class="bc-badge">${esc(j.department)}</span>
              <h2 style="margin:0.35rem 0; font-size:1.2rem;">${esc(j.title)}</h2>
              <div class="bc-muted" style="font-size:0.875rem;">${esc(j.location)} • ${esc(j.type)}</div>
            </div>
            <button type="button" class="bc-btn bc-btn-primary" data-apply-id="${esc(j.id)}" data-apply-title="${esc(j.title)}">Apply</button>
          </div>`
          )
          .join('')}
      </div>`;
  } else if (layout === 'split-careers') {
    contentHtml = `
      <div class="bc-split" style="align-items:start;">
        <div>${ctx.renderImageSlot(data.teamImage, imgDef)}</div>
        <div style="display:flex; flex-direction:column; gap:1rem;">${openJobs.map(renderCard).join('')}</div>
      </div>`;
  } else {
    contentHtml = `<div class="bc-grid">${openJobs.map(renderCard).join('')}</div>`;
  }

  return {
    title: data.heading || 'Careers',
    html: `
      <section class="bc-section">
        <div class="bc-container">
          <div style="max-width:680px; margin-bottom:2.5rem;">
            ${data.eyebrow ? `<span class="bc-eyebrow">${esc(data.eyebrow)}</span>` : ''}
            <h1 class="bc-display">${esc(data.heading || 'Careers')}</h1>
            ${data.description ? `<p class="bc-lead">${esc(data.description)}</p>` : ''}
          </div>
          ${contentHtml}
        </div>
      </section>

      <div id="bc-apply-modal" style="display:none; position:fixed; inset:0; z-index:50; background:rgba(0,0,0,0.65); align-items:center; justify-content:center; padding:1.25rem;">
        <div class="bc-card" style="max-width:480px; width:100%;">
          <h2 class="bc-h2" id="bc-apply-heading">Apply</h2>
          <form id="bc-apply-form">
            <input type="hidden" name="jobId" id="bc-apply-jobid" />
            <label class="bc-label"><span>Full Name *</span><input type="text" name="name" class="bc-input" required /></label>
            <label class="bc-label"><span>Email Address *</span><input type="email" name="email" class="bc-input" required /></label>
            <label class="bc-label"><span>Portfolio / LinkedIn URL</span><input type="url" name="portfolioUrl" class="bc-input" placeholder="https://..." /></label>
            <label class="bc-label"><span>Cover Note</span><textarea name="coverNote" rows="3" class="bc-textarea"></textarea></label>
            <div style="display:flex; gap:0.5rem;">
              <button type="submit" class="bc-btn bc-btn-primary" style="flex:1;">Submit Application</button>
              <button type="button" id="bc-apply-close" class="bc-btn bc-btn-outline">Cancel</button>
            </div>
            <div id="bc-apply-result" style="margin-top:0.75rem; font-size:0.9rem;"></div>
          </form>
        </div>
      </div>

      <script>
        (function() {
          const modal = document.getElementById('bc-apply-modal');
          const resEl = document.getElementById('bc-apply-result');
          document.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-apply-id]');
            if (btn) {
              document.getElementById('bc-apply-jobid').value = btn.dataset.applyId;
              document.getElementById('bc-apply-heading').textContent = 'Apply: ' + btn.dataset.applyTitle;
              resEl.textContent = '';
              modal.style.display = 'flex';
            }
            if (e.target.id === 'bc-apply-close' || e.target === modal) modal.style.display = 'none';
          });
          document.getElementById('bc-apply-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            try {
              const res = await fetch('/api/public/jobs/apply', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(Object.fromEntries(fd.entries()))
              });
              const out = await res.json();
              if (!res.ok) throw new Error(out.error || 'Submission failed');
              resEl.textContent = 'Application submitted!';
              resEl.style.color = 'hsl(var(--primary))';
              e.target.reset();
            } catch (err) {
              resEl.textContent = err.message;
              resEl.style.color = 'hsl(var(--destructive))';
            }
          });
        })();
      </script>
    `
  };
}

export function handleApi({ req, parts, body, ctx }) {
  if (req.method === 'POST' && parts[3] === 'apply') {
    try {
      const app = submitApplication(ctx, body);
      return { status: 201, data: { ok: true, application: app } };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }
  return { status: 404, data: { error: 'Not found' } };
}

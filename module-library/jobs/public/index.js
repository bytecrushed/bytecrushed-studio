import { findJobBySlug, getJobsData, getPublicJobs, saveResumeUpload, submitApplication } from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/careers' || pathname.startsWith('/careers/');
}

function renderApplyModal() {
  return `
    <div id="bc-apply-modal" style="display:none; position:fixed; inset:0; z-index:50; background:rgba(0,0,0,0.65); align-items:center; justify-content:center; padding:1.25rem;">
      <div class="bc-card" style="max-width:560px; width:100%; max-height:90vh; overflow:auto;">
        <h2 class="bc-h2" id="bc-apply-heading">Apply</h2>
        <form id="bc-apply-form" class="bc-form">
          <input type="hidden" name="jobId" id="bc-apply-jobid" />
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.75rem;">
            <label class="bc-label"><span>Full Name *</span><input type="text" name="name" class="bc-input" required /></label>
            <label class="bc-label"><span>Email Address *</span><input type="email" name="email" class="bc-input" required /></label>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.75rem;">
            <label class="bc-label"><span>Phone</span><input type="tel" name="phone" class="bc-input" /></label>
            <label class="bc-label"><span>Portfolio URL</span><input type="url" name="portfolioUrl" class="bc-input" placeholder="https://..." /></label>
          </div>
          <label class="bc-label"><span>LinkedIn URL</span><input type="url" name="linkedinUrl" class="bc-input" placeholder="https://linkedin.com/in/..." /></label>
          <label class="bc-label"><span>Resume (PDF, DOC, or DOCX — max 5MB)</span><input type="file" id="bc-apply-resume" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" /></label>
          <input type="hidden" name="resumeUrl" id="bc-apply-resume-url" />
          <input type="hidden" name="resumeName" id="bc-apply-resume-name" />
          <div id="bc-apply-resume-status" class="bc-muted" style="font-size:0.8rem;"></div>
          <label class="bc-label"><span>Cover Note</span><textarea name="coverNote" rows="3" class="bc-textarea"></textarea></label>
          <div style="display:flex; gap:0.5rem;">
            <button type="submit" class="bc-btn bc-btn-primary" style="flex:1;">Submit Application</button>
            <button type="button" id="bc-apply-close" class="bc-btn bc-btn-outline">Cancel</button>
          </div>
          <div id="bc-apply-result" style="margin-top:0.75rem; font-size:0.9rem;"></div>
        </form>
      </div>
    </div>
  `;
}

function renderApplyScript() {
  return `
    <script>
      (function() {
        const modal = document.getElementById('bc-apply-modal');
        const resEl = document.getElementById('bc-apply-result');
        const resumeInput = document.getElementById('bc-apply-resume');
        const resumeStatus = document.getElementById('bc-apply-resume-status');

        document.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-apply-id]');
          if (btn) {
            document.getElementById('bc-apply-jobid').value = btn.dataset.applyId;
            document.getElementById('bc-apply-heading').textContent = 'Apply: ' + btn.dataset.applyTitle;
            resEl.textContent = '';
            resumeStatus.textContent = '';
            modal.style.display = 'flex';
          }
          if (e.target.id === 'bc-apply-close' || e.target === modal) modal.style.display = 'none';
        });

        resumeInput.addEventListener('change', () => {
          const file = resumeInput.files && resumeInput.files[0];
          if (!file) return;
          if (file.size > 5 * 1024 * 1024) {
            resumeStatus.textContent = 'Resume must be 5MB or smaller.';
            resumeInput.value = '';
            return;
          }
          const reader = new FileReader();
          reader.onload = async () => {
            resumeStatus.textContent = 'Uploading resume...';
            try {
              const res = await fetch('/api/public/jobs/upload', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ dataUrl: reader.result, name: file.name })
              });
              const data = await res.json();
              if (!res.ok) throw new Error(data.error || 'Upload failed');
              document.getElementById('bc-apply-resume-url').value = data.url || '';
              document.getElementById('bc-apply-resume-name').value = data.name || file.name;
              resumeStatus.textContent = 'Uploaded: ' + (data.name || file.name);
            } catch (err) {
              resumeStatus.textContent = err.message;
              resumeInput.value = '';
            }
          };
          reader.readAsDataURL(file);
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
            resumeStatus.textContent = '';
          } catch (err) {
            resEl.textContent = err.message;
            resEl.style.color = 'hsl(var(--destructive))';
          }
        });
      })();
    </script>
  `;
}

export function render({ pathname, ctx }) {
  const data = getJobsData(ctx);
  const esc = ctx.escapeHtml;
  const layout = ctx.getModuleLayout('jobs');
  const imgDef = ctx.getModule('jobs')?.manifest?.imageSlots?.teamImage || { aspectRatio: '16 / 10', label: 'Team Image' };

  if (pathname.startsWith('/careers/')) {
    const slug = pathname.replace(/^\/careers\//, '').replace(/\/$/, '');
    const job = findJobBySlug(ctx, slug);
    if (!job) {
      return {
        title: 'Role Not Found',
        description: '',
        html: `<section class="bc-section"><div class="bc-container"><h1 class="bc-h1">Role Not Found</h1><a href="/careers" class="bc-btn bc-btn-outline">← Back to Careers</a></div></section>`
      };
    }

    const description = String(job.description || '')
      .split(/\n+/)
      .filter(Boolean)
      .map((paragraph) => `<p>${esc(paragraph)}</p>`)
      .join('');
    const schema = {
      '@context': 'https://schema.org',
      '@type': 'JobPosting',
      title: job.title,
      description: job.description,
      employmentType: job.type,
      hiringOrganization: { '@type': 'Organization', name: ctx.project?.siteSettings?.siteTitle || ctx.project?.name || '' },
      jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: job.location } },
      datePosted: new Date().toISOString()
    };

    return {
      title: job.title,
      description: `${job.title} — ${job.department} — ${job.location}`,
      html: `
        <section class="bc-section">
          <div class="bc-container" style="max-width:820px;">
            <a href="/careers" style="text-decoration:none; color:hsl(var(--primary)); font-size:0.9rem; font-weight:500;">← Back to Careers</a>
            <div style="margin-top:1.5rem; display:flex; gap:0.6rem; align-items:center; flex-wrap:wrap;">
              <span class="bc-badge">${esc(job.department)}</span>
              <span class="bc-muted" style="font-size:0.875rem;">${esc(job.location)} • ${esc(job.type)}${job.salary ? ' • ' + esc(job.salary) : ''}</span>
            </div>
            <h1 class="bc-display" style="margin-top:0.75rem;">${esc(job.title)}</h1>
            ${job.expiresAt ? `<p class="bc-muted" style="font-size:0.85rem;">Applications close ${esc(new Date(job.expiresAt).toLocaleDateString())}</p>` : ''}
            <div class="bc-prose" style="margin-top:2rem;">${description}</div>
            <div style="margin-top:2rem;">
              <button type="button" class="bc-btn bc-btn-primary" data-apply-id="${esc(job.id)}" data-apply-title="${esc(job.title)}">Apply Now</button>
            </div>
          </div>
        </section>
        ${renderApplyModal()}
        ${renderApplyScript()}
        <script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>
      `
    };
  }

  const openJobs = getPublicJobs(ctx);

  const renderCard = (job) => `
    <article class="bc-card bc-card-interactive" style="display:flex; flex-direction:column; gap:0.6rem;">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap;">
        <span class="bc-badge">${esc(job.department)}</span>
        <span class="bc-muted" style="font-size:0.8rem;">${esc(job.location)} • ${esc(job.type)}</span>
      </div>
      <h2 style="margin:0.15rem 0; font-size:1.2rem;"><a href="/careers/${esc(job.slug)}" style="text-decoration:none; color:inherit;">${esc(job.title)}</a></h2>
      ${job.salary ? `<div class="bc-muted" style="font-size:0.85rem;">${esc(job.salary)}</div>` : ''}
      <p class="bc-muted" style="margin:0; font-size:0.92rem; flex:1;">${esc(job.description)}</p>
      <div style="display:flex; gap:0.5rem; flex-wrap:wrap; margin-top:0.5rem;">
        <button type="button" class="bc-btn bc-btn-primary" data-apply-id="${esc(job.id)}" data-apply-title="${esc(job.title)}">Apply Now</button>
        <a href="/careers/${esc(job.slug)}" class="bc-btn bc-btn-outline">View Role</a>
      </div>
    </article>`;

  let contentHtml = '';
  if (!openJobs.length) {
    contentHtml = '<p class="bc-muted">No open roles at this time.</p>';
  } else if (layout === 'role-list' || layout === 'role-wall') {
    contentHtml = `
      <div style="display:flex; flex-direction:column; gap:1rem;">
        ${openJobs
          .map(
            (job) => `
          <div class="bc-card" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem;">
            <div>
              <span class="bc-badge">${esc(job.department)}</span>
              <h2 style="margin:0.35rem 0; font-size:1.2rem;"><a href="/careers/${esc(job.slug)}" style="text-decoration:none; color:inherit;">${esc(job.title)}</a></h2>
              <div class="bc-muted" style="font-size:0.875rem;">${esc(job.location)} • ${esc(job.type)}${job.salary ? ' • ' + esc(job.salary) : ''}</div>
            </div>
            <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
              <button type="button" class="bc-btn bc-btn-primary" data-apply-id="${esc(job.id)}" data-apply-title="${esc(job.title)}">Apply</button>
              <a href="/careers/${esc(job.slug)}" class="bc-btn bc-btn-outline">View</a>
            </div>
          </div>`
          )
          .join('')}
      </div>`;
  } else if (layout === 'job-table') {
    contentHtml = `
      <div class="bc-job-table-wrap" data-bc-source="hyperui:application/tables/3">
        <table class="bc-job-table">
          <caption class="bc-sr-only">Open roles</caption>
          <thead><tr><th scope="col">Role</th><th scope="col">Department</th><th scope="col">Location</th><th scope="col">Type</th><th scope="col"><span class="bc-sr-only">Actions</span></th></tr></thead>
          <tbody>
            ${openJobs
              .map(
                (job) => `<tr>
                  <th scope="row"><a href="/careers/${esc(job.slug)}">${esc(job.title)}</a></th>
                  <td><span class="bc-badge">${esc(job.department)}</span></td>
                  <td>${esc(job.location)}</td>
                  <td>${esc(job.type)}</td>
                  <td class="bc-job-table-actions"><button type="button" class="bc-btn bc-btn-primary" data-apply-id="${esc(job.id)}" data-apply-title="${esc(job.title)}">Apply</button></td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>`;
  } else if (layout === 'job-cards') {
    contentHtml = `<div class="bc-job-cards" data-bc-source="hyperui:marketing/cards/1">${openJobs.map(renderCard).join('')}</div>`;
  } else {
    contentHtml = `<div class="bc-grid">${openJobs.map(renderCard).join('')}</div>`;
  }

  return {
    title: data.heading || 'Careers',
    description: data.description || '',
    html: `
      <section class="bc-section bc-layout-jobs-${layout}">
        <div class="bc-container">
          <div style="max-width:680px; margin-bottom:2.5rem;">
            <h1 class="bc-display">${esc(data.heading || 'Careers')}</h1>
            ${data.description ? `<p class="bc-lead">${esc(data.description)}</p>` : ''}
          </div>
          ${contentHtml}
        </div>
      </section>
      ${renderApplyModal()}
      ${renderApplyScript()}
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
  if (req.method === 'POST' && parts[3] === 'upload') {
    try {
      const upload = saveResumeUpload(ctx, body);
      return { status: 200, data: { ok: true, ...upload } };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }
  return { status: 404, data: { error: 'Not found' } };
}

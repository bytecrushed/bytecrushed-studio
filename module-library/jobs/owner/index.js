import { deleteJob, getJobsData, updateApplicationNotes, updateApplicationStatus, upsertJob } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const { jobs = [], applications = [] } = getJobsData(ctx);

  return `
    <div class="bc-owner-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem;">
      <div>
        <h1>Careers & Applicant Tracking</h1>
        <p class="bc-muted">Post open roles and move applicants through your hiring pipeline.</p>
      </div>
      <div class="bc-row-actions">
        <button type="button" id="bc-export-apps" class="bc-btn bc-btn-outline">Export Applicants CSV</button>
        <button type="button" id="bc-new-job-btn" class="bc-btn bc-btn-primary">+ New Role</button>
      </div>
    </div>

    <div class="bc-panel">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; flex-wrap:wrap; margin-bottom:0.75rem;">
        <h2 style="margin:0;">Roles (${jobs.length})</h2>
        <input id="bc-job-search" class="bc-input" placeholder="Search roles..." style="max-width:240px;" />
      </div>
      <table class="bc-table">
        <thead><tr><th>Title</th><th>Department</th><th>Location</th><th>Status</th><th>Expires</th><th>Actions</th></tr></thead>
        <tbody id="bc-jobs-tbody"></tbody>
      </table>
    </div>

    <div class="bc-panel" id="bc-job-editor" style="display:none;">
      <h2 style="margin-top:0;">Role Editor</h2>
      <form id="bc-job-form" class="bc-form">
        <input type="hidden" name="id" />
        <div style="display:grid; grid-template-columns:2fr 1fr 1fr 1fr; gap:0.75rem;">
          <label class="bc-label"><span>Role Title</span><input type="text" name="title" class="bc-input" required /></label>
          <label class="bc-label"><span>URL Slug</span><input type="text" name="slug" class="bc-input" placeholder="auto-generated" /></label>
          <label class="bc-label"><span>Department</span><input type="text" name="department" class="bc-input" value="Engineering" /></label>
          <label class="bc-label"><span>Location</span><input type="text" name="location" class="bc-input" value="Remote" /></label>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:0.75rem;">
          <label class="bc-label"><span>Type</span><input type="text" name="type" class="bc-input" value="Full-time" /></label>
          <label class="bc-label"><span>Salary / Range</span><input type="text" name="salary" class="bc-input" placeholder="e.g. £55k–£70k" /></label>
          <label class="bc-label"><span>Applications Close</span><input type="date" name="expiresAt" class="bc-input" /></label>
        </div>
        <label class="bc-label"><span>Description</span><textarea name="description" rows="5" class="bc-textarea"></textarea></label>
        <label style="display:flex; align-items:center; gap:0.5rem;"><input type="checkbox" name="open" checked /> Accepting Applications</label>
        <div class="bc-form-actions">
          <button type="submit" class="bc-btn bc-btn-primary">Save Role</button>
          <button type="button" id="bc-cancel-job" class="bc-btn bc-btn-outline">Cancel</button>
          <span id="bc-job-status" class="bc-status-msg"></span>
        </div>
      </form>
    </div>

    <div class="bc-panel">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; flex-wrap:wrap; margin-bottom:0.75rem;">
        <h2 style="margin:0;">Applications (${applications.length})</h2>
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
          <input id="bc-app-search" class="bc-input" placeholder="Search applicants..." style="max-width:220px;" />
          <select id="bc-app-filter" class="bc-select" style="max-width:170px;">
            <option value="">All stages</option>
            <option value="new">New</option>
            <option value="reviewing">Reviewing</option>
            <option value="interview">Interview</option>
            <option value="offer">Offer</option>
            <option value="hired">Hired</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>
      <div id="bc-apps-list"></div>
    </div>

    <script>
      (function() {
        function esc(value) {
          return String(value == null ? '' : value).replace(/[&<>"']/g, function(c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
          });
        }
        let jobs = ${JSON.stringify(jobs)};
        let apps = ${JSON.stringify(applications)};
        const tbody = document.getElementById('bc-jobs-tbody');
        const editor = document.getElementById('bc-job-editor');
        const form = document.getElementById('bc-job-form');
        const appsEl = document.getElementById('bc-apps-list');
        const jobSearch = document.getElementById('bc-job-search');
        const appSearch = document.getElementById('bc-app-search');
        const appFilter = document.getElementById('bc-app-filter');

        const statusLabels = { new: 'New', reviewing: 'Reviewing', interview: 'Interview', offer: 'Offer', hired: 'Hired', rejected: 'Rejected' };
        const statusOptions = Object.keys(statusLabels);

        function fmtDate(value) {
          if (!value) return '—';
          const date = new Date(value);
          return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
        }
        function statusOptionsHtml(current) {
          return statusOptions.map(function(status) {
            return '<option value="' + status + '"' + (current === status ? ' selected' : '') + '>' + statusLabels[status] + '</option>';
          }).join('');
        }

        function renderJobs() {
          const q = String(jobSearch.value || '').trim().toLowerCase();
          const filtered = jobs.filter(function(job) {
            if (!q) return true;
            return [job.title, job.department, job.location, job.type, job.salary].join(' ').toLowerCase().includes(q);
          });
          if (!filtered.length) {
            tbody.innerHTML = '<tr><td colspan="6" class="bc-muted">No roles match.</td></tr>';
            return;
          }
          tbody.innerHTML = filtered.map(function(job) {
            return \`
              <tr>
                <td><strong>\${esc(job.title)}</strong></td>
                <td>\${esc(job.department)}</td>
                <td>\${esc(job.location)}</td>
                <td><span class="bc-badge">\${job.open !== false ? 'Open' : 'Closed'}</span></td>
                <td>\${fmtDate(job.expiresAt)}</td>
                <td class="bc-row-actions">
                  <button type="button" class="bc-btn bc-btn-outline" data-edit="\${esc(job.id)}">Edit</button>
                  <a href="/careers/\${esc(job.slug)}" target="_blank" class="bc-btn bc-btn-ghost">View ↗</a>
                  <button type="button" class="bc-btn bc-btn-danger" data-del="\${esc(job.id)}">Delete</button>
                </td>
              </tr>
            \`;
          }).join('');
        }

        function renderApps() {
          const q = String(appSearch.value || '').trim().toLowerCase();
          const stage = appFilter.value;
          const filtered = apps.filter(function(app) {
            if (stage && app.status !== stage) return false;
            if (!q) return true;
            return [app.name, app.email, app.phone, app.jobTitle, app.coverNote, app.notes].join(' ').toLowerCase().includes(q);
          });
          if (!filtered.length) {
            appsEl.innerHTML = '<p class="bc-muted">No applications match.</p>';
            return;
          }
          appsEl.innerHTML = filtered.map(function(app) {
            return \`
              <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:1rem; margin-bottom:0.75rem;">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.75rem; flex-wrap:wrap;">
                  <div>
                    <div><strong>\${esc(app.name)}</strong> &lt;\${esc(app.email)}&gt; <span class="bc-badge">\${esc(app.jobTitle)}</span></div>
                    <div class="bc-muted" style="font-size:0.82rem; margin-top:0.2rem;">Applied \${fmtDate(app.createdAt)}\${app.phone ? ' • ' + esc(app.phone) : ''}</div>
                    <div class="bc-row-actions" style="margin-top:0.5rem;">
                      \${app.portfolioUrl ? '<a class="bc-btn bc-btn-ghost" href="' + esc(app.portfolioUrl) + '" target="_blank" rel="noopener">Portfolio ↗</a>' : ''}
                      \${app.linkedinUrl ? '<a class="bc-btn bc-btn-ghost" href="' + esc(app.linkedinUrl) + '" target="_blank" rel="noopener">LinkedIn ↗</a>' : ''}
                      \${app.resumeUrl ? '<a class="bc-btn bc-btn-ghost" href="' + esc(app.resumeUrl) + '" target="_blank" rel="noopener">Resume ↗</a>' : ''}
                    </div>
                  </div>
                  <select class="bc-select" style="max-width:160px;" data-astatus data-aid="\${esc(app.id)}">\${statusOptionsHtml(app.status)}</select>
                </div>
                \${app.coverNote ? '<div class="bc-muted" style="font-size:0.88rem; white-space:pre-wrap; margin-top:0.6rem;">' + esc(app.coverNote) + '</div>' : ''}
                <div style="margin-top:0.6rem;">
                  <label class="bc-label"><span>Internal notes</span><textarea class="bc-textarea" rows="2" data-anotes data-aid="\${esc(app.id)}">\${esc(app.notes || '')}</textarea></label>
                  <button type="button" class="bc-btn bc-btn-outline" data-save-notes data-aid="\${esc(app.id)}">Save note</button>
                </div>
              </div>
            \`;
          }).join('');
        }

        document.getElementById('bc-new-job-btn').addEventListener('click', function() {
          editor.style.display = 'block';
          form.reset();
          form.id.value = '';
          form.slug.value = '';
          form.expiresAt.value = '';
          form.open.checked = true;
        });
        document.getElementById('bc-cancel-job').addEventListener('click', function() { editor.style.display = 'none'; });

        tbody.addEventListener('click', async function(e) {
          const editId = e.target.getAttribute('data-edit');
          if (editId) {
            const job = jobs.find(function(item) { return item.id === editId; });
            if (job) {
              editor.style.display = 'block';
              form.id.value = job.id;
              form.title.value = job.title;
              form.slug.value = job.slug || '';
              form.department.value = job.department;
              form.location.value = job.location;
              form.type.value = job.type;
              form.salary.value = job.salary || '';
              form.expiresAt.value = job.expiresAt ? String(job.expiresAt).slice(0, 10) : '';
              form.description.value = job.description;
              form.open.checked = job.open !== false;
            }
          }
          const deleteId = e.target.getAttribute('data-del');
          if (deleteId) {
            if (!window.confirm('Delete this role?')) return;
            await window.bcOwnerFetch('/api/owner/jobs/' + encodeURIComponent(deleteId), 'DELETE');
            jobs = jobs.filter(function(item) { return item.id !== deleteId; });
            renderJobs();
          }
        });

        appsEl.addEventListener('change', async function(e) {
          const id = e.target.getAttribute('data-astatus');
          if (!id) return;
          const aid = e.target.getAttribute('data-aid');
          try {
            const res = await window.bcOwnerFetch('/api/owner/jobs/app-status', 'POST', { id: aid, status: e.target.value });
            const saved = res.data || res;
            const idx = apps.findIndex(function(app) { return app.id === aid; });
            if (idx >= 0) apps[idx] = saved;
            renderApps();
          } catch (err) {
            window.alert(err.message || 'Could not update status');
          }
        });

        appsEl.addEventListener('click', async function(e) {
          const saveId = e.target.getAttribute('data-save-notes');
          if (!saveId) return;
          const textarea = appsEl.querySelector('textarea[data-anotes][data-aid="' + saveId + '"]');
          try {
            const res = await window.bcOwnerFetch('/api/owner/jobs/app-notes', 'POST', { id: saveId, notes: textarea ? textarea.value : '' });
            const saved = res.data || res;
            const idx = apps.findIndex(function(app) { return app.id === saveId; });
            if (idx >= 0) apps[idx] = saved;
            renderApps();
          } catch (err) {
            window.alert(err.message || 'Could not save note');
          }
        });

        jobSearch.addEventListener('input', renderJobs);
        appSearch.addEventListener('input', renderApps);
        appFilter.addEventListener('change', renderApps);

        document.getElementById('bc-export-apps').addEventListener('click', function() {
          const rows = [['Name', 'Email', 'Phone', 'Role', 'Status', 'Portfolio', 'LinkedIn', 'Resume', 'Applied', 'Notes']];
          apps.forEach(function(app) {
            rows.push([app.name, app.email, app.phone, app.jobTitle, app.status, app.portfolioUrl, app.linkedinUrl, app.resumeUrl, app.createdAt, app.notes]);
          });
          const csv = rows.map(function(row) {
            return row.map(function(value) {
              return '"' + String(value == null ? '' : value).replace(/"/g, '""') + '"';
            }).join(',');
          }).join('\\n');
          const blob = new Blob([csv], { type: 'text/csv' });
          const link = document.createElement('a');
          link.href = URL.createObjectURL(blob);
          link.download = 'applicants.csv';
          link.click();
        });

        form.addEventListener('submit', async function(e) {
          e.preventDefault();
          try {
            const res = await window.bcOwnerFetch('/api/owner/jobs', 'POST', {
              id: form.id.value || undefined,
              title: form.title.value,
              slug: form.slug.value,
              department: form.department.value,
              location: form.location.value,
              type: form.type.value,
              salary: form.salary.value,
              expiresAt: form.expiresAt.value,
              description: form.description.value,
              open: form.open.checked
            });
            const saved = res.data || res;
            const idx = jobs.findIndex(function(job) { return job.id === saved.id; });
            if (idx >= 0) jobs[idx] = saved;
            else jobs.push(saved);
            renderJobs();
            document.getElementById('bc-job-status').textContent = 'Role saved!';
          } catch (err) {
            document.getElementById('bc-job-status').textContent = err.message || 'Save failed';
          }
        });

        renderJobs();
        renderApps();
      })();
    </script>
  `;
}

export function handleApi({ req, parts, body, ctx }) {
  if (req.method === 'GET') return getJobsData(ctx);
  if (req.method === 'POST' && parts[3] === 'app-status') {
    try {
      return { ok: true, data: updateApplicationStatus(ctx, body.id, body.status) };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }
  if (req.method === 'POST' && parts[3] === 'app-notes') {
    try {
      return { ok: true, data: updateApplicationNotes(ctx, body.id, body.notes) };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }
  if (req.method === 'POST' || req.method === 'PUT') {
    try {
      return { ok: true, data: upsertJob(ctx, body) };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }
  if (req.method === 'DELETE' && parts[3]) return { ok: true, data: deleteJob(ctx, parts[3]) };
  return { status: 405, data: { error: 'Method not allowed' } };
}

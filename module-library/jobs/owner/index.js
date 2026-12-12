import { deleteJob, getJobsData, updateApplicationStatus, upsertJob } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const { jobs = [], applications = [] } = getJobsData(ctx);

  return `
    <div class="bc-owner-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem;">
      <div>
        <h1>Careers & Applicant Tracking</h1>
        <p class="bc-muted">Post open roles and track incoming applicants through hiring stages.</p>
      </div>
      <button type="button" id="bc-new-job-btn" class="bc-btn bc-btn-primary">+ New Role</button>
    </div>

    <div class="bc-panel">
      <h2 style="margin-top:0;">Open Roles (${jobs.length})</h2>
      <table class="bc-table">
        <thead><tr><th>Title</th><th>Department</th><th>Location</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody id="bc-jobs-tbody"></tbody>
      </table>
    </div>

    <div class="bc-panel" id="bc-job-editor" style="display:none;">
      <h2 style="margin-top:0;">Role Editor</h2>
      <form id="bc-job-form" class="bc-form">
        <input type="hidden" name="id" />
        <div style="display:grid; grid-template-columns:2fr 1fr 1fr 1fr; gap:0.75rem;">
          <label class="bc-label"><span>Role Title</span><input type="text" name="title" class="bc-input" required /></label>
          <label class="bc-label"><span>Department</span><input type="text" name="department" class="bc-input" value="Engineering" /></label>
          <label class="bc-label"><span>Location</span><input type="text" name="location" class="bc-input" value="Remote" /></label>
          <label class="bc-label"><span>Type</span><input type="text" name="type" class="bc-input" value="Full-time" /></label>
        </div>
        <label class="bc-label"><span>Description</span><textarea name="description" rows="3" class="bc-textarea"></textarea></label>
        <label style="display:flex; align-items:center; gap:0.5rem;"><input type="checkbox" name="open" checked /> Accepting Applications</label>
        <div class="bc-form-actions">
          <button type="submit" class="bc-btn bc-btn-primary">Save Role</button>
          <button type="button" id="bc-cancel-job" class="bc-btn bc-btn-outline">Cancel</button>
          <span id="bc-job-status" class="bc-status-msg"></span>
        </div>
      </form>
    </div>

    <div class="bc-panel">
      <h2 style="margin-top:0;">Applications (${applications.length})</h2>
      <div id="bc-apps-list"></div>
    </div>

    <script>
      (function() {
        let jobs = ${JSON.stringify(jobs)};
        let apps = ${JSON.stringify(applications)};
        const tbody = document.getElementById('bc-jobs-tbody');
        const editor = document.getElementById('bc-job-editor');
        const form = document.getElementById('bc-job-form');
        const appsEl = document.getElementById('bc-apps-list');

        function renderJobs() {
          tbody.innerHTML = jobs.map((j) => \`
            <tr>
              <td><strong>\${j.title}</strong></td>
              <td>\${j.department}</td>
              <td>\${j.location}</td>
              <td><span class="bc-badge">\${j.open !== false ? 'Open' : 'Closed'}</span></td>
              <td class="bc-row-actions">
                <button type="button" class="bc-btn bc-btn-outline" data-edit="\${j.id}">Edit</button>
                <button type="button" class="bc-btn bc-btn-danger" data-del="\${j.id}">Delete</button>
              </td>
            </tr>
          \`).join('');
        }

        function renderApps() {
          if (!apps.length) { appsEl.innerHTML = '<p class="bc-muted">No applications yet.</p>'; return; }
          appsEl.innerHTML = apps.map((a) => \`
            <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:1rem; margin-bottom:0.75rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
              <div>
                <div><strong>\${a.name}</strong> &lt;\${a.email}&gt; <span class="bc-badge">\${a.jobTitle}</span> <span class="bc-badge">\${a.status}</span></div>
                <div class="bc-muted" style="font-size:0.85rem;">\${a.coverNote || ''}</div>
              </div>
              <div class="bc-row-actions">
                <button type="button" class="bc-btn bc-btn-outline" data-astatus="reviewing" data-aid="\${a.id}">Reviewing</button>
                <button type="button" class="bc-btn bc-btn-primary" data-astatus="interview" data-aid="\${a.id}">Interview</button>
                <button type="button" class="bc-btn bc-btn-danger" data-astatus="rejected" data-aid="\${a.id}">Reject</button>
              </div>
            </div>
          \`).join('');
        }

        document.getElementById('bc-new-job-btn').addEventListener('click', () => { editor.style.display = 'block'; form.reset(); form.id.value = ''; });
        document.getElementById('bc-cancel-job').addEventListener('click', () => { editor.style.display = 'none'; });

        tbody.addEventListener('click', async (e) => {
          if (e.target.dataset.edit) {
            const j = jobs.find((x) => x.id === e.target.dataset.edit);
            if (j) {
              editor.style.display = 'block';
              form.id.value = j.id; form.title.value = j.title; form.department.value = j.department;
              form.location.value = j.location; form.type.value = j.type; form.description.value = j.description;
              form.open.checked = j.open !== false;
            }
          }
          if (e.target.dataset.del) {
            await window.bcOwnerFetch('/api/owner/jobs/' + encodeURIComponent(e.target.dataset.del), 'DELETE');
            jobs = jobs.filter((x) => x.id !== e.target.dataset.del);
            renderJobs();
          }
        });

        appsEl.addEventListener('click', async (e) => {
          const aid = e.target.dataset.aid;
          const astatus = e.target.dataset.astatus;
          if (aid && astatus) {
            const res = await window.bcOwnerFetch('/api/owner/jobs/app-status', 'POST', { id: aid, status: astatus });
            const idx = apps.findIndex((a) => a.id === aid);
            if (idx >= 0) apps[idx] = res.data;
            renderApps();
          }
        });

        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const res = await window.bcOwnerFetch('/api/owner/jobs', 'POST', {
            id: form.id.value || undefined,
            title: form.title.value,
            department: form.department.value,
            location: form.location.value,
            type: form.type.value,
            description: form.description.value,
            open: form.open.checked
          });
          const idx = jobs.findIndex((x) => x.id === res.data.id);
          if (idx >= 0) jobs[idx] = res.data;
          else jobs.push(res.data);
          renderJobs();
          document.getElementById('bc-job-status').textContent = 'Role saved!';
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
    return { ok: true, data: updateApplicationStatus(ctx, body.id, body.status) };
  }
  if (req.method === 'POST' || req.method === 'PUT') return { ok: true, data: upsertJob(ctx, body) };
  if (req.method === 'DELETE' && parts[3]) return { ok: true, data: deleteJob(ctx, parts[3]) };
  return { status: 405, data: { error: 'Method not allowed' } };
}

import { deleteJob, getJobsData, updateApplicationNotes, updateApplicationStatus, upsertJob } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const { jobs = [], applications = [] } = getJobsData(ctx);

  return `
    <!-- CANDIDATES TAB -->
    <div data-op-tab-panel="candidates">
      <div class="op-toolbar">
        <div class="op-toolbar-left">
          <div class="op-filter-pills" id="op-app-pills">
            <button type="button" class="op-filter-pill active" data-afilter="">All</button>
            <button type="button" class="op-filter-pill" data-afilter="new">New</button>
            <button type="button" class="op-filter-pill" data-afilter="reviewing">Reviewing</button>
            <button type="button" class="op-filter-pill" data-afilter="interview">Interview</button>
            <button type="button" class="op-filter-pill" data-afilter="offer">Offer</button>
            <button type="button" class="op-filter-pill" data-afilter="hired">Hired</button>
            <button type="button" class="op-filter-pill" data-afilter="rejected">Rejected</button>
          </div>
        </div>
        <div class="op-toolbar-right">
          <div class="op-search-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input id="bc-app-search" class="bc-input" placeholder="Search candidates..." />
          </div>
          <button type="button" id="bc-export-apps" class="bc-btn bc-btn-outline bc-btn-sm">Export CSV</button>
        </div>
      </div>
      <div id="bc-apps-list"></div>
    </div>

    <!-- ROLES TAB -->
    <div data-op-tab-panel="roles" style="display:none;">
      <div class="op-toolbar">
        <div class="op-toolbar-left">
          <div class="op-search-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input id="bc-job-search" class="bc-input" placeholder="Search roles, department, location..." />
          </div>
        </div>
        <div class="op-toolbar-right">
          <button type="button" id="bc-new-job-inline" class="bc-btn bc-btn-primary bc-btn-sm">+ New Role</button>
        </div>
      </div>
      <div id="bc-jobs-list"></div>
    </div>

    <script>
      document.addEventListener('DOMContentLoaded', function() {
        const esc = window.bcEscapeHtml;
        let jobs = ${JSON.stringify(jobs)};
        let apps = ${JSON.stringify(applications)};
        let stageFilter = '';

        const statusLabels = { new: 'New', reviewing: 'Reviewing', interview: 'Interview', offer: 'Offer', hired: 'Hired', rejected: 'Rejected' };

        const defaultTab = apps.length > 0 ? 'candidates' : 'roles';
        const topbar = window.bcMountTopbar({
          activeTab: new URLSearchParams(window.location.search).get('tab') || defaultTab,
          tabs: [
            { id: 'candidates', label: 'Candidates', count: apps.length },
            { id: 'roles', label: 'Open Roles', count: jobs.length }
          ],
          actionsHtml: '<button type="button" id="bc-new-job-btn" class="bc-btn bc-btn-primary bc-btn-sm">' + window.bcIcon('plus') + '<span>New Role</span></button>',
          mobileActionsHtml: '<button type="button" id="bc-new-job-mob" class="bc-btn bc-btn-primary bc-btn-sm">' + window.bcIcon('plus') + '<span>Role</span></button>'
        });

        function stageTone(s) {
          if (s === 'hired' || s === 'offer') return 'op-pill-success';
          if (s === 'interview' || s === 'reviewing') return 'op-pill-info';
          if (s === 'rejected') return 'op-pill-danger';
          return 'op-pill-brand';
        }
        function fmtDate(v) {
          if (!v) return '—';
          const d = new Date(v);
          return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString();
        }

        function renderApps() {
          topbar.updateCount('candidates', apps.length);
          const el = document.getElementById('bc-apps-list');
          const q = String(document.getElementById('bc-app-search').value || '').trim().toLowerCase();
          const filtered = apps.filter(function(a) {
            const st = a.status || 'new';
            if (stageFilter && st !== stageFilter) return false;
            if (!q) return true;
            return [a.name, a.email, a.phone, a.jobTitle, a.coverNote, a.notes].join(' ').toLowerCase().includes(q);
          });
          if (!filtered.length) {
            el.innerHTML = '<div class="op-surface op-empty"><span class="op-empty-icon">' + window.bcIcon('jobs') + '</span><h3>No candidates match</h3><p>Applications submitted on your Careers page appear here.</p></div>';
            return;
          }
          el.innerHTML = '<div class="op-list">' + filtered.map(function(a) {
            const st = a.status || 'new';
            const initials = String(a.name || 'C').trim().slice(0, 2).toUpperCase();
            return '<div class="op-list-row" data-aid="' + esc(a.id) + '">' +
              '<span class="op-avatar op-avatar-round">' + esc(initials) + '</span>' +
              '<div class="op-row-main">' +
                '<div class="op-row-title"><span class="op-row-title-text">' + esc(a.name || 'Applicant') + '</span><span class="op-pill">' + esc(a.jobTitle || 'Role') + '</span></div>' +
                '<div class="op-row-sub">' + esc(a.email || '') + ' · Applied ' + fmtDate(a.createdAt) + '</div>' +
              '</div>' +
              '<div class="op-row-end">' +
                '<span class="op-pill ' + stageTone(st) + '">' + esc(statusLabels[st] || st) + '</span>' +
                window.bcIcon('chevronRight', 'op-row-chevron') +
              '</div>' +
            '</div>';
          }).join('') + '</div>';
        }

        function openCandidateDrawer(app) {
          if (!app) return;
          const links = [
            app.resumeUrl ? '<a class="bc-btn bc-btn-outline bc-btn-sm" href="' + esc(app.resumeUrl) + '" target="_blank" rel="noopener">Resume ↗</a>' : '',
            app.portfolioUrl ? '<a class="bc-btn bc-btn-outline bc-btn-sm" href="' + esc(app.portfolioUrl) + '" target="_blank" rel="noopener">Portfolio ↗</a>' : '',
            app.linkedinUrl ? '<a class="bc-btn bc-btn-outline bc-btn-sm" href="' + esc(app.linkedinUrl) + '" target="_blank" rel="noopener">LinkedIn ↗</a>' : '',
            app.email ? '<a class="bc-btn bc-btn-outline bc-btn-sm" href="mailto:' + esc(app.email) + '">Email</a>' : ''
          ].filter(Boolean).join('');

          window.bcDrawer.open({
            title: app.name || 'Candidate',
            subtitle: (app.jobTitle || 'Role') + ' · Applied ' + fmtDate(app.createdAt),
            html:
              '<div class="op-surface" style="margin:0; padding:13px; display:flex; flex-direction:column; gap:8px;">' +
                '<div style="font-size:13px;"><strong>' + esc(app.email || '') + '</strong>' + (app.phone ? ' · ' + esc(app.phone) : '') + '</div>' +
                (links ? '<div style="display:flex; gap:6px; flex-wrap:wrap;">' + links + '</div>' : '') +
              '</div>' +
              '<label class="bc-label"><span>Pipeline Stage</span><select class="bc-select" id="op-cand-stage">' +
                Object.keys(statusLabels).map(function(k) {
                  return '<option value="' + k + '"' + ((app.status || 'new') === k ? ' selected' : '') + '>' + statusLabels[k] + '</option>';
                }).join('') +
              '</select></label>' +
              (app.coverNote ? '<div class="op-surface" style="margin:0; padding:13px;"><div style="font-size:11.5px; font-weight:600; text-transform:uppercase; color:var(--op-fg-muted); margin-bottom:4px;">Cover Note</div><div style="font-size:13px; white-space:pre-wrap;">' + esc(app.coverNote) + '</div></div>' : '') +
              '<label class="bc-label"><span>Internal Hiring Notes</span><textarea class="bc-textarea" rows="4" id="op-cand-notes" placeholder="Private notes visible only to owners...">' + esc(app.notes || '') + '</textarea></label>',
            footerHtml:
              '<button type="button" class="bc-btn bc-btn-outline" id="op-cand-close">Close</button>' +
              '<button type="button" class="bc-btn bc-btn-primary" id="op-cand-save">Save Dossier</button>',
            onMount: function(body, foot) {
              foot.querySelector('#op-cand-close').addEventListener('click', function() { window.bcDrawer.close(); });
              foot.querySelector('#op-cand-save').addEventListener('click', async function() {
                try {
                  const nextStage = body.querySelector('#op-cand-stage').value;
                  const nextNotes = body.querySelector('#op-cand-notes').value;
                  await window.bcOwnerFetch('/api/owner/jobs/app-status', 'POST', { id: app.id, status: nextStage });
                  const res = await window.bcOwnerFetch('/api/owner/jobs/app-notes', 'POST', { id: app.id, notes: nextNotes });
                  const idx = apps.findIndex(function(x) { return x.id === app.id; });
                  if (idx >= 0) apps[idx] = res.data || res;
                  renderApps();
                  window.bcDrawer.close();
                  window.bcToast('Candidate updated');
                } catch (err) { window.bcToast.error(err.message); }
              });
            }
          });
        }

        function renderJobs() {
          topbar.updateCount('roles', jobs.length);
          const el = document.getElementById('bc-jobs-list');
          const q = String(document.getElementById('bc-job-search').value || '').trim().toLowerCase();
          const filtered = jobs.filter(function(j) {
            if (!q) return true;
            return [j.title, j.department, j.location, j.type, j.salary].join(' ').toLowerCase().includes(q);
          });
          if (!filtered.length) {
            el.innerHTML = '<div class="op-surface op-empty"><span class="op-empty-icon">' + window.bcIcon('jobs') + '</span><h3>No open roles</h3><p>Publish roles to collect applications on your Careers page.</p></div>';
            return;
          }
          el.innerHTML = '<div class="op-list">' + filtered.map(function(j) {
            const appCount = apps.filter(function(a) { return a.jobId === j.id || a.jobTitle === j.title; }).length;
            const sub = [j.department, j.location, j.type, j.salary].filter(Boolean).join(' · ');
            return '<div class="op-list-row" data-jid="' + esc(j.id) + '">' +
              '<span class="op-avatar">' + window.bcIcon('jobs') + '</span>' +
              '<div class="op-row-main">' +
                '<div class="op-row-title"><span class="op-row-title-text">' + esc(j.title) + '</span></div>' +
                '<div class="op-row-sub">' + esc(sub) + '</div>' +
              '</div>' +
              '<div class="op-row-end">' +
                (appCount ? '<span class="op-pill op-pill-brand">' + appCount + ' applicant' + (appCount === 1 ? '' : 's') + '</span>' : '') +
                '<span class="op-pill ' + (j.open !== false ? 'op-pill-success' : '') + '">' + (j.open !== false ? 'Open' : 'Closed') + '</span>' +
                window.bcIcon('chevronRight', 'op-row-chevron') +
              '</div>' +
            '</div>';
          }).join('') + '</div>';
        }

        function openRoleDrawer(job) {
          window.bcDrawer.open({
            size: 'lg',
            title: job ? 'Edit Role' : 'New Role',
            subtitle: job && job.slug ? ('/careers/' + job.slug) : 'Publish a job listing',
            html:
              '<div class="op-grid-2">' +
                '<label class="bc-label"><span>Role Title</span><input class="bc-input" id="op-j-title" value="' + esc(job?.title || '') + '" required /></label>' +
                '<label class="bc-label"><span>URL Slug</span><input class="bc-input op-mono" id="op-j-slug" value="' + esc(job?.slug || '') + '" placeholder="auto-generated" /></label>' +
              '</div>' +
              '<div class="op-grid-3">' +
                '<label class="bc-label"><span>Department</span><input class="bc-input" id="op-j-dept" value="' + esc(job?.department || 'Operations') + '" /></label>' +
                '<label class="bc-label"><span>Location</span><input class="bc-input" id="op-j-loc" value="' + esc(job?.location || 'Remote') + '" /></label>' +
                '<label class="bc-label"><span>Employment Type</span><input class="bc-input" id="op-j-type" value="' + esc(job?.type || 'Full-time') + '" /></label>' +
              '</div>' +
              '<div class="op-grid-2">' +
                '<label class="bc-label"><span>Compensation / Range</span><input class="bc-input" id="op-j-sal" value="' + esc(job?.salary || '') + '" placeholder="e.g. £55k–£70k" /></label>' +
                '<label class="bc-label"><span>Closing Date</span><input type="date" class="bc-input" id="op-j-exp" value="' + esc(job?.expiresAt ? String(job.expiresAt).slice(0, 10) : '') + '" /></label>' +
              '</div>' +
              '<label class="bc-label"><span>Role Description</span><textarea class="bc-textarea" rows="6" id="op-j-desc">' + esc(job?.description || '') + '</textarea></label>' +
              '<div class="op-switch-row"><div class="op-switch-copy"><span class="op-switch-title">Accepting Applications</span><span class="op-switch-desc">Show role as open on your public Careers page.</span></div><label class="op-switch"><input type="checkbox" id="op-j-open" ' + (!job || job.open !== false ? 'checked' : '') + ' /><span class="op-switch-track"></span></label></div>',
            footerHtml:
              (job ? '<button type="button" class="bc-btn bc-btn-danger" id="op-j-del" style="margin-right:auto;">Delete</button><a href="' + esc((window.bcSitePrefix || '') + '/careers/' + encodeURIComponent(job.slug || job.id)) + '" target="_blank" class="bc-btn bc-btn-ghost">View ↗</a>' : '') +
              '<button type="button" class="bc-btn bc-btn-outline" id="op-j-cancel">Cancel</button>' +
              '<button type="button" class="bc-btn bc-btn-primary" id="op-j-save">' + (job ? 'Save Role' : 'Publish Role') + '</button>',
            onMount: function(body, foot) {
              foot.querySelector('#op-j-cancel').addEventListener('click', function() { window.bcDrawer.close(); });
              foot.querySelector('#op-j-del')?.addEventListener('click', async function() {
                const ok = await window.bcConfirm({ title: 'Delete Role?', message: 'Remove "' + job.title + '"?', confirmText: 'Delete Role', danger: true });
                if (!ok) return;
                await window.bcOwnerFetch('/api/owner/jobs/' + encodeURIComponent(job.id), 'DELETE');
                jobs = jobs.filter(function(x) { return x.id !== job.id; });
                renderJobs();
                window.bcDrawer.close();
                window.bcToast('Role deleted');
              });
              foot.querySelector('#op-j-save').addEventListener('click', async function() {
                const title = body.querySelector('#op-j-title').value.trim();
                if (!title) { body.querySelector('#op-j-title').focus(); return; }
                try {
                  const res = await window.bcOwnerFetch('/api/owner/jobs', 'POST', {
                    id: job ? job.id : undefined,
                    title: title,
                    slug: body.querySelector('#op-j-slug').value.trim(),
                    department: body.querySelector('#op-j-dept').value.trim(),
                    location: body.querySelector('#op-j-loc').value.trim(),
                    type: body.querySelector('#op-j-type').value.trim(),
                    salary: body.querySelector('#op-j-sal').value.trim(),
                    expiresAt: body.querySelector('#op-j-exp').value,
                    description: body.querySelector('#op-j-desc').value,
                    open: body.querySelector('#op-j-open').checked
                  });
                  const saved = res.data || res;
                  const idx = jobs.findIndex(function(x) { return x.id === saved.id; });
                  if (idx >= 0) jobs[idx] = saved;
                  else jobs.unshift(saved);
                  renderJobs();
                  topbar.setTab('roles');
                  window.bcDrawer.close();
                  window.bcToast(job ? 'Role updated' : 'Role published');
                } catch (err) { window.bcToast.error(err.message); }
              });
            }
          });
        }

        document.getElementById('bc-new-job-btn')?.addEventListener('click', function() { openRoleDrawer(null); });
        document.getElementById('bc-new-job-mob')?.addEventListener('click', function() { openRoleDrawer(null); });
        document.getElementById('bc-new-job-inline')?.addEventListener('click', function() { openRoleDrawer(null); });

        document.getElementById('op-app-pills').addEventListener('click', function(e) {
          const btn = e.target.closest('[data-afilter]');
          if (!btn) return;
          stageFilter = btn.getAttribute('data-afilter');
          document.querySelectorAll('[data-afilter]').forEach(function(b) { b.classList.toggle('active', b === btn); });
          renderApps();
        });
        document.getElementById('bc-app-search').addEventListener('input', renderApps);
        document.getElementById('bc-job-search').addEventListener('input', renderJobs);

        document.getElementById('bc-apps-list').addEventListener('click', function(e) {
          const row = e.target.closest('[data-aid]');
          if (!row) return;
          openCandidateDrawer(apps.find(function(a) { return a.id === row.getAttribute('data-aid'); }));
        });
        document.getElementById('bc-jobs-list').addEventListener('click', function(e) {
          const row = e.target.closest('[data-jid]');
          if (!row) return;
          openRoleDrawer(jobs.find(function(j) { return j.id === row.getAttribute('data-jid'); }));
        });

        document.getElementById('bc-export-apps').addEventListener('click', function() {
          const rows = [['Name', 'Email', 'Phone', 'Role', 'Stage', 'Portfolio', 'LinkedIn', 'Resume', 'Applied', 'Notes']];
          apps.forEach(function(a) {
            rows.push([a.name, a.email, a.phone, a.jobTitle, a.status, a.portfolioUrl, a.linkedinUrl, a.resumeUrl, a.createdAt, a.notes]);
          });
          const csv = rows.map(function(r) { return r.map(function(v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(','); }).join('\\n');
          const link = document.createElement('a');
          link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
          link.download = 'applicants.csv';
          link.click();
        });

        renderApps();
        renderJobs();
      });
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

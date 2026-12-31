import { getById, mergeItem }                              from '../store/staff-store.js';
import { fetchUserById, updateStaffStatus,
         updateStaffProfile, verifyStaff,
         fetchStatusHistory, downloadDocument,
         toggleStaffPolicy }                              from '../api/staff-api.js';
import { fetchStaffAttendance }                           from '../api/attendance-api.js';
import { fetchStaffScheduleCalendar }                     from '../api/shifts-api.js';
import { renderPendingReview }  from './staff-review.js';
import { openModal, closeModal, parseUKDate } from '../utils.js';
import { normaliseLicense } from '../normalise.js';
import { showSuccess, showConfirm } from '../ui.js';

let detailRequestId = 0;

/* ── Detail dialog helpers ───────────────────────────────────── */
export function showPanel(panelId) {
  const title = panelId === 'staff-pending-review' ? 'Staff approval' : 'Staff profile';
  window.openRecordDetail(title, () => { detailRequestId += 1; });
}

export function showStaffList() {
  window.closeRecordDetail();
}

/* ── Normalise full API profile response ─────────────────────── */
function toInitials(name) {
  if (!name) return '?';
  const p = name.trim().split(/\s+/);
  return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
}

/* Pass all API check keys through as status strings */
function normaliseVerification(v) {
  if (!v?.checks) return {};
  const result = {};
  Object.entries(v.checks).forEach(([key, chk]) => {
    result[key] = chk.verified ? 'approved' : chk.submitted ? 'submitted' : 'not submitted';
  });
  return result;
}

const DRIVING_LABELS = {
  no_driving:             'Does not drive',
  no_drive:               'Does not drive',
  drives_without_vehicle: 'Drives (no vehicle)',
  drives_with_vehicle:    'Drives (own vehicle)',
};

/* API response shape:
   { user:      { id, staff_id, email, _encrypted_full_name, _encrypted_phone, ... }
     decrypted: { full_name, phone, address, ... }  ← null when decryption unavailable
     verification: { checks: { field: { submitted, verified } } } }

   Sensitive fields live under _encrypted_* in user, and also in decrypted (when available).
   Priority: decrypted (if not null) → user direct field → user _encrypted_* field */

const PROFILE_STATUS_MAP = {
  confirmed: 'active',
  verified:  'active',
  reviewing: 'pending',   // under review = pending verification
  incomplete: 'rejected',
};

export function normaliseFullProfile(data) {
  const user      = data.user      || {};
  const decrypted = data.decrypted || {};

  /* Get a personal field: decrypted wins, then direct user field, then _encrypted_ prefix */
  const p = (name) =>
    decrypted[name] || user[name] || user[`_encrypted_${name}`] || null;

  const rawStatus  = user.profile_status || 'active';
  const profile_status = PROFILE_STATUS_MAP[rawStatus] || rawStatus;
  const fullName   = p('full_name');

  return {
    /* core identity */
    id:           user.id,
    staff_id:     user.staff_id,
    email:        user.email        || null,
    profile_status,
    is_active:    user.is_active,

    /* avatar */
    photo:        null,             // loaded separately via fetchProfilePicUrl
    initials:     toInitials(fullName),
    color:        '#038992',

    /* personal details (encrypted fields) */
    full_name:    fullName,
    prefered_name: p('prefered_name'),
    dob:          p('dob'),
    phone:        p('phone'),
    address:      p('address'),
    ni:           p('ni'),
    utr:          p('utr'),
    share_code:   p('share_code'),

    /* emergency contact — field names differ between user and decrypted */
    emergency_cntat_name:   decrypted.emergency_cntact_name
                         || user._encrypted_emergency_cntat_name || null,
    emergency_cntact_num:   decrypted.emergency_cntact_num
                         || user._encrypted_emergency_cntact_num || null,
    relationship_wit_cntat: user.relationship_wit_cntat || null,

    /* SIA licence */
    license_type:     normaliseLicense(user.license_type || user.role) || null,
    license_type_raw: (user.license_type || user.role) ? String(user.license_type || user.role).trim().toLowerCase() : null,
    badge:            user.badge        || null,
    badge_exp:        user.badge_exp    || null,
    /* file paths — show "Submitted" when present */
    right_to_wrk:  user.right_to_wrk  ? 'Submitted' : null,
    identity:      user.identity       ? 'Submitted' : null,
    cv:            user.cv             ? 'Uploaded'  : null,
    badge_pic:     user.badge_pic      ? 'Submitted' : null,
    brit_share_id: user.brit_share_id  ? 'Submitted' : null,

    /* employment */
    driving_status:     DRIVING_LABELS[user.driving_status] || user.driving_status || null,
    driving_status_raw: user.driving_status || null,
    has_other_job:    user.has_other_job,
    job_circumstance: user.job_circumstance || null,
    work_preference:  user.work_preference  || null,
    pension_payments: user.pension_payments,
    is_completed:     user.is_completed,

    /* policies — boolean consents */
    h_s_policy:           !!user.h_s_policy,
    complaints_policy:    !!user.complaints_policy,
    quality_policy:       !!user.quality_policy,
    credit_check_consent: !!user.credit_check_consent,
    history_confirmed:    !!user.history_confirmed,
    /* file path fields — truthy path = done */
    declaration:            user.declaration           ? 'signed'    : null,
    health_questionaire:    user.health_questionaire   ? 'completed' : null,
    ni_utr:                 user.ni_utr                ? 'Submitted' : null,
    /* policy document uploads */
    health_safety_policy:   user.health_safety_policy  ? 'Submitted' : null,
    complaints_policiy_doc: user.complaints_policiy_doc ? 'Submitted' : null,
    environmental_policy:   user.environmental_policy  ? 'Submitted' : null,
    data_protection_policy: user.data_protection_policy ? 'Submitted' : null,
    quality_policy_doc:     user.quality_policy_doc    ? 'Submitted' : null,

    /* status reasons — API may use any of these field names */
    suspension_reason: user.suspension_reason || (rawStatus === 'suspended' ? user.reason : null) || null,
    closure_reason:    user.closure_reason    || (rawStatus === 'closed'    ? user.reason : null) || null,
    rejection_reason:  user.rejection_reason  || (rawStatus === 'rejected'  ? user.reason : null)
                    || user.rejection_reasons  || null,

    /* verification */
    verification: normaliseVerification(data.verification),
  };
}

/* ── Rota: fetch full profile then decide which panel ──────── */
export async function openStaffDetail(id) {
  const requestId = ++detailRequestId;
  showPanel('staff-detail');
  const panel = document.getElementById('record-detail-content');
  panel.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:center;gap:12px;padding:80px 0;color:var(--text-3)">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
           style="animation:spin .8s linear infinite">
        <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
      </svg>
      Loading profile…
    </div>`;

  try {
    const raw    = await fetchUserById(id);
    const s      = normaliseFullProfile(raw);
    if (requestId !== detailRequestId) return;

    /* fetch status history to get closure / rejection reason.
       Always fetch — the API profile_status value can differ from what we expect
       (e.g. "incomplete" for rejected users), so we use entry.current_status
       from the history response instead of relying on s.profile_status. */
    try {
      const history = await fetchStatusHistory(id);
      if (Array.isArray(history) && history.length > 0) {
        const sorted = [...history].sort((a, b) => new Date(b.changed_at) - new Date(a.changed_at));
        const entry  = sorted.find(
          h => h.reason && ['closed', 'rejected', 'suspended'].includes(h.current_status)
        );
        if (entry) {
          if (entry.current_status === 'closed')    s.closure_reason    = entry.reason;
          if (entry.current_status === 'rejected')  s.rejection_reason  = entry.reason;
          if (entry.current_status === 'suspended') s.suspension_reason = entry.reason;
        }
      }
    } catch { /* status history not critical — continue */ }
    if (requestId !== detailRequestId) return;

    _fullProfile = s;   // store for Edit modal prefill

    if (s.profile_status === 'pending') {
      renderPendingReview(s);
      showPanel('staff-pending-review');
    } else {
      renderStaffProfile(s);
      loadStaffAttendanceSection(id);
      loadStaffScheduleSection(id);
    }
  } catch (e) {
    if (requestId !== detailRequestId) return;
    panel.innerHTML = `
      <div style="padding:60px;text-align:center;color:var(--red);font-size:14px">
        Failed to load profile — ${e.message}
      </div>`;
  }
}

/* ── Staff attendance analytics (loaded after profile renders) ── */
async function loadStaffAttendanceSection(staffId) {
  const section = document.getElementById('staff-attendance-section');
  if (!section) return;

  try {
    const data = await fetchStaffAttendance(staffId);

    if (!data || (typeof data === 'object' && Object.keys(data).length === 0)) {
      section.innerHTML = `
        <div class="card">
          <div class="card-header"><div class="card-title">Attendance analytics</div></div>
          <div style="padding:32px;text-align:center;color:var(--text-3);font-size:14px">No attendance data available</div>
        </div>`;
      return;
    }

    /* Build rows from whatever fields the API returns */
    const LABELS = {
      total_shifts:     'Total shifts',
      completed_shifts: 'Completed shifts',
      attendance_rate:  'Attendance rate',
      late_percentage:  'Late percentage',
      absence_count:    'Absences',
      compliance_score: 'Compliance score',
      on_time_rate:     'On-time rate',
      avg_hours:        'Avg hours per shift',
    };

    const rows = Object.entries(data)
      .filter(([k]) => !['id','user_id','staff_id','name','full_name'].includes(k))
      .map(([k, v]) => {
        const label = LABELS[k] || k.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
        const isRate = k.includes('rate') || k.includes('percentage') || k.includes('score');
        const display = v === null || v === undefined ? '—'
          : isRate ? `${parseFloat(v).toFixed(1)}%`
          : String(v);
        return `
          <div style="display:flex;justify-content:space-between;align-items:center;
                      padding:8px 0;border-bottom:1px solid #f0f4f1;font-size:14px">
            <span style="color:var(--text-3)">${label}</span>
            <span style="font-weight:500">${display}</span>
          </div>`;
      }).join('');

    section.innerHTML = `
      <div class="card">
        <div class="card-header"><div class="card-title">Attendance analytics</div></div>
        ${rows || '<div style="padding:8px 0;font-size:13px;color:var(--text-3)">No data available</div>'}
      </div>`;
  } catch {
    section.innerHTML = `
      <div class="card">
        <div class="card-header"><div class="card-title">Attendance analytics</div></div>
        <div style="padding:32px;text-align:center;color:var(--text-3);font-size:14px">
          Attendance data unavailable
        </div>
      </div>`;
  }
}

/* ── Staff upcoming shifts (loaded after profile renders) ──────── */
async function loadStaffScheduleSection(staffId) {
  const section = document.getElementById('staff-schedule-section');
  if (!section) return;

  const today = new Date();
  const pad   = n => String(n).padStart(2, '0');
  const fmt   = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const end   = new Date(today);
  end.setDate(today.getDate() + 30);
  const startStr = fmt(today);
  const endStr   = fmt(end);

  const TZ = 'Europe/London';
  const fmtDay = d => d.toLocaleDateString('en-GB', {
    weekday: 'short', day: '2-digit', month: 'short', timeZone: TZ
  });
  const fmtTime = d => d.toLocaleTimeString('en-GB', {
    hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ
  });
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  try {
    const data = await fetchStaffScheduleCalendar(staffId, startStr, endStr);
    let rawShifts = [];
    if (Array.isArray(data)) {
      rawShifts = data;
    } else if (data?.calendar && typeof data.calendar === 'object') {
      rawShifts = Object.values(data.calendar).flat();
    } else {
      rawShifts = data?.shifts ?? data?.items ?? data?.results ?? data?.data ?? [];
    }

    const seen = new Set();
    const now = Date.now();
    const shifts = rawShifts
      .map(s => {
        const startIso = s.start ?? s.shift?.start ?? null;
        const endIso   = s.end   ?? s.shift?.end   ?? null;
        const startD   = startIso ? (parseUKDate(startIso) || new Date(startIso)) : null;
        const endD     = endIso   ? (parseUKDate(endIso)   || new Date(endIso))   : null;
        return {
          id:         s.shift_id ?? s.id ?? s.assignment_id ?? `${startIso}-${s.place_name}`,
          place:      s.place_name ?? s.shift?.place_name ?? '—',
          postcode:   s.postcode   ?? s.shift?.postcode   ?? '',
          company:    s.company    ?? s.shift?.company    ?? '',
          status:     s.status     ?? s.shift_assignment_status ?? '',
          startD,
          endD,
        };
      })
      .filter(s => {
        if (!s.startD || isNaN(s.startD)) return false;
        const key = `${s.id}|${s.startD.getTime()}`;
        if (seen.has(key)) return false;
        seen.add(key);
        const endTs = s.endD && !isNaN(s.endD) ? s.endD.getTime() : s.startD.getTime();
        return endTs >= now - 60000;
      })
      .sort((a, b) => a.startD - b.startD);

    if (!shifts.length) {
      section.innerHTML = `
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Upcoming shifts</div>
              <div class="card-sub">Next 30 days</div>
            </div>
          </div>
          <div style="padding:20px 12px;text-align:center;color:var(--text-3);font-size:13.5px">
            No upcoming shifts scheduled in the next 30 days
          </div>
        </div>`;
      return;
    }

    let totalHrs = 0;
    const cards = shifts.map(s => {
      const hrs = s.endD && !isNaN(s.endD) ? Math.max(0, (s.endD - s.startD) / 3600000) : 0;
      totalHrs += hrs;
      const timeRange = `${fmtTime(s.startD)}${s.endD && !isNaN(s.endD) ? ' – ' + fmtTime(s.endD) : ''}`;
      const subBits = [s.company, s.postcode].filter(Boolean).join(' · ');
      return `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;
                    padding:10px 12px;border:1px solid var(--border);border-radius:var(--radius);
                    background:var(--surface-2)">
          <div style="min-width:0;flex:1">
            <div style="font-size:13.5px;font-weight:600;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(s.place)}</div>
            ${subBits ? `<div style="font-size:11.5px;color:var(--text-3);margin-top:1px">${esc(subBits)}</div>` : ''}
            <div style="font-size:12px;color:var(--g);font-weight:600;margin-top:4px">
              ${esc(fmtDay(s.startD))} · ${esc(timeRange)}
            </div>
          </div>
          <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex-shrink:0">
            ${hrs > 0 ? `<span class="pill pill-gray" style="font-size:11px">${hrs.toFixed(1).replace(/\.0$/, '')}h</span>` : ''}
            ${s.status ? `<span class="pill pill-green" style="font-size:11px">${esc(s.status)}</span>` : ''}
          </div>
        </div>`;
    }).join('');

    const hrsStr = totalHrs > 0 ? ` · ${totalHrs.toFixed(1).replace(/\.0$/, '')}h total` : '';
    section.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Upcoming shifts</div>
            <div class="card-sub">${shifts.length} shift${shifts.length !== 1 ? 's' : ''} in the next 30 days${hrsStr}</div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px">${cards}</div>
      </div>`;
  } catch {
    section.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div class="card-title">Upcoming shifts</div>
        </div>
        <div style="padding:20px 12px;text-align:center;color:var(--text-3);font-size:13.5px">
          Upcoming shifts unavailable
        </div>
      </div>`;
  }
}

/* ── Full staff profile (non-pending) ────────────────────────── */
export function renderStaffProfile(s) {
  const el   = document.getElementById('record-detail-content');
  const name = s.full_name || s.email || 'Unknown';
  /* edit buttons are disabled for suspended/closed accounts */
  const editAllowed = !['suspended', 'closed'].includes(s.profile_status);

  const avatarEl = `<div style="width:90px;height:90px;border-radius:50%;background:${s.color};color:#fff;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:700;border:3px solid rgba(255,255,255,.3)">${s.initials}</div>`;

  const statusCfg = {
    active:'pill-green', pending:'pill-amber', invited:'pill-blue',
    rejected:'pill-red', suspended:'pill-amber', closed:'pill-gray'
  };

  el.innerHTML = `
  <div class="card" style="margin-bottom:16px">
    <div style="display:flex;align-items:flex-start;gap:22px;flex-wrap:wrap">
      ${avatarEl}
      <div style="flex:1;min-width:200px">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px">
          <span style="font-size:20px;font-weight:700">${name}</span>
          <span class="pill ${statusCfg[s.profile_status] || 'pill-gray'}">${s.profile_status}</span>
          ${s.is_completed === false ? `<span style="font-size:12px;background:#fff8e1;color:#92400e;border:1px solid #fcd34d;padding:2px 10px;border-radius:12px;font-weight:600">⚠ Profile incomplete</span>` : ''}
        </div>
        <div style="font-size:14px;color:var(--text-2);margin-bottom:3px">${s.license_type || s.role} &nbsp;·&nbsp; ${s.staff_id}</div>
        <div style="font-size:13px;color:var(--text-3)">${s.email}</div>
        ${s.suspension_reason ? `
          <div style="margin-top:12px;padding:12px 16px;background:#fff8e1;border-radius:10px;border-left:4px solid #f59f00">
            <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.7px;color:#b45309;margin-bottom:3px">Reason</div>
            <div style="font-size:15px;font-weight:500;color:#92400e">${s.suspension_reason}</div>
          </div>` : ''}
        ${s.closure_reason ? `
          <div style="margin-top:12px;padding:12px 16px;background:#f3f4f6;border-radius:10px;border-left:4px solid #9ca3af">
            <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.7px;color:#6b7280;margin-bottom:3px">Reason</div>
            <div style="font-size:15px;font-weight:500;color:#374151">${s.closure_reason}</div>
          </div>` : ''}
        ${s.rejection_reason ? `
          <div style="margin-top:12px;padding:12px 16px;background:#fce8e8;border-radius:10px;border-left:4px solid #e53935">
            <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.7px;color:#b71c1c;margin-bottom:3px">Reason</div>
            <div style="font-size:15px;font-weight:500;color:#b71c1c">${Array.isArray(s.rejection_reason) ? s.rejection_reason.join(', ') : s.rejection_reason}</div>
          </div>` : ''}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${s.profile_status === 'active' ? `
          <button class="btn btn-sm" style="background:#fffbeb;color:#92400e;border-color:#fcd34d" onclick="window.openSuspendModal(${s.id})">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 2l6 11H2L8 2z"/><path d="M8 7v3"/></svg>
            Suspend
          </button>
          <button class="btn btn-sm btn-danger" onclick="window.openCloseModal(${s.id})">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 3l10 10M13 3L3 13"/></svg>
            Close account
          </button>` : ''}
        ${s.profile_status === 'suspended' ? `
          <button class="btn btn-sm btn-primary" onclick="window.openReinstateModal(${s.id})">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 8l4 4 6-7"/></svg>
            Reinstate
          </button>
          <button class="btn btn-sm btn-danger" onclick="window.openCloseModal(${s.id})">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 3l10 10M13 3L3 13"/></svg>
            Close account
          </button>` : ''}
        ${s.profile_status === 'closed' ? `
          <button class="btn btn-sm btn-primary" onclick="window.openActivateModal(${s.id})">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 8l4 4 6-7"/></svg>
            Activate account
          </button>` : ''}
        ${s.profile_status === 'rejected' ? `
          <button class="btn btn-sm btn-primary" onclick="window.openReinstateModal(${s.id})">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 8l4 4 6-7"/></svg>
            Re-review
          </button>` : ''}
      </div>
    </div>
  </div>

  <div id="staff-schedule-section" style="margin-bottom:16px">
    <div class="card">
      <div class="card-header"><div class="card-title">Upcoming shifts</div></div>
      <div style="padding:20px;text-align:center;color:var(--text-3);font-size:14px">
        <div class="sk-line" style="width:60%;margin:0 auto 10px"></div>
        <div class="sk-line" style="width:40%;margin:0 auto"></div>
      </div>
    </div>
  </div>

  <div class="staff-profile-grid">
    ${infoCard('Personal details', [
      ['Full name',      s.full_name],
      ['Preferred name', s.prefered_name],
      ['Date of birth',  s.dob],
      ['Phone',          s.phone],
      ['Address',        s.address],
      ['NI number',      s.ni ? maskNI(s.ni) : null],
      ['UTR',            s.utr || null],
      ['Share code',     s.share_code || null],
    ], editAllowed ? `window.openEditStaffModal(${s.id},'personal')` : null)}
    ${infoCard('SIA licence', [
      ['Licence type', s.license_type],
      ['Badge number', s.badge],
      ['Expiry date',  s.badge_exp],
      ['Share code',   s.share_code || null],
    ], editAllowed ? `window.openEditStaffModal(${s.id},'sia')` : null)}
    ${infoCard('Employment', [
      ['Driving status',   s.driving_status],
      ['Other job',        s.has_other_job ? 'Yes' : 'No'],
      ['Circumstance',     s.job_circumstance],
      ['Work preference',  s.work_preference],
      ['Pension payments', s.pension_payments ? 'Yes' : 'No'],
    ], editAllowed ? `window.openEditStaffModal(${s.id},'employment')` : null)}
    ${infoCard('Emergency contact', [
      ['Name',         s.emergency_cntat_name  || s.emergency_cntact_name],
      ['Phone',        s.emergency_cntact_num],
      ['Relationship', s.relationship_wit_cntat],
    ], editAllowed ? `window.openEditStaffModal(${s.id},'emergency')` : null)}
    ${documentsCard(s, editAllowed ? `window.openEditStaffModal(${s.id},'documents')` : null)}
    ${policiesCard(s)}
    ${verificationCard(s)}
    <div id="staff-attendance-section" style="grid-column:1/-1">
      <div class="card">
        <div class="card-header"><div class="card-title">Attendance analytics</div></div>
        <div style="padding:32px;text-align:center;color:var(--text-3);font-size:14px">
          <div class="sk-line" style="width:60%;margin:0 auto 10px"></div>
          <div class="sk-line" style="width:40%;margin:0 auto"></div>
        </div>
      </div>
    </div>
  </div>`;
}

export function maskNI(ni) {
  return ni ? ni.slice(0, 2) + '****' + ni.slice(-1) : null;
}

const DOWNLOAD_ICON = `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v8M5 7l3 3 3-3"/><path d="M2 12h12"/></svg>`;

export function infoCard(title, rows, editOnclick = null) {
  const rowsHTML = rows
    .filter(([, v]) => v !== null && v !== undefined)
    .map(([k, v, dlOnclick]) => {
      const dlBtn = dlOnclick
        ? `<button onclick="${dlOnclick}"
                   title="Open document"
                   style="display:inline-flex;align-items:center;gap:4px;margin-left:8px;
                          padding:3px 8px;font-size:12px;border:1.5px solid var(--border);
                          border-radius:6px;background:#fff;cursor:pointer;color:var(--g);
                          transition:background .15s"
                   onmouseover="this.style.background='var(--g3)'"
                   onmouseout="this.style.background='#fff'">
             ${DOWNLOAD_ICON} Open
           </button>`
        : '';
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #f0f4f1;font-size:14px">
          <span style="color:var(--text-3)">${k}</span>
          <span style="display:flex;align-items:center;font-weight:500;text-align:right">
            ${v}${dlBtn}
          </span>
        </div>`;
    }).join('');
  const editBtn = editOnclick
    ? `<button class="btn btn-sm" onclick="${editOnclick}" style="flex-shrink:0">
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M11 2l3 3-8 8H3v-3L11 2z"/></svg>
        Edit
      </button>`
    : '';
  return `<div class="card">
    <div class="card-header" style="margin-bottom:8px">
      <div class="card-title">${title}</div>
      ${editBtn}
    </div>
    ${rowsHTML || '<div style="font-size:13px;color:var(--text-3);padding:8px 0">No data</div>'}
  </div>`;
}

const _FILE_DOWNLOAD_FIELDS = new Set([
  'badge_pic', 'profile_pic', 'identity', 'ni_utr', 'brit_share_id',
  'right_to_wrk', 'cv', 'declaration', 'health_questionaire',
  'health_safety_policy', 'complaints_policiy_doc', 'environmental_policy',
  'data_protection_policy', 'quality_policy_doc',
]);

const _POLICY_DESCRIPTIONS = {
  credit_check_consent:   'Staff consent for credit and background screening checks.',
  credit_check:           'Staff consent for credit and background screening checks.',
  history_confirmed:      'Staff confirmation that employment and personal history details are accurate.',
  h_s_policy:             'Acknowledgement and agreement to the company Health & Safety Policy.',
  complaints_policy:      'Acknowledgement and agreement to the company Complaints Policy.',
  quality_policy:         'Acknowledgement and agreement to the company Quality Policy.',
  declaration:            'Applicant/staff signed declaration confirming truthfulness of submitted information.',
  health_questionaire:    'Completed health questionnaire for operational fitness and duty of care.',
  health_safety_policy:   'Health & Safety Policy document acknowledgement / signed record.',
  complaints_policiy_doc: 'Complaints Policy document acknowledgement / signed record.',
  environmental_policy:   'Environmental Policy document acknowledgement / signed record.',
  data_protection_policy: 'Data Protection / GDPR Policy document acknowledgement / signed record.',
  quality_policy_doc:     'Quality Policy document acknowledgement / signed record.',
};

function _escDocHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function _recordValueForKey(s, key) {
  if (!s) return null;
  switch (key) {
    case 'full_name':              return s.full_name;
    case 'prefered_name':          return s.prefered_name;
    case 'dob':                    return s.dob;
    case 'phone':                  return s.phone;
    case 'address':                return s.address;
    case 'ni':                     return s.ni ? maskNI(s.ni) : null;
    case 'utr':                    return s.utr;
    case 'share_code':             return s.share_code;
    case 'licence_type':           return s.license_type;
    case 'badge':                  return s.badge;
    case 'badge_exp':              return s.badge_exp;
    case 'driving_status':         return s.driving_status;
    case 'job_circumstance':       return s.job_circumstance;
    case 'work_preference':        return s.work_preference;
    case 'has_other_job':          return s.has_other_job != null ? (s.has_other_job ? 'Yes' : 'No') : null;
    case 'pension_payment':        return s.pension_payments != null ? (s.pension_payments ? 'Yes' : 'No') : null;
    case 'emergency_contact':      return s.emergency_cntat_name || s.emergency_cntact_name;
    case 'emergency_number':       return s.emergency_cntact_num;
    case 'relationship_wit_cntat': return s.relationship_wit_cntat;
    case 'credit_check':
    case 'credit_check_consent':   return s.credit_check_consent ? 'Completed / Consented' : 'Pending';
    case 'history_confirmed':      return s.history_confirmed ? 'Completed / Confirmed' : 'Pending';
    case 'h_s_policy':             return s.h_s_policy ? 'Completed / Agreed' : 'Pending';
    case 'complaints_policy':      return s.complaints_policy ? 'Completed / Agreed' : 'Pending';
    case 'quality_policy':         return s.quality_policy ? 'Completed / Agreed' : 'Pending';
    case 'declaration':            return s.declaration ? 'Signed / Completed' : 'Not submitted';
    case 'health_questionaire':    return s.health_questionaire ? 'Completed' : 'Not submitted';
    case 'health_safety_policy':   return s.health_safety_policy ? 'Completed / Submitted' : 'Not submitted';
    case 'complaints_policiy_doc': return s.complaints_policiy_doc ? 'Completed / Submitted' : 'Not submitted';
    case 'environmental_policy':   return s.environmental_policy ? 'Completed / Submitted' : 'Not submitted';
    case 'data_protection_policy': return s.data_protection_policy ? 'Completed / Submitted' : 'Not submitted';
    case 'quality_policy_doc':     return s.quality_policy_doc ? 'Completed / Submitted' : 'Not submitted';
    case 'badge_pic':              return s.badge_pic || 'Not submitted';
    case 'identity':               return s.identity || 'Not submitted';
    case 'ni_utr':                 return s.ni_utr || 'Not submitted';
    case 'brit_share_id':          return s.brit_share_id || 'Not submitted';
    case 'right_to_wrk':
    case 'right_work':             return s.right_to_wrk || 'Not submitted';
    case 'cv':                     return s.cv || 'Not submitted';
    default:                       return s[key] ?? null;
  }
}

function _openRecordSummaryDoc(s, key, label, category = 'Record') {
  const checkKey = key === 'credit_check_consent' ? 'credit_check' : (key === 'right_work' ? 'right_to_wrk' : key);
  const verStatus = s?.verification?.[checkKey] || null;
  const val = _recordValueForKey(s, key);
  const desc = _POLICY_DESCRIPTIONS[key] || _POLICY_DESCRIPTIONS[checkKey] || '';
  const isDone = Boolean(
    verStatus === 'approved' ||
    (typeof val === 'string' && /^(completed|signed|submitted|uploaded|yes)/i.test(val))
  );
  const badgeBg = isDone ? '#e0f2f2' : (verStatus === 'submitted' ? '#fff8e1' : '#f3f4f6');
  const badgeColor = isDone ? '#038992' : (verStatus === 'submitted' ? '#b45309' : '#6b7280');
  const statusText = verStatus
    ? verStatus.charAt(0).toUpperCase() + verStatus.slice(1)
    : (val || 'Not submitted');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${_escDocHtml(label)} — ${_escDocHtml(s?.full_name || 'Staff')}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f6f8f7; color: #1f2937; margin: 0; padding: 32px 16px; }
  .sheet { max-width: 680px; margin: 0 auto; background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 28px 32px; box-shadow: 0 4px 16px rgba(0,0,0,.05); }
  .kicker { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .8px; color: #038992; margin-bottom: 6px; }
  h1 { margin: 0 0 14px; font-size: 22px; color: #111827; }
  .badge { display: inline-block; padding: 4px 12px; border-radius: 999px; font-size: 12.5px; font-weight: 600; background: ${badgeBg}; color: ${badgeColor}; }
  .grid { margin-top: 20px; border-top: 1px solid #eef2f0; }
  .row { display: flex; justify-content: space-between; gap: 16px; padding: 11px 0; border-bottom: 1px solid #eef2f0; font-size: 14px; }
  .row .lbl { color: #6b7280; }
  .row .val { font-weight: 600; text-align: right; color: #111827; }
  .desc { margin-top: 18px; padding: 14px 16px; background: #f9fafb; border-radius: 8px; border-left: 3px solid #038992; font-size: 14px; line-height: 1.55; color: #374151; }
  .foot { margin-top: 22px; display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: #9ca3af; }
  .btn { padding: 7px 14px; border-radius: 6px; border: 1px solid #d1d5db; background: #fff; color: #111827; cursor: pointer; font-size: 13px; font-weight: 500; }
  @media print { body { background: #fff; padding: 0; } .sheet { border: none; box-shadow: none; } .btn { display: none; } }
</style>
</head>
<body>
  <div class="sheet">
    <div class="kicker">${_escDocHtml(category)}</div>
    <h1>${_escDocHtml(label)}</h1>
    <span class="badge">${_escDocHtml(statusText)}</span>
    ${desc ? `<div class="desc">${_escDocHtml(desc)}</div>` : ''}
    <div class="grid">
      <div class="row"><span class="lbl">Staff member</span><span class="val">${_escDocHtml(s?.full_name || '—')}</span></div>
      <div class="row"><span class="lbl">Staff ID</span><span class="val">${_escDocHtml(s?.staff_id || '—')}</span></div>
      <div class="row"><span class="lbl">Email</span><span class="val">${_escDocHtml(s?.email || '—')}</span></div>
      <div class="row"><span class="lbl">Recorded value</span><span class="val">${_escDocHtml(val ?? '—')}</span></div>
      ${verStatus ? `<div class="row"><span class="lbl">Verification status</span><span class="val">${_escDocHtml(verStatus)}</span></div>` : ''}
    </div>
    <div class="foot">
      <span>Melcombe Security Admin Portal · Viewed ${new Date().toLocaleString('en-GB')}</span>
      <button class="btn" onclick="window.print()">Print</button>
    </div>
  </div>
</body>
</html>`;
  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
}

window.openStaffRecordItem = async function (userId, key, label, category = 'Document') {
  const s = (_fullProfile && Number(_fullProfile.id) === Number(userId)) ? _fullProfile : getById(userId);
  const downloadKey = key === 'right_work' ? 'right_to_wrk' : key;

  if (_FILE_DOWNLOAD_FIELDS.has(downloadKey)) {
    try {
      const url = await downloadDocument(downloadKey, userId);
      window.open(url, '_blank');
      return;
    } catch {
      /* If no binary file is stored on disk (e.g. policy marked complete by admin), fall through to record viewer */
    }
  }
  _openRecordSummaryDoc(s, key, label || key, category);
};

window.toggleStaffPolicy = async function (userId, fieldKey, checked, checkboxEl = null) {
  const s = (_fullProfile && Number(_fullProfile.id) === Number(userId)) ? _fullProfile : getById(userId);
  if (checkboxEl) checkboxEl.disabled = true;
  try {
    const res = await toggleStaffPolicy(userId, fieldKey, checked);
    if (s) {
      if (['credit_check_consent', 'history_confirmed', 'h_s_policy', 'complaints_policy', 'quality_policy'].includes(fieldKey)) {
        s[fieldKey] = Boolean(checked);
      } else if (fieldKey === 'declaration') {
        s.declaration = checked ? (s.declaration || 'signed') : null;
      } else if (fieldKey === 'health_questionaire') {
        s.health_questionaire = checked ? (s.health_questionaire || 'completed') : null;
      } else {
        s[fieldKey] = checked ? (s[fieldKey] || 'Submitted') : null;
      }
      if (res?.check_key) {
        if (!s.verification) s.verification = {};
        s.verification[res.check_key] = checked ? 'approved' : 'not submitted';
      }
      mergeItem(s);
      if (s.profile_status === 'pending') {
        renderPendingReview(s);
      } else {
        renderStaffProfile(s);
        loadStaffAttendanceSection(s.id);
        loadStaffScheduleSection(s.id);
      }
    }
    if (window.showToast) window.showToast(checked ? 'Marked as completed ✓' : 'Marked as pending');
  } catch (e) {
    if (checkboxEl) {
      checkboxEl.checked = !checked;
      checkboxEl.disabled = false;
    }
    showSuccess('Update failed', e.message || 'Could not update policy status.', 'warning');
  }
};

function _openDocBtnHtml(userId, key, label, category) {
  const safeKey = String(key).replace(/'/g, "\\'");
  const safeLbl = String(label).replace(/'/g, "\\'");
  const safeCat = String(category).replace(/'/g, "\\'");
  return `<button type="button" onclick="window.openStaffRecordItem(${userId},'${safeKey}','${safeLbl}','${safeCat}')"
                 title="Open ${label}"
                 style="display:inline-flex;align-items:center;gap:4px;margin-left:8px;
                        padding:3px 8px;font-size:12px;border:1.5px solid var(--border);
                        border-radius:6px;background:#fff;cursor:pointer;color:var(--g);
                        transition:background .15s"
                 onmouseover="this.style.background='var(--g3)'"
                 onmouseout="this.style.background='#fff'">${DOWNLOAD_ICON} Open</button>`;
}

export function documentsCard(s, editOnclick) {
  const UP = `<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 10V2M5 5l3-3 3 3"/><path d="M2 12h12"/></svg>`;

  const docs = [
    { label: 'Badge photo',          value: s.badge_pic,           field: 'badge_pic'           },
    { label: 'Identity document',    value: s.identity,            field: 'identity'            },
    { label: 'NI / UTR document',    value: s.ni_utr,              field: 'ni_utr'              },
    { label: 'British / Share ID',   value: s.brit_share_id,       field: 'brit_share_id'       },
    { label: 'Right to work',        value: s.right_to_wrk,        field: 'right_to_wrk'        },
    { label: 'CV',                   value: s.cv,                  field: 'cv'                  },
    { label: 'Declaration',          value: s.declaration,         field: 'declaration'         },
    { label: 'Health questionnaire', value: s.health_questionaire, field: 'health_questionaire' },
  ];

  const half = Math.ceil(docs.length / 2);
  const renderRows = (arr) => arr.map(({ label, value, field }) => {
    const ok    = !!value;
    const dlBtn = ok ? _openDocBtnHtml(s.id, field, label, 'Document') : '';
    return `<div style="display:flex;justify-content:space-between;align-items:center;
                        padding:7px 0;border-bottom:1px solid #f0f4f1;font-size:14px">
      <span style="color:var(--text-3)">${label}</span>
      <span style="display:flex;align-items:center;font-weight:500;
                   color:${ok ? '#038992' : 'var(--text-3)'}">
        ${value || '✗ Not submitted'}${dlBtn}
      </span>
    </div>`;
  }).join('');

  const editBtn = editOnclick
    ? `<button class="btn btn-sm" onclick="${editOnclick}" style="flex-shrink:0">
        ${UP} Upload / Update
       </button>`
    : '';

  return `<div class="card" style="grid-column:1/-1">
    <div class="card-header" style="margin-bottom:8px">
      <div class="card-title">Documents</div>
      ${editBtn}
    </div>
    <div class="staff-two-col">
      <div>${renderRows(docs.slice(0, half))}</div>
      <div>${renderRows(docs.slice(half))}</div>
    </div>
  </div>`;
}

export function policiesCard(s) {
  /* boolean consents */
  const consents = [
    { label: 'Credit check consent',     field: 'credit_check_consent', val: s.credit_check_consent },
    { label: 'History confirmed',        field: 'history_confirmed',    val: s.history_confirmed    },
    { label: 'H&S policy agreed',        field: 'h_s_policy',           val: s.h_s_policy           },
    { label: 'Complaints policy agreed', field: 'complaints_policy',    val: s.complaints_policy    },
    { label: 'Quality policy agreed',    field: 'quality_policy',       val: s.quality_policy       },
  ];
  /* file-based completions */
  const docs = [
    { label: 'Declaration',            field: 'declaration',            val: s.declaration            },
    { label: 'Health questionnaire',   field: 'health_questionaire',    val: s.health_questionaire    },
    { label: 'H&S policy doc',         field: 'health_safety_policy',   val: s.health_safety_policy   },
    { label: 'Complaints policy doc',  field: 'complaints_policiy_doc', val: s.complaints_policiy_doc },
    { label: 'Environmental policy',   field: 'environmental_policy',   val: s.environmental_policy   },
    { label: 'Data protection policy', field: 'data_protection_policy', val: s.data_protection_policy },
    { label: 'Quality policy doc',     field: 'quality_policy_doc',     val: s.quality_policy_doc     },
  ];

  const consentRows = consents.map(({ label, field, val }) => `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid #f0f4f1;font-size:14px">
      <label style="display:flex;align-items:center;gap:8px;color:var(--text-2);cursor:pointer;margin:0">
        <input type="checkbox" ${val ? 'checked' : ''}
               onchange="window.toggleStaffPolicy(${s.id},'${field}',this.checked,this)"
               title="Tick off to mark completed"
               style="width:15px;height:15px;accent-color:#038992;cursor:pointer">
        <span>${label}</span>
      </label>
      <span style="display:flex;align-items:center;flex-shrink:0">
        <span style="${val ? 'color:#038992' : 'color:#e53935'};font-weight:500">${val ? '✓ Done' : '✗ Pending'}</span>
        ${_openDocBtnHtml(s.id, field, label, 'Policy & Consent')}
      </span>
    </div>`).join('');

  const docRows = docs.map(({ label, field, val }) => `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid #f0f4f1;font-size:14px">
      <label style="display:flex;align-items:center;gap:8px;color:var(--text-2);cursor:pointer;margin:0">
        <input type="checkbox" ${val ? 'checked' : ''}
               onchange="window.toggleStaffPolicy(${s.id},'${field}',this.checked,this)"
               title="Tick off to mark completed"
               style="width:15px;height:15px;accent-color:#038992;cursor:pointer">
        <span>${label}</span>
      </label>
      <span style="display:flex;align-items:center;flex-shrink:0">
        <span style="${val ? 'color:#038992' : 'color:var(--text-3)'};font-weight:500">
          ${val || '✗ Not submitted'}
        </span>
        ${_openDocBtnHtml(s.id, field, label, 'Policy Document')}
      </span>
    </div>`).join('');

  return `<div class="card" style="grid-column:1/-1">
    <div class="card-header" style="margin-bottom:8px">
      <div class="card-title">Policies & consents</div>
      <span style="font-size:12px;color:var(--text-3)">Tick to mark completed · Click Open to view</span>
    </div>
    <div class="staff-two-col">
      <div>
        <div style="font-size:11px;font-weight:700;color:var(--text-3);text-transform:uppercase;letter-spacing:.6px;padding:4px 0 8px">Consents</div>
        ${consentRows}
      </div>
      <div>
        <div style="font-size:11px;font-weight:700;color:var(--text-3);text-transform:uppercase;letter-spacing:.6px;padding:4px 0 8px">Documents</div>
        ${docRows}
      </div>
    </div>
  </div>`;
}

const CHECK_LABELS = {
  badge_pic:              'Badge photo',
  profile_pic:            'Profile photo',
  identity:               'Identity doc',
  ni_utr:                 'NI/UTR doc',
  brit_share_id:          'British/Share ID',
  right_to_wrk:           'Right to work',
  cv:                     'CV',
  full_name:              'Full name',
  prefered_name:          'Preferred name',
  address:                'Address',
  phone:                  'Phone',
  emergency_contact:      'Emergency contact',
  emergency_number:       'Emergency number',
  ni:                     'National Insurance',
  utr:                    'UTR number',
  share_code:             'Share code',
  dob:                    'Date of birth',
  licence_type:           'Licence type',
  badge:                  'Badge number',
  badge_exp:              'Badge expiry',
  driving_status:         'Driving status',
  job_circumstance:       'Job circumstance',
  work_preference:        'Work preference',
  relationship_wit_cntat: 'Emergency relationship',
  has_other_job:          'Has other job',
  pension_payment:        'Pension payments',
  credit_check:           'Credit check',
  history_confirmed:      'History check',
  h_s_policy:             'H&S policy',
  quality_policy:         'Quality policy',
  complaints_policy:      'Complaints policy',
  declaration:            'Declaration',
  health_questionaire:    'Health questionnaire',
  complaints_policiy_doc: 'Complaints policy doc',
  environmental_policy:   'Environmental policy',
  data_protection_policy: 'Data protection policy',
  quality_policy_doc:     'Quality policy doc',
  health_safety_policy:   'H&S policy doc',
};

export function verificationCard(s) {
  const v   = s.verification || {};
  const clr = { approved: '#038992', submitted: '#b45309', 'not submitted': '#888' };
  const bg  = { approved: 'rgba(3,137,146,.16)', submitted: '#fff8e1', 'not submitted': '#f4f4f4' };

  const entries = Object.entries(v);
  if (entries.length === 0) {
    return `<div class="card" style="grid-column:1/-1">
      <div class="card-header" style="margin-bottom:8px"><div class="card-title">Verification checks</div></div>
      <div style="font-size:13px;color:var(--text-3);padding:8px 0">No verification data</div>
    </div>`;
  }

  /* split into two columns for readability */
  const half  = Math.ceil(entries.length / 2);
  const cols  = [entries.slice(0, half), entries.slice(half)];

  const renderCol = (col) => col.map(([key, val]) => {
    const label = CHECK_LABELS[key] || key;
    const c = clr[val] || '#888';
    const b = bg[val]  || '#f4f4f4';
    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid #f0f4f1;font-size:13.5px">
      <span style="color:var(--text-3)">${label}</span>
      <span style="display:flex;align-items:center;flex-shrink:0">
        <span style="background:${b};color:${c};padding:2px 9px;border-radius:12px;font-size:11.5px;font-weight:600;white-space:nowrap">${val}</span>
        ${_openDocBtnHtml(s.id, key, label, 'Verification Check')}
      </span>
    </div>`;
  }).join('');

  /* count approved vs total */
  const approvedCount = entries.filter(([, v]) => v === 'approved').length;
  const total         = entries.length;

  return `<div class="card" style="grid-column:1/-1">
    <div class="card-header" style="margin-bottom:8px">
      <div class="card-title">Verification checks</div>
      <span style="font-size:13px;color:${approvedCount === total ? '#038992' : '#b45309'};font-weight:600">${approvedCount} / ${total} approved</span>
    </div>
    <div class="staff-two-col">
      <div>${renderCol(cols[0])}</div>
      <div>${renderCol(cols[1])}</div>
    </div>
  </div>`;
}

/* ── Edit profile modal ───────────────────────────────────────── */
let _editStaffData    = null;
let _fullProfile      = null;   // full normalised profile from last detail fetch
let _editStaffSection = null;   // which section is currently open

const SECTION_TITLES = {
  personal:   'Edit personal details',
  sia:        'Edit SIA licence',
  emergency:  'Edit emergency contact',
  employment: 'Edit employment details',
  documents:  'Upload documents',
};

const SECTION_IDS = ['personal', 'sia', 'emergency', 'employment', 'documents'];

export function openEditStaffModal(id, section) {
  const s = (_fullProfile?.id === id) ? _fullProfile : getById(id);
  if (!s) return;
  _editStaffData    = s;
  _editStaffSection = section;

  /* hide all sections, show only the requested one */
  SECTION_IDS.forEach(sec => {
    const el = document.getElementById(`edit-section-${sec}`);
    if (el) el.style.display = sec === section ? 'block' : 'none';
  });

  /* set modal title */
  const titleEl = document.getElementById('edit-staff-modal-title');
  if (titleEl) titleEl.textContent = SECTION_TITLES[section] || 'Edit profile';

  const set = (elId, val) => {
    const el = document.getElementById(elId);
    if (!el || val === null || val === undefined) return;
    el.value = val;
  };

  if (section === 'personal') {
    set('edit-full-name',      s.full_name);
    set('edit-preferred-name', s.prefered_name);
    set('edit-dob',            s.dob);
    set('edit-phone',          s.phone);
    set('edit-address',        s.address);
    set('edit-share-code',     s.share_code);
    set('edit-utr',            s.utr);
    set('edit-ni',             s.ni);
  } else if (section === 'sia') {
    set('edit-license-type',   (s.license_type_raw || s.license_type || '').toLowerCase());
    set('edit-badge',          s.badge);
    set('edit-badge-exp',      s.badge_exp);
  } else if (section === 'emergency') {
    set('edit-emergency-name',          s.emergency_cntat_name || s.emergency_cntact_name);
    set('edit-emergency-phone',         s.emergency_cntact_num);
    set('edit-emergency-relationship',  s.relationship_wit_cntat);
  } else if (section === 'employment') {
    set('edit-driving-status',   s.driving_status_raw);
    set('edit-work-preference',  s.work_preference);
    set('edit-job-circumstance', s.job_circumstance);
    set('edit-has-other-job',    s.has_other_job !== undefined ? String(s.has_other_job) : '');
    set('edit-pension-payments', s.pension_payments !== undefined ? String(s.pension_payments) : '');
  } else if (section === 'documents') {
    /* clear all file inputs so previous selections don't persist */
    ['badge_pic','identity','ni_utr','brit_share_id','right_work','cv','declaration','health_questionaire']
      .forEach(f => {
        const el = document.getElementById(`edit-file-${f}`);
        if (el) el.value = '';
      });
  }

  const errEl = document.getElementById('edit-staff-error');
  if (errEl) errEl.style.display = 'none';
  openModal('modal-edit-staff');
}

export async function saveEditStaff() {
  const s       = _editStaffData;
  const section = _editStaffSection;
  if (!s || !section) return;

  const btn   = document.getElementById('edit-staff-save-btn');
  const errEl = document.getElementById('edit-staff-error');
  if (errEl) errEl.style.display = 'none';
  if (btn) { btn.textContent = 'Saving…'; btn.disabled = true; }

  const get = (id) => document.getElementById(id)?.value.trim() || null;

  let raw = {};
  if (section === 'personal') {
    raw = {
      full_name:     get('edit-full-name'),
      prefered_name: get('edit-preferred-name'),
      dob:           get('edit-dob'),
      phone:         get('edit-phone'),
      address:       get('edit-address'),
      share_code:    get('edit-share-code'),
      utr:           get('edit-utr'),
      ni:            get('edit-ni'),
    };
  } else if (section === 'sia') {
    raw = {
      license_type: get('edit-license-type'),
      badge:        get('edit-badge'),
      badge_exp:    get('edit-badge-exp'),
    };
  } else if (section === 'emergency') {
    raw = {
      emergency_contact:      get('edit-emergency-name'),
      emergency_number:       get('edit-emergency-phone'),
      relationship_wit_cntat: get('edit-emergency-relationship'),
    };
  } else if (section === 'employment') {
    raw = {
      driving_status:   get('edit-driving-status'),
      work_preference:  get('edit-work-preference'),
      job_circumstance: get('edit-job-circumstance'),
      has_other_job:    get('edit-has-other-job'),
      pension_payment:  get('edit-pension-payments'),
    };
  }

  /* Build FormData — client.js skips Content-Type when body is FormData */
  const fd = new FormData();
  Object.entries(raw).forEach(([k, v]) => {
    if (v !== null && v !== '') fd.append(k, v);
  });

  if (section === 'documents') {
    const FILE_FIELDS = ['badge_pic','identity','ni_utr','brit_share_id','right_work','cv','declaration','health_questionaire'];
    let hasFile = false;
    FILE_FIELDS.forEach(field => {
      const input = document.getElementById(`edit-file-${field}`);
      if (input?.files[0]) { fd.append(field, input.files[0]); hasFile = true; }
    });
    if (!hasFile) {
      if (errEl) { errEl.textContent = 'Please select at least one file to upload.'; errEl.style.display = 'block'; }
      if (btn) { btn.textContent = 'Save changes'; btn.disabled = false; }
      return;
    }
  }

  try {
    await updateStaffProfile(s.id, fd);
    closeModal('modal-edit-staff');
    if (section === 'documents') {
      showSuccess('Documents uploaded', 'Files have been uploaded successfully.', 'success',
        () => { openStaffDetail(s.id); });
    } else {
      Object.assign(s, raw);
      showSuccess('Profile updated', `${s.full_name || 'Staff'}'s profile has been saved.`, 'success',
        () => { renderStaffProfile(s); showPanel('staff-detail'); });
    }
  } catch (e) {
    if (errEl) { errEl.textContent = e.message || 'Failed to save. Please try again.'; errEl.style.display = 'block'; }
  } finally {
    if (btn) { btn.textContent = 'Save changes'; btn.disabled = false; }
  }
}

/* ── Suspend modal ────────────────────────────────────────────── */
let _actionStaffId = null;

export function openSuspendModal(id) {
  _actionStaffId = id;
  const s = getById(id);
  if (!s) return;
  document.getElementById('suspend-staff-name').textContent = s.full_name || s.email;
  document.getElementById('suspend-reason').value = '';
  document.getElementById('suspend-reason-error').style.display = 'none';
  openModal('modal-confirm-suspend');
}

export async function confirmSuspend() {
  const reason = document.getElementById('suspend-reason')?.value.trim();
  if (!reason) {
    document.getElementById('suspend-reason-error').style.display = 'block';
    document.getElementById('suspend-reason').focus();
    return;
  }
  const s = getById(_actionStaffId);
  if (!s) return;
  try {
    await updateStaffStatus(s.id, 'suspended', reason);
    s.profile_status    = 'suspended';
    s.is_active         = false;
    s.suspension_reason = reason;
    closeModal('modal-confirm-suspend');
    showSuccess(
      'Staff member suspended',
      `${s.full_name} has been suspended and will not receive new shift assignments.`,
      'info',
      () => { renderStaffProfile(s); showPanel('staff-detail'); }
    );
  } catch (e) {
    showSuccess('Error', e.message || 'Failed to suspend. Please try again.', 'warning');
  }
}

/* ── Close account modal ──────────────────────────────────────── */
export function openCloseModal(id) {
  _actionStaffId = id;
  const s = getById(id);
  if (!s) return;
  document.getElementById('close-staff-name').textContent = s.full_name || s.email;
  document.getElementById('close-reason').value = '';
  document.getElementById('close-reason-error').style.display = 'none';
  openModal('modal-confirm-close');
}

export async function confirmClose() {
  const reason = document.getElementById('close-reason')?.value.trim();
  if (!reason) {
    document.getElementById('close-reason-error').style.display = 'block';
    document.getElementById('close-reason').focus();
    return;
  }
  const s = getById(_actionStaffId);
  if (!s) return;
  try {
    await updateStaffStatus(s.id, 'closed', reason);
    s.profile_status = 'closed';
    s.is_active      = false;
    s.closure_reason = reason;
    delete s.suspension_reason;
    closeModal('modal-confirm-close');
    showSuccess(
      'Account closed',
      `${s.full_name}'s account has been permanently closed.`,
      'warning',
      () => { renderStaffProfile(s); showPanel('staff-detail'); }
    );
  } catch (e) {
    showSuccess('Error', e.message || 'Failed to close account. Please try again.', 'warning');
  }
}

/* ── Activate account (closed → confirmed) ───────────────────── */
export function openActivateModal(id) {
  const s    = (_fullProfile?.id === id) ? _fullProfile : getById(id);
  const name = s?.full_name || s?.email || 'this staff member';
  showConfirm({
    title:        'Activate account',
    message:      `Activate ${name}'s account?`,
    detail:       'Their account will be restored to Active status and they can be assigned to shifts again.',
    confirmLabel: 'Activate',
    variant:      'success',
    onConfirm:    () => confirmActivate(id),
  });
}

export async function confirmActivate(id) {
  const s = (_fullProfile?.id === id) ? _fullProfile : getById(id);
  if (!s) return;
  try {
    await updateStaffStatus(s.id, 'confirmed', 'activated');
    s.profile_status = 'active';
    s.is_active      = true;
    delete s.closure_reason;
    showSuccess(
      'Account activated',
      `${s.full_name || 'Staff member'} has been reactivated and can be assigned to shifts.`,
      'success',
      () => { renderStaffProfile(s); showPanel('staff-detail'); }
    );
  } catch (e) {
    showSuccess('Error', e.message || 'Failed to activate account.', 'warning');
  }
}

/* ── Reinstate modal ──────────────────────────────────────────── */
export function openReinstateModal(id) {
  const s = getById(id);
  if (!s) return;
  const name = s.full_name || s.email || 'this staff member';
  showConfirm({
    title: 'Reinstate staff member?',
    message: `Restore ${name} to active status?`,
    detail: 'They will be eligible for new shift assignments.',
    confirmLabel: 'Reinstate',
    variant: 'primary',
    onConfirm: () => confirmReinstate(id)
  });
}

export async function confirmReinstate(id) {
  const s = getById(id);
  if (!s) return;
  try {
    await updateStaffStatus(s.id, 'active', 'reinstated');
    s.profile_status = 'active';
    s.is_active      = true;
    delete s.suspension_reason;
    showSuccess(
      'Staff member reinstated',
      `${s.full_name} has been reactivated and can be assigned to shifts again.`,
      'success',
      () => { renderStaffProfile(s); showPanel('staff-detail'); }
    );
  } catch (e) {
    showSuccess('Error', e.message || 'Failed to reinstate. Please try again.', 'warning');
  }
}

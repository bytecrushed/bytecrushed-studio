import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { initializeInstallation } from '../lib/data-dir.ts';
import { integrityCheck, openDatabase } from '../lib/db/index.ts';
import { decryptLegacyFernet, decryptLegacyFernetBytes, encrypt, loadOrCreateKey } from '../lib/crypto/vault.ts';
import { sniffType } from '../lib/services/documents.ts';

export type Issue = { entity: string; legacyId: number | string | null; severity: 'skipped' | 'warning'; reason: string };
export type Report = {
  source: Record<string, number>;
  imported: Record<string, number>;
  issues: Issue[];
  followUp: { usersNeedingPasswordSetup: number; usersNeedingReinvite: number };
  integrity: { ok: boolean; foreignKeyViolations: number };
};
type Row = Record<string, any>;
export type ImportOptions = {
  exportDir: string;
  stagingDir: string;
  legacyRoot?: string; // legacy upload references resolve inside this directory only
  encryptionPassword?: string;
  encryptionSalt?: string;
  now?: Date;
};

const ENCRYPTED_FIELDS = ['full_name', 'prefered_name', 'dob', 'address', 'phone', 'ni', 'utr', 'share_code', 'emergency_cntat_name', 'emergency_cntact_num'];
const DOC_COLUMNS = ['badge_pic', 'profile_pic', 'identity', 'ni_utr', 'brit_share_id', 'right_to_wrk', 'cv', 'declaration', 'health_questionaire',
  'complaints_policiy_doc', 'environmental_policy', 'data_protection_policy', 'quality_policy_doc', 'health_safety_policy'];
const PLAIN_PROFILE_FIELDS = ['badge', 'badge_exp', 'driving_status', 'has_other_job', 'pension_payments', 'job_circumstance', 'work_preference',
  'license_type', 'relationship_wit_cntat', 'credit_check_consent', 'history_confirmed'];

const iso = (v: unknown): string | null => {
  if (!v) return null;
  const s = String(v);
  const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s + 'Z');
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

function readTable(dir: string, name: string, manifest: any): Row[] {
  const meta = manifest.tables?.[name];
  if (!meta || meta.missing) return [];
  const raw = fs.readFileSync(path.join(dir, `${name}.ndjson`), 'utf8');
  if (crypto.createHash('sha256').update(raw).digest('hex') !== meta.sha256) throw new Error(`Export checksum mismatch for ${name}`);
  const rows = raw.split('\n').filter(Boolean).map((l) => JSON.parse(l));
  if (rows.length !== meta.count) throw new Error(`Export row count mismatch for ${name}`);
  return rows;
}

/**
 * Builds a staging data/ directory from a legacy export. Never touches the source and refuses a non-empty target,
 * so it cannot overwrite a live data/. Everything not carried over is listed in the returned report.
 */
export function importLegacy(opts: ImportOptions): Report {
  const manifest = JSON.parse(fs.readFileSync(path.join(opts.exportDir, 'manifest.json'), 'utf8'));
  if (fs.existsSync(opts.stagingDir) && fs.readdirSync(opts.stagingDir).length) throw new Error('Staging directory must be empty or absent');
  const now = opts.now ?? new Date();
  const t = (n: string) => readTable(opts.exportDir, n, manifest);
  const src = {
    users: t('users'), locations: t('location_templates'), shifts: t('shifts'), assignments: t('shift_assignments'), attendances: t('attendances'),
    rotas: t('rotas'), rotaShifts: t('rota_shifts'), rotaStaff: t('rota_shift_staff'), notifications: t('notifications'),
    checks: t('verification_checks'), failures: t('clock_in_location_failures')
  };

  initializeInstallation(opts.stagingDir);
  const db = openDatabase(path.join(opts.stagingDir, 'app.db'));
  const key = loadOrCreateKey(opts.stagingDir);
  const issues: Issue[] = [];
  const imported: Record<string, number> = {};
  const inc = (k: string) => (imported[k] = (imported[k] ?? 0) + 1);
  const issue = (entity: string, legacyId: Issue['legacyId'], severity: Issue['severity'], reason: string) => issues.push({ entity, legacyId, severity, reason });
  const uuid = () => crypto.randomUUID();
  const userMap = new Map<number, string>();
  const shiftMap = new Map<number, string>();
  const assignMap = new Map<number, { shiftId: string; userId: string }>();
  const followUp = { usersNeedingPasswordSetup: 0, usersNeedingReinvite: 0 };

  const fernet = (v: unknown, id: number, field: string): string | null => {
    if (!v) return null;
    if (!opts.encryptionPassword || !opts.encryptionSalt) { issue('user', id, 'warning', `${field}: encryption secrets not supplied`); return null; }
    try { return decryptLegacyFernet(opts.encryptionPassword, opts.encryptionSalt, String(v)); }
    catch { issue('user', id, 'warning', `${field}: could not be decrypted`); return null; }
  };

  db.exec('BEGIN IMMEDIATE');
  try {
    // ---- users, profiles, documents
    const checksByUser = new Map<number, Row>();
    for (const c of src.checks) if (c.is_current !== false) checksByUser.set(c.user_id, typeof c.checks === 'string' ? JSON.parse(c.checks) : c.checks ?? {});
    const seenEmail = new Set<string>();
    const insUser = db.prepare('INSERT INTO users (id, email, password_hash, role, status, must_reset_password, first_login_at, legacy_id, created_at) VALUES (?,?,NULL,?,?,1,?,?,?)');
    const insProfile = db.prepare('INSERT INTO staff_profiles (user_id, full_name, phone, sensitive_json_enc) VALUES (?,?,?,?)');
    const insDoc = db.prepare('INSERT INTO documents (id, user_id, kind, file_path, verified, legacy_id) VALUES (?,?,?,?,?,NULL)');
    for (const u of src.users) {
      const email = String(u.email ?? '').trim().toLowerCase();
      if (!email) { issue('user', u.id, 'skipped', 'no email address, cannot sign in'); continue; }
      if (seenEmail.has(email)) { issue('user', u.id, 'skipped', `duplicate email ${email}`); continue; }
      seenEmail.add(email);
      const role = u.role === 'admin' ? 'admin' : 'staff';
      const ps = String(u.profile_status ?? '');
      let status: string;
      if (['closed', 'suspended', 'rejected', 'invited'].includes(ps)) status = ps;
      else if (role === 'admin') status = u.is_active ? 'active' : 'suspended';
      else {
        status = u.is_active ? 'active' : 'pending';
        if (!['active', 'pending', 'reviewing', 'incomplete', 'confirmed'].includes(ps)) issue('user', u.id, 'warning', `unknown profile_status "${ps}" mapped from is_active`);
      }
      const id = uuid();
      userMap.set(u.id, id);
      insUser.run(id, email, role, status, iso(u.first_login_at), u.id, iso(u.created_at) ?? now.toISOString());
      inc('users');
      if (status === 'active') followUp.usersNeedingPasswordSetup++;
      if (status === 'invited') followUp.usersNeedingReinvite++;

      const dec: Record<string, string | null> = {};
      for (const f of ENCRYPTED_FIELDS) dec[f] = fernet(u[f], u.id, f);
      const fullName = dec.full_name ?? u.search_full_name ?? email;
      if (!dec.full_name) issue('user', u.id, 'warning', 'full name unavailable; used fallback');
      const sensitive: Record<string, unknown> = { legacyStaffId: u.staff_id };
      for (const f of ENCRYPTED_FIELDS) if (f !== 'full_name' && f !== 'phone' && dec[f]) sensitive[f] = dec[f];
      for (const f of PLAIN_PROFILE_FIELDS) if (u[f] != null) sensitive[f] = u[f];
      insProfile.run(id, fullName, dec.phone, encrypt(key, JSON.stringify(sensitive)));
      inc('staffProfiles');

      const checks = checksByUser.get(u.id) ?? {};
      for (const col of DOC_COLUMNS) {
        if (!u[col]) continue;
        const rel = copyUpload(String(u[col]), opts, id, col, issues, u.id);
        if (rel) { insDoc.run(uuid(), id, col, rel, checks[col]?.verified ? 1 : 0); inc('documents'); }
      }
    }

    // ---- locations: templates first, then places that only exist on shifts
    const locKey = (name: unknown, postcode: unknown) => `${String(name ?? '').trim().toLowerCase()}|${String(postcode ?? '').replace(/\s+/g, '').toLowerCase()}`;
    const locMap = new Map<string, string>();
    const insLoc = db.prepare('INSERT INTO locations (id, name, address, postcode, latitude, longitude, geofence_radius_m, instructions, photo_path, color, legacy_id) VALUES (?,?,?,?,?,?,100,?,?,?,?)');
    const coord = (v: unknown, limit: number): number | null => {
      if (v == null || v === '') return null;
      const n = Number(v);
      return Number.isFinite(n) && Math.abs(n) <= limit ? n : null;
    };
    const addLoc = (name: string, address: unknown, postcode: unknown, lat: unknown, lng: unknown, instructions: unknown, picture: unknown, color: unknown, legacyId: number | null, ref: number) => {
      const k = locKey(name, postcode);
      const existing = locMap.get(k);
      if (existing) return existing;
      let la = coord(lat, 90), lo = coord(lng, 180);
      if (la == null || lo == null) { la = lo = null; issue('location', ref, 'warning', `${name}: no usable coordinates; clock-in disabled until an admin sets them`); }
      const id = uuid();
      const photo = picture ? copyUpload(String(picture), opts, 'locations', 'location photo', issues, ref) : null;
      insLoc.run(id, name || 'Unnamed location', (address as string) ?? null, (postcode as string) ?? null, la, lo, (instructions as string) ?? null, photo, (color as string) ?? null, legacyId);
      locMap.set(k, id);
      inc('locations');
      return id;
    };
    for (const l of src.locations) addLoc(l.place_name, l.address, l.postcode, l.latitude, l.longitude, l.instructions, l.picture, l.color, l.id, l.id);

    // ---- rotas
    const rotaMap = new Map<number, { id: string; published: boolean }>();
    const insRota = db.prepare('INSERT INTO rotas (id, week_start, published) VALUES (?,?,?)');
    for (const r of src.rotas) {
      const ws = String(r.week_start).slice(0, 10);
      if (new Date(`${ws}T00:00:00Z`).getUTCDay() !== 1) { issue('rota', r.id, 'skipped', `week_start ${ws} is not a Monday`); continue; }
      const id = uuid();
      try { insRota.run(id, ws, r.status === 'published' ? 1 : 0); } catch { issue('rota', r.id, 'skipped', `another rota already covers week ${ws}`); continue; }
      rotaMap.set(r.id, { id, published: r.status === 'published' });
      inc('rotas');
    }
    const rotaShiftByPublished = new Map<number, Row>();
    for (const rs of src.rotaShifts) if (rs.published_shift_id) rotaShiftByPublished.set(rs.published_shift_id, rs);

    // ---- live shifts
    const insShift = db.prepare('INSERT INTO shifts (id, rota_id, location_id, starts_at, ends_at, description, status, legacy_id, is_recurring) VALUES (?,?,?,?,?,?,?,?,?)');
    const shiftStatus = (status: unknown, end: string) => (status === 'cancelled' ? 'cancelled' : Date.parse(end) < now.getTime() ? 'completed' : 'open');
    for (const s of src.shifts) {
      const a = iso(s.start), b = iso(s.end);
      if (!a || !b || b <= a) { issue('shift', s.id, 'skipped', 'invalid or inverted start/end'); continue; }
      const loc = addLoc(s.place_name, s.address, s.postcode, s.latitude, s.longitude, null, s.picture, null, null, s.id);
      const rota = rotaMap.get(rotaShiftByPublished.get(s.id)?.rota_id);
      // Link only to a published rota: a draft rota would hide an already-live shift from staff.
      const id = uuid();
      insShift.run(id, rota?.published ? rota.id : null, loc, a, b, s.description ?? null, shiftStatus(s.status, b), s.id, s.is_recurring ? 1 : 0);
      shiftMap.set(s.id, id);
      inc('shifts');
    }
    const setParent = db.prepare('UPDATE shifts SET parent_id = ? WHERE id = ?');
    for (const s of src.shifts) {
      if (!s.parent_id || !shiftMap.has(s.id)) continue;
      const p = shiftMap.get(s.parent_id);
      if (!p) { issue('shift', s.id, 'warning', 'parent shift missing; recurrence link dropped'); continue; }
      try { setParent.run(p, shiftMap.get(s.id)!); } catch { issue('shift', s.id, 'warning', 'duplicate recurrence instance; link dropped'); }
    }

    // ---- draft rota shifts (never published as live shifts)
    const rsMap = new Map<number, string>();
    const templateById = new Map(src.locations.map((l) => [l.id, l]));
    for (const rs of src.rotaShifts) {
      if (rs.published_shift_id) continue;
      const rota = rotaMap.get(rs.rota_id);
      if (!rota) { issue('rotaShift', rs.id, 'skipped', 'belongs to a rota that was not imported'); continue; }
      const a = iso(rs.start), b = iso(rs.end);
      const tpl = templateById.get(rs.location_id);
      const locId = tpl && locMap.get(locKey(tpl.place_name, tpl.postcode));
      if (!a || !b || b <= a || !locId) { issue('rotaShift', rs.id, 'skipped', 'invalid times or unknown location'); continue; }
      const id = uuid();
      insShift.run(id, rota.id, locId, a, b, rs.description ?? null, rs.status === 'cancelled' ? 'cancelled' : 'open', null, 0);
      rsMap.set(rs.id, id);
      inc('shifts');
    }

    // ---- assignments
    const insAsg = db.prepare('INSERT OR IGNORE INTO shift_assignments (shift_id, user_id, response) VALUES (?,?,?)');
    const RESP: Record<string, string> = { pending: 'pending', accepted: 'accepted', confirmed: 'accepted', declined: 'declined', rejected: 'declined', cancelled: 'declined' };
    for (const a of src.assignments) {
      const shiftId = shiftMap.get(a.shift_id), userId = userMap.get(a.user_id);
      if (!shiftId || !userId) { issue('assignment', a.id, 'skipped', 'shift or user not imported'); continue; }
      assignMap.set(a.id, { shiftId, userId });
      if (a.active === false) { issue('assignment', a.id, 'warning', 'inactive legacy assignment not carried over (attendance history is kept)'); continue; }
      if (!(a.status in RESP)) issue('assignment', a.id, 'warning', `unknown status "${a.status}" imported as pending`);
      insAsg.run(shiftId, userId, RESP[a.status] ?? 'pending');
      inc('assignments');
    }
    for (const st of src.rotaStaff) {
      const shiftId = rsMap.get(st.rota_shift_id), userId = userMap.get(st.user_id);
      if (!shiftId || !userId || st.status !== 'assigned') continue;
      insAsg.run(shiftId, userId, 'pending');
      inc('assignments');
    }

    // ---- attendance and location failures
    const insAtt = db.prepare('INSERT OR IGNORE INTO attendance (id, shift_id, user_id, clock_in_at, clock_out_at, clock_in_lat, clock_in_lng, clock_out_lat, clock_out_lng) VALUES (?,?,?,?,?,?,?,?,?)');
    for (const a of src.attendances) {
      const link = assignMap.get(a.assign_id);
      if (!link) { issue('attendance', a.id, 'skipped', 'assignment not imported'); continue; }
      if (a.face) issue('attendance', a.id, 'warning', 'face verification data is not carried over');
      const r = insAtt.run(uuid(), link.shiftId, link.userId, iso(a.clock_in_time), iso(a.clock_out_time), a.clock_in_lat ?? null, a.clock_in_lon ?? null, a.clock_out_lat ?? null, a.clock_out_lon ?? null);
      if (r.changes) inc('attendance'); else issue('attendance', a.id, 'skipped', 'duplicate attendance for the same shift and user');
    }
    const insFail = db.prepare('INSERT INTO location_failures (id, shift_id, user_id, action, distance_m, occurred_at) VALUES (?,?,?,?,?,?)');
    for (const f of src.failures) {
      const userId = userMap.get(f.user_id);
      if (!userId) { issue('locationFailure', f.id, 'skipped', 'user not imported'); continue; }
      insFail.run(uuid(), assignMap.get(f.assign_id)?.shiftId ?? null, userId, f.direction === 'clock_out' ? 'out' : 'in', f.distance_meters ?? null, iso(f.attempted_at) ?? now.toISOString());
      inc('locationFailures');
    }

    // ---- notifications: history only, no push jobs are created
    const insNote = db.prepare('INSERT INTO notifications (id, user_id, title, body, read_at, created_at) VALUES (?,?,?,?,?,?)');
    for (const n of src.notifications) {
      const userId = userMap.get(n.user_id);
      if (!userId) { issue('notification', n.id, 'skipped', 'user not imported'); continue; }
      const at = iso(n.created_at) ?? now.toISOString();
      insNote.run(uuid(), userId, n.title, n.body ?? null, n.is_read ? at : null, at);
      inc('notifications');
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    db.close();
    throw e;
  }
  const integrity = integrityCheck(db);
  db.close();

  const source: Record<string, number> = Object.fromEntries(Object.entries(src).map(([k, v]) => [k, v.length]));
  const report: Report = { source, imported, issues, followUp, integrity };
  fs.writeFileSync(path.join(opts.stagingDir, 'migration-report.json'), JSON.stringify(report, null, 2), { mode: 0o600 });
  return report;
}

/** Resolves a legacy file reference inside legacyRoot only, validates/decrypts it, and stores it under staging uploads/. */
function copyUpload(ref: string, opts: ImportOptions, owner: string, kind: string, issues: Issue[], legacyId: number): string | null {
  const fail = (reason: string) => { issues.push({ entity: 'file', legacyId, severity: 'warning', reason: `${kind}: ${reason} (${ref})` }); return null; };
  if (!opts.legacyRoot) return fail('legacy file root not supplied');
  const root = path.resolve(opts.legacyRoot);
  const full = path.resolve(root, ref.replace(/^[/\\]+/, ''));
  if (!full.startsWith(root + path.sep)) return fail('path escapes the legacy root; ignored');
  let data: Buffer;
  try { data = fs.readFileSync(full); } catch { return fail('file not found'); }
  let type = sniffType(data);
  if (!type && opts.encryptionPassword && opts.encryptionSalt) {
    try {
      data = decryptLegacyFernetBytes(opts.encryptionPassword, opts.encryptionSalt, Buffer.from(data.toString('latin1').trim(), 'base64url'));
      type = sniffType(data);
    } catch { /* not an encrypted file */ }
  }
  if (!type) return fail('unsupported or undecryptable file type; left in the legacy system');
  const rel = path.join('uploads', owner, `${crypto.randomUUID()}.${type.ext}`);
  fs.mkdirSync(path.join(opts.stagingDir, 'uploads', owner), { recursive: true, mode: 0o700 });
  fs.writeFileSync(path.join(opts.stagingDir, rel), data, { mode: 0o600 });
  return rel;
}

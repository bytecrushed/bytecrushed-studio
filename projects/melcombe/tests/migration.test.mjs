import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { importLegacy } from '../src/migration/importer.ts';
import { decrypt, loadOrCreateKey } from '../src/lib/crypto/vault.ts';

const PW = 'legacy-pass', SALT = 'legacy-salt';
function fernetEncrypt(plain, asBytes = false) {
  const key = crypto.pbkdf2Sync(PW, Buffer.from(SALT), 100000, 32, 'sha256');
  const iv = crypto.randomBytes(16);
  const c = crypto.createCipheriv('aes-128-cbc', key.subarray(16), iv);
  const body = Buffer.concat([c.update(plain), c.final()]);
  const head = Buffer.concat([Buffer.from([0x80]), Buffer.alloc(8), iv, body]);
  const tok = Buffer.concat([head, crypto.createHmac('sha256', key.subarray(0, 16)).update(head).digest()]);
  return tok.toString('base64url');
}

function writeExport(dir, tables) {
  fs.mkdirSync(dir, { recursive: true });
  const manifest = { tables: {} };
  for (const [name, rows] of Object.entries(tables)) {
    const raw = rows.map((r) => JSON.stringify(r) + '\n').join('');
    fs.writeFileSync(path.join(dir, `${name}.ndjson`), raw);
    manifest.tables[name] = { count: rows.length, sha256: crypto.createHash('sha256').update(raw).digest('hex') };
  }
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest));
}

test('legacy export converts to a staging data dir with a faithful report', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'mel-mig-'));
  const legacyRoot = path.join(base, 'legacy');
  fs.mkdirSync(path.join(legacyRoot, 'uploads'), { recursive: true });
  fs.writeFileSync(path.join(legacyRoot, 'uploads', 'id.pdf'), '%PDF-1.4 plain');
  fs.writeFileSync(path.join(legacyRoot, 'uploads', 'cv.enc'), fernetEncrypt(Buffer.from('%PDF-1.4 encrypted')));
  fs.writeFileSync(path.join(base, 'outside.pdf'), '%PDF-1.4 secret');

  writeExport(path.join(base, 'export'), {
    users: [
      { id: 1, email: 'Admin@X.com', role: 'admin', is_active: true, profile_status: 'active', full_name: fernetEncrypt(Buffer.from('Ada Admin')), staff_id: 'A1' },
      { id: 2, email: 'sam@x.com', role: 'guard', is_active: true, profile_status: 'confirmed', full_name: fernetEncrypt(Buffer.from('Sam Guard')), phone: fernetEncrypt(Buffer.from('0700')), ni: fernetEncrypt(Buffer.from('QQ123456C')), identity: 'uploads/id.pdf', cv: '/uploads/cv.enc', badge_pic: '../outside.pdf', right_to_wrk: 'uploads/missing.pdf', staff_id: 'S2' },
      { id: 3, email: 'sam@x.com', role: 'guard', is_active: true, profile_status: 'active', staff_id: 'S3' },
      { id: 4, email: null, role: 'guard', staff_id: 'S4' },
      { id: 5, email: 'inv@x.com', role: 'guard', is_active: false, profile_status: 'invited', search_full_name: 'Invited Person', staff_id: 'S5' }
    ],
    verification_checks: [{ id: 1, user_id: 2, is_current: true, checks: { identity: { verified: true } } }],
    location_templates: [{ id: 1, place_name: 'Depot', postcode: 'AB1 2CD', address: '1 St', latitude: 51.5, longitude: -0.1 }],
    shifts: [
      { id: 10, place_name: 'depot', postcode: 'ab1 2cd', start: '2026-01-05T09:00:00+00:00', end: '2026-01-05T17:00:00+00:00', status: 'confirmed', is_recurring: true },
      { id: 11, place_name: 'Mall', postcode: 'ZZ9 9ZZ', latitude: 'abc', longitude: '1', start: '2026-01-12T09:00:00+00:00', end: '2026-01-12T17:00:00+00:00', parent_id: 10 },
      { id: 12, place_name: 'Bad', postcode: 'X', start: '2026-01-05T17:00:00+00:00', end: '2026-01-05T09:00:00+00:00' }
    ],
    shift_assignments: [
      { id: 100, shift_id: 10, user_id: 2, status: 'confirmed', active: true },
      { id: 101, shift_id: 11, user_id: 2, status: 'pending', active: false },
      { id: 102, shift_id: 10, user_id: 99, status: 'pending', active: true }
    ],
    attendances: [{ id: 1, assign_id: 100, user_id: 2, clock_in_time: '2026-01-05T09:01:00+00:00', clock_in_lat: 51.5, clock_in_lon: -0.1, face: 'x.png' }],
    rotas: [{ id: 1, week_start: '2026-01-05', status: 'published' }, { id: 2, week_start: '2026-01-14', status: 'draft' }],
    rota_shifts: [
      { id: 1, rota_id: 1, location_id: 1, start: '2026-01-06T09:00:00+00:00', end: '2026-01-06T17:00:00+00:00', status: 'planned' },
      { id: 2, rota_id: 2, location_id: 1, start: '2026-01-14T09:00:00+00:00', end: '2026-01-14T17:00:00+00:00', status: 'planned' }
    ],
    rota_shift_staff: [{ id: 1, rota_shift_id: 1, user_id: 2, status: 'assigned' }],
    notifications: [{ id: 1, user_id: 2, title: 'Hi', body: 'b', is_read: true, created_at: '2026-01-01T10:00:00+00:00' }],
    clock_in_location_failures: [{ id: 1, user_id: 2, assign_id: 100, direction: 'clock_in', distance_meters: 250 }]
  });

  const staging = path.join(base, 'staging');
  const report = importLegacy({ exportDir: path.join(base, 'export'), stagingDir: staging, legacyRoot, encryptionPassword: PW, encryptionSalt: SALT, now: new Date('2026-06-01T00:00:00Z') });
  assert.deepEqual(report.integrity, { ok: true, foreignKeyViolations: 0 });
  assert.equal(report.imported.users, 3);
  assert.equal(report.imported.documents, 2);
  assert.equal(report.imported.rotas, 1);
  assert.equal(report.imported.shifts, 3); // 2 live + 1 draft rota shift; inverted and bad-rota ones skipped
  assert.equal(report.imported.locations, 2); // template merged with its shift by name+postcode
  assert.equal(report.followUp.usersNeedingPasswordSetup, 2);
  assert.equal(report.followUp.usersNeedingReinvite, 1);
  const reasons = report.issues.map((i) => i.reason).join('\n');
  for (const needle of ['duplicate email', 'no email', 'path escapes', 'file not found', 'inverted', 'not a Monday', 'no usable coordinates', 'face verification', 'inactive legacy assignment']) {
    assert.ok(reasons.includes(needle), `report mentions: ${needle}`);
  }

  const db = new DatabaseSync(path.join(staging, 'app.db'));
  const sam = db.prepare("SELECT u.status, u.password_hash, u.must_reset_password, p.full_name, p.phone, p.sensitive_json_enc FROM users u JOIN staff_profiles p ON p.user_id = u.id WHERE u.email = 'sam@x.com'").get();
  assert.equal(sam.full_name, 'Sam Guard');
  assert.equal(sam.phone, '0700');
  assert.equal(sam.password_hash, null);
  assert.equal(sam.must_reset_password, 1);
  assert.equal(JSON.parse(decrypt(loadOrCreateKey(staging), Buffer.from(sam.sensitive_json_enc))).ni, 'QQ123456C');
  assert.equal(db.prepare("SELECT status FROM users WHERE email = 'admin@x.com'").get().status, 'active');
  const docs = db.prepare('SELECT kind, verified, file_path FROM documents ORDER BY kind').all();
  assert.deepEqual(docs.map((d) => [d.kind, d.verified]), [['cv', 0], ['identity', 1]]);
  assert.equal(fs.readFileSync(path.join(staging, docs[0].file_path), 'utf8'), '%PDF-1.4 encrypted');
  assert.equal(db.prepare("SELECT response FROM shift_assignments WHERE shift_id = (SELECT id FROM shifts WHERE legacy_id = 10)").get().response, 'accepted');
  assert.equal(db.prepare("SELECT status FROM shifts WHERE legacy_id = 10").get().status, 'completed');
  assert.equal(db.prepare('SELECT COUNT(*) c FROM shifts WHERE parent_id IS NOT NULL').get().c, 1);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM push_outbox').get().c, 0);
  db.close();

  assert.throws(() => importLegacy({ exportDir: path.join(base, 'export'), stagingDir: staging }), /empty or absent/);
  fs.appendFileSync(path.join(base, 'export', 'users.ndjson'), '{}\n');
  assert.throws(() => importLegacy({ exportDir: path.join(base, 'export'), stagingDir: path.join(base, 'staging2') }), /checksum mismatch/);
  fs.rmSync(base, { recursive: true, force: true });
});

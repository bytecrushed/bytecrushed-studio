import assert from 'node:assert/strict';
import test from 'node:test';
import { openDatabase } from '../src/lib/db/index.ts';
import { clockIn, clockOut } from '../src/lib/services/attendance.ts';

function setup() {
  const db = openDatabase(':memory:');
  db.exec(`INSERT INTO locations (id,name,latitude,longitude,geofence_radius_m) VALUES ('l','HQ',51.5,-0.1,100);
    INSERT INTO users (id,email,role,status) VALUES ('u','a@x.com','staff','active'),('v','b@x.com','staff','active');
    INSERT INTO shifts (id,location_id,starts_at,ends_at) VALUES ('s','l','2026-01-05T09:00:00.000Z','2026-01-05T17:00:00.000Z');
    INSERT INTO shift_assignments (shift_id,user_id,response) VALUES ('s','u','accepted');`);
  return db;
}
const here = { lat: 51.5, lng: -0.1 };
const at = (t) => new Date(`2026-01-05T${t}:00.000Z`);

test('clock in/out enforces assignment, window and geofence, and logs failures', () => {
  const db = setup();
  assert.equal(clockIn(db, 'v', 's', here, at('09:00')).code, 'not_assigned');
  assert.equal(clockIn(db, 'u', 's', here, at('07:00')).code, 'too_early');
  assert.equal(clockIn(db, 'u', 's', { lat: 51.6, lng: -0.1 }, at('09:00')).code, 'outside_geofence');
  assert.equal(db.prepare('SELECT COUNT(*) c FROM location_failures').get().c, 1);
  assert.equal(clockIn(db, 'u', 's', here, at('09:01')).ok, true);
  assert.equal(clockIn(db, 'u', 's', here, at('09:02')).code, 'already_clocked_in');
  assert.equal(clockOut(db, 'u', 's', here, at('17:00')).ok, true);
  assert.equal(clockOut(db, 'u', 's', here, at('17:01')).code, 'already_clocked_out');
});

test('cannot clock out without clocking in; declined/cancelled blocked', () => {
  const db = setup();
  assert.equal(clockOut(db, 'u', 's', here, at('17:00')).code, 'not_clocked_in');
  db.exec("UPDATE shift_assignments SET response='declined'");
  assert.equal(clockIn(db, 'u', 's', here, at('09:00')).code, 'declined');
  db.exec("UPDATE shift_assignments SET response='accepted'; UPDATE shifts SET status='cancelled'");
  assert.equal(clockIn(db, 'u', 's', here, at('09:00')).code, 'cancelled');
});

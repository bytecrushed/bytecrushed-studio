import assert from 'node:assert/strict';
import test from 'node:test';
import { openDatabase } from '../src/lib/db/index.ts';
import { haversineMeters, withinGeofence } from '../src/lib/shifts/geo.ts';
import { addWeeksLondon, generateRecurringShifts } from '../src/lib/shifts/recurrence.ts';

test('geofence uses haversine distance', () => {
  const d = haversineMeters(51.5007, -0.1246, 51.5014, -0.1419); // Big Ben -> Buckingham Palace ~1.2km
  assert.ok(d > 1100 && d < 1300);
  assert.equal(withinGeofence({ lat: 51.5, lng: -0.1 }, { latitude: 51.5, longitude: -0.1, radiusM: 50 }).ok, true);
  assert.equal(withinGeofence({ lat: 51.6, lng: -0.1 }, { latitude: 51.5, longitude: -0.1, radiusM: 50 }).ok, false);
  assert.equal(withinGeofence({ lat: 1, lng: 1 }, { latitude: null, longitude: null, radiusM: 50 }).ok, false);
});

test('weekly recurrence keeps London wall-clock across DST', () => {
  // 09:00 GMT (09:00Z) on 2026-03-23 -> 09:00 BST (08:00Z) on 2026-03-30
  assert.equal(addWeeksLondon('2026-03-23T09:00:00.000Z'), '2026-03-30T08:00:00.000Z');
  assert.equal(addWeeksLondon('2026-10-19T08:00:00.000Z'), '2026-10-26T09:00:00.000Z');
});

test('recurring generation is idempotent, copies staff, skips unstaffed parents', () => {
  const db = openDatabase(':memory:');
  db.exec(`INSERT INTO locations (id,name) VALUES ('l','HQ');
    INSERT INTO users (id,email,role,status) VALUES ('u','a@x.com','staff','active');
    INSERT INTO shifts (id,location_id,starts_at,ends_at,is_recurring) VALUES ('p','l','2026-01-05T09:00:00.000Z','2026-01-05T17:00:00.000Z',1);
    INSERT INTO shifts (id,location_id,starts_at,ends_at,is_recurring) VALUES ('q','l','2026-01-06T09:00:00.000Z','2026-01-06T17:00:00.000Z',1);
    INSERT INTO shift_assignments (shift_id,user_id) VALUES ('p','u');`);
  const now = new Date('2026-01-05T00:00:00Z');
  assert.equal(generateRecurringShifts(db, now, 4), 3);
  assert.equal(generateRecurringShifts(db, now, 4), 0);
  assert.equal(db.prepare("SELECT COUNT(*) c FROM shift_assignments WHERE shift_id IN (SELECT id FROM shifts WHERE parent_id='p')").get().c, 3);
  assert.equal(db.prepare("SELECT COUNT(*) c FROM shifts WHERE parent_id='q'").get().c, 0);
});

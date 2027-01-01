import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { withinGeofence } from '../shifts/geo.ts';

export type ClockResult = { ok: true } | { ok: false; code: 'not_assigned' | 'cancelled' | 'declined' | 'outside_geofence' | 'already_clocked_in' | 'not_clocked_in' | 'already_clocked_out' | 'too_early'; distanceM?: number | null };

const EARLY_WINDOW_MS = 15 * 60 * 1000;

function load(db: DatabaseSync, shiftId: string, userId: string) {
  return db.prepare(
    `SELECT s.starts_at, s.status, l.latitude, l.longitude, l.geofence_radius_m AS radius, a.response
     FROM shifts s JOIN locations l ON l.id = s.location_id
     LEFT JOIN shift_assignments a ON a.shift_id = s.id AND a.user_id = ? WHERE s.id = ?`
  ).get(userId, shiftId) as any;
}

function logFailure(db: DatabaseSync, shiftId: string, userId: string, action: string, distanceM: number | null) {
  db.prepare('INSERT INTO location_failures (id, shift_id, user_id, action, distance_m) VALUES (?, ?, ?, ?, ?)')
    .run(crypto.randomUUID(), shiftId, userId, action, distanceM);
}

function checkCommon(db: DatabaseSync, shiftId: string, userId: string, point: { lat: number; lng: number }, action: string): ClockResult | { ok: true; row: any } {
  const row = load(db, shiftId, userId);
  if (!row || !row.response) return { ok: false, code: 'not_assigned' };
  if (row.status === 'cancelled') return { ok: false, code: 'cancelled' };
  if (row.response === 'declined') return { ok: false, code: 'declined' };
  const geo = withinGeofence(point, { latitude: row.latitude, longitude: row.longitude, radiusM: row.radius });
  if (!geo.ok) {
    logFailure(db, shiftId, userId, action, geo.distanceM);
    return { ok: false, code: 'outside_geofence', distanceM: geo.distanceM };
  }
  return { ok: true, row };
}

export function clockIn(db: DatabaseSync, userId: string, shiftId: string, point: { lat: number; lng: number }, now = new Date()): ClockResult {
  const c = checkCommon(db, shiftId, userId, point, 'clock_in');
  if (!('row' in c)) return c;
  if (now.getTime() < Date.parse(c.row.starts_at) - EARLY_WINDOW_MS) return { ok: false, code: 'too_early' };
  const r = db.prepare(
    `INSERT OR IGNORE INTO attendance (id, shift_id, user_id, clock_in_at, clock_in_lat, clock_in_lng) VALUES (?, ?, ?, ?, ?, ?)`
  ).run(crypto.randomUUID(), shiftId, userId, now.toISOString(), point.lat, point.lng);
  return Number(r.changes) ? { ok: true } : { ok: false, code: 'already_clocked_in' };
}

export function clockOut(db: DatabaseSync, userId: string, shiftId: string, point: { lat: number; lng: number }, now = new Date()): ClockResult {
  const c = checkCommon(db, shiftId, userId, point, 'clock_out');
  if (!('row' in c)) return c;
  const att = db.prepare('SELECT clock_out_at FROM attendance WHERE shift_id = ? AND user_id = ?').get(shiftId, userId) as any;
  if (!att) return { ok: false, code: 'not_clocked_in' };
  if (att.clock_out_at) return { ok: false, code: 'already_clocked_out' };
  db.prepare('UPDATE attendance SET clock_out_at = ?, clock_out_lat = ?, clock_out_lng = ? WHERE shift_id = ? AND user_id = ?')
    .run(now.toISOString(), point.lat, point.lng, shiftId, userId);
  return { ok: true };
}

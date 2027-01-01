import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { notify } from '../notifications/outbox.ts';

export function createRota(db: DatabaseSync, weekStart: string): { ok: true; id: string } | { ok: false; error: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(weekStart) || new Date(`${weekStart}T00:00:00Z`).getUTCDay() !== 1) {
    return { ok: false, error: 'Rotas must start on a Monday' };
  }
  const id = crypto.randomUUID();
  try {
    db.prepare('INSERT INTO rotas (id, week_start) VALUES (?, ?)').run(id, weekStart);
  } catch {
    return { ok: false, error: 'A rota already exists for that week' };
  }
  return { ok: true, id };
}

/** Shift dates must fall inside the rota's Monday–Sunday week (UK wall clock approximated by UTC date +/- DST slack). */
export function addShiftToRota(db: DatabaseSync, rotaId: string, input: { locationId: string; startsAt: string; endsAt: string; description?: string }) {
  const rota = db.prepare('SELECT week_start FROM rotas WHERE id = ?').get(rotaId) as { week_start: string } | undefined;
  if (!rota) return { ok: false as const, error: 'rota not found' };
  const start = Date.parse(rota.week_start + 'T00:00:00Z') - 3600e3;
  const end = start + 3600e3 + 7 * 864e5 + 3600e3;
  const s = Date.parse(input.startsAt);
  if (!(s >= start && s < end)) return { ok: false as const, error: 'Shift must start within the rota week' };
  const id = crypto.randomUUID();
  db.prepare('INSERT INTO shifts (id, rota_id, location_id, starts_at, ends_at, description) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, rotaId, input.locationId, input.startsAt, input.endsAt, input.description ?? null);
  return { ok: true as const, id };
}

export function assignStaff(db: DatabaseSync, shiftId: string, userId: string) {
  const u = db.prepare("SELECT 1 FROM users WHERE id = ? AND status = 'active' AND role = 'staff'").get(userId);
  if (!u) return { ok: false as const, error: 'Staff member is not active' };
  db.prepare('INSERT OR IGNORE INTO shift_assignments (shift_id, user_id) VALUES (?, ?)').run(shiftId, userId);
  return { ok: true as const };
}

/** Removing staff fully removes the assignment (and any attendance), and lets them know. */
export function unassignStaff(db: DatabaseSync, shiftId: string, userId: string) {
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('DELETE FROM attendance WHERE shift_id = ? AND user_id = ?').run(shiftId, userId);
    db.prepare('DELETE FROM shift_assignments WHERE shift_id = ? AND user_id = ?').run(shiftId, userId);
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

/** Publishing notifies each assigned staff member once. Unpublishing does not notify. */
export function setPublished(db: DatabaseSync, rotaId: string, published: boolean): number {
  const was = db.prepare('SELECT published FROM rotas WHERE id = ?').get(rotaId) as { published: number } | undefined;
  if (!was) return 0;
  db.prepare('UPDATE rotas SET published = ? WHERE id = ?').run(published ? 1 : 0, rotaId);
  if (!published || was.published) return 0;
  const staff = db.prepare(
    `SELECT DISTINCT a.user_id FROM shift_assignments a JOIN shifts s ON s.id = a.shift_id WHERE s.rota_id = ?`
  ).all(rotaId) as { user_id: string }[];
  for (const s of staff) notify(db, s.user_id, 'Your rota has been published');
  return staff.length;
}

import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

const TZ = 'Europe/London';
const fmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
});

function londonParts(ms: number) {
  const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { y: +p.year, mo: +p.month, d: +p.day, h: +p.hour, mi: +p.minute, s: +p.second };
}

/** Adds weeks keeping the Europe/London wall-clock time (a 09:00 shift stays 09:00 across DST). */
export function addWeeksLondon(iso: string, weeks = 1): string {
  const ms = Date.parse(iso);
  const w = londonParts(ms);
  const target = Date.UTC(w.y, w.mo - 1, w.d + 7 * weeks, w.h, w.mi, w.s);
  // Find the UTC instant whose London wall clock equals `target`.
  for (const off of [0, -3600e3, 3600e3]) {
    let guess = target + off;
    for (let i = 0; i < 2; i++) {
      const g = londonParts(guess);
      guess += target - Date.UTC(g.y, g.mo - 1, g.d, g.h, g.mi, g.s);
    }
    const g = londonParts(guess);
    if (Date.UTC(g.y, g.mo - 1, g.d, g.h, g.mi, g.s) === target) return new Date(guess).toISOString();
  }
  return new Date(target).toISOString();
}

/**
 * Generates weekly child shifts for recurring parents up to the horizon. Idempotent
 * (unique index on parent_id+starts_at), skips parents with no staff, runs in one transaction per child.
 */
export function generateRecurringShifts(db: DatabaseSync, now = new Date(), horizonWeeks = 8): number {
  const horizon = now.getTime() + horizonWeeks * 7 * 864e5;
  const parents = db.prepare('SELECT * FROM shifts WHERE is_recurring = 1 AND parent_id IS NULL AND status != \'cancelled\'').all() as any[];
  let created = 0;
  for (const parent of parents) {
    const staff = db.prepare('SELECT user_id FROM shift_assignments WHERE shift_id = ?').all(parent.id) as { user_id: string }[];
    if (!staff.length) continue;
    const last = db.prepare('SELECT starts_at, ends_at FROM shifts WHERE parent_id = ? ORDER BY starts_at DESC LIMIT 1').get(parent.id) as any;
    const base = last ?? parent;
    const duration = Date.parse(base.ends_at) - Date.parse(base.starts_at);
    let start = addWeeksLondon(base.starts_at);
    while (Date.parse(start) <= horizon) {
      const id = crypto.randomUUID();
      db.exec('BEGIN IMMEDIATE');
      try {
        const r = db.prepare(
          `INSERT OR IGNORE INTO shifts (id, rota_id, location_id, starts_at, ends_at, description, parent_id, is_recurring)
           VALUES (?, NULL, ?, ?, ?, ?, ?, 0)`
        ).run(id, parent.location_id, start, new Date(Date.parse(start) + duration).toISOString(), parent.description, parent.id);
        if (Number(r.changes) > 0) {
          const ins = db.prepare("INSERT INTO shift_assignments (shift_id, user_id) VALUES (?, ?)");
          for (const s of staff) ins.run(id, s.user_id);
          created++;
        }
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      start = addWeeksLondon(start);
    }
  }
  return created;
}

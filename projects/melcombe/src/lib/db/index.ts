import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { MIGRATIONS } from './migrations.ts';

export function openDatabase(file: string): DatabaseSync {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA synchronous = NORMAL;');
  migrate(db);
  return db;
}

export function migrate(db: DatabaseSync): number {
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT (datetime(\'now\')))');
  const row = db.prepare('SELECT COALESCE(MAX(version), 0) AS v FROM schema_migrations').get() as { v: number };
  const latest = MIGRATIONS[MIGRATIONS.length - 1].version;
  if (row.v > latest) throw new Error(`database schema ${row.v} is newer than this app supports (${latest})`);
  for (const m of MIGRATIONS.filter((x) => x.version > row.v)) {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(m.sql);
      db.prepare('INSERT INTO schema_migrations (version) VALUES (?)').run(m.version);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
  return latest;
}

export function integrityCheck(db: DatabaseSync): { ok: boolean; foreignKeyViolations: number } {
  const ic = db.prepare('PRAGMA integrity_check').get() as { integrity_check: string };
  const fk = db.prepare('PRAGMA foreign_key_check').all();
  return { ok: ic.integrity_check === 'ok', foreignKeyViolations: fk.length };
}

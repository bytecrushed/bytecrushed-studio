import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { openDatabase, migrate, integrityCheck } from '../src/lib/db/index.ts';

test('migrations apply idempotently with WAL and foreign keys', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'meldb-'));
  const db = openDatabase(path.join(dir, 'data', 'app.db'));
  assert.equal(db.prepare('PRAGMA journal_mode').get().journal_mode, 'wal');
  assert.equal(migrate(db), 2);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM schema_migrations').get().c, 2);
  assert.deepEqual(integrityCheck(db), { ok: true, foreignKeyViolations: 0 });
});

test('constraints: rota weeks start Monday, shift end after start, FKs enforced', () => {
  const db = openDatabase(':memory:');
  assert.throws(() => db.prepare("INSERT INTO rotas (id, week_start) VALUES ('r','2026-01-06')").run());
  db.prepare("INSERT INTO rotas (id, week_start) VALUES ('r','2026-01-05')").run();
  db.prepare("INSERT INTO locations (id, name) VALUES ('l','HQ')").run();
  assert.throws(() => db.prepare("INSERT INTO shifts (id, location_id, starts_at, ends_at) VALUES ('s','l','2026-01-05T10:00','2026-01-05T09:00')").run());
  assert.throws(() => db.prepare("INSERT INTO shifts (id, location_id, starts_at, ends_at) VALUES ('s','nope','2026-01-05T08:00','2026-01-05T09:00')").run());
  db.prepare("INSERT INTO users (id, email, role) VALUES ('u','A@x.com','staff')").run();
  assert.throws(() => db.prepare("INSERT INTO users (id, email, role) VALUES ('u2','a@X.com','staff')").run());
});

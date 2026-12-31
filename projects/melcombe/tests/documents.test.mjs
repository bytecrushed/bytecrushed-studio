import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { openDatabase } from '../src/lib/db/index.ts';
import { readDocument, saveDocument } from '../src/lib/services/documents.ts';

test('uploads are validated by content and only readable by owner or admin', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mel-doc-'));
  const db = openDatabase(path.join(dir, 'app.db'));
  for (const id of ['u1', 'u2']) db.prepare("INSERT INTO users (id, email, role, status) VALUES (?, ?, 'staff', 'active')").run(id, id + '@x.com');
  assert.equal(saveDocument(db, 'u1', 'dbs', Buffer.from('<script>alert(1)</script>'), dir).ok, false);
  assert.equal(saveDocument(db, 'u1', '../x', Buffer.from('%PDF-1.4 x'), dir).ok, false);
  assert.equal(saveDocument(db, 'u1', 'dbs', Buffer.alloc(6 * 1024 * 1024, 1), dir).ok, false);
  const r = saveDocument(db, 'u1', 'dbs', Buffer.from('%PDF-1.4 hello'), dir);
  assert.ok(r.ok);
  assert.equal(readDocument(db, r.id, { id: 'u1', role: 'staff' }, dir).mime, 'application/pdf');
  assert.equal(readDocument(db, r.id, { id: 'x', role: 'admin' }, dir).mime, 'application/pdf');
  assert.equal(readDocument(db, r.id, { id: 'u2', role: 'staff' }, dir), null);
  fs.rmSync(dir, { recursive: true, force: true });
});

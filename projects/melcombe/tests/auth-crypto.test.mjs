import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { hashPassword, verifyPassword } from '../src/lib/auth/password.ts';
import { createSession, getSessionUser, destroyUserSessions } from '../src/lib/auth/sessions.ts';
import { loadOrCreateKey, encrypt, decrypt, decryptLegacyFernet } from '../src/lib/crypto/vault.ts';
import { openDatabase } from '../src/lib/db/index.ts';

test('passwords: scrypt verify, wrong/legacy bcrypt rejected', () => {
  const h = hashPassword('correct horse');
  assert.equal(verifyPassword('correct horse', h), true);
  assert.equal(verifyPassword('wrong', h), false);
  assert.equal(verifyPassword('x', '$2b$12$abcdefghijklmnopqrstuuAbCdEfGhIjKlMnOpQrStUvWxYzAbCdE'), false);
  assert.equal(verifyPassword('x', null), false);
});

test('sessions: stored hashed, only active users, revocable', () => {
  const db = openDatabase(':memory:');
  db.prepare("INSERT INTO users (id,email,role,status) VALUES ('u','a@x.com','admin','active')").run();
  const t = createSession(db, 'u');
  assert.ok(!db.prepare('SELECT 1 FROM sessions WHERE id = ?').get(t));
  assert.equal(getSessionUser(db, t)?.email, 'a@x.com');
  db.prepare("UPDATE users SET status='suspended'").run();
  assert.equal(getSessionUser(db, t), null);
  db.prepare("UPDATE users SET status='active'").run();
  destroyUserSessions(db, 'u');
  assert.equal(getSessionUser(db, t), null);
});

test('vault round-trips, key persists, tampering detected; legacy Fernet decrypts', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vault-'));
  const key = loadOrCreateKey(dir);
  assert.deepEqual(loadOrCreateKey(dir), key);
  const blob = encrypt(key, 'NI AB123456C');
  assert.equal(decrypt(key, blob), 'NI AB123456C');
  blob[blob.length - 1] ^= 1;
  assert.throws(() => decrypt(key, blob));

  // Build a Fernet token the way Python's cryptography does.
  const k = crypto.pbkdf2Sync('pw', Buffer.from('salt'), 100000, 32, 'sha256');
  const iv = crypto.randomBytes(16);
  const c = crypto.createCipheriv('aes-128-cbc', k.subarray(16), iv);
  const ct = Buffer.concat([c.update('hello', 'utf8'), c.final()]);
  const head = Buffer.concat([Buffer.from([0x80]), Buffer.alloc(8), iv, ct]);
  const mac = crypto.createHmac('sha256', k.subarray(0, 16)).update(head).digest();
  const token = Buffer.concat([head, mac]).toString('base64url');
  assert.equal(decryptLegacyFernet('pw', 'salt', token), 'hello');
});

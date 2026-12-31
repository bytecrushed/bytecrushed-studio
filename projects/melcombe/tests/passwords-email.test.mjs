import assert from 'node:assert/strict';
import test from 'node:test';
import { openDatabase } from '../src/lib/db/index.ts';
import { inviteStaff, changeStatus } from '../src/lib/services/staff.ts';
import { acceptToken, createResetToken } from '../src/lib/services/passwords.ts';
import { verifyPassword } from '../src/lib/auth/password.ts';
import { createSession, getSessionUser } from '../src/lib/auth/sessions.ts';
import { sendEmail, inviteMessage } from '../src/lib/email/index.ts';

test('invite token: single use, moves to pending, sets password', () => {
  const db = openDatabase(':memory:');
  const { userId, inviteToken } = inviteStaff(db, 'a@x.com', 'A');
  assert.equal(acceptToken(db, inviteToken, 'short').ok, false);
  assert.equal(acceptToken(db, inviteToken, 'a-long-password-1').ok, true);
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  assert.equal(u.status, 'pending');
  assert.equal(u.must_reset_password, 0);
  assert.equal(verifyPassword('a-long-password-1', u.password_hash), true);
  assert.equal(acceptToken(db, inviteToken, 'another-long-pass-2').ok, false);
});

test('reset token: only for known live accounts, expires, revokes sessions', () => {
  const db = openDatabase(':memory:');
  assert.equal(createResetToken(db, 'ghost@x.com'), null);
  const { userId } = inviteStaff(db, 'a@x.com', 'A');
  assert.equal(createResetToken(db, 'a@x.com'), null); // still invited
  changeStatus(db, userId, 'pending'); changeStatus(db, userId, 'active');
  const s = createSession(db, userId);
  const t = createResetToken(db, 'a@x.com');
  assert.equal(acceptToken(db, t.token, 'new-long-password!', new Date(Date.now() + 2 * 3600e3)).ok, false); // expired
  assert.equal(acceptToken(db, t.token, 'new-long-password!').ok, true);
  assert.equal(getSessionUser(db, s), null);
});

test('email: deferred config reports not sent; configured sends via provider', async () => {
  assert.equal((await sendEmail(null, { to: 'a@x.com', subject: 's', text: 't' })).sent, false);
  const cfg = { resendApiKey: 'k', from: 'Melcombe <no-reply@x.com>', appUrl: 'https://m.example' };
  let seen;
  const fake = async (url, init) => { seen = { url, body: JSON.parse(init.body), auth: init.headers.authorization }; return { ok: true, status: 200 }; };
  const m = inviteMessage(cfg, 'TOK', 'Sam');
  assert.equal((await sendEmail(cfg, { to: 'a@x.com', ...m }, fake)).sent, true);
  assert.equal(seen.url, 'https://api.resend.com/emails');
  assert.ok(seen.body.text.includes('https://m.example/accept?token=TOK'));
  assert.equal(seen.auth, 'Bearer k');
});

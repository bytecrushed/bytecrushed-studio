import assert from 'node:assert/strict';
import test from 'node:test';
import { openDatabase } from '../src/lib/db/index.ts';
import { createSession, getSessionUser } from '../src/lib/auth/sessions.ts';
import { inviteStaff, changeStatus } from '../src/lib/services/staff.ts';
import { createRota, addShiftToRota, assignStaff, unassignStaff, setPublished } from '../src/lib/services/rota.ts';

test('staff lifecycle: invite, review, suspend ends sessions, closed is final', () => {
  const db = openDatabase(':memory:');
  const { userId, inviteToken } = inviteStaff(db, 'New@X.com', 'New Person');
  assert.ok(inviteToken.length > 20);
  assert.equal(db.prepare('SELECT token_hash FROM password_tokens').get().token_hash.includes(inviteToken), false);
  assert.equal(changeStatus(db, userId, 'active').ok, false); // must go through pending
  assert.equal(changeStatus(db, userId, 'pending').ok, true);
  assert.equal(changeStatus(db, userId, 'active').ok, true);
  const tok = createSession(db, userId);
  assert.ok(getSessionUser(db, tok));
  assert.equal(changeStatus(db, userId, 'suspended').ok, true);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM sessions').get().c, 0);
  assert.equal(changeStatus(db, userId, 'closed').ok, true);
  assert.equal(changeStatus(db, userId, 'active').ok, false);
});

test('rota: Monday rule, in-week shifts, assignment, publish notifies once', () => {
  const db = openDatabase(':memory:');
  db.exec("INSERT INTO locations (id,name) VALUES ('l','HQ')");
  const { userId } = inviteStaff(db, 'a@x.com', 'A');
  changeStatus(db, userId, 'pending'); changeStatus(db, userId, 'active');
  assert.equal(createRota(db, '2026-01-06').ok, false);
  const r = createRota(db, '2026-01-05');
  assert.equal(createRota(db, '2026-01-05').ok, false);
  const base = { locationId: 'l', endsAt: '2026-01-20T17:00:00.000Z' };
  assert.equal(addShiftToRota(db, r.id, { ...base, startsAt: '2026-01-20T09:00:00.000Z' }).ok, false);
  const s = addShiftToRota(db, r.id, { locationId: 'l', startsAt: '2026-01-07T09:00:00.000Z', endsAt: '2026-01-07T17:00:00.000Z' });
  assert.equal(s.ok, true);
  assert.equal(assignStaff(db, s.id, 'ghost').ok, false);
  assert.equal(assignStaff(db, s.id, userId).ok, true);
  const before = db.prepare('SELECT COUNT(*) c FROM notifications').get().c;
  assert.equal(setPublished(db, r.id, true), 1);
  assert.equal(setPublished(db, r.id, true), 0);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM notifications').get().c, before + 1);
  unassignStaff(db, s.id, userId);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM shift_assignments').get().c, 0);
});

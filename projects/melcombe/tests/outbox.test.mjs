import assert from 'node:assert/strict';
import test from 'node:test';
import { openDatabase } from '../src/lib/db/index.ts';
import { notify, processOutbox } from '../src/lib/notifications/outbox.ts';

function setup() {
  const db = openDatabase(':memory:');
  db.exec(`INSERT INTO users (id,email,role,status) VALUES ('u','a@x.com','staff','active');
    INSERT INTO push_subscriptions (id,user_id,endpoint,keys_json) VALUES ('s','u','https://push/1','{}');`);
  return db;
}

test('notification and push job commit together; delivery marks job done once', async () => {
  const db = setup();
  notify(db, 'u', 'Shift added');
  assert.equal(db.prepare('SELECT COUNT(*) c FROM push_outbox').get().c, 1);
  let calls = 0;
  const now = new Date(Date.now() + 1000);
  assert.deepEqual(await processOutbox(db, async () => { calls++; }, now), { sent: 1, failed: 0 });
  assert.deepEqual(await processOutbox(db, async () => { calls++; }, now), { sent: 0, failed: 0 });
  assert.equal(calls, 1);
});

test('failed delivery backs off, retries later, and stays visible in-app', async () => {
  const db = setup();
  notify(db, 'u', 'Shift added');
  const t0 = new Date(Date.now() + 1000);
  assert.equal((await processOutbox(db, async () => { throw new Error('fcm down'); }, t0)).failed, 1);
  assert.equal((await processOutbox(db, async () => {}, t0)).sent, 0); // backed off
  const later = new Date(t0.getTime() + 3600e3);
  assert.equal((await processOutbox(db, async () => {}, later)).sent, 1);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM notifications').get().c, 1);
});

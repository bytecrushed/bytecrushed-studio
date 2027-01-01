import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { encryptPayload, generateVapidKeys, vapidAuthHeader } from '../src/lib/notifications/webpush.ts';

const b64u = (b) => b.toString('base64url');
const hmac = (k, d) => crypto.createHmac('sha256', k).update(d).digest();
const hkdf = (salt, ikm, info, len) => hmac(hmac(salt, ikm), Buffer.concat([info, Buffer.from([1])])).subarray(0, len);

test('payload decrypts with the subscriber private key (receiver side of RFC 8291)', () => {
  const ua = crypto.createECDH('prime256v1'); ua.generateKeys();
  const auth = crypto.randomBytes(16);
  const msg = Buffer.from(JSON.stringify({ title: 'Shift', body: 'Tomorrow 09:00' }));
  const blob = encryptPayload({ p256dh: b64u(ua.getPublicKey()), auth: b64u(auth) }, msg);

  const salt = blob.subarray(0, 16);
  const idlen = blob[20];
  const asPublic = blob.subarray(21, 21 + idlen);
  const ct = blob.subarray(21 + idlen);
  const ikm = hkdf(auth, ua.computeSecret(asPublic), Buffer.concat([Buffer.from('WebPush: info\0'), ua.getPublicKey(), asPublic]), 32);
  const d = crypto.createDecipheriv('aes-128-gcm', hkdf(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16), hkdf(salt, ikm, Buffer.from('Content-Encoding: nonce\0'), 12));
  d.setAuthTag(ct.subarray(ct.length - 16));
  const plain = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
  assert.equal(plain[plain.length - 1], 2);
  assert.deepEqual(plain.subarray(0, plain.length - 1), msg);
});

test('VAPID header carries a verifiable ES256 signature for the endpoint origin', () => {
  const v = generateVapidKeys();
  const h = vapidAuthHeader('https://push.example/abc', 'mailto:ops@example.com', v);
  const [, t, k] = /^vapid t=(\S+), k=(\S+)$/.exec(h);
  assert.equal(k, v.publicKey);
  const [head, body, sig] = t.split('.');
  assert.equal(JSON.parse(Buffer.from(body, 'base64url')).aud, 'https://push.example');
  const pub = Buffer.from(v.publicKey, 'base64url');
  const key = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)) }, format: 'jwk' });
  assert.equal(crypto.verify('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url')), true);
});

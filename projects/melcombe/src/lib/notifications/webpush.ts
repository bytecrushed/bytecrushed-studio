import crypto from 'node:crypto';

/** Dependency-free Web Push: VAPID (RFC 8292) + aes128gcm payload encryption (RFC 8291/8188). */
const b64u = (b: Buffer) => b.toString('base64url');
const hmac = (key: Buffer, data: Buffer) => crypto.createHmac('sha256', key).update(data).digest();
const hkdf = (salt: Buffer, ikm: Buffer, info: Buffer, len: number) =>
  hmac(hmac(salt, ikm), Buffer.concat([info, Buffer.from([1])])).subarray(0, len);

export type VapidKeys = { publicKey: string; privateKey: string };

export function generateVapidKeys(): VapidKeys {
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.generateKeys();
  return { publicKey: b64u(ecdh.getPublicKey()), privateKey: b64u(ecdh.getPrivateKey()) };
}

function privateKeyObject(v: VapidKeys) {
  const pub = Buffer.from(v.publicKey, 'base64url');
  return crypto.createPrivateKey({
    key: { kty: 'EC', crv: 'P-256', d: v.privateKey, x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)) },
    format: 'jwk'
  });
}

export function vapidAuthHeader(endpoint: string, subject: string, v: VapidKeys, now = Date.now()): string {
  const aud = new URL(endpoint).origin;
  const head = b64u(Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(Buffer.from(JSON.stringify({ aud, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })));
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), { key: privateKeyObject(v), dsaEncoding: 'ieee-p1363' });
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${v.publicKey}`;
}

export function encryptPayload(sub: { p256dh: string; auth: string }, payload: Buffer, opts: { salt?: Buffer; ephemeral?: crypto.ECDH } = {}): Buffer {
  const uaPublic = Buffer.from(sub.p256dh, 'base64url');
  const authSecret = Buffer.from(sub.auth, 'base64url');
  const as = opts.ephemeral ?? crypto.createECDH('prime256v1');
  if (!opts.ephemeral) as.generateKeys();
  const asPublic = as.getPublicKey();
  const salt = opts.salt ?? crypto.randomBytes(16);
  const shared = as.computeSecret(uaPublic);
  const ikm = hkdf(authSecret, shared, Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic]), 32);
  const cek = hkdf(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16);
  const nonce = hkdf(salt, ikm, Buffer.from('Content-Encoding: nonce\0'), 12);
  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const ct = Buffer.concat([cipher.update(Buffer.concat([payload, Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const rs = Buffer.alloc(4);
  rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([asPublic.length]), asPublic, ct]);
}

export function createWebPushSender(vapid: VapidKeys, subject: string, fetchImpl: typeof fetch = fetch) {
  return async (sub: { endpoint: string; keys: unknown }, payload: { title: string; body: string | null }) => {
    const keys = sub.keys as { p256dh: string; auth: string };
    const res = await fetchImpl(sub.endpoint, {
      method: 'POST',
      headers: {
        authorization: vapidAuthHeader(sub.endpoint, subject, vapid),
        'content-encoding': 'aes128gcm',
        'content-type': 'application/octet-stream',
        ttl: '86400'
      },
      body: new Uint8Array(encryptPayload(keys, Buffer.from(JSON.stringify(payload))))
    });
    if (!res.ok) throw new Error(`push service responded ${res.status}`);
  };
}

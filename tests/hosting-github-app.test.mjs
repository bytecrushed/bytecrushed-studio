import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { createAppJwt, getInstallationToken, parsePushEvent, isValidRepo } from '../core/hosting/src/index.js';

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' }
});

test('app JWT is RS256-signed with a short expiry', () => {
  const now = 1_700_000_000_000;
  const jwt = createAppJwt({ appId: 123, privateKey, now });
  const [h, p, s] = jwt.split('.');
  assert.equal(JSON.parse(Buffer.from(h, 'base64url')).alg, 'RS256');
  const claims = JSON.parse(Buffer.from(p, 'base64url'));
  assert.equal(claims.iss, '123');
  assert.ok(claims.exp - claims.iat <= 600);
  assert.equal(crypto.verify('RSA-SHA256', Buffer.from(`${h}.${p}`), publicKey, Buffer.from(s, 'base64url')), true);
  assert.throws(() => createAppJwt({ appId: '', privateKey }));
});

test('installation token uses the app JWT and surfaces failures without leaking bodies', async () => {
  let seen;
  const ok = await getInstallationToken({
    appId: 1,
    privateKey,
    installationId: 42,
    fetchImpl: async (url, init) => {
      seen = { url, auth: init.headers.authorization };
      return { ok: true, json: async () => ({ token: 'ghs_x', expires_at: '2030-01-01T00:00:00Z' }) };
    }
  });
  assert.equal(ok.token, 'ghs_x');
  assert.equal(seen.url, 'https://api.github.com/app/installations/42/access_tokens');
  assert.match(seen.auth, /^Bearer /);

  await assert.rejects(
    getInstallationToken({ appId: 1, privateKey, installationId: 42, fetchImpl: async () => ({ ok: false, status: 401, json: async () => ({ secret: 'no' }) }) }),
    /status 401/
  );
});

test('push events are reduced to branch pushes on valid repos', () => {
  const sha = 'a'.repeat(40);
  const base = { ref: 'refs/heads/main', after: sha, repository: { full_name: 'bytecrushed/melcombe' } };
  assert.deepEqual(parsePushEvent(base), { repo: 'bytecrushed/melcombe', branch: 'main', sha });
  assert.equal(parsePushEvent({ ...base, ref: 'refs/tags/v1' }), null);
  assert.equal(parsePushEvent({ ...base, deleted: true }), null);
  assert.equal(parsePushEvent({ ...base, after: 'nope' }), null);
  assert.equal(isValidRepo('a/../b'), false);
});

test('private keys pasted on one line or with literal \\n still sign', () => {
  const oneLine = privateKey.trim().replace(/\n/g, ' ');
  const escaped = privateKey.trim().replace(/\n/g, '\\n');
  for (const key of [oneLine, escaped]) {
    const [h, p, s] = createAppJwt({ appId: 1, privateKey: key }).split('.');
    assert.equal(crypto.verify('RSA-SHA256', Buffer.from(`${h}.${p}`), publicKey, Buffer.from(s, 'base64url')), true);
  }
});

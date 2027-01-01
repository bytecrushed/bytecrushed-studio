import crypto from 'node:crypto';

const b64url = (input) => Buffer.from(input).toString('base64url');

/** GitHub App JWT (RS256). Valid for at most 10 minutes; `iat` is backdated to tolerate clock drift. */
export function createAppJwt({ appId, privateKey, now = Date.now() }) {
  if (!appId || !privateKey) throw new Error('GitHub App id and private key are required');
  const seconds = Math.floor(now / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = b64url(JSON.stringify({ iat: seconds - 60, exp: seconds + 9 * 60, iss: String(appId) }));
  const signature = crypto.sign('RSA-SHA256', Buffer.from(`${header}.${payload}`), privateKey).toString('base64url');
  return `${header}.${payload}.${signature}`;
}

/**
 * Mints a short-lived installation token (about 1 hour). `fetchImpl` is injectable for tests.
 * The token is for git over HTTPS (`x-access-token:<token>@github.com`) and must not be stored.
 */
export async function getInstallationToken({ appId, privateKey, installationId, fetchImpl = fetch, now = Date.now() }) {
  if (!installationId) throw new Error('installationId is required');
  const jwt = createAppJwt({ appId, privateKey, now });
  const res = await fetchImpl(`https://api.github.com/app/installations/${encodeURIComponent(installationId)}/access_tokens`, {
    method: 'POST',
    headers: { authorization: `Bearer ${jwt}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' }
  });
  if (!res.ok) throw new Error(`GitHub token request failed with status ${res.status}`);
  const data = await res.json();
  return { token: data.token, expiresAt: data.expires_at };
}

const REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

export function isValidRepo(fullName) {
  return REPO_RE.test(String(fullName ?? '')) && !String(fullName).includes('..');
}

/** Reduces a GitHub `push` webhook payload to what the deploy flow needs; null for anything else (tags, deletions). */
export function parsePushEvent(payload) {
  const ref = String(payload?.ref ?? '');
  if (!ref.startsWith('refs/heads/') || payload?.deleted) return null;
  const repo = payload?.repository?.full_name;
  const sha = payload?.after;
  if (!isValidRepo(repo) || !/^[0-9a-f]{40}$/.test(String(sha ?? ''))) return null;
  return { repo, branch: ref.slice('refs/heads/'.length), sha };
}

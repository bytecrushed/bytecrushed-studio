import crypto from 'node:crypto';
import { getBoolSetting, getSetting } from '@/lib/platform-settings';

export interface ZeroTrustResult {
  allowed: boolean;
  enforced: boolean;
  email: string | null;
  reason?: string;
}

interface JwkCacheEntry {
  keys: crypto.JsonWebKey[];
  expiresAt: number;
}

let jwksCache: JwkCacheEntry | null = null;

function isZeroTrustRequired(): boolean {
  if (getBoolSetting('security.cfAccessRequired')) return true;
  return Boolean(getSetting('security.cfAccessTeamDomain') && getSetting('security.cfAccessAud'));
}

function getAllowedEmails(): string[] {
  return getSetting('security.cfAccessAllowedEmails')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

async function getCloudflareJwks(teamDomain: string): Promise<crypto.JsonWebKey[]> {
  const now = Date.now();
  if (jwksCache && jwksCache.expiresAt > now) {
    return jwksCache.keys;
  }

  const cleanDomain = teamDomain.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const res = await fetch(`https://${cleanDomain}/cdn-cgi/access/certs`, {
    cache: 'no-store'
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch Cloudflare Access certs (${res.status})`);
  }
  const data = (await res.json()) as { keys?: crypto.JsonWebKey[] };
  const keys = Array.isArray(data.keys) ? data.keys : [];
  jwksCache = { keys, expiresAt: now + 1000 * 60 * 15 };
  return keys;
}

function base64UrlToJson<T>(segment: string): T {
  return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8')) as T;
}

/**
 * Verifies a Cloudflare Access JWT assertion (RS256) against a provided or fetched JWKS.
 * Exported directly so automated tests can verify signature, aud, exp, and email allowlists.
 */
export async function verifyCloudflareAccessJwt(
  token: string,
  options: {
    aud: string;
    teamDomain?: string;
    jwks?: crypto.JsonWebKey[];
    allowedEmails?: string[];
  }
): Promise<ZeroTrustResult> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return { allowed: false, enforced: true, email: null, reason: 'Malformed Cloudflare Access JWT' };
    }

    const [headerB64, payloadB64, sigB64] = parts;
    const header = base64UrlToJson<{ alg?: string; kid?: string }>(headerB64);
    const payload = base64UrlToJson<{
      aud?: string | string[];
      exp?: number;
      nbf?: number;
      email?: string;
    }>(payloadB64);

    if (header.alg !== 'RS256') {
      return { allowed: false, enforced: true, email: null, reason: 'Unsupported JWT algorithm' };
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
      return { allowed: false, enforced: true, email: null, reason: 'Cloudflare Access token expired' };
    }
    if (typeof payload.nbf === 'number' && payload.nbf > nowSec + 60) {
      return { allowed: false, enforced: true, email: null, reason: 'Cloudflare Access token not yet valid' };
    }

    const audList = Array.isArray(payload.aud) ? payload.aud : payload.aud ? [payload.aud] : [];
    if (!audList.includes(options.aud)) {
      return { allowed: false, enforced: true, email: null, reason: 'Cloudflare Access audience mismatch' };
    }

    const keys =
      options.jwks ??
      (options.teamDomain ? await getCloudflareJwks(options.teamDomain) : []);
    const candidateKeys = header.kid
      ? keys.filter((k) => (k as { kid?: string }).kid === header.kid)
      : keys;

    const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
    const signature = Buffer.from(sigB64, 'base64url');

    let verified = false;
    for (const jwk of candidateKeys) {
      try {
        const pubKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
        if (crypto.verify('RSA-SHA256', signingInput, pubKey, signature)) {
          verified = true;
          break;
        }
      } catch {
        // try next key
      }
    }

    if (!verified) {
      return { allowed: false, enforced: true, email: null, reason: 'Invalid Cloudflare Access JWT signature' };
    }

    const email = payload.email ? payload.email.toLowerCase() : null;
    const allowlist = options.allowedEmails || [];
    if (allowlist.length > 0 && (!email || !allowlist.includes(email))) {
      return { allowed: false, enforced: true, email, reason: 'Email not permitted by Cloudflare Access allowlist' };
    }

    return { allowed: true, enforced: true, email };
  } catch (err) {
    return {
      allowed: false,
      enforced: true,
      email: null,
      reason: err instanceof Error ? err.message : 'Cloudflare Access verification failed'
    };
  }
}

export async function verifyCloudflareAccessHeaders(headersList: Headers): Promise<ZeroTrustResult> {
  const enforced = isZeroTrustRequired();
  const headerEmail = headersList.get('cf-access-authenticated-user-email')?.trim().toLowerCase() || null;

  if (!enforced) {
    return {
      allowed: true,
      enforced: false,
      email: headerEmail,
      reason: 'Cloudflare Zero Trust enforcement disabled in local dev'
    };
  }

  const jwt =
    headersList.get('cf-access-jwt-assertion')?.trim() ||
    headersList
      .get('cookie')
      ?.match(/(?:^|;\s*)CF_Authorization=([^;]+)/)?.[1]
      ?.trim() ||
    '';

  const teamDomain = getSetting('security.cfAccessTeamDomain');
  const aud = getSetting('security.cfAccessAud');

  if (!jwt || !teamDomain || !aud) {
    return {
      allowed: false,
      enforced: true,
      email: headerEmail,
      reason: 'Missing Cloudflare Access JWT assertion or team/AUD configuration'
    };
  }

  return verifyCloudflareAccessJwt(jwt, {
    aud,
    teamDomain,
    allowedEmails: getAllowedEmails()
  });
}

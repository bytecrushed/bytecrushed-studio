import crypto from 'node:crypto';

function getSigningSecret(): string {
  return (
    process.env.PLATFORM_MASTER_KEY?.trim() ||
    process.env.BETTER_AUTH_SECRET?.trim() ||
    'dev-staging-hmac-secret'
  );
}

export function hashStagingPasscode(passcode: string): string {
  const clean = String(passcode || '').trim();
  if (clean.length < 4) {
    throw new Error('Staging passcode must be at least 4 characters');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(clean, salt, 32).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyStagingPasscode(passcode: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !storedHash.startsWith('scrypt:')) return false;
  const [, salt, hex] = storedHash.split(':');
  if (!salt || !hex) return false;
  const derived = crypto.scryptSync(String(passcode || '').trim(), salt, 32);
  const expected = Buffer.from(hex, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

export function stagingCookieName(slug: string): string {
  return `bc_staging_${slug.replace(/[^a-z0-9_]/gi, '_')}`;
}

export function createStagingToken(slug: string, passcodeHash: string): string {
  const expiresAt = Math.floor(Date.now() / 1000) + 7 * 86400;
  const payload = `${slug}:${expiresAt}:${passcodeHash.slice(-16)}`;
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('base64url');
  return `${expiresAt}.${sig}`;
}

export function verifyStagingToken(
  token: string | undefined,
  slug: string,
  passcodeHash: string | null | undefined
): boolean {
  if (!token || !passcodeHash) return false;
  const [expStr, sig] = token.split('.');
  const expiresAt = Number(expStr);
  if (!Number.isFinite(expiresAt) || expiresAt < Math.floor(Date.now() / 1000) || !sig) {
    return false;
  }
  const payload = `${slug}:${expiresAt}:${passcodeHash.slice(-16)}`;
  const expected = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('base64url');
  const a = Buffer.from(expected);
  const b = Buffer.from(sig);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

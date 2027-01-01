import crypto from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { getDb, siteSecrets } from '@/db';

const VERSION = 'v1';
const IV_LENGTH = 12;
const KEY_LENGTH = 32;

let warnedDevFallback = false;

function resolveMasterKey(explicitKey?: string): Buffer {
  const raw = String(explicitKey ?? process.env.PLATFORM_MASTER_KEY ?? '').trim();

  if (raw) {
    if (/^[0-9a-fA-F]{64}$/.test(raw)) {
      return Buffer.from(raw, 'hex');
    }
    const base64Buf = Buffer.from(raw, 'base64');
    if (base64Buf.length === KEY_LENGTH) {
      return base64Buf;
    }
    throw new Error(
      'PLATFORM_MASTER_KEY must be a 64-character hex string (32 bytes) or 32-byte base64 key.'
    );
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'PLATFORM_MASTER_KEY is required in production to encrypt/decrypt secrets. Run `npm run env:init` or set it in .env.'
    );
  }

  if (!warnedDevFallback) {
    warnedDevFallback = true;
    console.warn(
      '[bytecrushed Vault] PLATFORM_MASTER_KEY not set — using ephemeral local development key.'
    );
  }

  return crypto
    .createHash('sha256')
    .update(`bytecrushed-local-dev-vault:${process.cwd()}`)
    .digest();
}

/**
 * Encrypts a secret value with AES-256-GCM.
 * Optional AAD binds the ciphertext to a specific (siteId, keyName) context so
 * encrypted blobs cannot be replayed across different sites or keys.
 */
export function encryptSecret(plaintext: string, aad = '', explicitKey?: string): string {
  const key = resolveMasterKey(explicitKey);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  if (aad) {
    cipher.setAAD(Buffer.from(aad, 'utf8'));
  }
  const encrypted = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [
    VERSION,
    iv.toString('base64url'),
    tag.toString('base64url'),
    encrypted.toString('base64url')
  ].join(':');
}

/**
 * Decrypts and authenticates an AES-256-GCM vault payload.
 */
export function decryptSecret(payload: string, aad = '', explicitKey?: string): string {
  const parts = String(payload || '').split(':');
  if (parts.length !== 4 || parts[0] !== VERSION) {
    throw new Error('Invalid encrypted secret format.');
  }
  const [, ivB64, tagB64, dataB64] = parts;
  const key = resolveMasterKey(explicitKey);
  const iv = Buffer.from(ivB64, 'base64url');
  const tag = Buffer.from(tagB64, 'base64url');
  const data = Buffer.from(dataB64, 'base64url');

  if (iv.length !== IV_LENGTH || tag.length !== 16) {
    throw new Error('Corrupted encrypted secret parameters.');
  }

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  if (aad) {
    decipher.setAAD(Buffer.from(aad, 'utf8'));
  }
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
  return decrypted.toString('utf8');
}

function secretAad(siteId: string, keyName: string): string {
  return `site:${siteId}:key:${keyName}`;
}

export async function setSiteSecret(
  siteId: string,
  keyName: string,
  plaintext: string,
  updatedByUserId?: string | null
) {
  const cleanKey = keyName.trim();
  if (!cleanKey) throw new Error('Secret key name is required.');
  const db = getDb();
  const now = new Date();
  const ciphertext = encryptSecret(plaintext, secretAad(siteId, cleanKey));

  const existing = db
    .select({ id: siteSecrets.id })
    .from(siteSecrets)
    .where(and(eq(siteSecrets.siteId, siteId), eq(siteSecrets.keyName, cleanKey)))
    .get();

  if (existing) {
    db.update(siteSecrets)
      .set({ ciphertext, updatedByUserId: updatedByUserId ?? null, updatedAt: now })
      .where(eq(siteSecrets.id, existing.id))
      .run();
    return { id: existing.id, siteId, keyName: cleanKey, updatedAt: now };
  }

  const id = `sec_${crypto.randomUUID()}`;
  db.insert(siteSecrets)
    .values({
      id,
      siteId,
      keyName: cleanKey,
      ciphertext,
      updatedByUserId: updatedByUserId ?? null,
      createdAt: now,
      updatedAt: now
    })
    .run();
  return { id, siteId, keyName: cleanKey, updatedAt: now };
}

export function getSiteSecret(siteId: string, keyName: string): string | null {
  const cleanKey = keyName.trim();
  const db = getDb();
  const row = db
    .select({ ciphertext: siteSecrets.ciphertext })
    .from(siteSecrets)
    .where(and(eq(siteSecrets.siteId, siteId), eq(siteSecrets.keyName, cleanKey)))
    .get();
  if (!row) return null;
  return decryptSecret(row.ciphertext, secretAad(siteId, cleanKey));
}

export function listSiteSecretKeys(siteId: string) {
  const db = getDb();
  return db
    .select({
      id: siteSecrets.id,
      keyName: siteSecrets.keyName,
      updatedAt: siteSecrets.updatedAt
    })
    .from(siteSecrets)
    .where(eq(siteSecrets.siteId, siteId))
    .all();
}

export function deleteSiteSecret(siteId: string, keyName: string) {
  const db = getDb();
  db.delete(siteSecrets)
    .where(and(eq(siteSecrets.siteId, siteId), eq(siteSecrets.keyName, keyName.trim())))
    .run();
}

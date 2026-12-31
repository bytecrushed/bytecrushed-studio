import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/** AES-256-GCM; layout: version(1) | iv(12) | tag(16) | ciphertext. */
export function loadOrCreateKey(dataDir: string): Buffer {
  const dir = path.join(dataDir, 'secrets');
  const file = path.join(dir, 'encryption.key');
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (fs.existsSync(file)) {
    const key = Buffer.from(fs.readFileSync(file, 'utf8').trim(), 'base64');
    if (key.length !== 32) throw new Error('encryption.key is invalid; refusing to continue');
    return key;
  }
  const key = crypto.randomBytes(32);
  fs.writeFileSync(file, key.toString('base64'), { flag: 'wx', mode: 0o600 });
  return key;
}

export function encrypt(key: Buffer, plaintext: string): Buffer {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(plaintext, 'utf8'), c.final()]);
  return Buffer.concat([Buffer.from([1]), iv, c.getAuthTag(), ct]);
}

export function decrypt(key: Buffer, blob: Buffer): string {
  if (blob[0] !== 1) throw new Error('unsupported ciphertext version');
  const d = crypto.createDecipheriv('aes-256-gcm', key, blob.subarray(1, 13));
  d.setAuthTag(blob.subarray(13, 29));
  return Buffer.concat([d.update(blob.subarray(29)), d.final()]).toString('utf8');
}

/**
 * Decrypts legacy Python `cryptography` Fernet tokens whose key is derived as
 * PBKDF2-HMAC-SHA256(password, salt, 100000 iterations, 32 bytes) then urlsafe-base64 (see legacy core/encryption.py).
 * Used by the migration importer only.
 */
export function decryptLegacyFernet(password: string, salt: string, token: string): string {
  return decryptLegacyFernetBytes(password, salt, Buffer.from(token, 'base64url')).toString('utf8');
}

/** Same as above for raw token bytes already base64url-decoded; also used for whole-file legacy encryption. */
export function decryptLegacyFernetBytes(password: string, salt: string, raw: Buffer): Buffer {
  const key = crypto.pbkdf2Sync(password, Buffer.from(salt), 100000, 32, 'sha256');
  if (raw[0] !== 0x80) throw new Error('not a Fernet token');
  const signed = raw.subarray(0, raw.length - 32);
  const mac = crypto.createHmac('sha256', key.subarray(0, 16)).update(signed).digest();
  if (!crypto.timingSafeEqual(mac, raw.subarray(raw.length - 32))) throw new Error('Fernet signature mismatch');
  const d = crypto.createDecipheriv('aes-128-cbc', key.subarray(16), raw.subarray(9, 25));
  return Buffer.concat([d.update(raw.subarray(25, raw.length - 32)), d.final()]);
}

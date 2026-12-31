import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const SUPPORTED_SCHEMA_VERSION = 1;
const MARKER = 'installation.json';
const IGNORED = new Set(['.gitkeep']);

export type InstallationState =
  | { status: 'uninitialized' }
  | { status: 'ready'; installId: string; schemaVersion: number }
  | { status: 'invalid'; reason: string };

/** All application-owned persistent state lives here; never served statically. */
export function resolveDataDir(): string {
  return path.resolve(process.env.MELCOMBE_DATA_DIR || path.join(process.cwd(), 'data'));
}

export function inspectInstallation(dir: string = resolveDataDir()): InstallationState {
  if (!fs.existsSync(dir)) return { status: 'uninitialized' };
  const entries = fs.readdirSync(dir).filter((f) => !IGNORED.has(f));
  if (entries.length === 0) return { status: 'uninitialized' };
  if (!entries.includes(MARKER)) {
    return { status: 'invalid', reason: 'data/ is not empty but has no installation marker; refusing to initialise over it' };
  }
  try {
    const m = JSON.parse(fs.readFileSync(path.join(dir, MARKER), 'utf8'));
    if (typeof m.installId !== 'string' || !Number.isInteger(m.schemaVersion)) {
      return { status: 'invalid', reason: 'installation marker is malformed' };
    }
    if (m.schemaVersion > SUPPORTED_SCHEMA_VERSION) {
      return { status: 'invalid', reason: `data schema ${m.schemaVersion} is newer than supported ${SUPPORTED_SCHEMA_VERSION}` };
    }
    return { status: 'ready', installId: m.installId, schemaVersion: m.schemaVersion };
  } catch {
    return { status: 'invalid', reason: 'installation marker is unreadable' };
  }
}

// Held on globalThis: Next bundles instrumentation and route handlers separately, so a module variable would not be shared.
const state = globalThis as unknown as { __melSetupCode?: string | null };
const getCode = () => state.__melSetupCode ?? null;
const setCode = (c: string | null) => { state.__melSetupCode = c; };

/** One-time code printed to the server console; only exists while uninitialised. */
export function issueSetupCode(dir: string = resolveDataDir()): string | null {
  if (inspectInstallation(dir).status !== 'uninitialized') return null;
  if (!getCode()) setCode(crypto.randomBytes(5).toString('hex').toUpperCase());
  return getCode();
}

export function verifySetupCode(candidate: string, dir: string = resolveDataDir()): boolean {
  const code = getCode();
  if (!code || inspectInstallation(dir).status !== 'uninitialized') return false;
  const a = Buffer.from(code);
  const b = Buffer.from(String(candidate).trim().toUpperCase());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Creates the marker exclusively ('wx') so concurrent/duplicate setup cannot overwrite an install. */
export function initializeInstallation(dir: string = resolveDataDir()): string {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const installId = crypto.randomUUID();
  fs.writeFileSync(
    path.join(dir, MARKER),
    JSON.stringify({ installId, schemaVersion: SUPPORTED_SCHEMA_VERSION, createdAt: new Date().toISOString() }),
    { flag: 'wx', mode: 0o600 }
  );
  setCode(null);
  return installId;
}

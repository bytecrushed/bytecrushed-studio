import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;

/**
 * Consistent copy of a live SQLite database (safe under WAL, unlike copying the file) via VACUUM INTO.
 * Refuses to overwrite an existing destination.
 */
export function snapshotSqlite(dbPath, destPath) {
  if (fs.existsSync(destPath)) throw new Error(`snapshot destination already exists: ${destPath}`);
  fs.mkdirSync(path.dirname(destPath), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    db.prepare('VACUUM INTO ?').run(destPath);
  } finally {
    db.close();
  }
  return destPath;
}

/**
 * Plans an encrypted offsite backup of a custom app's data/ directory with restic (e.g. to Cloudflare R2's S3 API).
 * Returns argv arrays (never a shell string) and the names of the environment variables the runner must provide;
 * credentials are never embedded in the plan. The app.db file is backed up from a snapshot, not read live.
 */
export function planBackup({ slug, dataDir, bucket, endpoint, stagingDir, keepDaily = 7, keepWeekly = 4, keepMonthly = 6 }) {
  const errors = [];
  if (!SLUG_RE.test(String(slug ?? ''))) errors.push('invalid slug');
  if (!dataDir || !path.isAbsolute(dataDir)) errors.push('dataDir must be an absolute path');
  if (!stagingDir || !path.isAbsolute(stagingDir)) errors.push('stagingDir must be an absolute path');
  if (!/^[a-z0-9][a-z0-9.-]{2,62}$/.test(String(bucket ?? ''))) errors.push('invalid bucket name');
  if (!/^https:\/\/[^\s/]+$/.test(String(endpoint ?? ''))) errors.push('endpoint must be an https origin');
  for (const [k, v] of Object.entries({ keepDaily, keepWeekly, keepMonthly })) {
    if (!Number.isInteger(v) || v < 0 || v > 366) errors.push(`${k} must be an integer between 0 and 366`);
  }
  if (errors.length) return { ok: false, errors };

  const repo = `s3:${endpoint}/${bucket}/${slug}`;
  const snapshotDb = path.join(stagingDir, slug, 'app.db');
  return {
    ok: true,
    repo,
    snapshotDb,
    requiredEnv: ['RESTIC_PASSWORD', 'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY'],
    steps: [
      { type: 'snapshot-sqlite', from: path.join(dataDir, 'app.db'), to: snapshotDb },
      // Everything except the live DB files; the snapshot stands in for them.
      { type: 'restic', argv: ['restic', '-r', repo, 'backup', '--tag', slug, '--exclude', path.join(dataDir, 'app.db*'), dataDir, snapshotDb] },
      { type: 'restic', argv: ['restic', '-r', repo, 'forget', '--prune', '--tag', slug, '--keep-daily', String(keepDaily), '--keep-weekly', String(keepWeekly), '--keep-monthly', String(keepMonthly)] },
      { type: 'restic', argv: ['restic', '-r', repo, 'check', '--read-data-subset', '5%'] }
    ],
    // Restores must go to an empty directory, never over a live data/.
    restoreArgv: (targetDir) => ['restic', '-r', repo, 'restore', 'latest', '--tag', slug, '--target', targetDir]
  };
}

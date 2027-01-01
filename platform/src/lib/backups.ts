import path from 'node:path';
import { execFile } from 'node:child_process';
import { planBackup, snapshotSqlite } from '@bytecrushed/hosting';
import { resolvePlatformDbPath } from '@/db';
import { getSetting } from '@/lib/platform-settings';
import { listCustomApps, type CustomAppRow } from '@/lib/custom-apps';

export function backupsConfigured() {
  return Boolean(
    getSetting('r2.accountId') && getSetting('r2.accessKeyId') && getSetting('r2.secretAccessKey') &&
      getSetting('r2.privateBucket') && getSetting('backups.resticPassword')
  );
}

function run(argv: string[], env: NodeJS.ProcessEnv): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile(argv[0], argv.slice(1), { env, timeout: 30 * 60 * 1000 }, (error, _out, stderr) => {
      if (error) reject(new Error(`${argv[0]} ${argv[3] ?? ''} failed: ${stderr.trim().slice(-300) || error.message}`));
      else resolve();
    });
  });
}

/** Offsite backup of one custom app's data/ to Cloudflare R2 via restic. Credentials come from platform settings. */
export async function backupCustomApp(row: CustomAppRow): Promise<{ ok: boolean; message: string }> {
  if (!backupsConfigured()) return { ok: false, message: 'R2 credentials or restic password not configured' };

  const plan = planBackup({
    slug: row.slug,
    dataDir: path.join(row.projectDir, 'data'),
    stagingDir: path.join(path.dirname(resolvePlatformDbPath()), 'backup-staging'),
    bucket: getSetting('r2.privateBucket'),
    endpoint: `https://${getSetting('r2.accountId')}.r2.cloudflarestorage.com`
  });
  if (!plan.ok) return { ok: false, message: plan.errors.join('; ') };

  const env = {
    ...process.env,
    RESTIC_PASSWORD: getSetting('backups.resticPassword'),
    AWS_ACCESS_KEY_ID: getSetting('r2.accessKeyId'),
    AWS_SECRET_ACCESS_KEY: getSetting('r2.secretAccessKey')
  };

  try {
    for (const step of plan.steps as Array<{ type: string; from?: string; to?: string; argv?: string[] }>) {
      if (step.type === 'snapshot-sqlite') {
        const fs = await import('node:fs');
        if (!fs.existsSync(step.from!)) continue;
        fs.rmSync(step.to!, { force: true });
        snapshotSqlite(step.from!, step.to!);
      } else {
        await run(step.argv!, env);
      }
    }
    return { ok: true, message: 'backup complete' };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'backup failed' };
  }
}

export async function backupAllCustomApps() {
  const results: Array<{ slug: string; ok: boolean; message: string }> = [];
  for (const app of listCustomApps()) {
    results.push({ slug: app.slug, ...(await backupCustomApp(app)) });
  }
  return results;
}

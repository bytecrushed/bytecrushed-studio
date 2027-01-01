import { execFile } from 'node:child_process';
import { eq } from 'drizzle-orm';
import { getInstallationToken } from '@bytecrushed/hosting';
import { customApps, getDb } from '@/db';
import { recordAuditLog } from '@/lib/audit';
import { getSetting } from '@/lib/platform-settings';
import { buildCustomApp, startCustomApp, stopCustomApp, type CustomAppRow } from '@/lib/custom-apps';

export function isGithubAppConfigured() {
  return Boolean(getSetting('github.appId') && getSetting('github.privateKey') && getSetting('github.installationId'));
}

function git(cwd: string, args: string[], env: Record<string, string> = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile('git', args, { cwd, timeout: 5 * 60 * 1000, env: { ...process.env, ...env, GIT_TERMINAL_PROMPT: '0' } }, (error, stdout, stderr) => {
      if (error) reject(new Error(`git ${args[0]} failed: ${stderr.trim().slice(-500) || error.message}`));
      else resolve(stdout.trim());
    });
  });
}

const running = new Set<string>();

/**
 * Fast-forwards the app's checkout to the pushed commit, rebuilds and restarts it if it was running.
 * Only fast-forwards (never rewrites local work) and never touches data/. The installation token is passed
 * through git's environment config so it does not appear in process arguments.
 */
export async function deployCustomApp(row: CustomAppRow, sha: string): Promise<{ ok: boolean; message: string }> {
  if (!row.repo) return { ok: false, message: 'app has no linked repo' };
  if (!isGithubAppConfigured()) return { ok: false, message: 'GitHub App is not configured' };
  if (running.has(row.slug)) return { ok: false, message: 'a deploy is already running for this app' };
  running.add(row.slug);

  try {
    const { token } = await getInstallationToken({
      appId: getSetting('github.appId'),
      privateKey: getSetting('github.privateKey'),
      installationId: getSetting('github.installationId')
    });
    const auth = `AUTHORIZATION: basic ${Buffer.from(`x-access-token:${token}`).toString('base64')}`;
    const env = { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'http.extraheader', GIT_CONFIG_VALUE_0: auth };

    await git(row.projectDir, ['fetch', '--no-tags', `https://github.com/${row.repo}.git`, row.branch], env);
    const fetched = await git(row.projectDir, ['rev-parse', 'FETCH_HEAD']);
    if (fetched !== sha) return { ok: false, message: 'branch moved on since this push; skipping stale deploy' };
    await git(row.projectDir, ['merge', '--ff-only', sha]);

    const build = await buildCustomApp(row);
    if (!build.ok) return { ok: false, message: `build failed: ${build.output.slice(-300)}` };

    getDb().update(customApps).set({ deployedSha: sha, updatedAt: new Date() }).where(eq(customApps.id, row.id)).run();
    if (row.desiredRun) {
      await stopCustomApp(row);
      await startCustomApp({ ...row, deployedSha: sha });
    }
    recordAuditLog({ action: 'custom_app.deployed', metadata: { slug: row.slug, sha } });
    return { ok: true, message: `deployed ${sha.slice(0, 7)}` };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'deploy failed';
    recordAuditLog({ action: 'custom_app.deploy_failed', metadata: { slug: row.slug, sha, message } });
    return { ok: false, message };
  } finally {
    running.delete(row.slug);
  }
}

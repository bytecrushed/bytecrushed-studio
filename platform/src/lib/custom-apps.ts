import crypto from 'node:crypto';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { eq } from 'drizzle-orm';
import {
  getHostedSiteStatus,
  prepareCustomApp,
  startHostedSite,
  startOptionsForApp,
  stopHostedSite
} from '@bytecrushed/hosting';
import { customApps, getDb, sites } from '@/db';
import { getSetting } from '@/lib/platform-settings';

export type CustomAppRow = typeof customApps.$inferSelect;

export function customAppsRoot(): string {
  const configured = getSetting('hosting.customAppsRoot');
  if (configured) return path.resolve(configured);
  const cwd = process.cwd();
  const base = path.basename(cwd) === 'platform' ? path.resolve(cwd, '..') : cwd;
  return path.join(base, 'projects');
}

function withRuntime(row: CustomAppRow) {
  return { ...row, runtime: getHostedSiteStatus(row.slug) };
}

export function listCustomApps() {
  return getDb().select().from(customApps).all().map(withRuntime);
}

export function getCustomApp(slug: string) {
  return getDb().select().from(customApps).where(eq(customApps.slug, slug)).get();
}

/** `linkedSiteSlug`: the project this app belongs to, whose slug the app is allowed to share. */
export function registerCustomApp(input: unknown, options: { linkedSiteSlug?: string; siteId?: string } = {}) {
  const db = getDb();
  const existingSlugs = [
    ...db.select({ slug: customApps.slug }).from(customApps).all().map((r) => r.slug),
    ...db.select({ slug: sites.slug }).from(sites).all().map((r) => r.slug)
  ].filter((slug) => slug !== options.linkedSiteSlug);
  const prepared = prepareCustomApp(input, { appsRoot: customAppsRoot(), existingSlugs });
  if (!prepared.ok) return { ok: false as const, errors: prepared.errors as string[] };

  const now = new Date();
  const row = { id: `app_${crypto.randomUUID()}`, ...prepared.row, desiredRun: false, siteId: options.siteId ?? null, createdAt: now, updatedAt: now };
  db.insert(customApps).values(row).run();
  return { ok: true as const, app: withRuntime(row as CustomAppRow), warnings: prepared.warnings as string[] };
}

export async function startCustomApp(row: CustomAppRow) {
  const resolved = startOptionsForApp(row, { appsRoot: customAppsRoot() });
  if (!resolved.ok) return { ok: false as const, errors: resolved.errors as string[] };

  const runtime = await startHostedSite(row.slug, resolved.options);
  const db = getDb();
  db.update(customApps)
    .set({ desiredRun: true, port: runtime.port ?? row.port, updatedAt: new Date() })
    .where(eq(customApps.id, row.id))
    .run();
  return { ok: true as const, runtime };
}

export async function stopCustomApp(row: CustomAppRow) {
  const stopped = await stopHostedSite(row.slug);
  getDb().update(customApps).set({ desiredRun: false, updatedAt: new Date() }).where(eq(customApps.id, row.id)).run();
  return { stopped, runtime: getHostedSiteStatus(row.slug) };
}

/** Runs the app's build command without a shell (the spec validator rejects shell operators). */
export function buildCustomApp(row: CustomAppRow): Promise<{ ok: boolean; output: string }> {
  const resolved = startOptionsForApp(row, { appsRoot: customAppsRoot() });
  if (!resolved.ok) return Promise.resolve({ ok: false, output: resolved.errors.join('; ') });
  const argv: string[] | null = resolved.options.runtime.buildArgv;
  if (!argv) return Promise.resolve({ ok: true, output: 'No build command configured.' });

  return new Promise((resolve) => {
    execFile(
      argv[0],
      argv.slice(1),
      { cwd: row.projectDir, timeout: 10 * 60 * 1000, maxBuffer: 4 * 1024 * 1024, env: { ...process.env, NODE_ENV: 'production' } },
      (error, stdout, stderr) => {
        resolve({ ok: !error, output: `${stdout}${stderr}`.slice(-4000) || (error ? String(error.message) : '') });
      }
    );
  });
}

/** Removes the registration only. Project files and data are never touched. */
export async function removeCustomApp(row: CustomAppRow) {
  await stopHostedSite(row.slug).catch(() => {});
  getDb().delete(customApps).where(eq(customApps.id, row.id)).run();
}

/** Restarts every app that was running when the platform last stopped. */
export async function resumeDesiredApps() {
  const rows = getDb().select().from(customApps).where(eq(customApps.desiredRun, true)).all();
  for (const row of rows) {
    await startCustomApp(row).catch(() => {});
  }
}

export function updateCustomAppLink(
  row: CustomAppRow,
  patch: { repo?: string | null; branch?: unknown; autoDeploy?: unknown }
): { ok: true; app: CustomAppRow } | { ok: false; error: string } {
  const repo = patch.repo === undefined ? row.repo : patch.repo;
  const branch = patch.branch === undefined ? row.branch : String(patch.branch).trim();
  const autoDeploy = patch.autoDeploy === undefined ? row.autoDeploy : Boolean(patch.autoDeploy);

  if (!/^[A-Za-z0-9._/-]{1,100}$/.test(branch) || branch.includes('..') || branch.startsWith('-')) {
    return { ok: false, error: 'invalid branch name' };
  }
  if (autoDeploy && !repo) return { ok: false, error: 'autoDeploy requires a repo' };

  const db = getDb();
  db.update(customApps).set({ repo, branch, autoDeploy, updatedAt: new Date() }).where(eq(customApps.id, row.id)).run();
  return { ok: true, app: db.select().from(customApps).where(eq(customApps.id, row.id)).get()! };
}

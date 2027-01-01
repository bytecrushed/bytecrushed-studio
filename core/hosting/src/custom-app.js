import fs from 'node:fs';
import path from 'node:path';
import { isValidRepo } from './github-app.js';
import { validateRuntimeSpec, planCustomAppRegistration } from './runtime-spec.js';

/** True when `child` is `root` itself or inside it, after resolving symlinks where the path exists. */
export function isInside(root, child) {
  const real = (p) => {
    const abs = path.resolve(p);
    try {
      return fs.realpathSync(abs);
    } catch {
      return abs;
    }
  };
  const rel = path.relative(real(root), real(child));
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

/**
 * Validates a registration request for a custom app. Pure apart from read-only fs checks.
 * Returns the row to persist, or the list of errors.
 */
export function prepareCustomApp(input, { appsRoot, existingSlugs = [], availableNodeMajors } = {}) {
  const errors = [];
  if (!appsRoot) return { ok: false, errors: ['apps root is not configured'] };

  const projectDir = path.resolve(appsRoot, String(input?.projectDir ?? ''));
  if (!input?.projectDir || !isInside(appsRoot, projectDir) || projectDir === path.resolve(appsRoot)) {
    errors.push(`projectDir must be a folder inside ${path.resolve(appsRoot)}`);
  }

  const specResult = validateRuntimeSpec(
    stripUndefined({
      slug: input?.slug,
      startCommand: input?.startCommand,
      buildCommand: input?.buildCommand || null,
      healthPath: input?.healthPath,
      nodeVersion: input?.nodeVersion,
      port: input?.port,
      restartBurst: input?.restartBurst,
      restartWindowSec: input?.restartWindowSec
    }),
    availableNodeMajors ? { availableNodeMajors } : undefined
  );
  if (!specResult.ok) errors.push(...specResult.errors);

  const repo = input?.repo ? String(input.repo).trim() : null;
  const branch = input?.branch ? String(input.branch).trim() : 'main';
  if (repo && !isValidRepo(repo)) errors.push('repo must look like owner/name');
  if (!/^[A-Za-z0-9._/-]{1,100}$/.test(branch) || branch.includes('..') || branch.startsWith('-')) errors.push('invalid branch name');
  if (input?.autoDeploy && !repo) errors.push('autoDeploy requires a repo');

  if (errors.length) return { ok: false, errors };

  const plan = planCustomAppRegistration({ slug: input.slug, projectDir, existingSlugs });
  if (!plan.ok) return { ok: false, errors: plan.errors };

  const s = specResult.spec;
  return {
    ok: true,
    warnings: plan.warnings,
    row: {
      slug: s.slug,
      name: String(input?.name || s.slug).trim().slice(0, 120) || s.slug,
      projectDir: plan.projectDir,
      startCommand: String(input.startCommand).trim(),
      buildCommand: input?.buildCommand ? String(input.buildCommand).trim() : null,
      healthPath: s.healthPath,
      nodeVersion: String(s.nodeMajor),
      port: s.port,
      restartBurst: s.restartBurst,
      restartWindowSec: s.restartWindowSec,
      repo,
      branch,
      autoDeploy: Boolean(input?.autoDeploy)
    }
  };
}

function stripUndefined(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== ''));
}

/** Turns a persisted custom app row into `startHostedSite` options. Re-validates so a hand-edited row cannot run unsafe commands. */
export function startOptionsForApp(row, { appsRoot } = {}) {
  if (appsRoot && !isInside(appsRoot, row.projectDir)) {
    return { ok: false, errors: ['project directory is outside the apps root'] };
  }
  const result = validateRuntimeSpec(
    stripUndefined({
      slug: row.slug,
      startCommand: row.startCommand,
      buildCommand: row.buildCommand,
      healthPath: row.healthPath,
      nodeVersion: row.nodeVersion,
      port: row.port,
      restartBurst: row.restartBurst,
      restartWindowSec: row.restartWindowSec
    })
  );
  if (!result.ok) return result;
  return {
    ok: true,
    slug: row.slug,
    options: {
      projectDir: row.projectDir,
      status: 'active',
      port: result.spec.port,
      runtime: result.spec,
      alwaysOn: true
    }
  };
}

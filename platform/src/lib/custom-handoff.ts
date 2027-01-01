import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { customAppsRoot } from '@/lib/custom-apps';
import { resolveHandoffArchivePath } from '@/lib/billing';

// Never shipped in a handoff: installed deps, build output, secrets and VCS credentials.
export const HANDOFF_EXCLUDES = ['node_modules', '.next', '.git', '.env', '.env.*', '*.pem', '*.key'];

/** Env var names (no values) from the app's env files so the customer knows what to configure. */
export function envTemplate(projectDir: string): string {
  const names = new Set<string>();
  for (const file of ['.env', '.env.local', '.env.production', '.env.example']) {
    const full = path.join(projectDir, file);
    if (!fs.existsSync(full)) continue;
    for (const line of fs.readFileSync(full, 'utf8').split(/\r?\n/)) {
      const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(line);
      if (m) names.add(m[1]);
    }
  }
  return [...names].sort().map((n) => `${n}=`).join('\n') + (names.size ? '\n' : '');
}

/** Builds the custom-app handoff: source, data folder and an env template without values. */
export async function exportCustomHandoff(slug: string, projectDir: string) {
  const root = customAppsRoot();
  const resolved = path.resolve(projectDir);
  if (!resolved.startsWith(path.resolve(root) + path.sep) || !fs.existsSync(resolved)) {
    throw new Error('Project folder is missing or outside the apps root.');
  }
  const out = resolveHandoffArchivePath(slug);
  fs.mkdirSync(path.dirname(out), { recursive: true });

  const template = envTemplate(resolved);
  const templatePath = path.join(resolved, 'ENV_TEMPLATE.txt');
  fs.writeFileSync(templatePath, template, 'utf8');
  try {
    const args = ['-czf', out, ...HANDOFF_EXCLUDES.flatMap((e) => ['--exclude', e]), '-C', path.dirname(resolved), path.basename(resolved)];
    await new Promise<void>((resolve, reject) => execFile('tar', args, { timeout: 10 * 60 * 1000 }, (err) => (err ? reject(err) : resolve())));
  } finally {
    fs.rmSync(templatePath, { force: true });
  }
  return { outputPath: out, sizeBytes: fs.statSync(out).size, envVarCount: template ? template.trim().split('\n').length : 0 };
}

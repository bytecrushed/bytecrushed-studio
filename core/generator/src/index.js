import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSiteSeedFromRecipe } from '@bytecrushed/recipes';
import { cloneAndSanitizeSiteDb, openSiteDb, seedSiteFromSeedData } from '@bytecrushed/site-db';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function findStudioRoot() {
  if (process.env.BYTECRUSHED_STUDIO_ROOT) {
    return path.resolve(process.env.BYTECRUSHED_STUDIO_ROOT);
  }
  const candidates = [
    path.resolve(__dirname, '..', '..', '..'),
    process.cwd(),
    path.resolve(process.cwd(), '..')
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'packages', 'site-template', 'package.json'))) {
      return dir;
    }
  }
  return path.resolve(__dirname, '..', '..', '..');
}

export const STUDIO_ROOT = findStudioRoot();

export function resolveProjectsRoot() {
  return process.env.BYTECRUSHED_PROJECTS_DIR
    ? path.resolve(process.env.BYTECRUSHED_PROJECTS_DIR)
    : path.join(STUDIO_ROOT, 'projects');
}

export function resolveSiteDir(slug) {
  const safeSlug = String(slug || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '');
  if (!safeSlug) throw new Error('Invalid site slug');
  return path.join(resolveProjectsRoot(), safeSlug);
}

function copyDirRecursive(srcDir, destDir, { skipNames = [] } = {}) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (skipNames.includes(entry.name)) continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath, { skipNames });
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

export function generateClientSite({
  slug,
  name,
  industry = 'trade',
  presetId = null,
  email = null,
  phone = null,
  address = null,
  tagline = null,
  brandColor = null,
  selectedModules = [],
  projectDir = null,
  skipSeed = false
} = {}) {
  const safeSlug = String(slug || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!safeSlug) throw new Error('Site slug is required');

  const targetDir = projectDir ? path.resolve(projectDir) : resolveSiteDir(safeSlug);
  const templateDir = path.join(STUDIO_ROOT, 'packages', 'site-template');
  const designSystemSrc = path.join(STUDIO_ROOT, 'packages', 'design-system', 'src');
  const blocksSrc = path.join(STUDIO_ROOT, 'packages', 'blocks', 'src');
  const siteDbSrc = path.join(STUDIO_ROOT, 'packages', 'site-db', 'src');

  // Copy standalone plain-JS Next.js template (never overwriting live DB or build artifacts)
  copyDirRecursive(templateDir, targetDir, { skipNames: ['node_modules', '.next', 'data'] });

  // Bundle pure source copies of design-system, blocks, and site-db so exports have zero workspace dependencies
  copyDirRecursive(designSystemSrc, path.join(targetDir, 'src', 'lib', 'design-system'));
  copyDirRecursive(blocksSrc, path.join(targetDir, 'src', 'components', 'blocks'));
  copyDirRecursive(siteDbSrc, path.join(targetDir, 'src', 'db'));

  // Tailor package.json name to client slug
  const pkgPath = path.join(targetDir, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  pkg.name = safeSlug;
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');

  // Tailor README with client business name
  const displayName = (name && name.trim()) || safeSlug;
  const readmePath = path.join(targetDir, 'README.md');
  const readme = fs.readFileSync(readmePath, 'utf8').replace('# Standalone Website', `# ${displayName}`);
  fs.writeFileSync(readmePath, readme, 'utf8');

  // Seed unified SQLite site.db if absent
  const dbPath = path.join(targetDir, 'data', 'site.db');
  let seeded = false;
  if (!skipSeed) {
    const seedData = buildSiteSeedFromRecipe({
      slug: safeSlug,
      name: displayName,
      industry,
      presetId,
      email,
      phone,
      address,
      tagline,
      brandColor,
      selectedModules
    });
    const handle = openSiteDb(dbPath);
    try {
      const res = seedSiteFromSeedData(handle, seedData);
      seeded = res.seeded;
    } finally {
      handle.close();
    }
  }

  return { slug: safeSlug, projectDir: targetDir, dbPath, seeded };
}

export function cloneClientSite({
  sourceDir,
  targetDir,
  targetSlug,
  targetName
}) {
  const srcRoot = path.resolve(sourceDir);
  const dstRoot = targetDir ? path.resolve(targetDir) : resolveSiteDir(targetSlug);

  // Scaffold clean standalone Next.js shell without seeding default recipe
  const gen = generateClientSite({
    slug: targetSlug,
    name: targetName,
    projectDir: dstRoot,
    skipSeed: true
  });

  // Clone and strictly sanitize SQLite database (wiping customer PII, orders, bookings, enquiries, webhooks)
  const sourceDbPath = path.join(srcRoot, 'data', 'site.db');
  const targetDbPath = path.join(dstRoot, 'data', 'site.db');
  const sanitizeRes = cloneAndSanitizeSiteDb(sourceDbPath, targetDbPath, {
    slug: gen.slug,
    name: targetName || gen.slug
  });

  // Copy local media uploads if present
  const srcUploads = path.join(srcRoot, 'public', 'uploads');
  if (fs.existsSync(srcUploads)) {
    copyDirRecursive(srcUploads, path.join(dstRoot, 'public', 'uploads'));
  }

  return {
    slug: gen.slug,
    projectDir: dstRoot,
    dbPath: targetDbPath,
    sanitizedTables: sanitizeRes.sanitizedTables
  };
}

export function ensureHostedNodeModules(projectDir, rootNodeModulesDir = null) {
  const nodeModulesPath = path.join(projectDir, 'node_modules');
  if (fs.existsSync(nodeModulesPath)) return nodeModulesPath;
  const sourceNodeModules = rootNodeModulesDir
    ? path.resolve(rootNodeModulesDir)
    : path.join(STUDIO_ROOT, 'node_modules');
  if (fs.existsSync(sourceNodeModules)) {
    fs.symlinkSync(sourceNodeModules, nodeModulesPath, 'dir');
  }
  return nodeModulesPath;
}

export function buildClientSite(projectDir, { rootNodeModulesDir = null } = {}) {
  const absDir = path.resolve(projectDir);
  ensureHostedNodeModules(absDir, rootNodeModulesDir);

  const nextBin = path.join(absDir, 'node_modules', '.bin', 'next');
  const startedAt = Date.now();

  return new Promise((resolve, reject) => {
    const child = spawn(nextBin, ['build'], {
      cwd: absDir,
      env: {
        ...process.env,
        NODE_ENV: 'production',
        NEXT_TELEMETRY_DISABLED: '1'
      },
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', (err) => reject(err));
    child.on('exit', (code) => {
      const durationMs = Date.now() - startedAt;
      if (code === 0) {
        resolve({ ok: true, durationMs, stdout, stderr });
      } else {
        const err = new Error(`next build failed with exit code ${code}\n${stderr || stdout}`);
        err.stdout = stdout;
        err.stderr = stderr;
        reject(err);
      }
    });
  });
}

export { buildZipBuffer, exportBuyoutZip } from './buyout.js';

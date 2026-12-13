import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  MODULE_LIBRARY_DIR,
  ensureDir,
  logInfo,
  logWarn,
  readJson,
  writeJson
} from '../configuration/index.js';

const REQUIRED_MANIFEST_FIELDS = [
  'id',
  'name',
  'version',
  'description',
  'category',
  'required',
  'dependencies',
  'entryPoints',
  'shared',
  'configSchema',
  'editableContent',
  'files'
];

export function sha256(content) {
  return crypto.createHash('sha256').update(content).digest('hex');
}

export function validateManifest(manifest, moduleDir = null) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object') {
    return { valid: false, errors: ['Manifest must be a JSON object'] };
  }

  for (const field of REQUIRED_MANIFEST_FIELDS) {
    if (manifest[field] === undefined) {
      errors.push(`Missing required manifest field: "${field}"`);
    }
  }

  if (manifest.id && !/^[a-z0-9-]+$/.test(manifest.id)) {
    errors.push(`Invalid module id "${manifest.id}": must be lowercase alphanumeric and hyphens`);
  }

  if (!manifest.entryPoints || !manifest.entryPoints.public || !manifest.entryPoints.owner) {
    errors.push('Manifest "entryPoints" must define both "public" and "owner" entry points');
  }

  if (!Array.isArray(manifest.dependencies)) {
    errors.push('Manifest "dependencies" must be an array');
  }

  if (!Array.isArray(manifest.files)) {
    errors.push('Manifest "files" must be an array');
  }

  if (moduleDir && Array.isArray(manifest.files)) {
    for (const relFile of manifest.files) {
      const fullPath = path.join(moduleDir, relFile);
      if (!fs.existsSync(fullPath)) {
        errors.push(`Declared file missing from module directory: "${relFile}"`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

function listFilesRecursive(dir, baseDir = dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(baseDir, full);
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(full, baseDir));
    } else {
      results.push(rel);
    }
  }
  return results;
}

export function discoverModules() {
  ensureDir(MODULE_LIBRARY_DIR);
  const dirs = fs.readdirSync(MODULE_LIBRARY_DIR, { withFileTypes: true });
  const modules = [];
  const invalid = [];

  for (const dir of dirs) {
    if (!dir.isDirectory()) continue;
    const moduleDir = path.join(MODULE_LIBRARY_DIR, dir.name);
    const manifestPath = path.join(moduleDir, 'manifest.json');
    if (!fs.existsSync(manifestPath)) continue;

    const manifest = readJson(manifestPath);
    const validation = validateManifest(manifest, moduleDir);
    if (validation.valid) {
      const defaultConfig = readJson(path.join(moduleDir, 'config', 'defaults.json'), {});
      modules.push({
        ...manifest,
        moduleType: manifest.moduleType === 'functional' ? 'functional' : 'basic',
        defaultConfig,
        allFiles: listFilesRecursive(moduleDir)
      });
    } else {
      logWarn(`Invalid module manifest at ${manifestPath}`, validation.errors);
      invalid.push({ dir: dir.name, errors: validation.errors });
    }
  }

  modules.sort((a, b) => {
    if (a.required !== b.required) return a.required ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return { modules, invalid };
}

export function getModuleById(moduleId) {
  const { modules } = discoverModules();
  return modules.find((m) => m.id === moduleId) || null;
}

export function getHomeSectionRequiredModules(homeSections = null, homeMod = null) {
  const home = homeMod || getModuleById('home');
  const catalog = Array.isArray(home?.sectionCatalog) ? home.sectionCatalog : [];
  if (catalog.length === 0) {
    return { moduleIds: [], reasonsByModule: {} };
  }

  const bySecId = new Map(catalog.map((s) => [s.id, s]));
  const effectiveSections =
    Array.isArray(homeSections) && homeSections.length > 0
      ? homeSections
      : catalog.map((s) => ({ id: s.id, enabled: Boolean(s.defaultEnabled) }));

  const reasonsByModule = {};
  for (const sec of effectiveSections) {
    if (!sec || !sec.enabled) continue;
    const meta = bySecId.get(sec.id);
    if (!meta || !Array.isArray(meta.requiresModules)) continue;
    for (const reqModId of meta.requiresModules) {
      if (!reqModId) continue;
      if (!reasonsByModule[reqModId]) reasonsByModule[reqModId] = [];
      const label = meta.name || meta.id;
      if (!reasonsByModule[reqModId].includes(label)) {
        reasonsByModule[reqModId].push(label);
      }
    }
  }

  return {
    moduleIds: Object.keys(reasonsByModule),
    reasonsByModule
  };
}

export function getModuleDependents(installedModulesMap = {}, targetModuleId) {
  const { modules } = discoverModules();
  const byId = new Map(modules.map((m) => [m.id, m]));
  const dependentModules = [];
  const dependentHomeSections = [];

  for (const otherId of Object.keys(installedModulesMap || {})) {
    if (otherId === targetModuleId) continue;
    const modDef = byId.get(otherId);
    if (modDef?.dependencies?.includes(targetModuleId)) {
      dependentModules.push({ id: otherId, name: modDef.name || otherId });
    }
  }

  if (installedModulesMap?.home) {
    const homeMod = byId.get('home');
    const homeSections = installedModulesMap.home?.config?.sections || null;
    const { reasonsByModule } = getHomeSectionRequiredModules(homeSections, homeMod);
    if (Array.isArray(reasonsByModule[targetModuleId])) {
      dependentHomeSections.push(...reasonsByModule[targetModuleId]);
    }
  }

  return {
    modules: dependentModules,
    homeSections: dependentHomeSections
  };
}

export function resolveModules(requestedIds = [], options = {}) {
  const { moduleConfig = {} } = options || {};
  const { modules } = discoverModules();
  const byId = new Map(modules.map((m) => [m.id, m]));
  const resolved = new Set();
  const errors = [];

  // Always enforce required modules
  for (const mod of modules) {
    if (mod.required) {
      resolved.add(mod.id);
    }
  }

  function addWithDeps(id, stack = []) {
    if (stack.includes(id)) {
      errors.push(`Circular dependency detected: ${[...stack, id].join(' -> ')}`);
      return;
    }
    const mod = byId.get(id);
    if (!mod) {
      errors.push(`Unknown module "${id}"`);
      return;
    }
    for (const dep of mod.dependencies || []) {
      addWithDeps(dep, [...stack, id]);
    }
    resolved.add(id);
  }

  for (const id of requestedIds) {
    addWithDeps(id);
  }

  // Enforce module requirements declared by enabled Home Page sections
  if (resolved.has('home')) {
    const homeMod = byId.get('home');
    const homeSections = moduleConfig?.home?.sections || null;
    const { moduleIds: requiredByHome } = getHomeSectionRequiredModules(homeSections, homeMod);
    for (const reqModId of requiredByHome) {
      addWithDeps(reqModId, ['home']);
    }
  }

  // Check incompatibilities
  for (const id of resolved) {
    const mod = byId.get(id);
    for (const conflict of mod?.incompatibleWith || []) {
      if (resolved.has(conflict)) {
        errors.push(`Module "${id}" is incompatible with "${conflict}"`);
      }
    }
  }

  return {
    moduleIds: Array.from(resolved),
    modules: Array.from(resolved).map((id) => byId.get(id)).filter(Boolean),
    errors
  };
}

export function readStudioManifest(projectDir) {
  return readJson(path.join(projectDir, '.studio-manifest.json'), {
    generatedAt: null,
    files: {}
  });
}

export function writeStudioManifest(projectDir, manifest) {
  writeJson(path.join(projectDir, '.studio-manifest.json'), manifest);
}

/**
 * Safely write a generated/copied file into a project directory,
 * never silently overwriting developer-modified files.
 */
export function safeWriteProjectFile(projectDir, relPath, contentBuffer, studioManifest, force = false) {
  const targetPath = path.join(projectDir, relPath);
  const newHash = sha256(contentBuffer);
  const trackedHash = studioManifest.files[relPath];

  if (fs.existsSync(targetPath)) {
    const existingBuffer = fs.readFileSync(targetPath);
    const existingHash = sha256(existingBuffer);

    if (existingHash === newHash) {
      studioManifest.files[relPath] = newHash;
      return { status: 'unchanged', path: relPath };
    }

    // If file was tracked and developer modified it (existingHash !== trackedHash), preserve it!
    // Also if file exists and was never tracked by Studio, preserve it unless force=true.
    if (!force && (!trackedHash || existingHash !== trackedHash)) {
      return { status: 'preserved', path: relPath };
    }
  }

  ensureDir(path.dirname(targetPath));
  fs.writeFileSync(targetPath, contentBuffer);
  studioManifest.files[relPath] = newHash;
  return { status: 'written', path: relPath };
}

export function copyModuleIntoProject(moduleId, projectDir, options = {}) {
  const { force = false } = options;
  const mod = getModuleById(moduleId);
  if (!mod) {
    throw new Error(`Module "${moduleId}" not found in module library`);
  }

  const sourceDir = path.join(MODULE_LIBRARY_DIR, moduleId);
  const destDir = path.join(projectDir, 'modules', moduleId);
  ensureDir(destDir);

  const studioManifest = readStudioManifest(projectDir);
  const results = { written: [], unchanged: [], preserved: [] };

  const files = listFilesRecursive(sourceDir);
  for (const rel of files) {
    const srcFile = path.join(sourceDir, rel);
    const projectRelPath = path.join('modules', moduleId, rel);
    const buf = fs.readFileSync(srcFile);
    const res = safeWriteProjectFile(projectDir, projectRelPath, buf, studioManifest, force);
    results[res.status].push(projectRelPath);
  }

  writeStudioManifest(projectDir, studioManifest);
  logInfo(`Installed module "${moduleId}" into ${projectDir}`, {
    written: results.written.length,
    preserved: results.preserved.length
  });

  return { module: mod, results };
}

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  PROJECTS_DIR,
  ensureDir,
  logInfo,
  readJson,
  writeJson
} from '../configuration/index.js';
import {
  copyModuleIntoProject,
  getModuleById,
  readStudioManifest,
  resolveModules,
  sha256
} from '../module-engine/index.js';

export function slugify(input) {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'untitled-project';
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function getProjectDir(slug) {
  const safeSlug = slugify(slug);
  return path.join(PROJECTS_DIR, safeSlug);
}

export function listProjects() {
  ensureDir(PROJECTS_DIR);
  const dirs = fs.readdirSync(PROJECTS_DIR, { withFileTypes: true });
  const projects = [];

  for (const dir of dirs) {
    if (!dir.isDirectory()) continue;
    const projectFile = path.join(PROJECTS_DIR, dir.name, 'project.json');
    if (!fs.existsSync(projectFile)) continue;
    const data = readJson(projectFile);
    if (data) {
      // Never leak passwordHash to general project listings
      const { ownerAuth, ...safeProject } = data;
      projects.push({
        ...safeProject,
        ownerEmail: ownerAuth?.email || 'owner@example.com'
      });
    }
  }

  projects.sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
  return projects;
}

export function getProject(slug) {
  const projectDir = getProjectDir(slug);
  const projectFile = path.join(projectDir, 'project.json');
  const data = readJson(projectFile);
  if (!data) return null;
  const { ownerAuth, ...safeProject } = data;
  return {
    ...safeProject,
    ownerEmail: ownerAuth?.email || 'owner@example.com',
    projectDir
  };
}

export function createProject({
  name,
  slug,
  description = '',
  modules = ['base'],
  themeId = 'bytecrushed-default',
  ownerEmail = 'owner@bytecrushed.local',
  ownerPassword = 'changeme123'
}) {
  if (!name || !name.trim()) {
    throw new Error('Project name is required');
  }

  const projectSlug = slug ? slugify(slug) : slugify(name);
  const projectDir = getProjectDir(projectSlug);

  if (fs.existsSync(path.join(projectDir, 'project.json'))) {
    throw new Error(`Project with slug "${projectSlug}" already exists`);
  }

  const resolved = resolveModules(modules);
  if (resolved.errors.length > 0) {
    throw new Error(`Module resolution failed: ${resolved.errors.join('; ')}`);
  }

  ensureDir(projectDir);
  ensureDir(path.join(projectDir, 'data'));
  ensureDir(path.join(projectDir, 'modules'));

  const now = new Date().toISOString();
  const installedModules = {};

  for (const mod of resolved.modules) {
    copyModuleIntoProject(mod.id, projectDir);
    installedModules[mod.id] = {
      id: mod.id,
      name: mod.name,
      version: mod.version,
      required: Boolean(mod.required),
      enabled: true,
      installedAt: now,
      config: structuredClone(mod.defaultConfig || {})
    };
  }

  const projectConfig = {
    id: projectSlug,
    name: name.trim(),
    slug: projectSlug,
    description: description.trim(),
    themeId,
    themeMode: 'light',
    siteSettings: {
      siteTitle: name.trim(),
      tagline: description.trim() || 'Built with ByteCrushed Studio',
      language: 'en'
    },
    ownerAuth: {
      email: ownerEmail,
      passwordHash: hashPassword(ownerPassword),
      role: 'owner'
    },
    modules: installedModules,
    createdAt: now,
    updatedAt: now,
    lastGeneratedAt: null
  };

  writeJson(path.join(projectDir, 'project.json'), projectConfig);
  logInfo(`Created project "${projectSlug}"`);
  return getProject(projectSlug);
}

export function updateProject(slug, updates = {}) {
  const projectDir = getProjectDir(slug);
  const projectFile = path.join(projectDir, 'project.json');
  const existing = readJson(projectFile);
  if (!existing) {
    throw new Error(`Project "${slug}" not found`);
  }

  const next = {
    ...existing,
    name: updates.name !== undefined ? updates.name : existing.name,
    description: updates.description !== undefined ? updates.description : existing.description,
    themeId: updates.themeId !== undefined ? updates.themeId : existing.themeId,
    themeMode: updates.themeMode !== undefined ? updates.themeMode : existing.themeMode,
    siteSettings: updates.siteSettings
      ? { ...existing.siteSettings, ...updates.siteSettings }
      : existing.siteSettings,
    updatedAt: new Date().toISOString()
  };

  if (updates.ownerEmail) {
    next.ownerAuth = { ...next.ownerAuth, email: updates.ownerEmail };
  }
  if (updates.ownerPassword) {
    next.ownerAuth = { ...next.ownerAuth, passwordHash: hashPassword(updates.ownerPassword) };
  }
  if (updates.emailSettings) {
    next.emailSettings = {
      ...(existing.emailSettings || {}),
      fromEmail: updates.emailSettings.fromEmail ?? existing.emailSettings?.fromEmail ?? '',
      resendApiKey: updates.emailSettings.resendApiKey
        ? updates.emailSettings.resendApiKey
        : existing.emailSettings?.resendApiKey || ''
    };
  }

  writeJson(projectFile, next);
  return getProject(slug);
}

export function installModuleInProject(slug, moduleId) {
  const projectDir = getProjectDir(slug);
  const projectFile = path.join(projectDir, 'project.json');
  const existing = readJson(projectFile);
  if (!existing) throw new Error(`Project "${slug}" not found`);

  const mod = getModuleById(moduleId);
  if (!mod) throw new Error(`Module "${moduleId}" not found`);

  const currentIds = Object.keys(existing.modules || {});
  const resolved = resolveModules([...currentIds, moduleId]);
  if (resolved.errors.length > 0) {
    throw new Error(resolved.errors.join('; '));
  }

  const now = new Date().toISOString();
  const installReports = [];

  for (const m of resolved.modules) {
    if (!existing.modules[m.id]) {
      const report = copyModuleIntoProject(m.id, projectDir);
      existing.modules[m.id] = {
        id: m.id,
        name: m.name,
        version: m.version,
        required: Boolean(m.required),
        enabled: true,
        installedAt: now,
        config: structuredClone(m.defaultConfig || {})
      };
      installReports.push({ moduleId: m.id, ...report.results });
    }
  }

  existing.updatedAt = now;
  writeJson(projectFile, existing);
  return { project: getProject(slug), installReports };
}

export function removeModuleFromProject(slug, moduleId) {
  const projectDir = getProjectDir(slug);
  const projectFile = path.join(projectDir, 'project.json');
  const existing = readJson(projectFile);
  if (!existing) throw new Error(`Project "${slug}" not found`);

  const installed = existing.modules?.[moduleId];
  if (!installed) throw new Error(`Module "${moduleId}" is not installed in "${slug}"`);
  if (installed.required) {
    throw new Error(`Cannot remove required module "${moduleId}"`);
  }

  // Check if any other installed module depends on this module
  for (const [otherId] of Object.entries(existing.modules)) {
    if (otherId === moduleId) continue;
    const modDef = getModuleById(otherId);
    if (modDef?.dependencies?.includes(moduleId)) {
      throw new Error(`Cannot remove "${moduleId}" because "${otherId}" depends on it`);
    }
  }

  delete existing.modules[moduleId];
  existing.updatedAt = new Date().toISOString();
  writeJson(projectFile, existing);

  return { project: getProject(slug), removedModuleId: moduleId };
}

export function updateProjectModuleConfig(slug, moduleId, configUpdates) {
  const projectDir = getProjectDir(slug);
  const projectFile = path.join(projectDir, 'project.json');
  const existing = readJson(projectFile);
  if (!existing) throw new Error(`Project "${slug}" not found`);
  if (!existing.modules?.[moduleId]) {
    throw new Error(`Module "${moduleId}" is not installed in "${slug}"`);
  }

  existing.modules[moduleId].config = {
    ...existing.modules[moduleId].config,
    ...configUpdates
  };
  existing.updatedAt = new Date().toISOString();
  writeJson(projectFile, existing);
  return getProject(slug);
}

export function deleteProject(slug) {
  const projectDir = getProjectDir(slug);
  if (!fs.existsSync(projectDir)) {
    throw new Error(`Project "${slug}" not found`);
  }
  fs.rmSync(projectDir, { recursive: true, force: true });
  logInfo(`Deleted project "${slug}"`);
  return { deleted: slug };
}

// --- Developer Access: File Inspection & Direct Editing ---

function resolveSafeProjectPath(projectDir, relPath) {
  const normalized = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
  const full = path.resolve(projectDir, normalized);
  if (!full.startsWith(path.resolve(projectDir) + path.sep) && full !== path.resolve(projectDir)) {
    throw new Error('Invalid file path: path traversal is not allowed');
  }
  return { full, rel: path.relative(projectDir, full) };
}

export function listProjectFiles(slug) {
  const projectDir = getProjectDir(slug);
  if (!fs.existsSync(projectDir)) throw new Error(`Project "${slug}" not found`);
  const studioManifest = readStudioManifest(projectDir);
  const results = [];

  function walk(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      const full = path.join(dir, entry.name);
      const rel = path.relative(projectDir, full);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        const trackedHash = studioManifest.files?.[rel];
        let status = 'custom';
        if (trackedHash) {
          const currentHash = sha256(fs.readFileSync(full));
          status = currentHash === trackedHash ? 'generated' : 'modified';
        }
        results.push({
          path: rel,
          size: fs.statSync(full).size,
          status
        });
      }
    }
  }

  walk(projectDir);
  results.sort((a, b) => a.path.localeCompare(b.path));
  return results;
}

export function readProjectFile(slug, relPath) {
  const projectDir = getProjectDir(slug);
  const { full, rel } = resolveSafeProjectPath(projectDir, relPath);
  if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    throw new Error(`File "${rel}" not found`);
  }
  const content = fs.readFileSync(full, 'utf-8');
  const studioManifest = readStudioManifest(projectDir);
  const trackedHash = studioManifest.files?.[rel];
  const currentHash = sha256(Buffer.from(content, 'utf-8'));
  const status = !trackedHash ? 'custom' : currentHash === trackedHash ? 'generated' : 'modified';

  return { path: rel, content, status };
}

export function writeProjectFile(slug, relPath, content) {
  const projectDir = getProjectDir(slug);
  const { full, rel } = resolveSafeProjectPath(projectDir, relPath);
  ensureDir(path.dirname(full));
  fs.writeFileSync(full, content, 'utf-8');
  return { path: rel, saved: true };
}

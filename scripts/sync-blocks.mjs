#!/usr/bin/env node
/**
 * Sync blocks/catalog/** (HyperUI-derived layout metadata) into module manifests.
 *
 * The catalog is the source of truth for a module's `layouts[]` and
 * `configSchema.layout.options`. Run this after adding/removing a catalog entry.
 *
 * Usage:
 *   node scripts/sync-blocks.mjs          # write manifests
 *   node scripts/sync-blocks.mjs --check  # validate only, no writes
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG_DIR = path.join(ROOT, 'blocks', 'catalog');
const MODULE_DIR = path.join(ROOT, 'module-library');
const VENDOR_DIR = path.join(ROOT, 'blocks', 'vendor', 'hyperui');
const CHECK = process.argv.includes('--check');

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeJson(file, value) {
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
}

const catalogFiles = walk(CATALOG_DIR).filter((file) => file.endsWith('.json'));
const byModule = new Map();
const errors = [];

for (const file of catalogFiles) {
  const rel = path.relative(ROOT, file);
  let entry;
  try {
    entry = readJson(file);
  } catch (error) {
    errors.push(`${rel}: invalid JSON (${error.message})`);
    continue;
  }

  if (!entry.id || !entry.moduleId) {
    errors.push(`${rel}: missing id or moduleId`);
    continue;
  }

  const source = entry.source || {};
  if (source.library === 'hyperui') {
    if (!source.path) {
      errors.push(`${rel}: hyperui source requires source.path`);
    } else if (!fs.existsSync(path.join(VENDOR_DIR, source.path))) {
      errors.push(`${rel}: vendor file not found: ${source.path}`);
    }
    if (source.license !== 'MIT') {
      errors.push(`${rel}: expected MIT license for hyperui source`);
    }
  }

  if (!byModule.has(entry.moduleId)) byModule.set(entry.moduleId, []);
  byModule.get(entry.moduleId).push({ rel, entry });
}

for (const [moduleId, list] of byModule) {
  list.sort((a, b) => (a.entry.order ?? 0) - (b.entry.order ?? 0));

  const manifestPath = path.join(MODULE_DIR, moduleId, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    errors.push(`module ${moduleId}: manifest not found at ${path.relative(ROOT, manifestPath)}`);
    continue;
  }

  const manifest = readJson(manifestPath);
  const layouts = list.map(({ entry }) => ({
    id: entry.id,
    name: entry.name || entry.id,
    description: entry.description || '',
    ...(entry.default ? { default: true } : {})
  }));
  if (!layouts.some((layout) => layout.default)) layouts[0].default = true;

  const ids = layouts.map((layout) => layout.id);
  if (new Set(ids).size !== ids.length) {
    errors.push(`module ${moduleId}: duplicate layout ids (${ids.join(', ')})`);
  }

  manifest.layouts = layouts;
  manifest.configSchema = manifest.configSchema || {};
  manifest.configSchema.layout = {
    type: 'select',
    options: ids,
    default: layouts.find((layout) => layout.default).id,
    label: manifest.configSchema.layout?.label || 'Layout'
  };

  if (CHECK) {
    console.log(`[check] ${moduleId}: ${ids.join(', ')}`);
  } else {
    writeJson(manifestPath, manifest);
    console.log(`[write] ${moduleId} -> ${path.relative(ROOT, manifestPath)}`);
    console.log(`        ${ids.join(', ')}`);
  }
}

if (errors.length) {
  console.error('\nBlock sync failed:');
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log(
  `\n${CHECK ? 'Checked' : 'Synced'} ${catalogFiles.length} catalog entr${
    catalogFiles.length === 1 ? 'y' : 'ies'
  } across ${byModule.size} module(s).`
);

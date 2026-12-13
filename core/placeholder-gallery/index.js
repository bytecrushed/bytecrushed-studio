import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { CONFIG_DIR, MODULE_LIBRARY_DIR, ensureDir, readJson, writeJson } from '../configuration/index.js';

const LIBRARY_DIR = path.join(CONFIG_DIR, 'placeholder-library');
const IMAGES_DIR = path.join(LIBRARY_DIR, 'images');
const INDEX_FILE = path.join(LIBRARY_DIR, 'index.json');

const DAY = 1000 * 60 * 60 * 24;
const UNUSED_DAYS = 90;
const TRASH_DAYS = 30;

function readIndex() {
  return readJson(INDEX_FILE, { placeholders: [] });
}

function writeIndex(data) {
  ensureDir(LIBRARY_DIR);
  writeJson(INDEX_FILE, data);
  return data;
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function listPlaceholders({ includeTrashed = false } = {}) {
  const data = readIndex();
  return (data.placeholders || []).filter((item) => includeTrashed || !item.trashedAt);
}

export async function ingestPlaceholder({
  seed,
  width = 1600,
  height = 900,
  category = '',
  tags = [],
  alt = '',
  baked = false
}) {
  const cleanSeed = slugify(seed) || 'placeholder-' + Date.now();
  const parsedWidth = Math.max(320, Math.min(3200, Number(width) || 1600));
  const parsedHeight = Math.max(240, Math.min(2400, Number(height) || 900));
  const data = readIndex();
  const existing = (data.placeholders || []).find(
    (item) => item.seed === cleanSeed && item.width === parsedWidth && item.height === parsedHeight
  );
  if (existing) {
    let changed = false;
    if (baked && !existing.baked) {
      existing.baked = true;
      changed = true;
    }
    if (existing.trashedAt) {
      existing.trashedAt = null;
      changed = true;
    }
    if (changed) writeIndex(data);
    return existing;
  }

  const url = `https://picsum.photos/seed/${encodeURIComponent(cleanSeed)}/${parsedWidth}/${parsedHeight}`;
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`Picsum returned ${res.status}`);
  const buffer = Buffer.from(await res.arrayBuffer());
  if (!buffer.length) throw new Error('Picsum returned an empty image');

  ensureDir(IMAGES_DIR);
  const filename = `${cleanSeed}-${parsedWidth}x${parsedHeight}.jpg`;
  fs.writeFileSync(path.join(IMAGES_DIR, filename), buffer);

  const item = {
    id: 'ph-' + crypto.randomBytes(6).toString('hex'),
    seed: cleanSeed,
    width: parsedWidth,
    height: parsedHeight,
    category: String(category || '').trim(),
    tags: Array.isArray(tags) ? tags.map((tag) => String(tag).trim()).filter(Boolean) : [],
    alt: String(alt || `Placeholder image — ${cleanSeed}`).trim(),
    filename,
    source: 'picsum',
    baked: Boolean(baked),
    createdAt: new Date().toISOString(),
    lastUsedAt: null,
    usageCount: 0,
    trashedAt: null
  };
  data.placeholders = [item, ...(data.placeholders || [])];
  writeIndex(data);
  return item;
}

export function getPlaceholder(id) {
  return (readIndex().placeholders || []).find((item) => item.id === id) || null;
}

export function getPlaceholderFilePath(id) {
  const item = getPlaceholder(id);
  if (!item) return null;
  const file = path.join(IMAGES_DIR, item.filename);
  return fs.existsSync(file) ? file : null;
}

export function markPlaceholderUsed(id) {
  const data = readIndex();
  const item = (data.placeholders || []).find((entry) => entry.id === id);
  if (!item) return null;
  item.usageCount = Number(item.usageCount || 0) + 1;
  item.lastUsedAt = new Date().toISOString();
  writeIndex(data);
  return item;
}

export function deletePlaceholder(id, { permanent = false } = {}) {
  const data = readIndex();
  const item = (data.placeholders || []).find((entry) => entry.id === id);
  if (!item) throw new Error('Placeholder not found');
  if (permanent || item.trashedAt) {
    try {
      fs.unlinkSync(path.join(IMAGES_DIR, item.filename));
    } catch {
      // ignore missing file
    }
    data.placeholders = (data.placeholders || []).filter((entry) => entry.id !== id);
    writeIndex(data);
    return { deleted: id, permanent: true };
  }
  item.trashedAt = new Date().toISOString();
  writeIndex(data);
  return { trashed: id };
}

export function restorePlaceholder(id) {
  const data = readIndex();
  const item = (data.placeholders || []).find((entry) => entry.id === id);
  if (!item) throw new Error('Placeholder not found');
  item.trashedAt = null;
  writeIndex(data);
  return item;
}

export function getPlaceholderBySeed(seed, width = null, height = null) {
  const cleanSeed = slugify(seed);
  if (!cleanSeed) return null;
  return (
    (readIndex().placeholders || []).find(
      (item) =>
        item.seed === cleanSeed &&
        (width == null || item.width === Number(width)) &&
        (height == null || item.height === Number(height))
    ) || null
  );
}

/**
 * Every module image slot can declare a placeholderPool. Those images are part
 * of the global gallery and are baked into every layout that uses the slot.
 */
export function getLayoutPlaceholderDefinitions() {
  if (!fs.existsSync(MODULE_LIBRARY_DIR)) return [];
  const definitions = [];
  const moduleDirs = fs
    .readdirSync(MODULE_LIBRARY_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory());

  for (const dir of moduleDirs) {
    const manifestFile = path.join(MODULE_LIBRARY_DIR, dir.name, 'manifest.json');
    const manifest = readJson(manifestFile, null);
    if (!manifest || !manifest.imageSlots) continue;
    for (const [slotName, slot] of Object.entries(manifest.imageSlots)) {
      const pool = Array.isArray(slot?.placeholderPool) ? slot.placeholderPool : [];
      for (const entry of pool) {
        if (!entry?.seed) continue;
        definitions.push({
          seed: entry.seed,
          width: entry.width || 1200,
          height: entry.height || 800,
          alt: entry.alt || `${manifest.name || manifest.id} ${slot.label || slotName} placeholder`,
          category: `layout-${manifest.id}`,
          tags: ['baked', manifest.id, slotName],
          baked: true
        });
      }
    }
  }
  return definitions;
}

export async function ensureLayoutPlaceholders() {
  const definitions = getLayoutPlaceholderDefinitions();
  let added = 0;
  let failed = 0;
  for (const definition of definitions) {
    try {
      const existing = getPlaceholderBySeed(
        definition.seed,
        definition.width,
        definition.height
      );
      if (existing) {
        if (existing.baked !== true || existing.trashedAt) {
          await ingestPlaceholder({ ...definition, baked: true });
        }
        continue;
      }
      await ingestPlaceholder(definition);
      added += 1;
    } catch {
      failed += 1;
    }
  }
  return { total: definitions.length, added, failed };
}

export function cleanupPlaceholders({ unusedDays = UNUSED_DAYS, trashDays = TRASH_DAYS } = {}) {
  const data = readIndex();
  const now = Date.now();
  const removed = [];
  const trashed = [];
  const remaining = [];

  for (const item of data.placeholders || []) {
    // Placeholders baked into layouts are part of the design system and are
    // never auto-trashed or permanently removed.
    if (item.baked) {
      remaining.push(item);
      continue;
    }
    const created = new Date(item.createdAt).getTime();
    if (item.trashedAt) {
      const trashedAt = new Date(item.trashedAt).getTime();
      if (now - trashedAt > trashDays * DAY) {
        try {
          fs.unlinkSync(path.join(IMAGES_DIR, item.filename));
        } catch {
          // ignore
        }
        removed.push(item.id);
        continue;
      }
      remaining.push(item);
      continue;
    }

    const lastUsed = item.lastUsedAt ? new Date(item.lastUsedAt).getTime() : created;
    const isUnused = !item.usageCount && now - lastUsed > unusedDays * DAY;
    if (isUnused) {
      item.trashedAt = new Date().toISOString();
      trashed.push(item.id);
    }
    remaining.push(item);
  }

  data.placeholders = remaining;
  writeIndex(data);
  return { trashed, removed, remaining: remaining.length };
}

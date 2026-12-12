import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ROOT_DIR = path.resolve(__dirname, '../..');
export const CONFIG_DIR = path.join(ROOT_DIR, 'configuration');
export const PROJECTS_DIR = path.join(ROOT_DIR, 'projects');
export const MODULE_LIBRARY_DIR = path.join(ROOT_DIR, 'module-library');
export const FRONTEND_DIR = path.join(ROOT_DIR, 'app', 'frontend');

export function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

export function readJson(filePath, fallback = null) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    logError(`Failed to read JSON at ${filePath}`, err);
    return fallback;
  }
}

export function writeJson(filePath, data) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf-8');
}

export function getStudioConfig() {
  const configPath = path.join(CONFIG_DIR, 'studio.json');
  return readJson(configPath, {
    name: 'ByteCrushed Studio',
    version: '1.0.0',
    port: 4100,
    previewPortRange: { start: 4200, end: 4299 },
    defaults: {
      requiredModules: ['header', 'footer'],
      defaultOptionalModules: ['pages']
    }
  });
}

export function logInfo(message, meta = null) {
  const ts = new Date().toISOString();
  console.log(`[${ts}] [INFO] ${message}`, meta ? JSON.stringify(meta) : '');
}

export function logWarn(message, meta = null) {
  const ts = new Date().toISOString();
  console.warn(`[${ts}] [WARN] ${message}`, meta ? JSON.stringify(meta) : '');
}

export function logError(message, err = null) {
  const ts = new Date().toISOString();
  console.error(`[${ts}] [ERROR] ${message}`, err?.stack || err?.message || err || '');
}

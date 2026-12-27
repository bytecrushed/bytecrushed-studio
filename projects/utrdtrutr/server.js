import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 4300);
const DATA_DIR = path.join(__dirname, 'data');
const MODULES_DIR = path.join(__dirname, 'modules');
const PUBLIC_DIR = path.join(__dirname, 'public');
const MEDIA_DIR = path.join(PUBLIC_DIR, 'uploads', 'media');
const MEDIA_INDEX = path.join(DATA_DIR, 'media.json');
const OWNER_APP_DIR = path.join(PUBLIC_DIR, 'owner-app');
const OWNER_THEME_CSS = "@import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;0,9..144,600;0,9..144,700;1,9..144,500&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');\n\n:root {\n  --background: 0 0% 90%;\n  --foreground: 0 11% 16%;\n  --card: 0 0% 91%;\n  --card-foreground: 0 11% 16%;\n  --popover: 0 0% 91%;\n  --popover-foreground: 0 11% 16%;\n  --primary: 241 76% 48%;\n  --primary-foreground: 241 8% 97%;\n  --secondary: 29 21% 78%;\n  --secondary-foreground: 29 10% 9%;\n  --muted: 0 0% 88%;\n  --muted-foreground: 0 7% 44%;\n  --accent: 20 14% 82%;\n  --accent-foreground: 20 10% 9%;\n  --destructive: 0 62% 47%;\n  --destructive-foreground: 0 8% 97%;\n  --border: 0 1% 81%;\n  --input: 0 1% 81%;\n  --ring: 241 76% 48%;\n  --radius: 1.6rem;\n  --font-sans: Inter, system-ui, sans-serif;\n  --font-mono: monospace;\n  --shadow-sm: 0 1px 2px 0 rgb(0 0 0 / 0.05);\n  --shadow-md: 0 4px 6px -1px rgb(0 0 0 / 0.1);\n  --shadow-lg: 0 10px 15px -3px rgb(0 0 0 / 0.1);\n}\n\n.dark {\n  --background: 0 0% 0%;\n  --foreground: 0 7% 86%;\n  --card: 0 0% 2%;\n  --card-foreground: 0 7% 86%;\n  --popover: 0 0% 2%;\n  --popover-foreground: 0 7% 86%;\n  --primary: 241 76% 48%;\n  --primary-foreground: 241 8% 97%;\n  --secondary: 29 21% 13%;\n  --secondary-foreground: 29 8% 97%;\n  --muted: 0 0% 2%;\n  --muted-foreground: 0 4% 54%;\n  --accent: 20 14% 9%;\n  --accent-foreground: 20 8% 97%;\n  --destructive: 0 62% 58%;\n  --destructive-foreground: 0 8% 97%;\n  --border: 0 1% 10%;\n  --input: 0 1% 10%;\n  --ring: 241 76% 48%;\n}\n\n@media (prefers-color-scheme: dark) {\n  html[data-theme-mode=\"auto\"] {\n  --background: 0 0% 0%;\n  --foreground: 0 7% 86%;\n  --card: 0 0% 2%;\n  --card-foreground: 0 7% 86%;\n  --popover: 0 0% 2%;\n  --popover-foreground: 0 7% 86%;\n  --primary: 241 76% 48%;\n  --primary-foreground: 241 8% 97%;\n  --secondary: 29 21% 13%;\n  --secondary-foreground: 29 8% 97%;\n  --muted: 0 0% 2%;\n  --muted-foreground: 0 4% 54%;\n  --accent: 20 14% 9%;\n  --accent-foreground: 20 8% 97%;\n  --destructive: 0 62% 58%;\n  --destructive-foreground: 0 8% 97%;\n  --border: 0 1% 10%;\n  --input: 0 1% 10%;\n  --ring: 241 76% 48%;\n  }\n}\n\n:root {\n  --radius-sm: calc(var(--radius) * 0.7);\n  --radius-lg: calc(var(--radius) * 1.35);\n  --border-width: 1px;\n  --divider-style: solid;\n  --section-space: clamp(6rem, 12vw, 11rem);\n  --container-width: 1080px;\n  --grid-gap: 2.5rem;\n  --card-radius: var(--radius);\n  --button-radius: var(--radius);\n  --input-radius: var(--radius);\n  --input-border-width: 1px;\n  --shadow-sm: none;\n  --shadow-md: none;\n  --shadow-lg: none;\n  --motion-duration: 180ms;\n  --motion-ease: cubic-bezier(.2,0,0,1);\n  --image-radius: var(--radius);\n  --image-hover-scale: 1.00;\n  --texture-opacity: 0;\n  --paragraph-spacing: 0.95em;\n  --heading-margin-top: 0;\n  --heading-margin-bottom: 0.45em;\n  --label-tracking: 0.12em;\n  --font-display: Fraunces, Georgia, serif;\n  --font-heading: Fraunces, Georgia, serif;\n  --font-body: Inter, system-ui, sans-serif;\n  --font-accent: Fraunces, Georgia, serif;\n  --font-label: Inter, system-ui, sans-serif;\n  --font-mono: JetBrains Mono, monospace;\n  --font-numeric: Fraunces, Georgia, serif;\n  --font-editorial: Fraunces, Georgia, serif;\n}\n\n.type-display {\n  font-family: Fraunces, Georgia, serif;\n  font-weight: 600;\n  font-style: normal;\n  font-size: clamp(2.75rem, 6vw, 5.5rem);\n  line-height: 1.02;\n  letter-spacing: -0.035em;\n  max-width: 20ch;\n  text-wrap: balance;\n}\n\n.type-heading {\n  font-family: Fraunces, Georgia, serif;\n  font-weight: 600;\n  font-style: normal;\n  font-size: clamp(1.6rem, 3vw, 2.6rem);\n  line-height: 1.12;\n  letter-spacing: -0.02em;\n  max-width: 28ch;\n  text-wrap: balance;\n}\n\n.type-body {\n  font-family: Inter, system-ui, sans-serif;\n  font-weight: 400;\n  font-style: normal;\n  font-size: 1rem;\n  line-height: 1.75;\n  letter-spacing: -0.005em;\n  max-width: 68ch;\n  text-wrap: pretty;\n}\n\n.type-accent {\n  font-family: Fraunces, Georgia, serif;\n  font-weight: 500;\n  font-style: italic;\n  font-size: clamp(1.15rem, 2vw, 1.6rem);\n  line-height: 1.4;\n  letter-spacing: 0;\n  max-width: 48ch;\n  text-wrap: pretty;\n}\n\n.type-label {\n  font-family: Inter, system-ui, sans-serif;\n  font-weight: 600;\n  font-style: normal;\n  font-size: 0.72rem;\n  line-height: 1.2;\n  letter-spacing: 0.12em;\n  text-wrap: nowrap;\n}\n\n.type-mono {\n  font-family: JetBrains Mono, monospace;\n  font-weight: 400;\n  font-style: normal;\n  font-size: 0.85rem;\n  line-height: 1.6;\n  letter-spacing: 0;\n  text-wrap: pretty;\n}\n\n.type-numeric {\n  font-family: Fraunces, Georgia, serif;\n  font-weight: 600;\n  font-style: normal;\n  font-size: clamp(2rem, 4vw, 3.5rem);\n  line-height: 1;\n  letter-spacing: -0.03em;\n  text-wrap: nowrap;\n}\n\n.type-editorial {\n  font-family: Fraunces, Georgia, serif;\n  font-weight: 500;\n  font-style: italic;\n  font-size: clamp(1.35rem, 2.5vw, 2rem);\n  line-height: 1.45;\n  letter-spacing: -0.01em;\n  max-width: 44ch;\n  text-wrap: pretty;\n}\n\nbody,\n.bc-body {\n  font-family: var(--font-body);\n  font-weight: 400;\n  line-height: 1.75;\n  letter-spacing: -0.005em;\n}\n\n.bc-display {\n  font-family: var(--font-display);\n  font-weight: 600;\n  font-style: normal;\n  line-height: 1.02;\n  letter-spacing: -0.035em;\n  text-wrap: balance;\n}\n\n.bc-h1,\n.bc-h2,\n.bc-h3 {\n  font-family: var(--font-heading);\n  font-weight: 600;\n  font-style: normal;\n  letter-spacing: -0.02em;\n  text-wrap: balance;\n  margin-top: var(--heading-margin-top);\n  margin-bottom: var(--heading-margin-bottom);\n}\n\n.bc-lead {\n  font-family: var(--font-body);\n  font-weight: 400;\n  line-height: 1.65;\n  letter-spacing: -0.005em;\n  max-width: 68ch;\n}\n\n.bc-eyebrow {\n  font-family: var(--font-label);\n  font-weight: 600;\n  font-size: 0.72rem;\n  line-height: 1.2;\n  letter-spacing: 0.12em;\n}\n\n.bc-btn,\n.bc-nav-link,\n.bc-badge {\n  font-family: var(--font-label);\n  letter-spacing: 0.12em;\n}\n\n.bc-section {\n  padding: var(--section-space) 0;\n}\n\n.bc-container {\n  max-width: var(--container-width);\n}\n\n.bc-grid {\n  gap: var(--grid-gap);\n}\n\n.bc-card {\n  border-radius: var(--card-radius);\n  border-width: var(--border-width);\n  box-shadow: var(--shadow-sm);\n}\n\n.bc-btn {\n  border-radius: var(--button-radius);\n  transition-duration: var(--motion-duration);\n  transition-timing-function: var(--motion-ease);\n}\n\n.bc-input,\n.bc-textarea,\n.bc-select {\n  border-radius: var(--input-radius);\n  border-width: var(--input-border-width);\n}\n\n.bc-image-slot,\n.bc-image-slot img {\n  border-radius: var(--image-radius);\n}\n\n@media (prefers-reduced-motion: reduce) {\n  *, *::before, *::after {\n    animation-duration: 0.001ms !important;\n    transition-duration: 0.001ms !important;\n  }\n}\n\n:root {\n  --font-sans: var(--font-body);\n}\nhtml[data-studio-thin-lines=\"off\"] *:not(input):not(textarea):not(select):not(button) {\n  border-color: transparent !important;\n}";
const OWNER_THEME_MODE = "dark";

const LEGACY_COOKIE_NAME = 'bc_owner_session';

function getOwnerCookieName(project) {
  const safeSlug = String(project?.slug || 'site').toLowerCase().replace(/[^a-z0-9_-]+/g, '_');
  return `bc_owner_session_${safeSlug}`;
}

function getSessionSecret(project) {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  return crypto
    .createHash('sha256')
    .update(`${project?.ownerAuth?.passwordHash || ''}|${project?.slug || ''}|${__dirname}`)
    .digest('hex');
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

let _db = null;
function getDb() {
  if (!_db) {
    ensureDir(DATA_DIR);
    _db = new DatabaseSync(path.join(DATA_DIR, 'site.db'));
    _db.exec('PRAGMA journal_mode = WAL;');
  }
  return _db;
}

function readJson(filePath, fallback = null) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return fallback;
  }
}

function writeJson(filePath, data) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf-8');
}

function serveOwnerApp(res, project) {
  const indexPath = path.join(OWNER_APP_DIR, 'index.html');
  if (!fs.existsSync(indexPath)) {
    res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end('<h1>Owner portal is not built</h1><p>Run the owner portal build and regenerate the website.</p>');
  }
  let html = fs.readFileSync(indexPath, 'utf-8');
  const title = escapeHtml(project?.siteSettings?.siteTitle || project?.businessDetails?.businessName || project?.name || 'Owner Portal');
  html = html.replace('<title>Website Owner Portal</title>', `<title>${title} — Owner Portal</title>`);
  html = html.replace('<html lang="en"', `<html lang="en" class="${OWNER_THEME_MODE === 'dark' ? 'dark' : ''}" data-studio-mode="${OWNER_THEME_MODE}"`);
  html = html.replace('</head>', `<style id="studio-theme-css">${OWNER_THEME_CSS}</style>
</head>`);
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  return res.end(html);
}

function serveOwnerAsset(res, pathname) {
  const assetsRoot = path.join(OWNER_APP_DIR, 'assets');
  const rel = pathname.slice('/manage/assets/'.length);
  const filePath = path.normalize(path.join(assetsRoot, rel));
  if (!filePath.startsWith(assetsRoot + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Forbidden');
  }
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Not found');
  }
  const ext = path.extname(filePath).toLowerCase();
  const mimeMap = {
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.map': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp'
  };
  res.writeHead(200, {
    'Content-Type': mimeMap[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.map' ? 'no-store' : 'public, max-age=31536000, immutable'
  });
  return fs.createReadStream(filePath).pipe(res);
}

function readMedia() {
  return readJson(MEDIA_INDEX, []);
}

function writeMedia(items) {
  writeJson(MEDIA_INDEX, items);
  return items;
}

function mediaPublicUrl(filename) {
  return '/uploads/media/' + filename;
}

function mediaExtension(mime) {
  const map = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/svg+xml': 'svg'
  };
  return map[String(mime || '').toLowerCase()] || '';
}

function isBlockedImportHost(hostname) {
  const host = String(hostname || '').toLowerCase();
  if (!host) return true;
  if (host === 'localhost' || host.endsWith('.localhost')) return true;
  if (host === '0.0.0.0' || host === '::1' || host === '[::1]') return true;
  if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) return true;
  const private172 = host.match(/^172\.(\d+)\./);
  if (private172 && Number(private172[1]) >= 16 && Number(private172[1]) <= 31) return true;
  if (host.includes(':') && (host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80'))) return true;
  return false;
}

function cleanAltText(value, fallback = '') {
  let text = String(value == null ? '' : value).trim();
  if (!text) return fallback;
  try {
    if (/^https?:\/\//i.test(text)) {
      const parsed = new URL(text);
      text = decodeURIComponent(parsed.pathname.split('/').pop() || '');
    }
  } catch {}
  text = text.split('?')[0].split('#')[0].replace(/^.*[\/\\]/, '');
  text = text.replace(/\.[a-z0-9]{2,5}$/i, '');
  text = text.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return fallback;
  if (/^media\s+\d{10,}/i.test(text)) return fallback;
  if (/^[a-f0-9]{8,}$/i.test(text.replace(/\s+/g, ''))) return fallback;
  if (/^bc\s+.*\d+x\d+$/i.test(text)) return fallback;
  if (/^(image|img|photo|untitled|download|file)$/i.test(text)) return fallback;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function autoAltForImage(url, fallback = 'Website image') {
  const value = String(url || '').trim();
  if (!value) return '';
  const target = value.split('?')[0].split('#')[0];
  const targetName = target.split('/').pop();
  const media = readMedia();
  const item = media.find((entry) => {
    if (!entry || !entry.url) return false;
    const entryUrl = String(entry.url).split('?')[0].split('#')[0];
    if (entryUrl === target) return true;
    return Boolean(entry.filename && targetName === entry.filename);
  });
  if (item) {
    const named = cleanAltText(item.name, '');
    if (named) return named;
    const stored = cleanAltText(item.alt, '');
    if (stored) return stored;
  }
  return cleanAltText(value, fallback);
}

function imageAltFallback(moduleId, key, parentTitle) {
  const parent = cleanAltText(parentTitle, '');
  if (parent) return parent + ' image';
  const labels = {
    about: {
      featureImage: 'About page lead image',
      secondaryImage: 'About page supporting image'
    },
    contact: {
      locationImage: 'Contact page location image',
      supportingImage: 'Contact page supporting image'
    },
    booking: { bookingImage: 'Booking page image' },
    events: { eventImage: 'Event image' },
    blog: { coverImage: 'Article cover image' },
    store: { productImage: 'Product image' },
    gallery: { images: 'Gallery image' },
    login: { authImage: 'Account page image' }
  };
  const moduleLabels = labels[moduleId] || {};
  if (moduleLabels[key]) return moduleLabels[key];
  const readable = cleanAltText(key, '');
  if (moduleId && readable) return cleanAltText(moduleId, '') + ' ' + readable.toLowerCase();
  return 'Website image';
}

function normalizeImageAlts(value, moduleId, parentKey = '', parentTitle = '') {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      value[i] = normalizeImageAlts(value[i], moduleId, parentKey, parentTitle);
    }
    return value;
  }
  const key = String(parentKey || '');
  const isImageKey = /(image|photo|logo|cover|thumbnail|avatar|banner|portrait|background)/i.test(key);
  const hasAlt = Object.prototype.hasOwnProperty.call(value, 'alt');
  if (typeof value.url === 'string' && (isImageKey || hasAlt)) {
    if (moduleId === 'base' && key === 'brandLogo') {
      const project = loadProject();
      value.alt = cleanAltText(
        project?.businessDetails?.businessName || project?.siteSettings?.siteTitle || project?.name,
        'Logo'
      );
    } else {
      const explicit = cleanAltText(value.caption || value.title || value.label || '', '');
      const existing = cleanAltText(value.alt, '');
      value.alt = explicit || autoAltForImage(value.url, existing || imageAltFallback(moduleId, key, parentTitle));
    }
  }
  const childTitle =
    typeof value.title === 'string'
      ? value.title
      : typeof value.name === 'string'
        ? value.name
        : parentTitle;
  for (const childKey of Object.keys(value)) {
    if (childKey === 'alt') continue;
    const child = value[childKey];
    if (child && typeof child === 'object') {
      value[childKey] = normalizeImageAlts(child, moduleId, childKey, childTitle);
    }
  }
  return value;
}

function mediaUrlKey(url) {
  return String(url || '').split('?')[0].split('#')[0];
}

function siteMediaId(url) {
  return 'site:' + crypto.createHash('sha1').update(mediaUrlKey(url)).digest('hex').slice(0, 16);
}

function imageFileMime(filename) {
  const ext = String(filename || '').split('.').pop().toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'svg') return 'image/svg+xml';
  return 'image/' + ext;
}

function humanMediaName(filename, fallback = 'Site image') {
  const base = String(filename || '')
    .split('/')
    .pop()
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/^bc-/, '')
    .replace(/-\d+x\d+$/i, '');
  return cleanAltText(base, fallback);
}

function collectImageReferences(value, parentKey, out, parentTitle = '') {
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    for (const item of value) collectImageReferences(item, parentKey, out, parentTitle);
    return;
  }
  const key = String(parentKey || '');
  const isImageKey = /(image|photo|logo|cover|thumbnail|avatar|banner|portrait|background)/i.test(key);
  if (typeof value.url === 'string' && (isImageKey || Object.prototype.hasOwnProperty.call(value, 'alt'))) {
    out.push({
      url: value.url,
      alt: value.alt || value.caption || value.title || value.name || '',
      name: value.title || value.caption || value.name || ''
    });
  }
  const childTitle =
    typeof value.title === 'string'
      ? value.title
      : typeof value.name === 'string'
        ? value.name
        : parentTitle;
  for (const childKey of Object.keys(value)) {
    const child = value[childKey];
    if (child && typeof child === 'object') {
      collectImageReferences(child, childKey, out, childTitle);
    }
  }
}

function collectSiteMedia() {
  const library = readMedia().map((item) => ({ ...item, source: 'library', builtin: false }));
  const seen = new Set(library.map((item) => mediaUrlKey(item.url)).filter(Boolean));
  const siteItems = [];
  const siteByKey = new Map();

  function addSiteItem(url, meta = {}) {
    const raw = String(url || '').trim();
    const key = mediaUrlKey(raw);
    if (!key) return null;
    if (/^data:|^blob:/i.test(key)) return null;
    if (!/^https?:|^\//i.test(key)) return null;
    if (seen.has(key)) return siteByKey.get(key) || null;
    const isPlaceholder = key.includes('/uploads/placeholders/');
    const filename = key.split('/').pop() || 'image';
    const fallback = isPlaceholder ? 'Placeholder image' : 'Site image';
    const name = cleanAltText(meta.alt || meta.name || '', '') || humanMediaName(filename, fallback);
    const item = {
      id: siteMediaId(key),
      filename,
      url: key,
      name,
      alt: name,
      mime: imageFileMime(filename),
      size: 0,
      createdAt: '',
      source: isPlaceholder ? 'placeholder' : 'site',
      builtin: true,
      external: /^https?:/i.test(key)
    };
    seen.add(key);
    siteItems.push(item);
    siteByKey.set(key, item);
    return item;
  }

  const uploadsRoot = path.join(PUBLIC_DIR, 'uploads');
  function walk(dir) {
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!/\.(jpe?g|png|webp|gif|svg)$/i.test(entry.name)) continue;
      const rel = path.relative(PUBLIC_DIR, full).split(path.sep).join('/');
      const url = '/' + rel;
      const isPlaceholder = rel.includes('/placeholders/');
      const name = humanMediaName(entry.name, isPlaceholder ? 'Placeholder image' : 'Site image');
      const item = addSiteItem(url, { name });
      if (!item) continue;
      try {
        const stat = fs.statSync(full);
        item.size = stat.size;
        item.createdAt = stat.mtime.toISOString();
      } catch {}
      item.mime = imageFileMime(entry.name);
    }
  }
  walk(uploadsRoot);

  const refs = [];
  try {
    for (const file of fs.readdirSync(DATA_DIR)) {
      if (!file.endsWith('.json') || file === 'media.json') continue;
      const data = readJson(path.join(DATA_DIR, file), null);
      if (data) collectImageReferences(data, '', refs);
    }
  } catch {}
  try {
    const project = loadProject();
    if (project) collectImageReferences(project, '', refs);
  } catch {}

  for (const ref of refs) {
    const key = mediaUrlKey(ref.url);
    if (!key) continue;
    const existing = siteByKey.get(key) || library.find((item) => mediaUrlKey(item.url) === key);
    if (existing) {
      if (existing.builtin && ref.alt) {
        const alt = cleanAltText(ref.alt, '');
        if (alt) {
          existing.alt = alt;
          if (!existing.name || /placeholder image|site image/i.test(existing.name)) {
            existing.name = alt;
          }
        }
      }
      continue;
    }
    addSiteItem(ref.url, ref);
  }

  return [...library, ...siteItems];
}

function assetUrl(file) {
  try {
    const stat = fs.statSync(path.join(PUBLIC_DIR, file));
    return file + '?v=' + Math.floor(stat.mtimeMs);
  } catch {
    return file;
  }
}

function normalizeInlinePath(value) {
  let p = String(value || '/').split('?')[0].split('#')[0];
  if (!p.startsWith('/')) p = '/' + p;
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
  return p || '/';
}

function buildBodyClass(tokens = {}) {
  return [
    'bc-body',
    tokens.thinLines === false ? 'bc-thin-lines-off' : ''
  ]
    .filter(Boolean)
    .join(' ');
}

function loadProject() {
  return readJson(path.join(__dirname, 'project.json'), {});
}

// --- Security & Session Helpers ---

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, key] = storedHash.split(':');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function signSession(payload, project) {
  const secret = getSessionSecret(project);
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifySession(token, project) {
  if (!token || !token.includes('.')) return null;
  const secret = getSessionSecret(project);
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf-8'));
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function safeDecodeCookieValue(raw) {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function parseCookieValues(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const k = trimmed.slice(0, eqIdx).trim();
    const v = safeDecodeCookieValue(trimmed.slice(eqIdx + 1));
    if (!cookies[k]) cookies[k] = [];
    cookies[k].push(v);
  }
  return cookies;
}

function parseCookies(req) {
  const multi = parseCookieValues(req);
  const cookies = {};
  for (const [k, vals] of Object.entries(multi)) {
    // Keep the first (most-specific path per RFC 6265) cookie value
    cookies[k] = vals[0];
  }
  return cookies;
}

function getAuthenticatedOwner(req, project) {
  const multi = parseCookieValues(req);
  const primaryName = getOwnerCookieName(project);
  const candidates = [
    ...(multi[primaryName] || []),
    ...(multi[LEGACY_COOKIE_NAME] || [])
  ];
  for (const token of candidates) {
    const verified = verifySession(token, project);
    if (verified) return verified;
  }
  return null;
}

function parseBody(req) {
  if (req.readableEnded) {
    return Promise.resolve({});
  }
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 5 * 1024 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      req.rawBody = raw;
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        // Support URL-encoded form submissions
        const params = new URLSearchParams(raw);
        const obj = {};
        for (const [k, v] of params.entries()) obj[k] = v;
        resolve(obj);
      }
    });
    req.on('error', reject);
  });
}

function encodeStripeForm(obj, prefix = '') {
  const parts = [];
  for (const [key, val] of Object.entries(obj || {})) {
    if (val === undefined || val === null) continue;
    const fullKey = prefix ? `${prefix}[${key}]` : key;
    if (Array.isArray(val)) {
      val.forEach((item, idx) => {
        const itemKey = `${fullKey}[${idx}]`;
        if (item !== null && typeof item === 'object') {
          parts.push(encodeStripeForm(item, itemKey));
        } else if (item !== undefined && item !== null) {
          parts.push(`${encodeURIComponent(itemKey)}=${encodeURIComponent(String(item))}`);
        }
      });
    } else if (typeof val === 'object') {
      parts.push(encodeStripeForm(val, fullKey));
    } else {
      parts.push(`${encodeURIComponent(fullKey)}=${encodeURIComponent(String(val))}`);
    }
  }
  return parts.filter(Boolean).join('&');
}

const CURRENCY_SYMBOLS = { gbp: '£', usd: '$', eur: '€', cad: 'CA$', aud: 'A$' };

function createStripeClient() {
  const getSecret = () => String(process.env.STRIPE_SECRET_KEY || '').trim();
  const getWebhookSecret = () => String(process.env.STRIPE_WEBHOOK_SECRET || '').trim();
  const getCurrency = () => String(process.env.STRIPE_CURRENCY || 'gbp').trim().toLowerCase() || 'gbp';
  const getApiUrl = () => String(process.env.STRIPE_API_URL || 'https://api.stripe.com/v1').trim().replace(/\/+$/, '');

  async function stripeRequest(method, endpoint, params = null) {
    const key = getSecret();
    if (!key) throw new Error('Stripe payments are not configured yet');
    const url = `${getApiUrl()}${endpoint.startsWith('/') ? endpoint : '/' + endpoint}`;
    const headers = { Authorization: `Bearer ${key}` };
    let body;
    if (params && (method === 'POST' || method === 'PUT')) {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      body = encodeStripeForm(params);
    }
    const resp = await fetch(url, { method, headers, body });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data?.error?.message || `Stripe API error (${resp.status})`);
    }
    return data;
  }

  return {
    isConfigured() {
      return Boolean(getSecret());
    },
    getCurrency,
    getCurrencySymbol(cur = null) {
      const code = String(cur || getCurrency()).toLowerCase();
      return CURRENCY_SYMBOLS[code] || (code.toUpperCase() + ' ');
    },
    formatAmount(amount, cur = null) {
      const code = String(cur || getCurrency()).toLowerCase();
      const sym = CURRENCY_SYMBOLS[code] || (code.toUpperCase() + ' ');
      return `${sym}${Number(amount || 0).toFixed(2)}`;
    },
    async createCheckoutSession({ lineItems, customerEmail, successUrl, cancelUrl, metadata = {} }) {
      const currency = getCurrency();
      const stripeItems = (lineItems || []).map((item) => ({
        quantity: Math.max(1, Number(item.qty || item.quantity || 1)),
        price_data: {
          currency,
          unit_amount: Math.max(1, Math.round(Number(item.price || 0) * 100)),
          product_data: {
            name: String(item.name || 'Item').slice(0, 120)
          }
        }
      }));
      return stripeRequest('POST', '/checkout/sessions', {
        mode: 'payment',
        line_items: stripeItems,
        customer_email: customerEmail || undefined,
        success_url: successUrl,
        cancel_url: cancelUrl,
        metadata
      });
    },
    async retrieveCheckoutSession(sessionId) {
      if (!sessionId) throw new Error('Stripe session_id is required');
      return stripeRequest('GET', `/checkout/sessions/${encodeURIComponent(sessionId)}`);
    },
    async refundPayment({ paymentIntentId, amount = null }) {
      if (!paymentIntentId) throw new Error('Stripe payment_intent is required for refund');
      const params = { payment_intent: paymentIntentId };
      if (amount !== null && amount !== undefined) {
        params.amount = Math.max(1, Math.round(Number(amount) * 100));
      }
      return stripeRequest('POST', '/refunds', params);
    },
    verifyWebhookSignature(rawBody, sigHeader, toleranceSeconds = 300) {
      const secret = getWebhookSecret();
      if (!secret) throw new Error('Stripe webhook secret is not configured');
      if (!sigHeader || typeof sigHeader !== 'string') {
        throw new Error('Missing Stripe-Signature header');
      }
      const items = sigHeader.split(',').map((s) => s.trim().split('='));
      const timestamp = items.find(([k]) => k === 't')?.[1];
      const signatures = items.filter(([k]) => k === 'v1').map(([, v]) => v).filter(Boolean);
      if (!timestamp || !signatures.length) {
        throw new Error('Malformed Stripe-Signature header');
      }
      const tsNum = Number(timestamp);
      if (!Number.isFinite(tsNum) || Math.abs(Math.floor(Date.now() / 1000) - tsNum) > toleranceSeconds) {
        throw new Error('Stripe webhook timestamp outside tolerance');
      }
      const signedPayload = `${timestamp}.${rawBody || ''}`;
      const expected = crypto.createHmac('sha256', secret).update(signedPayload, 'utf8').digest('hex');
      const expectedBuf = Buffer.from(expected, 'utf8');
      const matched = signatures.some((sig) => {
        const sigBuf = Buffer.from(sig, 'utf8');
        return sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf);
      });
      if (!matched) {
        throw new Error('Invalid Stripe webhook signature');
      }
      return JSON.parse(rawBody || '{}');
    }
  };
}

function sendJson(res, status, data, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  res.end(JSON.stringify(data));
}

function sendHtml(res, status, html, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', ...headers });
  res.end(html);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// --- Automatic Module Discovery & Runtime Context ---

async function loadInstalledModules(project) {
  const installed = project.modules || {};
  const loaded = [];

  // Enforce single-source-of-truth order: base shell first, then moduleOrder
  const orderedIds = [];
  const seen = new Set();
  const pushId = (id) => {
    if (installed[id] && !seen.has(id)) {
      seen.add(id);
      orderedIds.push(id);
    }
  };
  pushId('base');
  if (Array.isArray(project.moduleOrder)) {
    for (const id of project.moduleOrder) pushId(id);
  }
  for (const id of Object.keys(installed)) pushId(id);

  for (const id of orderedIds) {
    const reg = installed[id];
    if (!reg || !reg.enabled) continue;
    const modDir = path.join(MODULES_DIR, id);
    const manifest = readJson(path.join(modDir, 'manifest.json'));
    if (!manifest) continue;

    // Seed module data file if missing
    const dataFile = path.join(DATA_DIR, `${id}.json`);
    if (!fs.existsSync(dataFile)) {
      const defaults = readJson(path.join(modDir, 'config', 'defaults.json'), {});
      writeJson(dataFile, defaults);
    }

    const sharedMod = manifest.shared?.entryPoint
      ? await import(pathToFileURL(path.join(modDir, manifest.shared.entryPoint)).href)
      : null;
    const publicMod = manifest.entryPoints?.public
      ? await import(pathToFileURL(path.join(modDir, manifest.entryPoints.public)).href)
      : null;
    const ownerMod = manifest.entryPoints?.owner
      ? await import(pathToFileURL(path.join(modDir, manifest.entryPoints.owner)).href)
      : null;

    loaded.push({
      id,
      manifest,
      registration: reg,
      shared: sharedMod,
      public: publicMod,
      owner: ownerMod,
      dataFile
    });
  }

  return loaded;
}

function createModuleContext(project, modules) {
  const placeholderMap = readJson(path.join(DATA_DIR, 'placeholders.json'), {});
  const placeholderCounters = {};
  const MODULE_DEFAULT_ROUTE = {
    hero: '/hero',
    features: '/features',
    stats: '/stats',
    testimonials: '/testimonials',
    team: '/team',
    pricing: '/pricing',
    faq: '/faq',
    blog: '/blog',
    gallery: '/gallery',
    about: '/about',
    contact: '/contact',
    booking: '/book',
    store: '/shop',
    events: '/events',
    jobs: '/careers',
    login: '/login'
  };
  const ROUTE_TO_MODULE = Object.fromEntries(
    Object.entries(MODULE_DEFAULT_ROUTE).map(([id, href]) => [href, id])
  );
  const homepageCfg = project.homepageConfig || { separatePages: [] };
  const installedIds = new Set(modules.map((m) => m.id));

  function isModuleSeparatePage(moduleId) {
    if (!MODULE_DEFAULT_ROUTE[moduleId]) return false;
    return Array.isArray(homepageCfg.separatePages) && homepageCfg.separatePages.includes(moduleId);
  }

  function isHrefAvailable(href) {
    if (!href || typeof href !== 'string') return false;
    const trimmed = href.trim();
    if (!trimmed) return false;
    if (trimmed === '/' || /^https?:\/\//i.test(trimmed) || trimmed.startsWith('mailto:') || trimmed.startsWith('tel:')) {
      return true;
    }
    const cleanPath = trimmed.split('?')[0].split('#')[0];
    if (cleanPath === '/account' || cleanPath === '/verify-email') {
      return installedIds.has('login');
    }
    const ownerMod = ROUTE_TO_MODULE[cleanPath];
    if (ownerMod) return installedIds.has(ownerMod);
    const secMatch = trimmed.match(/^\/?#section-([a-z0-9-]+)$/i);
    if (secMatch) return installedIds.has(secMatch[1]);
    return true;
  }

  function resolveModuleHref(href) {
    if (!href || typeof href !== 'string') return href;
    const ownerMod = ROUTE_TO_MODULE[href];
    if (ownerMod && installedIds.has(ownerMod) && !isModuleSeparatePage(ownerMod)) {
      return `/#section-${ownerMod}`;
    }
    return href;
  }

  function getBusinessDetails() {
    const biz = project.businessDetails || {};
    const baseData = readJson(path.join(DATA_DIR, 'base.json'), {});
    const contactData = readJson(path.join(DATA_DIR, 'contact.json'), {});
    const baseHeader = baseData?.header || {};
    const baseFooter = baseData?.footer || {};
    const contactSettings = contactData?.settings || {};
    const siteTitle = project.siteSettings?.siteTitle || project.name || 'Website';
    return {
      businessName: biz.businessName || (baseHeader.brandName && baseHeader.brandName !== 'Lorem Studio' ? baseHeader.brandName : siteTitle),
      tagline: biz.tagline ?? baseFooter.brandDescription ?? project.siteSettings?.tagline ?? '',
      brandLogo: biz.brandLogo || baseHeader.brandLogo || { url: baseHeader.logoUrl || '', alt: '' },
      contactEmail: biz.contactEmail ?? contactSettings.contactEmail ?? baseFooter.contactEmail ?? '',
      contactPhone: biz.contactPhone ?? contactSettings.contactPhone ?? baseFooter.contactPhone ?? '',
      address: biz.address ?? contactSettings.address ?? baseFooter.address ?? '',
      openingHours: biz.openingHours ?? contactSettings.openingHours ?? '',
      copyrightText: biz.copyrightText || baseFooter.copyrightText || `© ${new Date().getFullYear()} ${siteTitle}. All rights reserved.`,
      showSocials: typeof biz.showSocials === 'boolean' ? biz.showSocials : baseFooter.showSocials !== false,
      socialLinks: Array.isArray(biz.socialLinks) ? biz.socialLinks : (Array.isArray(baseFooter.socialLinks) ? baseFooter.socialLinks : [])
    };
  }

  return {
    project,
    modules,
    dataDir: DATA_DIR,
    db: getDb(),
    moduleRoutes: MODULE_DEFAULT_ROUTE,
    isModuleSeparatePage,
    isHrefAvailable,
    resolveModuleHref,
    getBusinessDetails,
    assetUrl,
    renderModuleIcon(moduleId, className) {
      const meta = OWNER_NAV_META[moduleId] || { icon: 'page' };
      return ownerIcon(meta.icon, className || 'bc-module-icon');
    },
    stripe: createStripeClient(),
    isEmailConfigured() {
      return Boolean(String(process.env.RESEND_API_KEY || '').trim());
    },
    async sendEmail({ to, subject, html, text }) {
      const apiKey = process.env.RESEND_API_KEY || '';
      const from = process.env.RESEND_FROM_EMAIL || 'noreply@bytecrushed.com';
      if (!apiKey) {
        console.log(`[Resend Fallback] To: ${to} | Subject: ${subject}\n${text || ''}`);
        return { sent: false, provider: 'console-fallback' };
      }
      const endpoint = process.env.RESEND_API_URL || 'https://api.resend.com/emails';
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from,
          to: Array.isArray(to) ? to : [to],
          subject,
          html,
          text
        })
      });
      const out = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(out.message || out.error || `Resend API error (${resp.status})`);
      }
      return { sent: true, provider: 'resend', id: out.id };
    },
    readModuleData(moduleId, fallback = {}) {
      return readJson(path.join(DATA_DIR, `${moduleId}.json`), fallback);
    },
    writeModuleData(moduleId, data) {
      const normalized = normalizeImageAlts(data, moduleId);
      writeJson(path.join(DATA_DIR, `${moduleId}.json`), normalized);
      return normalized;
    },
    writePublicFile(relativePath, buffer) {
      const clean = String(relativePath || '').replace(/^[/]+/, '');
      const root = path.join(PUBLIC_DIR, 'uploads');
      const target = path.join(PUBLIC_DIR, clean);
      if (!target.startsWith(root + path.sep)) throw new Error('Invalid upload path');
      ensureDir(path.dirname(target));
      fs.writeFileSync(target, buffer);
      return '/' + clean;
    },
    saveModuleConfig(moduleId, configUpdates) {
      const projPath = path.join(__dirname, 'project.json');
      const curProj = loadProject();
      if (!curProj.modules?.[moduleId]) return null;
      curProj.modules[moduleId].config = {
        ...(curProj.modules[moduleId].config || {}),
        ...(configUpdates || {})
      };
      curProj.updatedAt = new Date().toISOString();
      writeJson(projPath, curProj);
      const loadedMod = modules.find((m) => m.id === moduleId);
      if (loadedMod?.registration) {
        loadedMod.registration.config = curProj.modules[moduleId].config;
      }
      return curProj.modules[moduleId].config;
    },
    getModule(moduleId) {
      return modules.find((m) => m.id === moduleId) || null;
    },
    getModuleLayout(moduleId) {
      const mod = modules.find((m) => m.id === moduleId);
      const layouts = mod?.manifest?.layouts || [];
      const configured = mod?.registration?.config?.layout;
      if (configured && layouts.some((layout) => layout.id === configured)) return configured;
      const defaultLayout = layouts.find((layout) => layout.default);
      return defaultLayout?.id || layouts[0]?.id || 'default';
    },
    getDesign() {
      return readJson(path.join(DATA_DIR, 'design.json'), { foundationStyle: null, typeStyle: null });
    },
    getFoundationStyle() {
      return readJson(path.join(DATA_DIR, 'design.json'), {}).foundationStyle || null;
    },
    getTypeStyle() {
      return readJson(path.join(DATA_DIR, 'design.json'), {}).typeStyle || null;
    },
    renderImageSlot(slotValue, slotDef = {}, className = '') {
      const ratio = slotDef.aspectRatio || '16 / 9';
      const fit = slotDef.objectFit || 'cover';
      const pos = slotDef.objectPosition || 'center';
      let url = slotValue?.url || '';
      let alt = slotValue?.alt || slotDef.label || '';
      if (!url) {
        const key = slotDef.moduleId
          ? `${slotDef.moduleId}:${slotDef.slotName || slotDef.label || 'slot'}`
          : slotDef.label || 'slot';
        const count = placeholderCounters[key] || 0;
        const entries = Array.isArray(slotDef.placeholderPool) ? slotDef.placeholderPool : [];
        if (entries.length > 0) {
          placeholderCounters[key] = count + 1;
          const entry = entries[count % entries.length];
          const mapped =
            placeholderMap[entry.seed] ||
            placeholderMap[`${entry.seed}@${entry.width}x${entry.height}`];
          if (mapped) {
            url = mapped;
            alt = alt || entry.alt || 'Placeholder image';
          }
        } else {
          const labelPool = (placeholderMap.__labelPools || {})[slotDef.label || ''] || [];
          if (labelPool.length > 0) {
            placeholderCounters[key] = count + 1;
            url = labelPool[count % labelPool.length];
            alt = alt || 'Placeholder image';
          }
        }
      }
      if (url) {
        return `<div class="bc-image-slot ${escapeHtml(className)}" style="aspect-ratio:${escapeHtml(ratio)};">
          <img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}" style="width:100%; height:100%; object-fit:${escapeHtml(fit)}; object-position:${escapeHtml(pos)}; display:block;" />
        </div>`;
      }
      return `<div class="bc-image-slot bc-image-slot-empty ${escapeHtml(className)}" style="aspect-ratio:${escapeHtml(ratio)};" aria-hidden="true">
        <div class="bc-image-slot-ornament"></div>
      </div>`;
    },
    escapeHtml
  };
}

// --- Layout Renderers ---

function renderPublicDocument({ project, headerHtml, bodyHtml, footerHtml, overlaysHtml = '', title, description = '', ogImage = '', canonical = '' }) {
  const effectiveThemeMode = project.themeMode === 'light' || project.themeMode === 'dark' ? project.themeMode : 'auto';
  const modeClass = effectiveThemeMode === 'dark' ? 'dark' : '';
  const metaDescription = description || project.siteSettings?.tagline || '';
  const metaImage = ogImage || project.businessDetails?.brandLogo?.url || '';
  const bodyClass = buildBodyClass(project.themeTokens);
  return `<!DOCTYPE html>
<html lang="${escapeHtml(project.siteSettings?.language || 'en')}" class="${modeClass}" data-theme-mode="${effectiveThemeMode}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title ? `${title} — ${project.siteSettings?.siteTitle || project.name}` : (project.siteSettings?.siteTitle || project.name))}</title>
  ${metaDescription ? '<meta name="description" content="' + escapeHtml(metaDescription) + '" />' : ''}
  ${canonical ? '<link rel="canonical" href="' + escapeHtml(canonical) + '" />' : ''}
  <meta property="og:title" content="${escapeHtml(title || project.siteSettings?.siteTitle || project.name)}" />
  ${metaDescription ? '<meta property="og:description" content="' + escapeHtml(metaDescription) + '" />' : ''}
  ${metaImage ? '<meta property="og:image" content="' + escapeHtml(metaImage) + '" />' : ''}
  <link rel="stylesheet" href="${assetUrl('/theme.css')}" />
  <link rel="stylesheet" href="${assetUrl('/site.css')}" />
  <link rel="stylesheet" href="${assetUrl('/design.css')}" />
  ${fs.existsSync(path.join(PUBLIC_DIR, 'blocks.css')) ? `<link rel="stylesheet" href="${assetUrl('/blocks.css')}" />` : ''}
</head>
<body class="${bodyClass}">
  ${headerHtml}
  <main class="bc-main">
    ${bodyHtml}
  </main>
  ${footerHtml}
  ${overlaysHtml}
  <script src="${assetUrl('/site.js')}"></script>
  <script src="${assetUrl('/inline-edit.js')}"></script>
</body>
</html>`;
}

function renderOwnerLogin({ project, error = '' }) {
  const title = project.siteSettings?.siteTitle || project.businessDetails?.businessName || project.name || 'Website';
  const monogram = String(title).trim().slice(0, 2).toUpperCase() || 'BC';
  const logoUrl = project.businessDetails?.brandLogo?.url || '';
  return `<!DOCTYPE html>
<html lang="en" class="${OWNER_THEME_MODE === 'dark' ? 'dark' : ''}" data-studio-mode="${OWNER_THEME_MODE}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>Sign In — ${escapeHtml(title)}</title>
  <script>
    (function() {
      try {
        var p = localStorage.getItem('bc-op-theme') || 'auto';
        var d = p === 'dark' || (p !== 'light' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
        if (d) { document.documentElement.classList.add('op-dark', 'dark'); document.documentElement.setAttribute('data-op-theme', 'dark'); }
      } catch (e) {}
    })();
  </script>
  <link rel="stylesheet" href="${assetUrl('/owner.css')}" />
  <style>${OWNER_THEME_CSS}</style>
</head>
<body class="bc-owner-login-body">
  <div class="bc-login-card">
    <div class="op-login-mark">${logoUrl ? `<img src="${escapeHtml(logoUrl)}" alt="" />` : escapeHtml(monogram)}</div>
    <div class="bc-login-badge">Owner Portal</div>
    <h1>${escapeHtml(title)}</h1>
    <p class="bc-muted" style="margin:0 0 16px; font-size:13px;">Enter your owner password to access your workspace.</p>
    ${error ? `<div class="bc-alert-error">${escapeHtml(error)}</div>` : ''}
    <form method="POST" action="/api/owner/auth-login" class="bc-form">
      <label class="bc-label">
        <span>Password</span>
        <div style="position:relative; display:flex; align-items:center;">
          <input id="op-login-pw" type="password" name="password" required autofocus placeholder="Enter owner password" class="bc-input" style="padding-right:40px;" />
          <button type="button" id="op-pw-toggle" class="op-icon-btn" aria-label="Show password" style="position:absolute; right:4px;">${ownerIcon('eye')}</button>
        </div>
      </label>
      <button type="submit" class="bc-btn bc-btn-primary bc-btn-full" style="height:40px; font-weight:600;">Unlock Workspace</button>
    </form>
    <div class="bc-login-footer">
      <a href="/" class="bc-link">← Return to Public Website</a>
    </div>
  </div>
  <script>
    (function() {
      var btn = document.getElementById('op-pw-toggle');
      var inp = document.getElementById('op-login-pw');
      if (btn && inp) {
        btn.addEventListener('click', function() {
          inp.type = inp.type === 'password' ? 'text' : 'password';
          inp.focus();
        });
      }
    })();
  </script>
</body>
</html>`;
}

const OWNER_ICON_PATHS = {
  overview: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
  pencil: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>',
  settings: '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
  home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  media: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  gallery: '<rect width="16" height="16" x="6" y="2" rx="2"/><path d="M18 22H4a2 2 0 0 1-2-2V6"/><path d="m22 13-1.296-1.296a2.41 2.41 0 0 0-3.408 0L11 18"/><circle cx="12" cy="8" r="2"/>',
  contact: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  login: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  blog: '<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0V5"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6Z"/>',
  booking: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M16 14h.01"/>',
  store: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  events: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/>',
  jobs: '<rect width="20" height="14" x="2" y="6" rx="2"/><path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  page: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  apps: '<rect width="7" height="7" x="3" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="14" rx="1.5"/><rect width="7" height="7" x="3" y="14" rx="1.5"/>',
  sidebar: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>'
};

function ownerIcon(name, className) {
  const paths = OWNER_ICON_PATHS[name] || OWNER_ICON_PATHS.page;
  return '<svg class="' + (className || 'bc-icon') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + paths + '</svg>';
}

const OWNER_NAV_META = {
  overview: { label: 'Overview', shortLabel: 'Home', icon: 'overview', group: 'workspace' },
  edit: { label: 'Edit Website', shortLabel: 'Editor', icon: 'pencil', group: 'workspace' },
  media: { label: 'Media Library', shortLabel: 'Media', icon: 'media', group: 'workspace' },
  settings: { label: 'Site Settings', shortLabel: 'Settings', icon: 'settings', group: 'workspace' },
  store: { label: 'Shop', shortLabel: 'Shop', icon: 'store', group: 'operations', priority: 1 },
  booking: { label: 'Bookings', shortLabel: 'Bookings', icon: 'booking', group: 'operations', priority: 2 },
  contact: { label: 'Inquiries', shortLabel: 'Inbox', icon: 'contact', group: 'operations', priority: 3 },
  jobs: { label: 'Careers', shortLabel: 'Careers', icon: 'jobs', group: 'operations', priority: 5 },
  blog: { label: 'Articles', shortLabel: 'Blog', icon: 'blog', group: 'content', priority: 6 },
  gallery: { label: 'Gallery', shortLabel: 'Gallery', icon: 'gallery', group: 'content', priority: 7 },
  events: { label: 'Events', shortLabel: 'Events', icon: 'events', group: 'content', priority: 8 },
  login: { label: 'Members', shortLabel: 'Members', icon: 'login', group: 'content', priority: 9 },
  about: { label: 'About', shortLabel: 'About', icon: 'page', group: 'content' }
};

const INLINE_PAGES = [
  { id: 'home', label: 'Home', path: '/' },
  { id: 'hero', label: 'Hero', path: '/hero' },
  { id: 'features', label: 'Features', path: '/features' },
  { id: 'stats', label: 'Stats', path: '/stats' },
  { id: 'testimonials', label: 'Testimonials', path: '/testimonials' },
  { id: 'team', label: 'Team', path: '/team' },
  { id: 'pricing', label: 'Pricing', path: '/pricing' },
  { id: 'faq', label: 'FAQ', path: '/faq' },
  { id: 'about', label: 'About', path: '/about' },
  { id: 'gallery', label: 'Gallery', path: '/gallery' },
  { id: 'contact', label: 'Contact', path: '/contact' },
  { id: 'blog', label: 'Blog', path: '/blog' },
  { id: 'booking', label: 'Booking', path: '/book' },
  { id: 'events', label: 'Events', path: '/events' },
  { id: 'jobs', label: 'Careers', path: '/careers' },
  { id: 'store', label: 'Shop', path: '/shop' },
  { id: 'login', label: 'Account', path: '/login' }
];

function isInlinePageAvailable(page, modules, project = null) {
  const separatePages = Array.isArray(project?.homepageConfig?.separatePages)
    ? project.homepageConfig.separatePages
    : null;
  if (page.id === 'home') {
    return modules.some(
      (m) =>
        m.id !== 'base' &&
        m.id !== 'login' &&
        m.public?.render &&
        (!separatePages || !separatePages.includes(m.id))
    );
  }
  const hasMod = modules.some((m) => m.id === page.id && m.public?.render);
  if (!hasMod) return false;
  if (separatePages && page.id !== 'login') {
    return separatePages.includes(page.id);
  }
  return true;
}

function computeOwnerStats(modules, ctx = null) {
  const badges = {};
  const summaries = {};
  const attention = [];
  const hasMod = (id) => modules.some((m) => m.id === id);

  if (hasMod('store')) {
    const storeMod = modules.find((m) => m.id === 'store');
    const store =
      ctx && typeof storeMod?.shared?.getStoreData === 'function'
        ? storeMod.shared.getStoreData(ctx)
        : readJson(path.join(DATA_DIR, 'store.json'), {});
    const orders = Array.isArray(store.orders) ? store.orders : [];
    const products = Array.isArray(store.products) ? store.products : [];
    const reviews = Array.isArray(store.reviews) ? store.reviews : [];
    const openOrders = orders.filter((o) => o.status === 'pending' || o.status === 'paid' || o.status === 'awaiting_payment');
    const pendingReviews = reviews.filter((r) => !r.approved);
    const count = openOrders.length + pendingReviews.length;
    if (count > 0) badges.store = count;
    summaries.store = `${products.length} product${products.length === 1 ? '' : 's'} · ${orders.length} order${orders.length === 1 ? '' : 's'}`;
    openOrders.slice(0, 4).forEach((o) => {
      attention.push({
        icon: 'store',
        title: `Order from ${o.customerName || 'Customer'}`,
        sub: `${o.id} · ${(o.items || []).length} item(s)`,
        pill: o.status === 'paid' ? 'Ready to ship' : 'Pending',
        tone: o.status === 'paid' ? 'info' : 'warning',
        href: '/manage/store?tab=orders'
      });
    });
    if (pendingReviews.length) {
      attention.push({
        icon: 'store',
        title: `${pendingReviews.length} product review${pendingReviews.length === 1 ? '' : 's'} awaiting moderation`,
        sub: 'Approve or remove customer reviews',
        pill: 'Moderate',
        tone: 'warning',
        href: '/manage/store?tab=reviews'
      });
    }
  }

  if (hasMod('booking')) {
    const bk = readJson(path.join(DATA_DIR, 'booking.json'), {});
    const bookings = Array.isArray(bk.bookings) ? bk.bookings : [];
    const pending = bookings.filter((b) => !b.status || b.status === 'pending');
    if (pending.length > 0) badges.booking = pending.length;
    summaries.booking = `${bookings.length} booking${bookings.length === 1 ? '' : 's'}`;
    pending.slice(0, 3).forEach((b) => {
      attention.push({
        icon: 'booking',
        title: `Booking: ${b.name || 'Client'}`,
        sub: `${b.serviceName || 'Appointment'} · ${b.date || ''} ${b.time || ''}`.trim(),
        pill: 'Confirm',
        tone: 'warning',
        href: '/manage/booking'
      });
    });
  }

  if (hasMod('contact')) {
    const ct = readJson(path.join(DATA_DIR, 'contact.json'), {});
    const subs = Array.isArray(ct.submissions) ? ct.submissions : [];
    if (subs.length > 0) badges.contact = subs.length;
    summaries.contact = `${subs.length} inquir${subs.length === 1 ? 'y' : 'ies'}`;
    subs.slice(0, 3).forEach((s) => {
      attention.push({
        icon: 'contact',
        title: s.subject || `Message from ${s.name || 'Visitor'}`,
        sub: `${s.name || ''} <${s.email || ''}>`.trim(),
        pill: 'Inquiry',
        tone: 'brand',
        href: '/manage/contact'
      });
    });
  }

  if (hasMod('jobs')) {
    const jb = readJson(path.join(DATA_DIR, 'jobs.json'), {});
    const roles = Array.isArray(jb.jobs) ? jb.jobs : [];
    const apps = Array.isArray(jb.applications) ? jb.applications : [];
    const fresh = apps.filter((a) => !a.status || a.status === 'new');
    if (fresh.length > 0) badges.jobs = fresh.length;
    summaries.jobs = `${roles.filter((r) => r.open !== false).length} open role${roles.length === 1 ? '' : 's'} · ${apps.length} applicant${apps.length === 1 ? '' : 's'}`;
    fresh.slice(0, 3).forEach((a) => {
      attention.push({
        icon: 'jobs',
        title: `Applicant: ${a.name || 'Candidate'}`,
        sub: a.jobTitle || 'Open Role',
        pill: 'New',
        tone: 'info',
        href: '/manage/jobs?tab=candidates'
      });
    });
  }

  if (hasMod('blog')) {
    const bl = readJson(path.join(DATA_DIR, 'blog.json'), {});
    const posts = Array.isArray(bl.posts) ? bl.posts : [];
    const pub = posts.filter((p) => p.status === 'published' || (p.published && !p.status)).length;
    summaries.blog = `${pub} published · ${posts.length - pub} draft`;
  }

  if (hasMod('gallery')) {
    const gl = readJson(path.join(DATA_DIR, 'gallery.json'), {});
    const imgs = Array.isArray(gl.images) ? gl.images : [];
    summaries.gallery = `${imgs.length} photo${imgs.length === 1 ? '' : 's'}`;
  }

  if (hasMod('events')) {
    const ev = readJson(path.join(DATA_DIR, 'events.json'), {});
    const list = Array.isArray(ev.events) ? ev.events : [];
    const rsvps = list.reduce((sum, e) => sum + (e.rsvps || []).reduce((s, r) => s + (r.seats || 1), 0), 0);
    summaries.events = `${list.length} event${list.length === 1 ? '' : 's'} · ${rsvps} RSVP${rsvps === 1 ? '' : 's'}`;
  }

  if (hasMod('login')) {
    let userCount = 0;
    try {
      const row = getDb().prepare("SELECT COUNT(*) as c FROM sqlite_master WHERE type='table' AND name='users'").get();
      if (row && row.c > 0) {
        userCount = Number(getDb().prepare('SELECT COUNT(*) as c FROM users').get()?.c || 0);
      }
    } catch {}
    summaries.login = `${userCount} member${userCount === 1 ? '' : 's'}`;
  }

  if (hasMod('pricing')) {
    const pr = readJson(path.join(DATA_DIR, 'pricing.json'), {});
    const tiers = Array.isArray(pr.tiers) ? pr.tiers : [];
    summaries.pricing = `${tiers.length} plan${tiers.length === 1 ? '' : 's'}`;
  }

  if (hasMod('features')) {
    const ft = readJson(path.join(DATA_DIR, 'features.json'), {});
    const items = Array.isArray(ft.items) ? ft.items : [];
    summaries.features = `${items.length} feature${items.length === 1 ? '' : 's'}`;
  }

  if (hasMod('stats')) {
    const st = readJson(path.join(DATA_DIR, 'stats.json'), {});
    const metrics = Array.isArray(st.metrics) ? st.metrics : [];
    summaries.stats = `${metrics.length} metric${metrics.length === 1 ? '' : 's'}`;
  }

  if (hasMod('testimonials')) {
    const ts = readJson(path.join(DATA_DIR, 'testimonials.json'), {});
    const quotes = Array.isArray(ts.quotes) ? ts.quotes : [];
    summaries.testimonials = `${quotes.length} review${quotes.length === 1 ? '' : 's'}`;
  }

  if (hasMod('team')) {
    const tm = readJson(path.join(DATA_DIR, 'team.json'), {});
    const members = Array.isArray(tm.members) ? tm.members : [];
    summaries.team = `${members.length} member${members.length === 1 ? '' : 's'}`;
  }

  if (hasMod('faq')) {
    const fq = readJson(path.join(DATA_DIR, 'faq.json'), {});
    const items = Array.isArray(fq.items) ? fq.items : [];
    summaries.faq = `${items.length} question${items.length === 1 ? '' : 's'}`;
  }

  if (hasMod('about')) {
    const ab = readJson(path.join(DATA_DIR, 'about.json'), {});
    const values = Array.isArray(ab.values) ? ab.values : [];
    summaries.about = `${values.length} value${values.length === 1 ? '' : 's'}`;
  }

  const totalAttention = Object.values(badges).reduce((a, b) => a + Number(b || 0), 0);
  return { badges, summaries, attention, totalAttention };
}

async function renderOwnerShell({
  project,
  modules,
  activeModuleId,
  contentHtml,
  owner,
  req,
  ctx,
  pathname = '/manage'
}) {
  const siteTitle = project.siteSettings?.siteTitle || project.businessDetails?.businessName || project.name || 'Website';
  const monogram = String(siteTitle).trim().slice(0, 2).toUpperCase() || 'BC';
  const logoUrl = project.businessDetails?.brandLogo?.url || '';
  const stats = computeOwnerStats(modules, ctx);

  const workspaceNav = [
    { id: 'overview', href: '/manage', label: 'Overview', shortLabel: 'Home', icon: 'overview', badge: stats.totalAttention || 0 },
    { id: 'edit', href: '/manage/edit', label: 'Edit Website', shortLabel: 'Editor', icon: 'pencil', badge: 0 },
    { id: 'media', href: '/manage/media', label: 'Media', shortLabel: 'Media', icon: 'media', badge: 0 },
    { id: 'settings', href: '/manage/settings', label: 'Site Settings', shortLabel: 'Settings', icon: 'settings', badge: 0 }
  ];

  const installedFeatureMods = modules
    .filter((m) => m.id !== 'base' && m.id !== 'about' && m.owner && typeof m.owner.renderOwnerPage === 'function')
    .map((m) => {
      const meta = OWNER_NAV_META[m.id] || { label: m.manifest.name, shortLabel: m.manifest.name, icon: 'page', group: 'content', priority: 99 };
      return {
        id: m.id,
        href: `/manage/${m.id}`,
        label: meta.label,
        shortLabel: meta.shortLabel || meta.label,
        icon: meta.icon,
        group: meta.group || 'content',
        priority: meta.priority || 50,
        badge: stats.badges[m.id] || 0,
        summary: stats.summaries[m.id] || ''
      };
    });

  const opsNav = installedFeatureMods.filter((m) => m.group === 'operations');
  const contentNav = installedFeatureMods.filter((m) => m.group !== 'operations');

  function renderNavItem(item) {
    const active = activeModuleId === item.id ? ' active' : '';
    const badgeHtml = item.badge > 0 ? `<span class="op-nav-badge">${item.badge}</span>` : '';
    return `<a href="${item.href}" class="op-nav-item${active}" title="${escapeHtml(item.label)}">
      <span class="op-nav-icon">${ownerIcon(item.icon)}</span>
      <span class="op-nav-label">${escapeHtml(item.label)}</span>
      ${badgeHtml}
    </a>`;
  }

  // Phone 5-tab thumb bar: Home + top 2 prioritized modules (falling back to Edit / Settings) + Media + Modules ⊞
  const sortedForMobile = [...installedFeatureMods].sort((a, b) => (b.badge - a.badge) || (a.priority - b.priority));
  const midSlots = sortedForMobile.slice(0, 2);
  if (midSlots.length < 2) midSlots.push({ id: 'edit', href: '/manage/edit', shortLabel: 'Editor', icon: 'pencil', badge: 0 });
  if (midSlots.length < 2) midSlots.push({ id: 'settings', href: '/manage/settings', shortLabel: 'Settings', icon: 'settings', badge: 0 });

  const bottomTabs = [
    { id: 'overview', href: '/manage', shortLabel: 'Home', icon: 'overview', badge: stats.totalAttention || 0 },
    midSlots[0],
    midSlots[1],
    { id: 'media', href: '/manage/media', shortLabel: 'Media', icon: 'media', badge: 0 }
  ];

  const activeMeta = OWNER_NAV_META[activeModuleId] || { label: 'Workspace', icon: 'overview' };

  const commands = [
    ...workspaceNav.map((n) => ({ label: n.label, href: n.href, icon: n.icon, group: 'Workspace' })),
    ...installedFeatureMods.map((n) => ({ label: n.label, href: n.href, icon: n.icon, group: n.group === 'operations' ? 'Operations' : 'Content' })),
    { label: 'Open Public Website', href: '/', icon: 'external', group: 'Quick Action', external: true },
    { label: 'Toggle Portal Dark / Light Theme', action: 'theme', icon: 'moon', group: 'Preferences', keywords: 'dark light theme mode' }
  ];

  const launcherTilesHtml = [...workspaceNav, ...installedFeatureMods].map((item) => {
    const active = activeModuleId === item.id ? ' active' : '';
    const badge = item.badge > 0 ? `<span class="op-launcher-badge">${item.badge}</span>` : '';
    return `<a href="${item.href}" class="op-launcher-tile${active}">
      ${badge}
      <span class="op-squircle">${ownerIcon(item.icon)}</span>
      <span>${escapeHtml(item.shortLabel || item.label)}</span>
    </a>`;
  }).join('');

  return `<!DOCTYPE html>
<html lang="en" class="${OWNER_THEME_MODE === 'dark' ? 'dark' : ''}" data-studio-mode="${OWNER_THEME_MODE}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>${escapeHtml(activeMeta.label)} — ${escapeHtml(siteTitle)}</title>
  <script>
    (function() {
      try {
        var p = localStorage.getItem('bc-op-theme') || 'auto';
        var d = p === 'dark' || (p !== 'light' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
        if (d) { document.documentElement.classList.add('op-dark', 'dark'); document.documentElement.setAttribute('data-op-theme', 'dark'); }
      } catch (e) {}
    })();
  </script>
  <link rel="stylesheet" href="${assetUrl('/theme.css')}" />
  <link rel="stylesheet" href="${assetUrl('/design.css')}" />
  <link rel="stylesheet" href="${assetUrl('/owner.css')}" />
  <style>${OWNER_THEME_CSS}</style>
</head>
<body class="bc-owner-body">
  <div class="op-app" id="op-app">
    <div class="op-rail-backdrop" id="op-rail-backdrop"></div>

    <aside class="op-sidebar" id="op-sidebar" aria-label="Workspace navigation">
      <div class="op-sidebar-head">
        <a href="/manage" class="op-brand-pill" title="${escapeHtml(siteTitle)}">
          <span class="op-brand-mark">${logoUrl ? `<img src="${escapeHtml(logoUrl)}" alt="" />` : escapeHtml(monogram)}</span>
          <span class="op-brand-text">
            <span class="op-brand-name">${escapeHtml(siteTitle)}</span>
            <span class="op-brand-sub"><span class="op-live-dot"></span>Owner OS</span>
          </span>
        </a>
        <a href="/" target="_blank" rel="noopener" class="op-icon-btn op-sidebar-ext" title="Open Public Website">${ownerIcon('external')}</a>
      </div>

      <button type="button" class="op-cmd-trigger" data-op-cmd-open aria-label="Search or jump to">
        <span class="op-cmd-trigger-left">${ownerIcon('search')}<span class="op-cmd-trigger-text">Jump to...</span></span>
        <span class="op-kbd">⌘K</span>
      </button>

      <div class="op-nav-scroll">
        <div class="op-nav-group">
          <div class="op-nav-group-label">Workspace</div>
          <div class="op-nav-list">${workspaceNav.map(renderNavItem).join('')}</div>
        </div>
        ${opsNav.length ? `
        <div class="op-nav-group">
          <div class="op-nav-group-label">Operations</div>
          <div class="op-nav-list">${opsNav.map(renderNavItem).join('')}</div>
        </div>` : ''}
        ${contentNav.length ? `
        <div class="op-nav-group">
          <div class="op-nav-group-label">Content &amp; Access</div>
          <div class="op-nav-list">${contentNav.map(renderNavItem).join('')}</div>
        </div>` : ''}
      </div>

      <div class="op-sidebar-foot">
        <button type="button" class="op-icon-btn" data-op-rail-toggle title="Toggle sidebar">${ownerIcon('sidebar')}</button>
        <button type="button" class="bc-btn bc-btn-ghost bc-btn-sm" data-op-theme-toggle style="gap:5px;">${ownerIcon('moon')}<span class="op-foot-label">Theme</span></button>
        <form method="POST" action="/api/owner/auth-logout" style="margin:0;">
          <button type="submit" class="op-icon-btn" title="Sign Out" aria-label="Sign Out">${ownerIcon('logout')}</button>
        </form>
      </div>
    </aside>

    <div class="op-window">
      <!-- Desktop & Tablet App Topbar -->
      <header class="op-topbar">
        <div class="op-topbar-left">
          <div class="op-topbar-title-wrap">
            <span class="op-topbar-icon">${ownerIcon(activeMeta.icon)}</span>
            <h1 class="op-topbar-title">${escapeHtml(activeMeta.label)}</h1>
          </div>
          <span class="op-topbar-sep" id="op-topbar-sep" style="display:none;"></span>
          <div class="op-topbar-tabs" id="op-topbar-tabs" role="tablist"></div>
        </div>
        <div class="op-topbar-actions" id="op-topbar-actions">
          <a href="/" target="_blank" rel="noopener" class="bc-btn bc-btn-outline bc-btn-sm">${ownerIcon('external')}<span>Live Site</span></a>
        </div>
      </header>

      <!-- Phone Native Frosted App Bar -->
      <header class="op-mobile-bar">
        <div class="op-mobile-bar-left">
          <span class="op-topbar-icon">${ownerIcon(activeMeta.icon)}</span>
          <span class="op-mobile-title">${escapeHtml(activeMeta.label)}</span>
        </div>
        <div class="op-mobile-actions">
          <div id="op-mobile-actions" style="display:inline-flex; align-items:center; gap:6px;"></div>
          <button type="button" class="op-icon-btn" data-op-cmd-open aria-label="Search">${ownerIcon('search')}</button>
        </div>
      </header>
      <div class="op-mobile-tabs-bar" id="op-mobile-tabs" role="tablist"></div>

      <div class="op-workspace" id="op-workspace">
        <main class="bc-owner-main">
          ${contentHtml}
        </main>
      </div>

      <!-- Phone Fixed 5-Tab Bottom Navigation -->
      <nav class="op-bottom-nav" aria-label="Primary mobile navigation">
        ${bottomTabs.map((t) => `
          <a href="${t.href}" class="op-bottom-tab${activeModuleId === t.id ? ' active' : ''}">
            ${t.badge > 0 ? `<span class="op-bottom-dot">${t.badge}</span>` : ''}
            ${ownerIcon(t.icon)}
            <span>${escapeHtml(t.shortLabel || t.label)}</span>
          </a>
        `).join('')}
        <button type="button" class="op-bottom-tab" data-op-open-launcher>
          ${ownerIcon('apps')}
          <span>Modules</span>
        </button>
      </nav>
    </div>
  </div>

  <!-- Phone Squircle Launcher Template -->
  <template id="op-launcher-template">
    <div class="op-launcher-grid">${launcherTilesHtml}</div>
    <div style="display:flex; flex-direction:column; gap:8px; margin-top:6px; padding-top:14px; border-top:1px solid var(--op-border);">
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
        <a href="/" target="_blank" rel="noopener" class="bc-btn bc-btn-outline">${ownerIcon('external')}<span>Live Website</span></a>
        <button type="button" class="bc-btn bc-btn-outline" data-op-launcher-theme>${ownerIcon('moon')}<span>Portal Theme</span></button>
      </div>
      <form method="POST" action="/api/owner/auth-logout" style="margin:0;">
        <button type="submit" class="bc-btn bc-btn-danger bc-btn-full">${ownerIcon('logout')}<span>Sign Out</span></button>
      </form>
    </div>
  </template>

  <!-- Command Palette (⌘K) -->
  <div class="op-cmd-backdrop" id="op-cmd-backdrop" role="dialog" aria-modal="true" aria-label="Command palette">
    <div class="op-cmd-dialog">
      <div class="op-cmd-input-row">
        ${ownerIcon('search')}
        <input id="op-cmd-input" class="op-cmd-input" placeholder="Jump to module, tool, or action..." autocomplete="off" />
        <span class="op-kbd">ESC</span>
      </div>
      <div class="op-cmd-list" id="op-cmd-list"></div>
    </div>
  </div>

  <script>window.__OP_COMMANDS = ${JSON.stringify(commands)};</script>
  <script src="${assetUrl('/owner.js')}"></script>
</body>
</html>`;
}

// --- HTTP Request Handler ---

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = reqUrl.pathname;
    const project = loadProject();

    // Static generated assets (no module loading needed)
    if (pathname === '/theme.css' || pathname === '/design.css' || pathname === '/site.css' || pathname === '/blocks.css' || pathname === '/site.js' || pathname === '/inline-edit.js' || pathname === '/owner.css' || pathname === '/owner.js') {
      const filePath = path.join(PUBLIC_DIR, pathname.slice(1));
      if (fs.existsSync(filePath)) {
        const ext = path.extname(filePath);
        const ct = ext === '.css' ? 'text/css; charset=utf-8' : 'application/javascript; charset=utf-8';
        res.writeHead(200, { 'Content-Type': ct, 'Cache-Control': 'no-cache' });
        return fs.createReadStream(filePath).pipe(res);
      }
    }

    // Owner portal SPA assets
    if (pathname.startsWith('/manage/assets/')) {
      return serveOwnerAsset(res, pathname);
    }

    // Uploaded media (served from the project's public/uploads directory)
    if (pathname.startsWith('/uploads/')) {
      const uploadsRoot = path.join(PUBLIC_DIR, 'uploads');
      const filePath = path.normalize(path.join(PUBLIC_DIR, pathname.slice(1)));
      if (!filePath.startsWith(uploadsRoot + path.sep)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Forbidden');
      }
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(filePath).toLowerCase();
        const mimeMap = {
          '.jpg': 'image/jpeg',
          '.jpeg': 'image/jpeg',
          '.png': 'image/png',
          '.webp': 'image/webp',
          '.gif': 'image/gif',
          '.svg': 'image/svg+xml',
          '.pdf': 'application/pdf',
          '.doc': 'application/msword',
          '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        };
        res.writeHead(200, {
          'Content-Type': mimeMap[ext] || 'application/octet-stream',
          'Cache-Control': 'public, max-age=31536000, immutable'
        });
        return fs.createReadStream(filePath).pipe(res);
      }
    }

    // Owner portal SPA shell (legacy /manage/edit remains available for the visual editor)
    if ((pathname === '/manage' || pathname.startsWith('/manage/')) && !(pathname === '/manage/edit' && reqUrl.searchParams.get('embed') === '1')) {
      return serveOwnerApp(res, project);
    }

    // Owner Auth Endpoints (use /api/owner/auth-login & /manage/sign-in; also accept unauthenticated /api/owner/login)
    if ((pathname === '/api/owner/auth-login' || (pathname === '/api/owner/login' && !getAuthenticatedOwner(req, project))) && req.method === 'POST') {
      const body = await parseBody(req);
      const password = String(body.password || '');
      const valid = verifyPassword(password, project.ownerAuth?.passwordHash);

      if (!valid) {
        if ((req.headers.accept || '').includes('application/json')) {
          return sendJson(res, 401, { error: 'Invalid password' });
        }
        return sendHtml(res, 401, renderOwnerLogin({ project, error: 'Invalid password' }));
      }

      const token = signSession(
        {
          role: project.ownerAuth?.role || 'owner',
          exp: Date.now() + 1000 * 60 * 60 * 24
        },
        project
      );

      const cookieName = getOwnerCookieName(project);
      const isHttps =
        String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase() === 'https' ||
        Boolean(req.socket?.encrypted);
      const secureAttr = isHttps ? '; Secure' : '';
      const setCookies = [
        `${cookieName}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax${secureAttr}`,
        `${LEGACY_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax${secureAttr}; Max-Age=0`
      ];
      if ((req.headers.accept || '').includes('application/json')) {
        return sendJson(res, 200, { ok: true, role: project.ownerAuth?.role || 'owner' }, { 'Set-Cookie': setCookies });
      }
      res.writeHead(302, { Location: '/manage', 'Set-Cookie': setCookies });
      return res.end();
    }

    if (pathname === '/api/owner/auth-logout' && req.method === 'POST') {
      const cookieName = getOwnerCookieName(project);
      const isHttps =
        String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase() === 'https' ||
        Boolean(req.socket?.encrypted);
      const secureAttr = isHttps ? '; Secure' : '';
      const clearCookies = [
        `${cookieName}=; Path=/; HttpOnly; SameSite=Lax${secureAttr}; Max-Age=0`,
        `${LEGACY_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax${secureAttr}; Max-Age=0`
      ];
      res.writeHead(302, { Location: '/manage/sign-in', 'Set-Cookie': clearCookies });
      return res.end();
    }

    // Owner Login Page (fast-path before loading modules)
    if (pathname === '/manage/sign-in') {
      const owner = getAuthenticatedOwner(req, project);
      if (owner) {
        res.writeHead(302, { Location: '/manage' });
        return res.end();
      }
      return sendHtml(res, 200, renderOwnerLogin({ project }));
    }

    const modules = await loadInstalledModules(project);
    const ctx = createModuleContext(project, modules);

    // Health check
    if (pathname === '/health') {
      return sendJson(res, 200, { ok: true, project: project.slug, modules: modules.map((m) => m.id) });
    }

    // Public inline-edit overrides (text & image replacements saved by the owner)
    if (pathname === '/api/public/inline-overrides') {
      const all = readJson(path.join(DATA_DIR, 'inline-overrides.json'), {});
      const p = normalizeInlinePath(reqUrl.searchParams.get('path') || '/');
      return sendJson(res, 200, all[p] || {});
    }

    // Public Module APIs: /api/public/:moduleId/*
    if (pathname.startsWith('/api/public/')) {
      const parts = pathname.split('/').filter(Boolean); // ['api', 'public', moduleId, ...]
      const mod = modules.find((m) => m.id === parts[2]);
      if (mod?.public?.handleApi) {
        const body = req.method === 'POST' || req.method === 'PUT' ? await parseBody(req) : {};
        const result = await mod.public.handleApi({ req, res, reqUrl, pathname, parts, body, ctx });
        if (result !== undefined) {
          return sendJson(res, result.status || 200, result.data ?? result, result.headers || {});
        }
        return;
      }
      return sendJson(res, 404, { error: 'Public module API not found' });
    }

    // Protected Owner APIs: /api/owner/*
    if (pathname.startsWith('/api/owner/')) {
      const owner = getAuthenticatedOwner(req, project);
      if (!owner) {
        return sendJson(res, 401, { error: 'Authentication required' });
      }

      if (pathname === '/api/owner/bootstrap' && req.method === 'GET') {
        const baseMod = modules.find((m) => m.id === 'base');
        const nav = baseMod?.shared?.getEffectiveNavigation ? baseMod.shared.getEffectiveNavigation(ctx) : [];
        const stats = computeOwnerStats(modules, ctx);
        const safeProject = {
          id: project.id,
          name: project.name,
          slug: project.slug,
          siteTitle: project.siteSettings?.siteTitle || project.name,
          tagline: project.siteSettings?.tagline || project.businessDetails?.tagline || '',
          themeMode: project.themeMode || 'auto',
          themeTokens: project.themeTokens || {},
          businessDetails: project.businessDetails || {},
          homepageConfig: project.homepageConfig || { separatePages: [] }
        };
        return sendJson(res, 200, {
          project: safeProject,
          owner: { role: owner.role || 'owner' },
          modules: modules
            .filter((m) => m.id !== 'base')
            .map((m) => ({
              id: m.id,
              name: m.manifest?.name || m.id,
              description: m.manifest?.description || '',
              category: m.manifest?.category || 'content',
              moduleType: m.manifest?.moduleType || 'basic',
              hasOwnerPage: Boolean(m.owner?.renderOwnerPage)
            })),
          nav,
          stats,
          pages: INLINE_PAGES
            .filter((page) => isInlinePageAvailable(page, modules, project))
            .map((page) => ({ id: page.id, label: page.label, path: page.path })),
          mediaCount: collectSiteMedia().length,
          pageCount: INLINE_PAGES.filter((page) => isInlinePageAvailable(page, modules, project)).length
        });
      }

      // Media library
      if (pathname === '/api/owner/media' && req.method === 'GET') {
        return sendJson(res, 200, { media: collectSiteMedia() });
      }
      if (pathname === '/api/owner/media' && req.method === 'POST') {
        const body = await parseBody(req);
        const dataUrl = String(body.dataUrl || '');
        const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
        if (!match) return sendJson(res, 400, { error: 'Invalid image data' });
        const mime = match[1];
        const ext = mediaExtension(mime);
        if (!ext) return sendJson(res, 400, { error: 'Unsupported image type' });
        const buffer = Buffer.from(match[2], 'base64');
        if (!buffer.length) return sendJson(res, 400, { error: 'Empty image' });
        if (buffer.length > 8 * 1024 * 1024) return sendJson(res, 413, { error: 'Image too large (max 8MB)' });
        ensureDir(MEDIA_DIR);
        const stamp = Date.now();
        const random = crypto.randomBytes(4).toString('hex');
        const filename = 'media-' + stamp + '-' + random + '.' + ext;
        fs.writeFileSync(path.join(MEDIA_DIR, filename), buffer);
        const item = {
          id: 'media-' + stamp + '-' + random,
          filename,
          url: mediaPublicUrl(filename),
          name: String(body.name || filename).trim(),
          alt: cleanAltText(body.name || filename, 'Uploaded image'),
          mime,
          size: buffer.length,
          createdAt: new Date().toISOString()
        };
        const media = readMedia();
        media.unshift(item);
        writeMedia(media);
        return sendJson(res, 200, { ok: true, item });
      }
      if (pathname === '/api/owner/media/import' && req.method === 'POST') {
        const body = await parseBody(req);
        const rawUrl = String(body.url || '').trim();
        if (!rawUrl) return sendJson(res, 400, { error: 'Image URL is required' });
        let parsedUrl;
        try {
          parsedUrl = new URL(rawUrl);
        } catch {
          return sendJson(res, 400, { error: 'Invalid image URL' });
        }
        if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
          return sendJson(res, 400, { error: 'Only http and https image URLs are supported' });
        }
        if (parsedUrl.username || parsedUrl.password || isBlockedImportHost(parsedUrl.hostname)) {
          return sendJson(res, 400, { error: 'That image host is not allowed' });
        }

        let remote;
        try {
          remote = await fetch(parsedUrl.toString(), {
            redirect: 'follow',
            signal: AbortSignal.timeout(20000),
            headers: { 'User-Agent': 'ByteCrushedStudio/1.0 (owner media import)' }
          });
        } catch {
          return sendJson(res, 502, { error: 'Could not download that image' });
        }
        if (!remote.ok) {
          return sendJson(res, 502, { error: 'Image download failed (' + remote.status + ')' });
        }
        try {
          const finalUrl = new URL(remote.url || parsedUrl.toString());
          if (isBlockedImportHost(finalUrl.hostname)) {
            return sendJson(res, 400, { error: 'That image host is not allowed' });
          }
        } catch {
          return sendJson(res, 502, { error: 'Invalid image response' });
        }

        const contentType = String(remote.headers.get('content-type') || '')
          .split(';')[0]
          .trim()
          .toLowerCase();
        if (!contentType.startsWith('image/')) {
          return sendJson(res, 415, { error: 'That URL is not an image' });
        }
        const ext = mediaExtension(contentType);
        if (!ext || ext === 'svg') {
          return sendJson(res, 415, { error: 'That image type is not supported' });
        }
        const declaredSize = Number(remote.headers.get('content-length') || 0);
        if (declaredSize > 12 * 1024 * 1024) {
          return sendJson(res, 413, { error: 'Image too large (max 12MB)' });
        }

        let buffer;
        try {
          buffer = Buffer.from(await remote.arrayBuffer());
        } catch {
          return sendJson(res, 502, { error: 'Could not read that image' });
        }
        if (!buffer.length) return sendJson(res, 400, { error: 'Empty image' });
        if (buffer.length > 12 * 1024 * 1024) {
          return sendJson(res, 413, { error: 'Image too large (max 12MB)' });
        }

        ensureDir(MEDIA_DIR);
        const stamp = Date.now();
        const random = crypto.randomBytes(4).toString('hex');
        const filename = 'media-' + stamp + '-' + random + '.' + ext;
        fs.writeFileSync(path.join(MEDIA_DIR, filename), buffer);
        const item = {
          id: 'media-' + stamp + '-' + random,
          filename,
          url: mediaPublicUrl(filename),
          name: String(body.name || 'Stock photo').trim() || 'Stock photo',
          alt: cleanAltText(body.name || 'Stock photo', 'Stock photo'),
          creator: String(body.creator || '').trim(),
          credit: String(body.attribution || body.credit || '').trim(),
          sourceUrl: String(body.sourceUrl || '').trim(),
          license: String(body.license || '').trim(),
          mime: contentType,
          size: buffer.length,
          createdAt: new Date().toISOString()
        };
        const media = readMedia();
        media.unshift(item);
        writeMedia(media);
        return sendJson(res, 200, { ok: true, item });
      }
      if (pathname.startsWith('/api/owner/media/') && (req.method === 'PATCH' || req.method === 'PUT')) {
        const id = decodeURIComponent(pathname.slice('/api/owner/media/'.length));
        if (id.startsWith('site:')) {
          return sendJson(res, 400, { error: 'Built-in site images cannot be changed' });
        }
        const body = await parseBody(req);
        const media = readMedia();
        const item = media.find((m) => m.id === id);
        if (!item) return sendJson(res, 404, { error: 'Media not found' });
        if (body.name !== undefined) {
          item.name = String(body.name || '').trim();
          item.alt = cleanAltText(item.name, item.alt || 'Media image');
        }
        writeMedia(media);
        return sendJson(res, 200, { ok: true, item });
      }
      if (pathname.startsWith('/api/owner/media/') && req.method === 'DELETE') {
        const id = decodeURIComponent(pathname.slice('/api/owner/media/'.length));
        if (id.startsWith('site:')) {
          return sendJson(res, 400, { error: 'Built-in site images cannot be deleted' });
        }
        const media = readMedia();
        const item = media.find((m) => m.id === id);
        if (!item) return sendJson(res, 404, { error: 'Media not found' });
        try { fs.unlinkSync(path.join(MEDIA_DIR, item.filename)); } catch {}
        writeMedia(media.filter((m) => m.id !== id));
        return sendJson(res, 200, { ok: true });
      }

      // Inline editor: save text / image overrides for the current page
      if (pathname === '/api/owner/inline' && req.method === 'POST') {
        const body = await parseBody(req);
        const selector = String(body.selector || '').trim();
        const pagePath = normalizeInlinePath(body.path || '/');
        const kind = body.kind === 'image' ? 'image' : 'text';
        if (!selector || selector.length > 500 || selector.includes('<')) {
          return sendJson(res, 400, { error: 'Invalid selector' });
        }
        const file = path.join(DATA_DIR, 'inline-overrides.json');
        const all = readJson(file, {});
        const pageMap = all[pagePath] || {};
        if (kind === 'image') {
          const value = body.value || {};
          const url = String(value.url || '').trim();
          const alt = autoAltForImage(url, cleanAltText(value.alt, '') || 'Website image');
          if (!url) delete pageMap[selector];
          else pageMap[selector] = { kind: 'image', value: { url, alt } };
        } else {
          const value = String(body.value || '').trim();
          if (!value) delete pageMap[selector];
          else pageMap[selector] = { kind: 'text', value };
        }
        if (Object.keys(pageMap).length) all[pagePath] = pageMap;
        else delete all[pagePath];
        writeJson(file, all);
        return sendJson(res, 200, { ok: true });
      }

      // Owner-editable site settings: basics, contact info, global brand assets
      if (pathname === '/api/owner/settings' && (req.method === 'POST' || req.method === 'PUT')) {
        const body = await parseBody(req);
        const projPath = path.join(__dirname, 'project.json');
        const cur = loadProject();
        const curBiz = cur.businessDetails || {};
        const bizIn = body.businessDetails || {};
        const pick = (a, b, fallback) => (a !== undefined ? a : (b !== undefined ? b : fallback));
        const nextBiz = {
          ...curBiz,
          businessName: String(pick(bizIn.businessName, body.businessName, curBiz.businessName || cur.siteSettings?.siteTitle || cur.name || '')).trim(),
          tagline: String(pick(bizIn.tagline, body.tagline, curBiz.tagline || cur.siteSettings?.tagline || '')).trim(),
          contactEmail: String(pick(bizIn.contactEmail, body.contactEmail, curBiz.contactEmail || '')).trim(),
          contactPhone: String(pick(bizIn.contactPhone, body.contactPhone, curBiz.contactPhone || '')).trim(),
          address: String(pick(bizIn.address, body.address, curBiz.address || '')).trim(),
          openingHours: String(pick(bizIn.openingHours, body.openingHours, curBiz.openingHours || '')).trim(),
          copyrightText: String(pick(bizIn.copyrightText, body.copyrightText, curBiz.copyrightText || '')).trim(),
          brandLogo: {
            url: String(pick(bizIn.brandLogo?.url, body.brandLogoUrl, curBiz.brandLogo?.url || '')).trim(),
            alt: String(pick(bizIn.businessName, body.businessName, curBiz.businessName || cur.siteSettings?.siteTitle || cur.name || '')).trim() || 'Logo',
            includesBrandName: (() => {
              const value = pick(
                bizIn.brandLogo?.includesBrandName,
                body.brandLogoIncludesBrandName,
                curBiz.brandLogo?.includesBrandName
              );
              return value === true || value === 'true' || value === 'yes' || value === 'on';
            })()
          },
          showSocials: bizIn.showSocials !== undefined ? Boolean(bizIn.showSocials) : curBiz.showSocials !== false,
          socialLinks: Array.isArray(bizIn.socialLinks) ? bizIn.socialLinks : (curBiz.socialLinks || [])
        };
        const next = {
          ...cur,
          siteSettings: {
            ...(cur.siteSettings || {}),
            siteTitle: String(pick(body.siteTitle, cur.siteSettings?.siteTitle, cur.name || '')).trim(),
            tagline: String(pick(body.tagline, cur.siteSettings?.tagline, nextBiz.tagline || '')).trim()
          },
          businessDetails: nextBiz,
          themeTokens:
            body.themeTokens && typeof body.themeTokens === 'object'
              ? { ...(cur.themeTokens || {}), ...body.themeTokens }
              : (cur.themeTokens || {}),
          themeMode:
            body.themeMode === 'light' || body.themeMode === 'dark' || body.themeMode === 'auto'
              ? body.themeMode
              : (cur.themeMode === 'light' || cur.themeMode === 'dark' || cur.themeMode === 'auto' ? cur.themeMode : 'auto'),
          updatedAt: new Date().toISOString()
        };
        writeJson(projPath, next);

        const baseFile = path.join(DATA_DIR, 'base.json');
        if (fs.existsSync(baseFile)) {
          const baseData = readJson(baseFile, {});
          writeJson(baseFile, {
            ...baseData,
            header: {
              ...(baseData.header || {}),
              brandName: nextBiz.businessName,
              brandLogo: nextBiz.brandLogo
            },
            footer: {
              ...(baseData.footer || {}),
              brandDescription: nextBiz.tagline,
              contactEmail: nextBiz.contactEmail,
              contactPhone: nextBiz.contactPhone,
              address: nextBiz.address,
              copyrightText: nextBiz.copyrightText,
              showSocials: nextBiz.showSocials,
              socialLinks: nextBiz.socialLinks
            }
          });
        }

        const contactFile = path.join(DATA_DIR, 'contact.json');
        if (fs.existsSync(contactFile)) {
          const contactData = readJson(contactFile, {});
          writeJson(contactFile, {
            ...contactData,
            settings: {
              ...(contactData.settings || {}),
              contactEmail: nextBiz.contactEmail,
              contactPhone: nextBiz.contactPhone,
              address: nextBiz.address,
              openingHours: nextBiz.openingHours
            }
          });
        }

        return sendJson(res, 200, { ok: true, siteSettings: next.siteSettings, businessDetails: nextBiz, themeTokens: next.themeTokens, themeMode: next.themeMode });
      }

      const parts = pathname.split('/').filter(Boolean); // ['api', 'owner', moduleId, ...]
      const mod = modules.find((m) => m.id === parts[2]);
      if (mod?.owner?.handleApi) {
        const body = req.method === 'POST' || req.method === 'PUT' || req.method === 'DELETE' ? await parseBody(req) : {};
        const result = await mod.owner.handleApi({ req, res, pathname, parts, body, ctx, owner });
        if (result !== undefined) {
          return sendJson(res, result.status || 200, result.data ?? result);
        }
        return;
      }
      return sendJson(res, 404, { error: 'Owner module API not found' });
    }

    // Protected Owner Management Routes: /manage*
    if (pathname === '/manage' || pathname.startsWith('/manage/')) {
      const owner = getAuthenticatedOwner(req, project);
      if (!owner) {
        res.writeHead(302, { Location: '/manage/sign-in' });
        return res.end();
      }

      const subPath = pathname.replace(/^\/manage\/?/, '');
      const segment = subPath.split('/')[0] || 'overview';

      // /manage/base -> /manage/settings
      if (segment === 'base') {
        res.writeHead(302, { Location: '/manage/settings' });
        return res.end();
      }

      // /manage/about -> deep-link directly to About in Visual Editor
      if (segment === 'about') {
        res.writeHead(302, { Location: '/manage/edit?page=/about' });
        return res.end();
      }

      // Overview / Command Center (/manage)
      if (!subPath || segment === 'overview') {
        const stats = computeOwnerStats(modules, ctx);
        const siteTitle = project.siteSettings?.siteTitle || project.businessDetails?.businessName || project.name || 'Website';
        const mediaCount = collectSiteMedia().length;
        const featureMods = modules.filter((m) => m.id !== 'base' && m.id !== 'about' && m.owner?.renderOwnerPage);
        const pageCount = INLINE_PAGES.filter((p) => isInlinePageAvailable(p, modules)).length;

        const quickActions = [
          { label: 'Edit Pages', href: '/manage/edit', icon: 'pencil' },
          { label: 'Upload Media', href: '/manage/media', icon: 'upload' },
          ...(modules.some((m) => m.id === 'store') ? [{ label: 'New Product', href: '/manage/store?tab=products&new=1', icon: 'store' }] : []),
          ...(modules.some((m) => m.id === 'blog') ? [{ label: 'Write Article', href: '/manage/blog?new=1', icon: 'blog' }] : []),
          { label: 'Site Settings', href: '/manage/settings', icon: 'settings' }
        ];

        const attentionHtml = stats.attention.length
          ? `<div class="op-list">
              ${stats.attention.map((item) => `
                <a href="${item.href}" class="op-list-row">
                  <span class="op-avatar">${ownerIcon(item.icon)}</span>
                  <span class="op-row-main">
                    <span class="op-row-title"><span class="op-row-title-text">${escapeHtml(item.title)}</span></span>
                    <span class="op-row-sub">${escapeHtml(item.sub)}</span>
                  </span>
                  <span class="op-row-end">
                    <span class="op-pill op-pill-${escapeHtml(item.tone || 'brand')}">${escapeHtml(item.pill)}</span>
                    ${ownerIcon('chevronRight', 'op-row-chevron')}
                  </span>
                </a>
              `).join('')}
            </div>`
          : `<div class="op-surface op-empty" style="margin-bottom:0;">
              <span class="op-empty-icon">${ownerIcon('check')}</span>
              <h3>Everything is up to date</h3>
              <p>Incoming orders, bookings, inquiries, and applications will appear here as soon as they arrive.</p>
            </div>`;

        const modulesListHtml = featureMods.length
          ? `<div class="op-list">
              ${featureMods.map((m) => {
                const meta = OWNER_NAV_META[m.id] || { label: m.manifest.name, icon: 'page' };
                const badge = stats.badges[m.id] || 0;
                const sum = stats.summaries[m.id] || m.manifest.description || '';
                return `<a href="/manage/${m.id}" class="op-list-row">
                  <span class="op-avatar">${ownerIcon(meta.icon)}</span>
                  <span class="op-row-main">
                    <span class="op-row-title"><span class="op-row-title-text">${escapeHtml(meta.label)}</span></span>
                    <span class="op-row-sub">${escapeHtml(sum)}</span>
                  </span>
                  <span class="op-row-end">
                    ${badge > 0 ? `<span class="op-pill op-pill-brand">${badge}</span>` : ''}
                    ${ownerIcon('chevronRight', 'op-row-chevron')}
                  </span>
                </a>`;
              }).join('')}
            </div>`
          : `<div class="op-surface"><p class="bc-muted" style="margin:0;">No additional feature modules installed.</p></div>`;

        const contentHtml = `
          <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; margin-bottom:16px;">
            <div>
              <div class="bc-muted" style="font-size:11.5px; font-weight:600; text-transform:uppercase; letter-spacing:0.06em;">Website Management Overview</div>
              <h2 style="margin:2px 0 0; font-size:20px; font-weight:700; letter-spacing:-0.02em;">${escapeHtml(siteTitle)}</h2>
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              ${quickActions.slice(0, 4).map((a) => `<a href="${a.href}" class="bc-btn bc-btn-outline bc-btn-sm">${ownerIcon(a.icon)}<span>${escapeHtml(a.label)}</span></a>`).join('')}
            </div>
          </div>

          <div class="op-kpi-grid">
            <div class="op-kpi-card">
              <div class="op-kpi-top"><span>Needs Attention</span>${ownerIcon('overview')}</div>
              <div class="op-kpi-val">${stats.totalAttention}</div>
              <div class="op-kpi-sub">${stats.totalAttention === 0 ? 'All queues clear' : 'Actionable items'}</div>
            </div>
            <a href="/manage/edit" class="op-kpi-card">
              <div class="op-kpi-top"><span>Live Pages</span>${ownerIcon('pencil')}</div>
              <div class="op-kpi-val">${pageCount}</div>
              <div class="op-kpi-sub">Tap to edit visually</div>
            </a>
            <a href="/manage/media" class="op-kpi-card">
              <div class="op-kpi-top"><span>Media Assets</span>${ownerIcon('media')}</div>
              <div class="op-kpi-val">${mediaCount}</div>
              <div class="op-kpi-sub">Photos &amp; graphics</div>
            </a>
            <a href="/manage/settings" class="op-kpi-card">
              <div class="op-kpi-top"><span>Active Modules</span>${ownerIcon('apps')}</div>
              <div class="op-kpi-val">${featureMods.length}</div>
              <div class="op-kpi-sub">Settings &amp; brand</div>
            </a>
          </div>

          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(310px, 1fr)); gap:18px; align-items:start;">
            <div>
              <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:9px;">
                <strong style="font-size:13px;">Action Queue</strong>
                ${stats.totalAttention > 0 ? `<span class="op-pill op-pill-warning">${stats.totalAttention} pending</span>` : ''}
              </div>
              ${attentionHtml}
            </div>
            <div>
              <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:9px;">
                <strong style="font-size:13px;">Modules &amp; Workspaces</strong>
                <a href="/manage/settings" class="bc-link" style="font-size:12px;">Appearance &amp; Nav →</a>
              </div>
              ${modulesListHtml}
            </div>
          </div>
          <script>
            document.addEventListener('DOMContentLoaded', function() {
              if (window.bcMountTopbar) {
                window.bcMountTopbar({
                  actionsHtml: '<a href="/manage/edit" class="bc-btn bc-btn-primary bc-btn-sm">' + window.bcIcon('pencil') + '<span>Edit Website</span></a><a href="/" target="_blank" rel="noopener" class="bc-btn bc-btn-outline bc-btn-sm">' + window.bcIcon('external') + '<span>Live Site</span></a>',
                  mobileActionsHtml: '<a href="/manage/edit" class="op-icon-btn" title="Edit Website">' + window.bcIcon('pencil') + '</a><a href="/" target="_blank" rel="noopener" class="op-icon-btn" title="Live Site">' + window.bcIcon('external') + '</a>'
                });
              }
            });
          </script>
        `;
        return sendHtml(res, 200, await renderOwnerShell({
          project,
          modules,
          activeModuleId: 'overview',
          contentHtml,
          owner,
          req,
          ctx,
          pathname
        }));
      }

      // Site Settings: appearance and navigation only. All site text, logos,
      // contact details, and social links are edited in Edit Website.
      if (segment === 'settings') {
        const currentThemeMode =
          project.themeMode === 'light' || project.themeMode === 'dark' ? project.themeMode : 'auto';
        const baseMod = modules.find((m) => m.id === 'base');
        const autoNav = baseMod?.shared?.getEffectiveNavigation ? baseMod.shared.getEffectiveNavigation(ctx) : [];
        const contentHtml = `
          <form id="bc-settings-form" style="max-width:780px; margin:0 auto;">
            <div data-op-tab-panel="appearance" class="op-surface">
              <div style="display:flex; flex-wrap:wrap; align-items:flex-start; justify-content:space-between; gap:12px; margin-bottom:14px;">
                <div>
                  <h2 style="margin:0; font-size:15.5px;">Appearance &amp; Navigation</h2>
                  <p class="bc-muted" style="margin:3px 0 0; font-size:12.5px;">Visitor colour mode and the auto-generated site navigation.</p>
                </div>
                <a href="/manage/edit" class="bc-btn bc-btn-outline bc-btn-sm">${ownerIcon('pencil')}<span>Site Text &amp; Images</span></a>
              </div>
              <div class="bc-form">
                <div class="op-grid-3" id="op-theme-cards">
                  ${[
                    { id: 'auto', title: 'Auto (System)', desc: 'Matches visitor device' },
                    { id: 'light', title: 'Light Mode', desc: 'Always bright surfaces' },
                    { id: 'dark', title: 'Dark Mode', desc: 'Always dark surfaces' }
                  ].map((opt) => `
                    <label style="border:1.5px solid ${currentThemeMode === opt.id ? 'var(--op-brand)' : 'var(--op-border)'}; background:${currentThemeMode === opt.id ? 'var(--op-brand-soft)' : 'var(--op-bg-subtle)'}; border-radius:var(--op-radius); padding:12px; cursor:pointer; display:flex; flex-direction:column; gap:3px;" data-theme-card="${opt.id}">
                      <div style="display:flex; align-items:center; justify-content:space-between;">
                        <strong style="font-size:13px;">${opt.title}</strong>
                        <input type="radio" name="themeMode" value="${opt.id}" ${currentThemeMode === opt.id ? 'checked' : ''} />
                      </div>
                      <span class="bc-muted" style="font-size:11.5px;">${opt.desc}</span>
                    </label>
                  `).join('')}
                </div>

                ${autoNav.length ? `
                <div style="margin-top:8px; padding:13px; border:1px solid var(--op-border); border-radius:var(--op-radius); background:var(--op-bg-subtle);">
                  <div style="font-size:12px; font-weight:600; margin-bottom:8px;">Auto-Generated Header &amp; Footer Navigation</div>
                  <div style="display:flex; flex-wrap:wrap; gap:6px;">
                    ${autoNav.map((n, i) => `<span class="op-pill">${i + 1}. ${escapeHtml(n.label)} <span class="bc-muted op-mono" style="font-size:10.5px;">${escapeHtml(n.href)}</span></span>`).join('')}
                  </div>
                </div>` : ''}

                <div style="margin-top:8px; padding:13px; border:1px solid var(--op-border); border-radius:var(--op-radius); background:var(--op-bg-subtle);">
                  <div style="font-size:12.5px; font-weight:600; margin-bottom:3px;">Site text, logo, and contact details</div>
                  <p class="bc-muted" style="margin:0; font-size:12px;">These are edited in <strong>Edit Website → Site Text &amp; Images</strong>, alongside page headings, copy, and images.</p>
                </div>
              </div>
            </div>
          </form>

          <script>
            document.addEventListener('DOMContentLoaded', function() {
              var form = document.getElementById('bc-settings-form');
              window.bcMountTopbar({
                actionsHtml: '<button type="button" id="op-save-settings-top" class="bc-btn bc-btn-primary bc-btn-sm">' + window.bcIcon('check') + '<span>Save Appearance</span></button>',
                mobileActionsHtml: '<button type="button" id="op-save-settings-mob" class="bc-btn bc-btn-primary bc-btn-sm">Save</button>'
              });

              document.querySelectorAll('[data-theme-card]').forEach(function(card) {
                card.addEventListener('click', function() {
                  var id = card.getAttribute('data-theme-card');
                  document.querySelectorAll('[data-theme-card]').forEach(function(c) {
                    var on = c.getAttribute('data-theme-card') === id;
                    c.style.borderColor = on ? 'var(--op-brand)' : 'var(--op-border)';
                    c.style.background = on ? 'var(--op-brand-soft)' : 'var(--op-bg-subtle)';
                  });
                });
              });

              async function saveSettings() {
                var fd = new FormData(form);
                try {
                  await window.bcOwnerFetch('/api/owner/settings', 'POST', { themeMode: fd.get('themeMode') });
                  window.bcToast('Appearance saved');
                } catch (err) {
                  window.bcToast.error(err.message || 'Save failed');
                }
              }

              form.addEventListener('submit', function(e) { e.preventDefault(); saveSettings(); });
              var topBtn = document.getElementById('op-save-settings-top');
              var mobBtn = document.getElementById('op-save-settings-mob');
              if (topBtn) topBtn.addEventListener('click', saveSettings);
              if (mobBtn) mobBtn.addEventListener('click', saveSettings);
            });
          </script>
        `;
        return sendHtml(
          res,
          200,
          await renderOwnerShell({
            project,
            modules,
            activeModuleId: 'settings',
            contentHtml,
            owner,
            req,
            ctx,
            pathname
          })
        );
      }

      // Media Library — Unlocked across Desktop, Tablet, and Phone!
      if (segment === 'media') {
        const contentHtml = `
          <input type="file" id="bc-media-upload" accept="image/*" multiple style="display:none;" />

          <div data-op-tab-panel="library">
            <div class="op-toolbar">
              <div class="op-toolbar-left">
                <div class="op-filter-pills" id="op-media-filters">
                  <button type="button" class="op-filter-pill active" data-mfilter="all">All Assets</button>
                  <button type="button" class="op-filter-pill" data-mfilter="library">Uploaded</button>
                  <button type="button" class="op-filter-pill" data-mfilter="site">Site &amp; Placeholders</button>
                </div>
              </div>
              <div class="op-toolbar-right">
                <div class="op-search-box">
                  ${ownerIcon('search')}
                  <input id="bc-media-search" class="bc-input" placeholder="Search images..." />
                </div>
              </div>
            </div>
            <div id="bc-media-grid" class="bc-media-grid op-photo-grid-mobile"></div>
          </div>

          <div data-op-tab-panel="stock" style="display:none;">
            <div class="op-surface">
              <div class="bc-media-toolbar" style="margin-bottom:8px;">
                <input id="op-stock-q" class="bc-input" placeholder="Search commercial-ready stock photos (e.g. architecture, office, food)..." />
                <button type="button" id="op-stock-go" class="bc-btn bc-btn-primary">Search Openverse</button>
              </div>
              <p class="bc-media-note">Tap any photo below to import a local high-resolution copy directly into your Media Library.</p>
              <div id="op-stock-status" class="bc-media-status" style="margin:6px 0;"></div>
              <div id="op-stock-grid" class="bc-media-grid"></div>
            </div>
          </div>

          <script>
            document.addEventListener('DOMContentLoaded', function() {
              var media = [];
              var sourceFilter = 'all';
              var searchEl = document.getElementById('bc-media-search');
              var gridEl = document.getElementById('bc-media-grid');
              var uploadEl = document.getElementById('bc-media-upload');
              var esc = window.bcEscapeHtml;

              var topbar = window.bcMountTopbar({
                tabs: [
                  { id: 'library', label: 'Library', count: '' },
                  { id: 'stock', label: 'Free Stock Photos' }
                ],
                actionsHtml: '<button type="button" id="op-media-up-btn" class="bc-btn bc-btn-primary bc-btn-sm">' + window.bcIcon('upload') + '<span>Upload Images</span></button>',
                mobileActionsHtml: '<button type="button" id="op-media-up-mob" class="bc-btn bc-btn-primary bc-btn-sm">' + window.bcIcon('plus') + '<span>Upload</span></button>'
              });

              document.getElementById('op-media-up-btn')?.addEventListener('click', function() { uploadEl.click(); });
              document.getElementById('op-media-up-mob')?.addEventListener('click', function() { uploadEl.click(); });

              function fmtBytes(bytes) {
                var n = Number(bytes || 0);
                if (!n) return '';
                if (n < 1024) return n + ' B';
                if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
                return (n / (1024 * 1024)).toFixed(1) + ' MB';
              }

              function visible() {
                var q = String(searchEl.value || '').trim().toLowerCase();
                return media.filter(function(item) {
                  var isBuiltin = Boolean(item.builtin || item.source === 'placeholder' || item.source === 'site');
                  if (sourceFilter === 'library' && isBuiltin) return false;
                  if (sourceFilter === 'site' && !isBuiltin) return false;
                  if (!q) return true;
                  return (item.name || '').toLowerCase().includes(q) || (item.alt || '').toLowerCase().includes(q);
                });
              }

              function render() {
                topbar.updateCount('library', media.length);
                var items = visible();
                if (!items.length) {
                  gridEl.innerHTML = '<div class="op-surface op-empty" style="grid-column:1/-1;"><span class="op-empty-icon">' + window.bcIcon('media') + '</span><h3>No images in this view</h3><p>Upload photos from your device or import commercial-use photography from Free Stock Photos.</p></div>';
                  return;
                }
                gridEl.innerHTML = items.map(function(item) {
                  var tag = item.source === 'placeholder' ? 'Placeholder' : (item.source === 'site' ? 'Site asset' : (fmtBytes(item.size) || 'Uploaded'));
                  return '<button type="button" class="bc-media-card" data-mid="' + esc(item.id) + '">' +
                    '<span class="bc-media-thumb"><img src="' + esc(window.bcAssetUrl(item.url)) + '" alt="' + esc(item.alt || '') + '" loading="lazy" /></span>' +
                    '<span class="bc-media-pick-name">' + esc(item.name || 'Image') + '</span>' +
                    '<span class="bc-stock-meta">' + esc(tag) + '</span>' +
                  '</button>';
                }).join('');
              }

              function openAssetInspector(item) {
                if (!item) return;
                var builtin = Boolean(item.builtin || item.source === 'placeholder' || item.source === 'site');
                var metaText = [item.mime || 'Image', fmtBytes(item.size), item.creator ? ('By ' + item.creator) : ''].filter(Boolean).join(' · ');
                window.bcDrawer.open({
                  title: item.name || 'Image Details',
                  subtitle: metaText || (builtin ? 'Built-in site asset' : 'Uploaded media'),
                  html:
                    '<div style="border-radius:var(--op-radius); overflow:hidden; border:1px solid var(--op-border); background:var(--op-bg-muted); max-height:300px; display:flex; align-items:center; justify-content:center;">' +
                      '<img src="' + esc(window.bcAssetUrl(item.url)) + '" alt="' + esc(item.alt || '') + '" style="max-width:100%; max-height:300px; object-fit:contain; display:block;" />' +
                    '</div>' +
                    (builtin
                      ? '<div class="op-pill" style="align-self:flex-start;">Built-in Asset (read-only)</div>'
                      : '<label class="bc-label"><span>Image Name &amp; Alt Description</span><input id="op-ins-name" class="bc-input" value="' + esc(item.name || '') + '" /></label>') +
                    '<label class="bc-label"><span>Asset URL</span><div style="display:flex; gap:6px;"><input class="bc-input op-mono" readonly value="' + esc(item.url) + '" style="font-size:12px;" /><button type="button" class="bc-btn bc-btn-outline" id="op-ins-copy">' + window.bcIcon('copy') + '<span>Copy</span></button></div></label>',
                  footerHtml:
                    (!builtin ? '<button type="button" class="bc-btn bc-btn-danger" id="op-ins-del" style="margin-right:auto;">' + window.bcIcon('trash') + '<span>Delete</span></button>' : '') +
                    (!item.external ? '<button type="button" class="bc-btn bc-btn-outline" id="op-ins-crop">' + window.bcIcon('crop') + '<span>Crop &amp; Adjust</span></button>' : '') +
                    (!builtin ? '<button type="button" class="bc-btn bc-btn-primary" id="op-ins-save">Save Name</button>' : '<button type="button" class="bc-btn bc-btn-primary" id="op-ins-done">Done</button>'),
                  onMount: function(body, foot) {
                    body.querySelector('#op-ins-copy')?.addEventListener('click', async function() {
                      try {
                        await navigator.clipboard.writeText(location.origin + item.url);
                        window.bcToast('Image URL copied');
                      } catch (_) { window.bcToast(item.url); }
                    });
                    foot.querySelector('#op-ins-done')?.addEventListener('click', function() { window.bcDrawer.close(); });
                    foot.querySelector('#op-ins-crop')?.addEventListener('click', function() {
                      window.bcOpenImageEditor({
                        url: window.bcAssetUrl(item.url),
                        name: item.name || 'image',
                        onSaved: function(newItem) {
                          media.unshift(newItem);
                          render();
                          openAssetInspector(newItem);
                        }
                      });
                    });
                    foot.querySelector('#op-ins-save')?.addEventListener('click', async function() {
                      var nextName = body.querySelector('#op-ins-name').value.trim();
                      try {
                        var res = await window.bcOwnerFetch('/api/owner/media/' + encodeURIComponent(item.id), 'PATCH', { name: nextName });
                        if (res.item) { item.name = res.item.name; item.alt = res.item.alt; }
                        render();
                        window.bcDrawer.close();
                        window.bcToast('Image renamed');
                      } catch (err) { window.bcToast.error(err.message || 'Could not rename'); }
                    });
                    foot.querySelector('#op-ins-del')?.addEventListener('click', async function() {
                      var ok = await window.bcConfirm({ title: 'Delete Image?', message: 'Remove "' + (item.name || 'this image') + '" from your Media Library?', confirmText: 'Delete Image', danger: true });
                      if (!ok) return;
                      try {
                        await window.bcOwnerFetch('/api/owner/media/' + encodeURIComponent(item.id), 'DELETE');
                        media = media.filter(function(m) { return m.id !== item.id; });
                        render();
                        window.bcDrawer.close();
                        window.bcToast('Image deleted');
                      } catch (err) { window.bcToast.error(err.message || 'Delete failed'); }
                    });
                  }
                });
              }

              document.getElementById('op-media-filters').addEventListener('click', function(e) {
                var pill = e.target.closest('[data-mfilter]');
                if (!pill) return;
                sourceFilter = pill.getAttribute('data-mfilter');
                document.querySelectorAll('[data-mfilter]').forEach(function(b) { b.classList.toggle('active', b === pill); });
                render();
              });

              searchEl.addEventListener('input', render);
              gridEl.addEventListener('click', function(e) {
                var card = e.target.closest('[data-mid]');
                if (!card) return;
                var found = media.find(function(m) { return m.id === card.getAttribute('data-mid'); });
                if (found) openAssetInspector(found);
              });

              uploadEl.addEventListener('change', async function() {
                var files = Array.prototype.slice.call(uploadEl.files || []);
                if (!files.length) return;
                window.bcToast('Uploading ' + files.length + ' image' + (files.length === 1 ? '' : 's') + '...');
                try {
                  for (var i = 0; i < files.length; i++) {
                    var item = await window.bcMediaUpload(files[i]);
                    media.unshift(item);
                  }
                  uploadEl.value = '';
                  topbar.setTab('library');
                  render();
                  window.bcToast('Upload complete');
                } catch (err) { window.bcToast.error(err.message || 'Upload failed'); }
              });

              // Stock photo tab
              var stockQ = document.getElementById('op-stock-q');
              var stockGo = document.getElementById('op-stock-go');
              var stockStatus = document.getElementById('op-stock-status');
              var stockGrid = document.getElementById('op-stock-grid');
              var stockList = [];
              var importing = false;

              async function runStockSearch() {
                var q = String(stockQ.value || '').trim();
                if (!q) { stockQ.focus(); return; }
                stockGo.disabled = true;
                stockStatus.textContent = 'Searching Openverse...';
                try {
                  var res = await fetch('https://api.openverse.org/v1/images/?q=' + encodeURIComponent(q) + '&page_size=16&license_type=commercial,modification&mature=false');
                  var data = await res.json();
                  stockList = (data.results || []).filter(function(i) { return i && (i.thumbnail || i.url); });
                  stockGrid.innerHTML = stockList.map(function(item, idx) {
                    return '<button type="button" class="bc-media-pick" data-simport="' + idx + '">' +
                      '<span class="bc-media-pick-thumb"><img src="' + esc(item.thumbnail || item.url) + '" alt="' + esc(item.title || '') + '" loading="lazy" /></span>' +
                      '<span class="bc-media-pick-name">' + esc(item.title || 'Stock photo') + '</span>' +
                      '<span class="bc-stock-meta">' + esc(item.creator || 'Openverse') + '</span>' +
                    '</button>';
                  }).join('');
                  stockStatus.textContent = stockList.length ? 'Tap any result to import it into your library.' : 'No stock photos found.';
                } catch (_) {
                  stockStatus.textContent = 'Could not reach Openverse.';
                } finally {
                  stockGo.disabled = false;
                }
              }
              stockGo.addEventListener('click', runStockSearch);
              stockQ.addEventListener('keydown', function(e) { if (e.key === 'Enter') { e.preventDefault(); runStockSearch(); } });
              stockGrid.addEventListener('click', async function(e) {
                var btn = e.target.closest('[data-simport]');
                if (!btn || importing) return;
                var item = stockList[Number(btn.getAttribute('data-simport'))];
                if (!item) return;
                importing = true;
                window.bcToast('Importing photo...');
                try {
                  var res = await window.bcOwnerFetch('/api/owner/media/import', 'POST', {
                    url: item.url,
                    name: item.title || 'Stock photo',
                    creator: item.creator || '',
                    attribution: item.attribution || '',
                    sourceUrl: item.foreign_landing_url || '',
                    license: [item.license, item.license_version].filter(Boolean).join(' ')
                  });
                  media.unshift(res.item);
                  render();
                  topbar.setTab('library');
                  window.bcToast('Photo added to Media Library');
                } catch (err) {
                  window.bcToast.error(err.message || 'Import failed');
                } finally {
                  importing = false;
                }
              });

              (async function load() {
                try {
                  var res = await fetch('/api/owner/media');
                  var data = await res.json();
                  media = data.media || [];
                  render();
                } catch (_) {
                  gridEl.innerHTML = '<p class="bc-muted">Could not load media library.</p>';
                }
              })();
            });
          </script>
        `;
        return sendHtml(
          res,
          200,
          await renderOwnerShell({
            project,
            modules,
            activeModuleId: 'media',
            contentHtml,
            owner,
            req,
            ctx,
            pathname
          })
        );
      }

      // Edit Website: Full Live Studio Canvas on Desktop & Tablet (>= 768px) + Native Quick-Editor Sheets on Phone (< 768px)
      if (segment === 'edit') {
        const pages = INLINE_PAGES.filter((p) => isInlinePageAvailable(p, modules));
        if (!pages.length) {
          return sendHtml(res, 200, await renderOwnerShell({
            project,
            modules,
            activeModuleId: 'edit',
            contentHtml: '<div class="op-surface op-empty"><h3>Nothing to edit yet</h3><p>Install a module with a public page to edit it here.</p></div>',
            owner,
            req,
            ctx,
            pathname
          }));
        }
        const requestedPage = reqUrl.searchParams.get('page') || '';
        const initialPage = pages.some((p) => p.path === requestedPage) ? requestedPage : pages[0].path;
        const pageOptions = pages
          .map((p) => `<option value="${escapeHtml(p.path)}" ${p.path === initialPage ? 'selected' : ''}>${escapeHtml(p.label)} (${escapeHtml(p.path)})</option>`)
          .join('');

        // Gather structured quick-edit schemas for Phone (< 768px) so phone owners can edit copy & images cleanly!
        const phonePageCards = pages.map((p) => {
          const meta = OWNER_NAV_META[p.id] || { label: p.label, icon: 'page' };
          return { id: p.id, label: p.label, path: p.path, icon: meta.icon };
        });
        const phoneEditableData = {};
        if (modules.some((m) => m.id === 'contact')) phoneEditableData.contact = readJson(path.join(DATA_DIR, 'contact.json'), {}).settings || {};
        if (modules.some((m) => m.id === 'blog')) {
          const bl = readJson(path.join(DATA_DIR, 'blog.json'), {});
          phoneEditableData.blog = { blogEyebrow: bl.blogEyebrow || '', blogTitle: bl.blogTitle || '', blogDescription: bl.blogDescription || '' };
        }
        if (modules.some((m) => m.id === 'gallery')) {
          const gl = readJson(path.join(DATA_DIR, 'gallery.json'), {});
          phoneEditableData.gallery = { galleryEyebrow: gl.galleryEyebrow || '', galleryTitle: gl.galleryTitle || '', galleryDescription: gl.galleryDescription || '' };
        }
        if (modules.some((m) => m.id === 'booking')) phoneEditableData.booking = readJson(path.join(DATA_DIR, 'booking.json'), {}).settings || {};
        if (modules.some((m) => m.id === 'login')) phoneEditableData.login = readJson(path.join(DATA_DIR, 'login.json'), {}).settings || {};
        const siteDetails = {
          siteTitle: project.siteSettings?.siteTitle || project.name || '',
          businessName:
            project.businessDetails?.businessName ||
            project.siteSettings?.siteTitle ||
            project.name ||
            '',
          tagline: project.siteSettings?.tagline || project.businessDetails?.tagline || '',
          copyrightText: project.businessDetails?.copyrightText || '',
          contactEmail: project.businessDetails?.contactEmail || '',
          contactPhone: project.businessDetails?.contactPhone || '',
          address: project.businessDetails?.address || '',
          openingHours: project.businessDetails?.openingHours || '',
          showSocials: project.businessDetails?.showSocials !== false,
          brandLogo: {
            url: project.businessDetails?.brandLogo?.url || '',
            includesBrandName: Boolean(project.businessDetails?.brandLogo?.includesBrandName)
          },
          socialLinks: Array.isArray(project.businessDetails?.socialLinks)
            ? project.businessDetails.socialLinks
            : []
        };

        const contentHtml = `
          <!-- Phone (< 768px): Native Page & Section Quick-Edit Workspace -->
          <div class="op-phone-only">
            <div class="op-surface" style="margin-bottom:12px; padding:14px;">
              <div style="font-weight:700; font-size:14.5px; margin-bottom:3px;">Pages &amp; Sections</div>
              <p class="bc-muted" style="margin:0 0 10px; font-size:12.5px;">Tap a page to edit headings, copy, and image slots, or open the full interactive canvas on a tablet or desktop.</p>
              <button type="button" id="op-phone-site-details" class="bc-btn bc-btn-outline bc-btn-sm">${ownerIcon('settings')}<span>Site Text &amp; Images</span></button>
            </div>
            <div class="op-list" id="op-phone-pages-list">
              ${phonePageCards.map((p) => `
                <button type="button" class="op-list-row" data-phone-page="${escapeHtml(p.id)}" data-phone-path="${escapeHtml(p.path)}" style="width:100%; border-left:0; border-right:0; border-top:0; background:transparent; text-align:left; font-family:inherit;">
                  <span class="op-avatar">${ownerIcon(p.icon)}</span>
                  <span class="op-row-main">
                    <span class="op-row-title"><span class="op-row-title-text">${escapeHtml(p.label)}</span></span>
                    <span class="op-row-sub op-mono">${escapeHtml(p.path)}</span>
                  </span>
                  <span class="op-row-end">
                    <span class="op-pill">${p.id === 'home' ? 'Home' : 'Edit'}</span>
                    ${ownerIcon('chevronRight', 'op-row-chevron')}
                  </span>
                </button>
              `).join('')}
            </div>
          </div>

          <!-- Tablet & Desktop (>= 768px): Full Edge-to-Edge Live Visual Studio Canvas -->
          <div class="op-tablet-desktop-only op-bleed">
            <div class="op-studio-bar">
              <div class="op-studio-group">
                <select id="bc-inline-page" class="bc-select" aria-label="Page to edit" style="width:auto; min-width:168px; height:34px; font-weight:600;">${pageOptions}</select>
                <button type="button" id="bc-site-details-btn" class="bc-btn bc-btn-outline bc-btn-sm">${ownerIcon('settings')}<span>Site Text &amp; Images</span></button>
              </div>

              <div class="op-studio-group">
                <div class="bc-inline-viewports" role="group" aria-label="Preview size">
                  <button type="button" class="bc-inline-viewport active" data-viewport="desktop" aria-pressed="true">1080p <span>1920×1080</span></button>
                  <button type="button" class="bc-inline-viewport" data-viewport="tablet" aria-pressed="false">Tablet <span>768×1024</span></button>
                  <button type="button" class="bc-inline-viewport" data-viewport="mobile" aria-pressed="false">Mobile <span>390×844</span></button>
                </div>
                <span id="bc-inline-viewport-tag" class="bc-inline-viewport-tag">1920 × 1080 (16:9)</span>
              </div>

              <div class="op-studio-group">
                <span id="bc-inline-status" class="bc-inline-status">Ready</span>
                <a id="bc-inline-open" class="bc-btn bc-btn-outline bc-btn-sm" href="${escapeHtml(initialPage)}" target="_blank" rel="noopener">${ownerIcon('external')}<span>Open</span></a>
                <button type="button" id="bc-inline-save" class="bc-btn bc-btn-primary bc-btn-sm" disabled>${ownerIcon('check')}<span>Save Changes</span></button>
              </div>
            </div>

            <div id="bc-inline-frame-wrap" class="bc-inline-frame-wrap">
              <div class="bc-inline-frame-center">
                <div id="bc-inline-frame-stage" class="bc-inline-frame-stage">
                  <iframe id="bc-inline-frame" class="bc-inline-frame" title="Inline website editor"></iframe>
                </div>
              </div>
              <div id="bc-inline-frame-badge" class="bc-inline-frame-badge"></div>
            </div>
          </div>

          <script>
            document.addEventListener('DOMContentLoaded', function() {
              var sitePrefix = window.bcSitePrefix || '';
              var select = document.getElementById('bc-inline-page');
              var frame = document.getElementById('bc-inline-frame');
              var openLink = document.getElementById('bc-inline-open');
              var statusEl = document.getElementById('bc-inline-status');
              var saveBtn = document.getElementById('bc-inline-save');
              var pending = {};
              var currentPath = select ? select.value : '/';
              var frameWrap = document.getElementById('bc-inline-frame-wrap');
              var frameStage = document.getElementById('bc-inline-frame-stage');
              var frameBadge = document.getElementById('bc-inline-frame-badge');
              var viewportButtons = Array.prototype.slice.call(document.querySelectorAll('[data-viewport]'));
              var viewportTag = document.getElementById('bc-inline-viewport-tag');
              var currentViewport = 'desktop';
              var previewController = null;
              try {
                var storedViewport = window.localStorage.getItem('bc-inline-viewport');
                if (storedViewport) currentViewport = storedViewport;
              } catch (err) {}

              function syncViewportUi(key, metrics) {
                viewportButtons.forEach(function(btn) {
                  var active = btn.getAttribute('data-viewport') === key;
                  btn.classList.toggle('active', active);
                  btn.setAttribute('aria-pressed', active ? 'true' : 'false');
                });
                if (viewportTag && metrics) viewportTag.textContent = metrics.badgeText;
              }

              function applyViewport(name, persist) {
                if (previewController) {
                  var metrics = previewController.setViewport(name);
                  currentViewport = previewController.getViewport();
                  syncViewportUi(currentViewport, metrics);
                } else {
                  currentViewport = name || 'desktop';
                }
                if (persist) {
                  try { window.localStorage.setItem('bc-inline-viewport', currentViewport); } catch (err) {}
                }
              }

              function initScaledPreview() {
                if (previewController || !window.bcScaledPreview || !frameWrap) return;
                if (window.innerWidth < 768) return;
                var initial = window.bcScaledPreview.getViewport(currentViewport).id;
                currentViewport = initial;
                previewController = window.bcScaledPreview.attach({
                  container: frameWrap,
                  stage: frameStage,
                  frame: frame,
                  badge: frameBadge,
                  viewport: initial,
                  onUpdate: function(metrics) {
                    syncViewportUi(metrics.viewport.id, metrics);
                  }
                });
              }

              viewportButtons.forEach(function(btn) {
                btn.addEventListener('click', function() {
                  applyViewport(btn.getAttribute('data-viewport'), true);
                });
              });
              initScaledPreview();
              window.addEventListener('resize', function() {
                if (!previewController && window.innerWidth >= 768) initScaledPreview();
              });

              function countPending() { return Object.keys(pending).length; }
              function setStatus(text) {
                if (!statusEl) return;
                statusEl.textContent = text;
                statusEl.setAttribute('data-state', text.toLowerCase());
              }
              function updateSaveState() {
                var count = countPending();
                if (saveBtn) saveBtn.disabled = count === 0;
                if (count > 0) setStatus('Unsaved (' + count + ')');
              }
              function syncHomeLink(path) {
              }
              function loadPage(path) {
                if (!frame || window.innerWidth < 768) return;
                setStatus('Loading...');
                frame.src = sitePrefix + path + '?bcInline=1';
                if (openLink) openLink.href = sitePrefix + path;
                syncHomeLink(path);
              }

              function saveAll() {
                try {
                  if (frame.contentWindow && typeof frame.contentWindow.__bcCollectInline === 'function') {
                    frame.contentWindow.__bcCollectInline().forEach(function(item) {
                      pending[item.path + '|' + item.selector] = item;
                    });
                  }
                } catch (err) {}
                var keys = Object.keys(pending);
                if (!keys.length) { setStatus('Ready'); return; }
                saveBtn.disabled = true;
                setStatus('Saving...');
                var requests = keys.map(function(key) {
                  var item = pending[key];
                  return fetch('/api/owner/inline', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                    body: JSON.stringify({ path: item.path, selector: item.selector, kind: item.kind, value: item.value })
                  }).then(function(res) {
                    if (!res.ok) throw new Error('Save failed');
                  });
                });
                Promise.all(requests).then(function() {
                  pending = {};
                  saveBtn.disabled = true;
                  try { frame.contentWindow.postMessage({ type: 'bc-inline-saved' }, window.location.origin); } catch (err) {}
                  setStatus('Saved');
                  window.bcToast('Page edits saved');
                  setTimeout(function() {
                    if (statusEl.textContent === 'Saved') setStatus('Ready');
                  }, 1500);
                }).catch(function() {
                  setStatus('Save failed');
                  window.bcToast.error('Save failed — please try again');
                  saveBtn.disabled = false;
                });
              }

              if (select) {
                select.addEventListener('change', async function() {
                  if (countPending()) {
                    var ok = await window.bcConfirm({ title: 'Discard unsaved edits?', message: 'You have unsaved inline text or image changes on this page.', confirmText: 'Discard & Switch', danger: true });
                    if (!ok) { select.value = currentPath; return; }
                  }
                  pending = {};
                  updateSaveState();
                  loadPage(select.value);
                });
              }
              if (frame) frame.addEventListener('load', function() { setStatus('Ready'); });
              if (saveBtn) saveBtn.addEventListener('click', saveAll);

              window.addEventListener('keydown', function(e) {
                if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's' && countPending() > 0) {
                  e.preventDefault();
                  saveAll();
                }
              });

              window.addEventListener('beforeunload', function(e) {
                if (!countPending()) return;
                e.preventDefault();
                e.returnValue = '';
              });

              window.addEventListener('message', function(e) {
                if (e.origin !== window.location.origin) return;
                var d = e.data;
                if (!d || typeof d !== 'object') return;
                if (d.type === 'bc-inline-ready') {
                  if (d.path && select) {
                    currentPath = d.path;
                    var hasOption = Array.prototype.some.call(select.options, function(opt) { return opt.value === d.path; });
                    if (hasOption) select.value = d.path;
                    if (openLink) openLink.href = sitePrefix + d.path;
                    syncHomeLink(d.path);
                  }
                  setStatus(countPending() ? 'Unsaved (' + countPending() + ')' : 'Ready');
                  return;
                }
                if (d.type === 'bc-inline-image-request') {
                  window.bcOpenMediaPicker({
                    title: 'Replace Page Image',
                    currentUrl: (d.value && d.value.url) || '',
                    onSelect: function(picked) {
                      var value = { url: picked.url, alt: picked.alt || 'Website image' };
                      pending[(d.path || currentPath) + '|' + d.selector] = {
                        path: d.path || currentPath,
                        selector: d.selector,
                        kind: 'image',
                        value: value
                      };
                      updateSaveState();
                      try {
                        frame.contentWindow.postMessage({ type: 'bc-inline-image-set', selector: d.selector, value: value }, window.location.origin);
                      } catch (_) {}
                    }
                  });
                  return;
                }
                if (d.type !== 'bc-inline-save') return;
                pending[d.path + '|' + d.selector] = {
                  path: d.path,
                  selector: d.selector,
                  kind: d.kind,
                  value: d.value
                };
                updateSaveState();
              });

              var siteDetailsData = ${JSON.stringify(siteDetails)};
              function openSiteDetailsDrawer() {
                var d = JSON.parse(JSON.stringify(siteDetailsData));
                var socials = Array.isArray(d.socialLinks) ? d.socialLinks.slice() : [];
                var esc = window.bcEscapeHtml;
                var platforms = ['Instagram', 'LinkedIn', 'X / Twitter', 'Facebook', 'YouTube', 'TikTok', 'GitHub', 'Website'];
                window.bcDrawer.open({
                  size: 'lg',
                  title: 'Site Text & Images',
                  subtitle: 'Global names, contact details, footer copy, logo, and social links',
                  html:
                    '<div class="bc-form">' +
                      '<div class="op-grid-2">' +
                        '<label class="bc-label"><span>Site Title</span><input class="bc-input" id="op-sd-title" value="' + esc(d.siteTitle) + '" /></label>' +
                        '<label class="bc-label"><span>Business Name</span><input class="bc-input" id="op-sd-name" value="' + esc(d.businessName) + '" /></label>' +
                      '</div>' +
                      '<label class="bc-label"><span>Tagline / Brand Summary</span><input class="bc-input" id="op-sd-tagline" value="' + esc(d.tagline) + '" /></label>' +
                      '<div id="op-sd-logo-mount"></div>' +
                      '<div class="op-switch-row">' +
                        '<div class="op-switch-copy"><span class="op-switch-title">Logo already contains brand name</span><span class="op-switch-desc">Hide the adjacent text title in the header.</span></div>' +
                        '<label class="op-switch"><input type="checkbox" id="op-sd-logo-name" ' + (d.brandLogo && d.brandLogo.includesBrandName ? 'checked' : '') + ' /><span class="op-switch-track"></span></label>' +
                      '</div>' +
                      '<label class="bc-label"><span>Footer Copyright Text</span><input class="bc-input" id="op-sd-copy" value="' + esc(d.copyrightText) + '" /></label>' +
                      '<div class="op-grid-2">' +
                        '<label class="bc-label"><span>Public Contact Email</span><input class="bc-input" type="email" id="op-sd-email" value="' + esc(d.contactEmail) + '" /></label>' +
                        '<label class="bc-label"><span>Telephone</span><input class="bc-input" id="op-sd-phone" value="' + esc(d.contactPhone) + '" /></label>' +
                      '</div>' +
                      '<label class="bc-label"><span>Business Address</span><input class="bc-input" id="op-sd-address" value="' + esc(d.address) + '" /></label>' +
                      '<label class="bc-label"><span>Opening Hours</span><input class="bc-input" id="op-sd-hours" value="' + esc(d.openingHours) + '" /></label>' +
                      '<div class="op-switch-row">' +
                        '<div class="op-switch-copy"><span class="op-switch-title">Display social icons in footer</span><span class="op-switch-desc">Toggle visibility without deleting saved profile URLs.</span></div>' +
                        '<label class="op-switch"><input type="checkbox" id="op-sd-show-socials" ' + (d.showSocials !== false ? 'checked' : '') + ' /><span class="op-switch-track"></span></label>' +
                      '</div>' +
                      '<div style="display:flex; align-items:center; justify-content:space-between; gap:10px;">' +
                        '<span style="font-size:12.5px; font-weight:600;">Social Profiles</span>' +
                        '<button type="button" class="bc-btn bc-btn-outline bc-btn-sm" id="op-sd-add-social">+ Add Profile</button>' +
                      '</div>' +
                      '<div id="op-sd-socials" style="display:flex; flex-direction:column; gap:8px;"></div>' +
                    '</div>',
                  footerHtml:
                    '<button type="button" class="bc-btn bc-btn-outline" id="op-sd-cancel">Cancel</button>' +
                    '<button type="button" class="bc-btn bc-btn-primary" id="op-sd-save">Save Site Details</button>',
                  onMount: function(body, foot) {
                    var logoMount = body.querySelector('#op-sd-logo-mount');
                    logoMount.innerHTML = window.bcRenderImageSlot({
                      id: 'op-sd-logo-url',
                      name: 'siteLogoUrl',
                      label: 'Brand Logo',
                      url: (d.brandLogo && d.brandLogo.url) || '',
                      ratio: '3 / 1'
                    });
                    window.bcWireImageSlots(logoMount);

                    var socialsEl = body.querySelector('#op-sd-socials');
                    function renderSocials() {
                      if (!socials.length) {
                        socialsEl.innerHTML = '<p class="bc-muted" style="margin:4px 0; font-size:12.5px;">No social profiles added yet.</p>';
                        return;
                      }
                      socialsEl.innerHTML = socials.map(function(s, idx) {
                        var opts = platforms.map(function(p) {
                          return '<option value="' + esc(p) + '"' + ((s.platform || '').toLowerCase() === p.toLowerCase() ? ' selected' : '') + '>' + esc(p) + '</option>';
                        }).join('');
                        if (s.platform && !platforms.some(function(p) { return p.toLowerCase() === s.platform.toLowerCase(); })) {
                          opts = '<option value="' + esc(s.platform) + '" selected>' + esc(s.platform) + '</option>' + opts;
                        }
                        return '<div style="display:grid; grid-template-columns:150px minmax(0,1fr) auto; gap:8px; align-items:center;">' +
                          '<select class="bc-select" data-sidx="' + idx + '" data-sfield="platform">' + opts + '</select>' +
                          '<input class="bc-input" data-sidx="' + idx + '" data-sfield="href" value="' + esc(s.href || '') + '" placeholder="https://..." />' +
                          '<button type="button" class="op-icon-btn" data-sdel="' + idx + '" aria-label="Remove">' + window.bcIcon('trash') + '</button>' +
                        '</div>';
                      }).join('');
                    }
                    renderSocials();
                    body.querySelector('#op-sd-add-social').addEventListener('click', function() {
                      socials.push({ platform: 'Instagram', href: '' });
                      renderSocials();
                    });
                    socialsEl.addEventListener('input', function(e) {
                      var idx = Number(e.target.getAttribute('data-sidx'));
                      var f = e.target.getAttribute('data-sfield');
                      if (!Number.isNaN(idx) && f && socials[idx]) socials[idx][f] = e.target.value;
                    });
                    socialsEl.addEventListener('change', function(e) {
                      var idx = Number(e.target.getAttribute('data-sidx'));
                      var f = e.target.getAttribute('data-sfield');
                      if (!Number.isNaN(idx) && f && socials[idx]) socials[idx][f] = e.target.value;
                    });
                    socialsEl.addEventListener('click', function(e) {
                      var btn = e.target.closest('[data-sdel]');
                      if (!btn) return;
                      socials.splice(Number(btn.getAttribute('data-sdel')), 1);
                      renderSocials();
                    });
                    foot.querySelector('#op-sd-cancel').addEventListener('click', function() { window.bcDrawer.close(); });
                    foot.querySelector('#op-sd-save').addEventListener('click', async function() {
                      var payload = {
                        siteTitle: body.querySelector('#op-sd-title').value,
                        tagline: body.querySelector('#op-sd-tagline').value,
                        businessDetails: {
                          businessName: body.querySelector('#op-sd-name').value,
                          tagline: body.querySelector('#op-sd-tagline').value,
                          contactEmail: body.querySelector('#op-sd-email').value,
                          contactPhone: body.querySelector('#op-sd-phone').value,
                          address: body.querySelector('#op-sd-address').value,
                          openingHours: body.querySelector('#op-sd-hours').value,
                          copyrightText: body.querySelector('#op-sd-copy').value,
                          showSocials: body.querySelector('#op-sd-show-socials').checked,
                          brandLogo: {
                            url: body.querySelector('#op-sd-logo-url').value,
                            includesBrandName: body.querySelector('#op-sd-logo-name').checked
                          },
                          socialLinks: socials.filter(function(s) { return (s.href || '').trim(); })
                        }
                      };
                      try {
                        await window.bcOwnerFetch('/api/owner/settings', 'POST', payload);
                        window.bcToast('Site details saved');
                        window.bcDrawer.close();
                        loadPage(currentPath);
                      } catch (err) {
                        window.bcToast.error(err.message || 'Save failed');
                      }
                    });
                  }
                });
              }
              document.getElementById('bc-site-details-btn')?.addEventListener('click', openSiteDetailsDrawer);
              document.getElementById('op-phone-site-details')?.addEventListener('click', openSiteDetailsDrawer);

              if (window.innerWidth >= 768) loadPage(currentPath);

              // Phone (< 768px) Quick-Edit Sheets
              var phoneData = ${JSON.stringify(phoneEditableData)};
              var phoneList = document.getElementById('op-phone-pages-list');
              if (phoneList) {
                phoneList.addEventListener('click', function(e) {
                  var row = e.target.closest('[data-phone-page]');
                  if (!row) return;
                  var modId = row.getAttribute('data-phone-page');
                  var pagePath = row.getAttribute('data-phone-path');
                  var d = phoneData[modId];
                  var esc = window.bcEscapeHtml;
                  if (!d) {
                    window.bcDrawer.open({
                      title: row.querySelector('.op-row-title-text').textContent + ' Page',
                      subtitle: pagePath,
                      html: '<p style="margin:0; font-size:13.5px; color:var(--op-fg-secondary);">Open this page live to preview it, or use a tablet/desktop to click-to-edit inline text blocks.</p>' +
                        (modId !== 'about' ? '<a href="' + esc(sitePrefix + '/manage/' + modId) + '" class="bc-btn bc-btn-primary">Manage ' + esc(row.querySelector('.op-row-title-text').textContent) + ' Items →</a>' : ''),
                      footerHtml: '<a href="' + esc(sitePrefix + pagePath) + '" target="_blank" rel="noopener" class="bc-btn bc-btn-outline bc-btn-full">Preview Live Page ↗</a>'
                    });
                    return;
                  }

                  var isBlog = modId === 'blog';
                  var isGallery = modId === 'gallery';
                  var eyebrowKey = isBlog ? 'blogEyebrow' : (isGallery ? 'galleryEyebrow' : 'eyebrow');
                  var headingKey = isBlog ? 'blogTitle' : (isGallery ? 'galleryTitle' : 'heading');
                  var descKey = isBlog ? 'blogDescription' : (isGallery ? 'galleryDescription' : 'description');
                  var endpoint = isBlog ? '/api/owner/blog/settings' : ('/api/owner/' + modId);

                  var extraSlotsHtml = '';
                  if (modId === 'contact') {
                    extraSlotsHtml =
                      window.bcRenderImageSlot({ id: 'ph-loc-img', label: 'Location Image', url: (d.locationImage && d.locationImage.url) || '' }) +
                      window.bcRenderImageSlot({ id: 'ph-sup-img', label: 'Supporting Image', url: (d.supportingImage && d.supportingImage.url) || '' });
                  } else if (modId === 'booking') {
                    extraSlotsHtml = window.bcRenderImageSlot({ id: 'ph-bk-img', label: 'Booking Image', url: (d.bookingImage && d.bookingImage.url) || '' });
                  }

                  window.bcDrawer.open({
                    title: 'Edit ' + row.querySelector('.op-row-title-text').textContent + ' Header',
                    subtitle: 'Updates public page copy immediately',
                    html:
                      '<label class="bc-label"><span>Eyebrow Label</span><input class="bc-input" id="ph-eyebrow" value="' + esc(d[eyebrowKey] || '') + '" /></label>' +
                      '<label class="bc-label"><span>Page Heading</span><input class="bc-input" id="ph-heading" value="' + esc(d[headingKey] || '') + '" /></label>' +
                      '<label class="bc-label"><span>Intro Description</span><textarea class="bc-textarea" rows="3" id="ph-desc">' + esc(d[descKey] || '') + '</textarea></label>' +
                      extraSlotsHtml,
                    footerHtml:
                      '<a href="' + esc(sitePrefix + pagePath) + '" target="_blank" rel="noopener" class="bc-btn bc-btn-outline" style="margin-right:auto;">Preview ↗</a>' +
                      '<button type="button" class="bc-btn bc-btn-primary" id="ph-save-page">Save Page</button>',
                    onMount: function(body, foot) {
                      foot.querySelector('#ph-save-page').addEventListener('click', async function() {
                        var payload = Object.assign({}, d);
                        payload[eyebrowKey] = body.querySelector('#ph-eyebrow').value;
                        payload[headingKey] = body.querySelector('#ph-heading').value;
                        payload[descKey] = body.querySelector('#ph-desc').value;
                        if (modId === 'contact') {
                          payload.locationImage = { url: body.querySelector('#ph-loc-img').value };
                          payload.supportingImage = { url: body.querySelector('#ph-sup-img').value };
                        } else if (modId === 'booking') {
                          payload.bookingImage = { url: body.querySelector('#ph-bk-img').value };
                        }
                        try {
                          await window.bcOwnerFetch(endpoint, 'POST', payload);
                          phoneData[modId] = payload;
                          window.bcDrawer.close();
                          window.bcToast('Page updated');
                        } catch (err) {
                          window.bcToast.error(err.message || 'Save failed');
                        }
                      });
                    }
                  });
                });
              }
            });
          </script>
        `;
        if (reqUrl.searchParams.get('embed') === '1') {
          return sendHtml(
            res,
            200,
            `<!DOCTYPE html><html lang="en" class="${OWNER_THEME_MODE === 'dark' ? 'dark' : ''}" data-studio-mode="${OWNER_THEME_MODE}" data-owner-edit-embed="1"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><style>${OWNER_THEME_CSS}</style><link rel="stylesheet" href="${assetUrl('/owner.css')}" /><style>body{margin:0}.op-app{min-height:100dvh}.bc-owner-body{background:hsl(var(--background));color:hsl(var(--foreground));}.op-studio-bar{display:none!important}html[data-owner-edit-embed],html[data-owner-edit-embed] body{height:100%;overflow:hidden}html[data-owner-edit-embed] .bc-inline-frame-wrap{height:100dvh!important;min-height:0!important}html[data-owner-edit-embed] .bc-inline-frame-center{padding:12px!important}html[data-owner-edit-embed] .bc-inline-frame-badge{bottom:14px;right:14px}</style></head><body class="bc-owner-body"><div id="op-app" class="op-app">${contentHtml}</div><script src="${assetUrl('/owner.js')}"></script><script>
(function(){
  function sendState(){
    var statusEl=document.getElementById('bc-inline-status');
    var pageEl=document.getElementById('bc-inline-page');
    var text=statusEl?statusEl.textContent:'Ready';
    var m=text.match(/Unsaved \((\d+)\)/);
    try { window.parent.postMessage({ type:'bc-edit-state', status:text, pending:m?Number(m[1]):0, page:pageEl?pageEl.value:'/' }, '*'); } catch(_) {}
  }
  window.addEventListener('message', function(e){
    if (e.origin !== window.location.origin) return;
    var d=e.data||{};
    if (d.type !== 'bc-edit-cmd') return;
    if (d.cmd === 'set-page') {
      var sel=document.getElementById('bc-inline-page');
      if (sel) { sel.value=d.path; sel.dispatchEvent(new Event('change',{bubbles:true})); }
      sendState();
      return;
    }
    if (d.cmd === 'set-viewport') {
      var btn=document.querySelector('[data-viewport="'+d.viewport+'"]');
      if (btn) btn.click();
      sendState();
      return;
    }
    if (d.cmd === 'save') {
      var save=document.getElementById('bc-inline-save');
      if (save) save.click();
      setTimeout(sendState, 300);
      return;
    }
    if (d.cmd === 'site-details') {
      var details=document.getElementById('bc-site-details-btn');
      if (details) details.click();
      return;
    }
    sendState();
  });
  var statusEl=document.getElementById('bc-inline-status');
  if (statusEl && window.MutationObserver) new MutationObserver(sendState).observe(statusEl,{childList:true,characterData:true,subtree:true});
  var pageEl=document.getElementById('bc-inline-page');
  if (pageEl) pageEl.addEventListener('change', sendState);
  setTimeout(sendState, 500);
})();
</script></body></html>`
          );
        }
        return sendHtml(
          res,
          200,
          await renderOwnerShell({
            project,
            modules,
            activeModuleId: 'edit',
            contentHtml,
            owner,
            req,
            ctx,
            pathname
          })
        );
      }

      const targetMod = modules.find((m) => m.id === segment);
      if (targetMod?.owner?.renderOwnerPage) {
        const contentHtml = await targetMod.owner.renderOwnerPage({ req, pathname, ctx, owner });
        return sendHtml(
          res,
          200,
          await renderOwnerShell({
            project,
            modules,
            activeModuleId: targetMod.id,
            contentHtml,
            owner,
            req,
            ctx,
            pathname
          })
        );
      }

      return sendHtml(res, 404, await renderOwnerShell({
        project,
        modules,
        activeModuleId: segment,
        contentHtml: '<div class="bc-panel"><h2>Module Not Found</h2><p>This module is not installed or has no owner interface.</p></div>',
        owner,
        req,
        ctx,
        pathname
      }));
    }

    // --- Public Website Routes ---

    const baseMod = modules.find((m) => m.id === 'base');

    const headerHtml = baseMod?.public?.renderHeader ? await baseMod.public.renderHeader({ req, pathname, ctx }) : '';
    const footerHtml = baseMod?.public?.renderFooter ? await baseMod.public.renderFooter({ ctx }) : '';
    const overlayParts = [];
    for (const mod of modules) {
      if (mod.id === 'base') continue;
      if (typeof mod.public?.renderGlobalOverlay === 'function') {
        const part = await mod.public.renderGlobalOverlay({ req, pathname, ctx });
        if (part) overlayParts.push(part);
      }
    }
    const overlaysHtml = overlayParts.join('\n');

    // Landing page: installed content modules compose "/" in module order.
    // If there are no content modules, the first installed page module is the landing page.
    if (pathname === '/') {
      const homeParts = [];
      for (const mod of modules) {
        if (mod.id === 'base' || mod.id === 'login') continue;
        if (ctx.isModuleSeparatePage(mod.id)) continue;
        if (!mod.public?.render && !mod.public?.renderSection) continue;

        let html = '';
        if (mod.public.renderSection) {
          html = await mod.public.renderSection({ pathname, reqUrl, ctx });
        } else if (mod.public.render) {
          const modRoute = ctx.moduleRoutes?.[mod.id] || '/';
          const rendered = await mod.public.render({
            req,
            pathname: modRoute,
            reqUrl: new URL(`http://localhost${modRoute}`),
            ctx
          });
          html = typeof rendered === 'string' ? rendered : rendered.html;
        }
        if (html) {
          homeParts.push(`<div id="section-${escapeHtml(mod.id)}" class="bc-home-section">${html}</div>`);
        }
      }

      if (homeParts.length > 0) {
        return sendHtml(
          res,
          200,
          renderPublicDocument({
            project,
            headerHtml,
            bodyHtml: homeParts.join('\n'),
            footerHtml,
            overlaysHtml,
            title: 'Home'
          })
        );
      }

      const landingMod = modules.find(
        (m) => m.id !== 'base' && m.id !== 'login' && m.public?.render
      );
      if (landingMod) {
        const landingRoute = ctx.moduleRoutes?.[landingMod.id] || '/';
        const rendered = await landingMod.public.render({
          req,
          pathname: landingRoute,
          reqUrl: new URL('http://localhost' + landingRoute),
          ctx
        });
        const html = typeof rendered === 'string' ? rendered : rendered.html;
        const title =
          typeof rendered === 'object'
            ? rendered.title || landingMod.manifest.name
            : landingMod.manifest.name;
        const description = typeof rendered === 'object' ? rendered.description || '' : '';
        const ogImage = typeof rendered === 'object' ? rendered.ogImage || '' : '';
        const canonical = typeof rendered === 'object' ? rendered.canonical || '' : '';
        return sendHtml(
          res,
          200,
          renderPublicDocument({
            project,
            headerHtml,
            bodyHtml: html,
            footerHtml,
            overlaysHtml,
            title,
            description,
            ogImage,
            canonical
          })
        );
      }
    }

    for (const mod of modules) {
      if (mod.id === 'base') continue;
      if (mod.public?.matchRoute && mod.public.matchRoute(pathname, ctx)) {
        const defaultModRoute = ctx.moduleRoutes?.[mod.id];
        if (defaultModRoute && pathname === defaultModRoute && !ctx.isModuleSeparatePage(mod.id)) {
          res.writeHead(302, { Location: `/#section-${mod.id}` });
          return res.end();
        }
        const rendered = await mod.public.render({ req, pathname, reqUrl, ctx });
        const html = typeof rendered === 'string' ? rendered : rendered.html;
        const title = typeof rendered === 'object' ? rendered.title : mod.manifest.name;
        const description = typeof rendered === 'object' ? (rendered.description || '') : '';
        const ogImage = typeof rendered === 'object' ? (rendered.ogImage || '') : '';
        const canonical = typeof rendered === 'object' ? (rendered.canonical || '') : '';
        return sendHtml(res, 200, renderPublicDocument({ project, headerHtml, bodyHtml: html, footerHtml, overlaysHtml, title, description, ogImage, canonical }));
      }
    }

    return sendHtml(
      res,
      404,
      renderPublicDocument({
        project,
        headerHtml,
        bodyHtml: `<section class="bc-section"><div class="bc-container"><h1>404 — Page Not Found</h1><p>The page <code>${escapeHtml(pathname)}</code> does not exist.</p><a href="/" class="bc-btn bc-btn-primary">Go Home</a></div></section>`,
        footerHtml,
        overlaysHtml,
        title: 'Not Found'
      })
    );
  } catch (err) {
    console.error('[Generated Site Error]', err);
    sendJson(res, 500, { error: 'Internal Server Error', detail: err.message });
  }
});

server.listen(PORT, () => {
  console.log(`[ByteCrushed Site] Running at http://localhost:${PORT}`);
});

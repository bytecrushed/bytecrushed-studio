import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  FRONTEND_DIR,
  MODULE_LIBRARY_DIR,
  ROOT_DIR,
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
  safeWriteProjectFile,
  writeStudioManifest
} from '../module-engine/index.js';
import {
  PREVIEW_VIEWPORTS,
  buildScaledPreviewClientJs
} from '../preview-system/scaled-preview.js';
import { getProjectDir } from '../project-manager/index.js';
import {
  MODULE_ROUTE_BY_ID,
  buildModuleSeedData,
  getSchemaDefaultsForModule,
  normalizeHomepageConfig
} from '../module-seeding/index.js';
import {
  DEFAULT_THEME_PALETTE,
  buildEffectsCss,
  buildStudioThemeCss,
  generateCssFromTheme,
  generateDesignCss,
  generateThemeColors,
  getEffectStyle,
  getFoundationStyle,
  getPalette,
  getStudioThemeConfig,
  getTheme,
  getTypeStyle,
  resolveThemeDesign
} from '../theme-engine/index.js';
import { getPlaceholderBySeed, getPlaceholderFilePath } from '../placeholder-gallery/index.js';

// Compiled HyperUI-derived utility layer (see scripts/build-blocks-css.mjs).
const BLOCKS_CSS_PATH = path.join(ROOT_DIR, 'blocks', 'build', 'blocks.css');

function buildBodyClass(tokens = {}) {
  return [
    'bc-body',
    tokens.thinLines === false ? 'bc-thin-lines-off' : ''
  ]
    .filter(Boolean)
    .join(' ');
}

function resolveProjectDesign(project, overrides = {}) {
  const foundationStyleId = overrides.foundationStyleId || project?.foundationStyleId || 'minimal';
  const typeStyleId = overrides.typeStyleId || project?.typeStyleId || 'editorial-contrast';
  const tokens = { ...(project?.themeTokens || {}), ...(overrides.themeTokens || {}) };
  const palette =
    project?.themeLight || project?.themeDark
      ? {
          light: project.themeLight || DEFAULT_THEME_PALETTE.light,
          dark: project.themeDark || DEFAULT_THEME_PALETTE.dark
        }
      : project?.paletteId
        ? getPalette(project.paletteId)
        : DEFAULT_THEME_PALETTE;
  return {
    theme: { id: project?.themeId || 'site-theme', tokens },
    foundationStyle: getFoundationStyle(foundationStyleId),
    typeStyle: getTypeStyle(typeStyleId),
    effectStyle: getEffectStyle(project?.effectsStyleId || undefined),
    palette,
    mode: (overrides.themeMode || project?.themeMode) === 'dark' ? 'dark' : 'light'
  };
}

function buildGeneratedPackageJson(project) {
  const pkgName =
    String(project.slug || 'website')
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'website';
  return JSON.stringify(
    {
      name: pkgName,
      version: '1.0.0',
      private: true,
      description: project.description || project.siteSettings?.tagline || project.name || 'Standalone website application',
      type: 'module',
      scripts: {
        start: 'node server.js'
      },
      engines: {
        node: '>=22.5.0'
      }
    },
    null,
    2
  ) + '\n';
}

function buildGeneratedEnvExample(project) {
  const modules = project?.modules || {};
  const hasStore = Boolean(modules.store);
  const defaultPort = Number(project?.hosting?.port || 4300);
  const lines = [
    '# Server configuration',
    `PORT=${defaultPort}`,
    'NODE_ENV=production',
    '',
    '# Required in production: random 32+ byte secret for signing owner sessions',
    '# Generate with: node -e "console.log(require(\'node:crypto\').randomBytes(32).toString(\'hex\'))"',
    'SESSION_SECRET=',
    '',
    '# Transactional email (Resend) — used for enquiries, verification, 2FA, and order emails',
    'RESEND_API_KEY=',
    'RESEND_FROM_EMAIL=noreply@example.com'
  ];

  if (hasStore) {
    lines.push(
      '',
      '# Stripe payments (optional — omit to accept manual/invoice orders)',
      'STRIPE_SECRET_KEY=',
      'STRIPE_WEBHOOK_SECRET=',
      'STRIPE_CURRENCY=gbp'
    );
  }

  return lines.join('\n') + '\n';
}

function buildGeneratedReadme(project) {
  const siteTitle = project?.siteSettings?.siteTitle || project?.businessDetails?.businessName || project?.name || 'Website';
  const defaultPort = Number(project?.hosting?.port || 4300);
  const modules = project?.modules || {};
  const hasStore = Boolean(modules.store);
  const hasLogin = Boolean(modules.login);

  const envRows = [
    `| \`PORT\` | No | HTTP port to listen on (default: \`${defaultPort}\`). |`,
    '| `SESSION_SECRET` | Recommended | Secret used to sign owner session cookies. |',
    '| `RESEND_API_KEY` | Optional | Resend API key for transactional emails (falls back to console logs if omitted). |',
    '| `RESEND_FROM_EMAIL` | Optional | Verified sender address for Resend emails. |'
  ];

  if (hasStore) {
    envRows.push(
      '| `STRIPE_SECRET_KEY` | Optional | Stripe secret key (`sk_live_...` / `sk_test_...`) to enable card checkout. |',
      '| `STRIPE_WEBHOOK_SECRET` | Optional | Stripe webhook signing secret (`whsec_...`) for `/api/public/store/webhook`. |',
      '| `STRIPE_CURRENCY` | Optional | ISO currency code for Stripe Checkout (default: `gbp`). |'
    );
  }

  const sqliteNotes = [];
  if (hasStore) sqliteNotes.push('store products, inventory, orders, discounts, and reviews');
  if (hasLogin) sqliteNotes.push('user accounts, sessions, and 2FA challenges');
  const dbSummary = sqliteNotes.length
    ? `\`data/site.db\` — SQLite database (WAL mode) storing ${sqliteNotes.join(' and ')}.`
    : '`data/site.db` — SQLite database (WAL mode) for application state.';

  return `# ${siteTitle}

Standalone Node.js website application with zero external runtime dependencies.

## Requirements

- **Node.js \`>= 22.5.0\`** (uses built-in \`node:sqlite\`, \`node:http\`, and \`node:crypto\`).

## Quick Start

\`\`\`bash
# Copy the environment template and set your secrets
cp .env.example .env

# Start the server (no npm install required)
npm start
\`\`\`

- Public website: \`http://localhost:${defaultPort}/\`
- Owner portal: \`http://localhost:${defaultPort}/manage\`
- Health check: \`http://localhost:${defaultPort}/health\`

## Environment Variables

| Variable | Required | Description |
|---|---|---|
${envRows.join('\n')}

## Data & Backups

Back up the following paths regularly:

- ${dbSummary}
- \`data/*.json\` — Module content and site configuration.
- \`public/uploads/\` — Uploaded media files.
- \`project.json\` — Site settings and module configuration.

## Production Deployment

Run behind an HTTPS reverse proxy or tunnel (such as Cloudflare Tunnel, Caddy, or Nginx) that forwards \`X-Forwarded-Proto: https\`. Session cookies automatically set the \`Secure\` attribute when served over HTTPS.
`;
}

function buildGeneratedServerJs() {
  return `import crypto from 'node:crypto';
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
const OWNER_THEME_CSS = ${JSON.stringify(buildStudioThemeCss())};
const OWNER_THEME_MODE = ${JSON.stringify(getStudioThemeConfig().mode)};

const LEGACY_COOKIE_NAME = 'bc_owner_session';

function getOwnerCookieName(project) {
  const safeSlug = String(project?.slug || 'site').toLowerCase().replace(/[^a-z0-9_-]+/g, '_');
  return \`bc_owner_session_\${safeSlug}\`;
}

function getSessionSecret(project) {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  return crypto
    .createHash('sha256')
    .update(\`\${project?.ownerAuth?.passwordHash || ''}|\${project?.slug || ''}|\${__dirname}\`)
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
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\\n', 'utf-8');
}

function serveOwnerApp(res, project) {
  const indexPath = path.join(OWNER_APP_DIR, 'index.html');
  if (!fs.existsSync(indexPath)) {
    res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end('<h1>Owner portal is not built</h1><p>Run the owner portal build and regenerate the website.</p>');
  }
  let html = fs.readFileSync(indexPath, 'utf-8');
  const title = escapeHtml(project?.siteSettings?.siteTitle || project?.businessDetails?.businessName || project?.name || 'Owner Portal');
  html = html.replace('<title>Website Owner Portal</title>', \`<title>\${title} — Owner Portal</title>\`);
  html = html.replace('<html lang="en"', \`<html lang="en" class="\${OWNER_THEME_MODE === 'dark' ? 'dark' : ''}" data-studio-mode="\${OWNER_THEME_MODE}"\`);
  html = html.replace('</head>', \`<style id="studio-theme-css">\${OWNER_THEME_CSS}</style>\n</head>\`);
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
  if (/^127\\./.test(host) || /^10\\./.test(host) || /^192\\.168\\./.test(host) || /^169\\.254\\./.test(host)) return true;
  const private172 = host.match(/^172\\.(\\d+)\\./);
  if (private172 && Number(private172[1]) >= 16 && Number(private172[1]) <= 31) return true;
  if (host.includes(':') && (host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80'))) return true;
  return false;
}

function cleanAltText(value, fallback = '') {
  let text = String(value == null ? '' : value).trim();
  if (!text) return fallback;
  try {
    if (/^https?:\\/\\//i.test(text)) {
      const parsed = new URL(text);
      text = decodeURIComponent(parsed.pathname.split('/').pop() || '');
    }
  } catch {}
  text = text.split('?')[0].split('#')[0].replace(/^.*[\\/\\\\]/, '');
  text = text.replace(/\\.[a-z0-9]{2,5}$/i, '');
  text = text.replace(/[_-]+/g, ' ').replace(/\\s+/g, ' ').trim();
  if (!text) return fallback;
  if (/^media\\s+\\d{10,}/i.test(text)) return fallback;
  if (/^[a-f0-9]{8,}$/i.test(text.replace(/\\s+/g, ''))) return fallback;
  if (/^bc\\s+.*\\d+x\\d+$/i.test(text)) return fallback;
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
    .replace(/\\.[a-z0-9]{2,5}$/i, '')
    .replace(/^bc-/, '')
    .replace(/-\\d+x\\d+$/i, '');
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
    if (!/^https?:|^\\//i.test(key)) return null;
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
      if (!/\\.(jpe?g|png|webp|gif|svg)$/i.test(entry.name)) continue;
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
  return \`\${data}.\${sig}\`;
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
    const fullKey = prefix ? \`\${prefix}[\${key}]\` : key;
    if (Array.isArray(val)) {
      val.forEach((item, idx) => {
        const itemKey = \`\${fullKey}[\${idx}]\`;
        if (item !== null && typeof item === 'object') {
          parts.push(encodeStripeForm(item, itemKey));
        } else if (item !== undefined && item !== null) {
          parts.push(\`\${encodeURIComponent(itemKey)}=\${encodeURIComponent(String(item))}\`);
        }
      });
    } else if (typeof val === 'object') {
      parts.push(encodeStripeForm(val, fullKey));
    } else {
      parts.push(\`\${encodeURIComponent(fullKey)}=\${encodeURIComponent(String(val))}\`);
    }
  }
  return parts.filter(Boolean).join('&');
}

const CURRENCY_SYMBOLS = { gbp: '£', usd: '$', eur: '€', cad: 'CA$', aud: 'A$' };

function createStripeClient() {
  const getSecret = () => String(process.env.STRIPE_SECRET_KEY || '').trim();
  const getWebhookSecret = () => String(process.env.STRIPE_WEBHOOK_SECRET || '').trim();
  const getCurrency = () => String(process.env.STRIPE_CURRENCY || 'gbp').trim().toLowerCase() || 'gbp';
  const getApiUrl = () => String(process.env.STRIPE_API_URL || 'https://api.stripe.com/v1').trim().replace(/\\/+$/, '');

  async function stripeRequest(method, endpoint, params = null) {
    const key = getSecret();
    if (!key) throw new Error('Stripe payments are not configured yet');
    const url = \`\${getApiUrl()}\${endpoint.startsWith('/') ? endpoint : '/' + endpoint}\`;
    const headers = { Authorization: \`Bearer \${key}\` };
    let body;
    if (params && (method === 'POST' || method === 'PUT')) {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      body = encodeStripeForm(params);
    }
    const resp = await fetch(url, { method, headers, body });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data?.error?.message || \`Stripe API error (\${resp.status})\`);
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
      return \`\${sym}\${Number(amount || 0).toFixed(2)}\`;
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
      return stripeRequest('GET', \`/checkout/sessions/\${encodeURIComponent(sessionId)}\`);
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
      const signedPayload = \`\${timestamp}.\${rawBody || ''}\`;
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
    const dataFile = path.join(DATA_DIR, \`\${id}.json\`);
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
    if (trimmed === '/' || /^https?:\\/\\//i.test(trimmed) || trimmed.startsWith('mailto:') || trimmed.startsWith('tel:')) {
      return true;
    }
    const cleanPath = trimmed.split('?')[0].split('#')[0];
    if (cleanPath === '/account' || cleanPath === '/verify-email') {
      return installedIds.has('login');
    }
    const ownerMod = ROUTE_TO_MODULE[cleanPath];
    if (ownerMod) return installedIds.has(ownerMod);
    const secMatch = trimmed.match(/^\\/?#section-([a-z0-9-]+)$/i);
    if (secMatch) return installedIds.has(secMatch[1]);
    return true;
  }

  function resolveModuleHref(href) {
    if (!href || typeof href !== 'string') return href;
    const ownerMod = ROUTE_TO_MODULE[href];
    if (ownerMod && installedIds.has(ownerMod) && !isModuleSeparatePage(ownerMod)) {
      return \`/#section-\${ownerMod}\`;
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
      copyrightText: biz.copyrightText || baseFooter.copyrightText || \`© \${new Date().getFullYear()} \${siteTitle}. All rights reserved.\`,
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
        console.log(\`[Resend Fallback] To: \${to} | Subject: \${subject}\\n\${text || ''}\`);
        return { sent: false, provider: 'console-fallback' };
      }
      const endpoint = process.env.RESEND_API_URL || 'https://api.resend.com/emails';
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: \`Bearer \${apiKey}\`,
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
        throw new Error(out.message || out.error || \`Resend API error (\${resp.status})\`);
      }
      return { sent: true, provider: 'resend', id: out.id };
    },
    readModuleData(moduleId, fallback = {}) {
      return readJson(path.join(DATA_DIR, \`\${moduleId}.json\`), fallback);
    },
    writeModuleData(moduleId, data) {
      const normalized = normalizeImageAlts(data, moduleId);
      writeJson(path.join(DATA_DIR, \`\${moduleId}.json\`), normalized);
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
          ? \`\${slotDef.moduleId}:\${slotDef.slotName || slotDef.label || 'slot'}\`
          : slotDef.label || 'slot';
        const count = placeholderCounters[key] || 0;
        const entries = Array.isArray(slotDef.placeholderPool) ? slotDef.placeholderPool : [];
        if (entries.length > 0) {
          placeholderCounters[key] = count + 1;
          const entry = entries[count % entries.length];
          const mapped =
            placeholderMap[entry.seed] ||
            placeholderMap[\`\${entry.seed}@\${entry.width}x\${entry.height}\`];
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
        return \`<div class="bc-image-slot \${escapeHtml(className)}" style="aspect-ratio:\${escapeHtml(ratio)};">
          <img src="\${escapeHtml(url)}" alt="\${escapeHtml(alt)}" style="width:100%; height:100%; object-fit:\${escapeHtml(fit)}; object-position:\${escapeHtml(pos)}; display:block;" />
        </div>\`;
      }
      return \`<div class="bc-image-slot bc-image-slot-empty \${escapeHtml(className)}" style="aspect-ratio:\${escapeHtml(ratio)};" aria-hidden="true">
        <div class="bc-image-slot-ornament"></div>
      </div>\`;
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
  return \`<!DOCTYPE html>
<html lang="\${escapeHtml(project.siteSettings?.language || 'en')}" class="\${modeClass}" data-theme-mode="\${effectiveThemeMode}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>\${escapeHtml(title ? \`\${title} — \${project.siteSettings?.siteTitle || project.name}\` : (project.siteSettings?.siteTitle || project.name))}</title>
  \${metaDescription ? '<meta name="description" content="' + escapeHtml(metaDescription) + '" />' : ''}
  \${canonical ? '<link rel="canonical" href="' + escapeHtml(canonical) + '" />' : ''}
  <meta property="og:title" content="\${escapeHtml(title || project.siteSettings?.siteTitle || project.name)}" />
  \${metaDescription ? '<meta property="og:description" content="' + escapeHtml(metaDescription) + '" />' : ''}
  \${metaImage ? '<meta property="og:image" content="' + escapeHtml(metaImage) + '" />' : ''}
  <link rel="stylesheet" href="\${assetUrl('/theme.css')}" />
  <link rel="stylesheet" href="\${assetUrl('/site.css')}" />
  <link rel="stylesheet" href="\${assetUrl('/design.css')}" />
  \${fs.existsSync(path.join(PUBLIC_DIR, 'blocks.css')) ? \`<link rel="stylesheet" href="\${assetUrl('/blocks.css')}" />\` : ''}
</head>
<body class="\${bodyClass}">
  \${headerHtml}
  <main class="bc-main">
    \${bodyHtml}
  </main>
  \${footerHtml}
  \${overlaysHtml}
  <script src="\${assetUrl('/site.js')}"></script>
  <script src="\${assetUrl('/inline-edit.js')}"></script>
</body>
</html>\`;
}

function renderOwnerLogin({ project, error = '' }) {
  const title = project.siteSettings?.siteTitle || project.businessDetails?.businessName || project.name || 'Website';
  const monogram = String(title).trim().slice(0, 2).toUpperCase() || 'BC';
  const logoUrl = project.businessDetails?.brandLogo?.url || '';
  return \`<!DOCTYPE html>
<html lang="en" class="\${OWNER_THEME_MODE === 'dark' ? 'dark' : ''}" data-studio-mode="\${OWNER_THEME_MODE}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>Sign In — \${escapeHtml(title)}</title>
  <script>
    (function() {
      try {
        var p = localStorage.getItem('bc-op-theme') || 'auto';
        var d = p === 'dark' || (p !== 'light' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
        if (d) { document.documentElement.classList.add('op-dark', 'dark'); document.documentElement.setAttribute('data-op-theme', 'dark'); }
      } catch (e) {}
    })();
  </script>
  <link rel="stylesheet" href="\${assetUrl('/owner.css')}" />
  <style>\${OWNER_THEME_CSS}</style>
</head>
<body class="bc-owner-login-body">
  <div class="bc-login-card">
    <div class="op-login-mark">\${logoUrl ? \`<img src="\${escapeHtml(logoUrl)}" alt="" />\` : escapeHtml(monogram)}</div>
    <div class="bc-login-badge">Owner Portal</div>
    <h1>\${escapeHtml(title)}</h1>
    <p class="bc-muted" style="margin:0 0 16px; font-size:13px;">Enter your owner password to access your workspace.</p>
    \${error ? \`<div class="bc-alert-error">\${escapeHtml(error)}</div>\` : ''}
    <form method="POST" action="/api/owner/auth-login" class="bc-form">
      <label class="bc-label">
        <span>Password</span>
        <div style="position:relative; display:flex; align-items:center;">
          <input id="op-login-pw" type="password" name="password" required autofocus placeholder="Enter owner password" class="bc-input" style="padding-right:40px;" />
          <button type="button" id="op-pw-toggle" class="op-icon-btn" aria-label="Show password" style="position:absolute; right:4px;">\${ownerIcon('eye')}</button>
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
</html>\`;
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
    summaries.store = \`\${products.length} product\${products.length === 1 ? '' : 's'} · \${orders.length} order\${orders.length === 1 ? '' : 's'}\`;
    openOrders.slice(0, 4).forEach((o) => {
      attention.push({
        icon: 'store',
        title: \`Order from \${o.customerName || 'Customer'}\`,
        sub: \`\${o.id} · \${(o.items || []).length} item(s)\`,
        pill: o.status === 'paid' ? 'Ready to ship' : 'Pending',
        tone: o.status === 'paid' ? 'info' : 'warning',
        href: '/manage/store?tab=orders'
      });
    });
    if (pendingReviews.length) {
      attention.push({
        icon: 'store',
        title: \`\${pendingReviews.length} product review\${pendingReviews.length === 1 ? '' : 's'} awaiting moderation\`,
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
    summaries.booking = \`\${bookings.length} booking\${bookings.length === 1 ? '' : 's'}\`;
    pending.slice(0, 3).forEach((b) => {
      attention.push({
        icon: 'booking',
        title: \`Booking: \${b.name || 'Client'}\`,
        sub: \`\${b.serviceName || 'Appointment'} · \${b.date || ''} \${b.time || ''}\`.trim(),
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
    summaries.contact = \`\${subs.length} inquir\${subs.length === 1 ? 'y' : 'ies'}\`;
    subs.slice(0, 3).forEach((s) => {
      attention.push({
        icon: 'contact',
        title: s.subject || \`Message from \${s.name || 'Visitor'}\`,
        sub: \`\${s.name || ''} <\${s.email || ''}>\`.trim(),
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
    summaries.jobs = \`\${roles.filter((r) => r.open !== false).length} open role\${roles.length === 1 ? '' : 's'} · \${apps.length} applicant\${apps.length === 1 ? '' : 's'}\`;
    fresh.slice(0, 3).forEach((a) => {
      attention.push({
        icon: 'jobs',
        title: \`Applicant: \${a.name || 'Candidate'}\`,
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
    summaries.blog = \`\${pub} published · \${posts.length - pub} draft\`;
  }

  if (hasMod('gallery')) {
    const gl = readJson(path.join(DATA_DIR, 'gallery.json'), {});
    const imgs = Array.isArray(gl.images) ? gl.images : [];
    summaries.gallery = \`\${imgs.length} photo\${imgs.length === 1 ? '' : 's'}\`;
  }

  if (hasMod('events')) {
    const ev = readJson(path.join(DATA_DIR, 'events.json'), {});
    const list = Array.isArray(ev.events) ? ev.events : [];
    const rsvps = list.reduce((sum, e) => sum + (e.rsvps || []).reduce((s, r) => s + (r.seats || 1), 0), 0);
    summaries.events = \`\${list.length} event\${list.length === 1 ? '' : 's'} · \${rsvps} RSVP\${rsvps === 1 ? '' : 's'}\`;
  }

  if (hasMod('login')) {
    let userCount = 0;
    try {
      const row = getDb().prepare("SELECT COUNT(*) as c FROM sqlite_master WHERE type='table' AND name='users'").get();
      if (row && row.c > 0) {
        userCount = Number(getDb().prepare('SELECT COUNT(*) as c FROM users').get()?.c || 0);
      }
    } catch {}
    summaries.login = \`\${userCount} member\${userCount === 1 ? '' : 's'}\`;
  }

  if (hasMod('pricing')) {
    const pr = readJson(path.join(DATA_DIR, 'pricing.json'), {});
    const tiers = Array.isArray(pr.tiers) ? pr.tiers : [];
    summaries.pricing = \`\${tiers.length} plan\${tiers.length === 1 ? '' : 's'}\`;
  }

  if (hasMod('features')) {
    const ft = readJson(path.join(DATA_DIR, 'features.json'), {});
    const items = Array.isArray(ft.items) ? ft.items : [];
    summaries.features = \`\${items.length} feature\${items.length === 1 ? '' : 's'}\`;
  }

  if (hasMod('stats')) {
    const st = readJson(path.join(DATA_DIR, 'stats.json'), {});
    const metrics = Array.isArray(st.metrics) ? st.metrics : [];
    summaries.stats = \`\${metrics.length} metric\${metrics.length === 1 ? '' : 's'}\`;
  }

  if (hasMod('testimonials')) {
    const ts = readJson(path.join(DATA_DIR, 'testimonials.json'), {});
    const quotes = Array.isArray(ts.quotes) ? ts.quotes : [];
    summaries.testimonials = \`\${quotes.length} review\${quotes.length === 1 ? '' : 's'}\`;
  }

  if (hasMod('team')) {
    const tm = readJson(path.join(DATA_DIR, 'team.json'), {});
    const members = Array.isArray(tm.members) ? tm.members : [];
    summaries.team = \`\${members.length} member\${members.length === 1 ? '' : 's'}\`;
  }

  if (hasMod('faq')) {
    const fq = readJson(path.join(DATA_DIR, 'faq.json'), {});
    const items = Array.isArray(fq.items) ? fq.items : [];
    summaries.faq = \`\${items.length} question\${items.length === 1 ? '' : 's'}\`;
  }

  if (hasMod('about')) {
    const ab = readJson(path.join(DATA_DIR, 'about.json'), {});
    const values = Array.isArray(ab.values) ? ab.values : [];
    summaries.about = \`\${values.length} value\${values.length === 1 ? '' : 's'}\`;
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
        href: \`/manage/\${m.id}\`,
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
    const badgeHtml = item.badge > 0 ? \`<span class="op-nav-badge">\${item.badge}</span>\` : '';
    return \`<a href="\${item.href}" class="op-nav-item\${active}" title="\${escapeHtml(item.label)}">
      <span class="op-nav-icon">\${ownerIcon(item.icon)}</span>
      <span class="op-nav-label">\${escapeHtml(item.label)}</span>
      \${badgeHtml}
    </a>\`;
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
    const badge = item.badge > 0 ? \`<span class="op-launcher-badge">\${item.badge}</span>\` : '';
    return \`<a href="\${item.href}" class="op-launcher-tile\${active}">
      \${badge}
      <span class="op-squircle">\${ownerIcon(item.icon)}</span>
      <span>\${escapeHtml(item.shortLabel || item.label)}</span>
    </a>\`;
  }).join('');

  return \`<!DOCTYPE html>
<html lang="en" class="\${OWNER_THEME_MODE === 'dark' ? 'dark' : ''}" data-studio-mode="\${OWNER_THEME_MODE}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>\${escapeHtml(activeMeta.label)} — \${escapeHtml(siteTitle)}</title>
  <script>
    (function() {
      try {
        var p = localStorage.getItem('bc-op-theme') || 'auto';
        var d = p === 'dark' || (p !== 'light' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
        if (d) { document.documentElement.classList.add('op-dark', 'dark'); document.documentElement.setAttribute('data-op-theme', 'dark'); }
      } catch (e) {}
    })();
  </script>
  <link rel="stylesheet" href="\${assetUrl('/theme.css')}" />
  <link rel="stylesheet" href="\${assetUrl('/design.css')}" />
  <link rel="stylesheet" href="\${assetUrl('/owner.css')}" />
  <style>\${OWNER_THEME_CSS}</style>
</head>
<body class="bc-owner-body">
  <div class="op-app" id="op-app">
    <div class="op-rail-backdrop" id="op-rail-backdrop"></div>

    <aside class="op-sidebar" id="op-sidebar" aria-label="Workspace navigation">
      <div class="op-sidebar-head">
        <a href="/manage" class="op-brand-pill" title="\${escapeHtml(siteTitle)}">
          <span class="op-brand-mark">\${logoUrl ? \`<img src="\${escapeHtml(logoUrl)}" alt="" />\` : escapeHtml(monogram)}</span>
          <span class="op-brand-text">
            <span class="op-brand-name">\${escapeHtml(siteTitle)}</span>
            <span class="op-brand-sub"><span class="op-live-dot"></span>Owner OS</span>
          </span>
        </a>
        <a href="/" target="_blank" rel="noopener" class="op-icon-btn op-sidebar-ext" title="Open Public Website">\${ownerIcon('external')}</a>
      </div>

      <button type="button" class="op-cmd-trigger" data-op-cmd-open aria-label="Search or jump to">
        <span class="op-cmd-trigger-left">\${ownerIcon('search')}<span class="op-cmd-trigger-text">Jump to...</span></span>
        <span class="op-kbd">⌘K</span>
      </button>

      <div class="op-nav-scroll">
        <div class="op-nav-group">
          <div class="op-nav-group-label">Workspace</div>
          <div class="op-nav-list">\${workspaceNav.map(renderNavItem).join('')}</div>
        </div>
        \${opsNav.length ? \`
        <div class="op-nav-group">
          <div class="op-nav-group-label">Operations</div>
          <div class="op-nav-list">\${opsNav.map(renderNavItem).join('')}</div>
        </div>\` : ''}
        \${contentNav.length ? \`
        <div class="op-nav-group">
          <div class="op-nav-group-label">Content &amp; Access</div>
          <div class="op-nav-list">\${contentNav.map(renderNavItem).join('')}</div>
        </div>\` : ''}
      </div>

      <div class="op-sidebar-foot">
        <button type="button" class="op-icon-btn" data-op-rail-toggle title="Toggle sidebar">\${ownerIcon('sidebar')}</button>
        <button type="button" class="bc-btn bc-btn-ghost bc-btn-sm" data-op-theme-toggle style="gap:5px;">\${ownerIcon('moon')}<span class="op-foot-label">Theme</span></button>
        <form method="POST" action="/api/owner/auth-logout" style="margin:0;">
          <button type="submit" class="op-icon-btn" title="Sign Out" aria-label="Sign Out">\${ownerIcon('logout')}</button>
        </form>
      </div>
    </aside>

    <div class="op-window">
      <!-- Desktop & Tablet App Topbar -->
      <header class="op-topbar">
        <div class="op-topbar-left">
          <div class="op-topbar-title-wrap">
            <span class="op-topbar-icon">\${ownerIcon(activeMeta.icon)}</span>
            <h1 class="op-topbar-title">\${escapeHtml(activeMeta.label)}</h1>
          </div>
          <span class="op-topbar-sep" id="op-topbar-sep" style="display:none;"></span>
          <div class="op-topbar-tabs" id="op-topbar-tabs" role="tablist"></div>
        </div>
        <div class="op-topbar-actions" id="op-topbar-actions">
          <a href="/" target="_blank" rel="noopener" class="bc-btn bc-btn-outline bc-btn-sm">\${ownerIcon('external')}<span>Live Site</span></a>
        </div>
      </header>

      <!-- Phone Native Frosted App Bar -->
      <header class="op-mobile-bar">
        <div class="op-mobile-bar-left">
          <span class="op-topbar-icon">\${ownerIcon(activeMeta.icon)}</span>
          <span class="op-mobile-title">\${escapeHtml(activeMeta.label)}</span>
        </div>
        <div class="op-mobile-actions">
          <div id="op-mobile-actions" style="display:inline-flex; align-items:center; gap:6px;"></div>
          <button type="button" class="op-icon-btn" data-op-cmd-open aria-label="Search">\${ownerIcon('search')}</button>
        </div>
      </header>
      <div class="op-mobile-tabs-bar" id="op-mobile-tabs" role="tablist"></div>

      <div class="op-workspace" id="op-workspace">
        <main class="bc-owner-main">
          \${contentHtml}
        </main>
      </div>

      <!-- Phone Fixed 5-Tab Bottom Navigation -->
      <nav class="op-bottom-nav" aria-label="Primary mobile navigation">
        \${bottomTabs.map((t) => \`
          <a href="\${t.href}" class="op-bottom-tab\${activeModuleId === t.id ? ' active' : ''}">
            \${t.badge > 0 ? \`<span class="op-bottom-dot">\${t.badge}</span>\` : ''}
            \${ownerIcon(t.icon)}
            <span>\${escapeHtml(t.shortLabel || t.label)}</span>
          </a>
        \`).join('')}
        <button type="button" class="op-bottom-tab" data-op-open-launcher>
          \${ownerIcon('apps')}
          <span>Modules</span>
        </button>
      </nav>
    </div>
  </div>

  <!-- Phone Squircle Launcher Template -->
  <template id="op-launcher-template">
    <div class="op-launcher-grid">\${launcherTilesHtml}</div>
    <div style="display:flex; flex-direction:column; gap:8px; margin-top:6px; padding-top:14px; border-top:1px solid var(--op-border);">
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
        <a href="/" target="_blank" rel="noopener" class="bc-btn bc-btn-outline">\${ownerIcon('external')}<span>Live Website</span></a>
        <button type="button" class="bc-btn bc-btn-outline" data-op-launcher-theme>\${ownerIcon('moon')}<span>Portal Theme</span></button>
      </div>
      <form method="POST" action="/api/owner/auth-logout" style="margin:0;">
        <button type="submit" class="bc-btn bc-btn-danger bc-btn-full">\${ownerIcon('logout')}<span>Sign Out</span></button>
      </form>
    </div>
  </template>

  <!-- Command Palette (⌘K) -->
  <div class="op-cmd-backdrop" id="op-cmd-backdrop" role="dialog" aria-modal="true" aria-label="Command palette">
    <div class="op-cmd-dialog">
      <div class="op-cmd-input-row">
        \${ownerIcon('search')}
        <input id="op-cmd-input" class="op-cmd-input" placeholder="Jump to module, tool, or action..." autocomplete="off" />
        <span class="op-kbd">ESC</span>
      </div>
      <div class="op-cmd-list" id="op-cmd-list"></div>
    </div>
  </div>

  <script>window.__OP_COMMANDS = \${JSON.stringify(commands)};</script>
  <script src="\${assetUrl('/owner.js')}"></script>
</body>
</html>\`;
}

// --- HTTP Request Handler ---

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url, \`http://\${req.headers.host || 'localhost'}\`);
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
        \`\${cookieName}=\${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax\${secureAttr}\`,
        \`\${LEGACY_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax\${secureAttr}; Max-Age=0\`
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
        \`\${cookieName}=; Path=/; HttpOnly; SameSite=Lax\${secureAttr}; Max-Age=0\`,
        \`\${LEGACY_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax\${secureAttr}; Max-Age=0\`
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

      const subPath = pathname.replace(/^\\/manage\\/?/, '');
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
          ? \`<div class="op-list">
              \${stats.attention.map((item) => \`
                <a href="\${item.href}" class="op-list-row">
                  <span class="op-avatar">\${ownerIcon(item.icon)}</span>
                  <span class="op-row-main">
                    <span class="op-row-title"><span class="op-row-title-text">\${escapeHtml(item.title)}</span></span>
                    <span class="op-row-sub">\${escapeHtml(item.sub)}</span>
                  </span>
                  <span class="op-row-end">
                    <span class="op-pill op-pill-\${escapeHtml(item.tone || 'brand')}">\${escapeHtml(item.pill)}</span>
                    \${ownerIcon('chevronRight', 'op-row-chevron')}
                  </span>
                </a>
              \`).join('')}
            </div>\`
          : \`<div class="op-surface op-empty" style="margin-bottom:0;">
              <span class="op-empty-icon">\${ownerIcon('check')}</span>
              <h3>Everything is up to date</h3>
              <p>Incoming orders, bookings, inquiries, and applications will appear here as soon as they arrive.</p>
            </div>\`;

        const modulesListHtml = featureMods.length
          ? \`<div class="op-list">
              \${featureMods.map((m) => {
                const meta = OWNER_NAV_META[m.id] || { label: m.manifest.name, icon: 'page' };
                const badge = stats.badges[m.id] || 0;
                const sum = stats.summaries[m.id] || m.manifest.description || '';
                return \`<a href="/manage/\${m.id}" class="op-list-row">
                  <span class="op-avatar">\${ownerIcon(meta.icon)}</span>
                  <span class="op-row-main">
                    <span class="op-row-title"><span class="op-row-title-text">\${escapeHtml(meta.label)}</span></span>
                    <span class="op-row-sub">\${escapeHtml(sum)}</span>
                  </span>
                  <span class="op-row-end">
                    \${badge > 0 ? \`<span class="op-pill op-pill-brand">\${badge}</span>\` : ''}
                    \${ownerIcon('chevronRight', 'op-row-chevron')}
                  </span>
                </a>\`;
              }).join('')}
            </div>\`
          : \`<div class="op-surface"><p class="bc-muted" style="margin:0;">No additional feature modules installed.</p></div>\`;

        const contentHtml = \`
          <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; margin-bottom:16px;">
            <div>
              <div class="bc-muted" style="font-size:11.5px; font-weight:600; text-transform:uppercase; letter-spacing:0.06em;">Website Management Overview</div>
              <h2 style="margin:2px 0 0; font-size:20px; font-weight:700; letter-spacing:-0.02em;">\${escapeHtml(siteTitle)}</h2>
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              \${quickActions.slice(0, 4).map((a) => \`<a href="\${a.href}" class="bc-btn bc-btn-outline bc-btn-sm">\${ownerIcon(a.icon)}<span>\${escapeHtml(a.label)}</span></a>\`).join('')}
            </div>
          </div>

          <div class="op-kpi-grid">
            <div class="op-kpi-card">
              <div class="op-kpi-top"><span>Needs Attention</span>\${ownerIcon('overview')}</div>
              <div class="op-kpi-val">\${stats.totalAttention}</div>
              <div class="op-kpi-sub">\${stats.totalAttention === 0 ? 'All queues clear' : 'Actionable items'}</div>
            </div>
            <a href="/manage/edit" class="op-kpi-card">
              <div class="op-kpi-top"><span>Live Pages</span>\${ownerIcon('pencil')}</div>
              <div class="op-kpi-val">\${pageCount}</div>
              <div class="op-kpi-sub">Tap to edit visually</div>
            </a>
            <a href="/manage/media" class="op-kpi-card">
              <div class="op-kpi-top"><span>Media Assets</span>\${ownerIcon('media')}</div>
              <div class="op-kpi-val">\${mediaCount}</div>
              <div class="op-kpi-sub">Photos &amp; graphics</div>
            </a>
            <a href="/manage/settings" class="op-kpi-card">
              <div class="op-kpi-top"><span>Active Modules</span>\${ownerIcon('apps')}</div>
              <div class="op-kpi-val">\${featureMods.length}</div>
              <div class="op-kpi-sub">Settings &amp; brand</div>
            </a>
          </div>

          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(310px, 1fr)); gap:18px; align-items:start;">
            <div>
              <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:9px;">
                <strong style="font-size:13px;">Action Queue</strong>
                \${stats.totalAttention > 0 ? \`<span class="op-pill op-pill-warning">\${stats.totalAttention} pending</span>\` : ''}
              </div>
              \${attentionHtml}
            </div>
            <div>
              <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:9px;">
                <strong style="font-size:13px;">Modules &amp; Workspaces</strong>
                <a href="/manage/settings" class="bc-link" style="font-size:12px;">Appearance &amp; Nav →</a>
              </div>
              \${modulesListHtml}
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
        \`;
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
        const contentHtml = \`
          <form id="bc-settings-form" style="max-width:780px; margin:0 auto;">
            <div data-op-tab-panel="appearance" class="op-surface">
              <div style="display:flex; flex-wrap:wrap; align-items:flex-start; justify-content:space-between; gap:12px; margin-bottom:14px;">
                <div>
                  <h2 style="margin:0; font-size:15.5px;">Appearance &amp; Navigation</h2>
                  <p class="bc-muted" style="margin:3px 0 0; font-size:12.5px;">Visitor colour mode and the auto-generated site navigation.</p>
                </div>
                <a href="/manage/edit" class="bc-btn bc-btn-outline bc-btn-sm">\${ownerIcon('pencil')}<span>Site Text &amp; Images</span></a>
              </div>
              <div class="bc-form">
                <div class="op-grid-3" id="op-theme-cards">
                  \${[
                    { id: 'auto', title: 'Auto (System)', desc: 'Matches visitor device' },
                    { id: 'light', title: 'Light Mode', desc: 'Always bright surfaces' },
                    { id: 'dark', title: 'Dark Mode', desc: 'Always dark surfaces' }
                  ].map((opt) => \`
                    <label style="border:1.5px solid \${currentThemeMode === opt.id ? 'var(--op-brand)' : 'var(--op-border)'}; background:\${currentThemeMode === opt.id ? 'var(--op-brand-soft)' : 'var(--op-bg-subtle)'}; border-radius:var(--op-radius); padding:12px; cursor:pointer; display:flex; flex-direction:column; gap:3px;" data-theme-card="\${opt.id}">
                      <div style="display:flex; align-items:center; justify-content:space-between;">
                        <strong style="font-size:13px;">\${opt.title}</strong>
                        <input type="radio" name="themeMode" value="\${opt.id}" \${currentThemeMode === opt.id ? 'checked' : ''} />
                      </div>
                      <span class="bc-muted" style="font-size:11.5px;">\${opt.desc}</span>
                    </label>
                  \`).join('')}
                </div>

                \${autoNav.length ? \`
                <div style="margin-top:8px; padding:13px; border:1px solid var(--op-border); border-radius:var(--op-radius); background:var(--op-bg-subtle);">
                  <div style="font-size:12px; font-weight:600; margin-bottom:8px;">Auto-Generated Header &amp; Footer Navigation</div>
                  <div style="display:flex; flex-wrap:wrap; gap:6px;">
                    \${autoNav.map((n, i) => \`<span class="op-pill">\${i + 1}. \${escapeHtml(n.label)} <span class="bc-muted op-mono" style="font-size:10.5px;">\${escapeHtml(n.href)}</span></span>\`).join('')}
                  </div>
                </div>\` : ''}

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
        \`;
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
        const contentHtml = \`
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
                  \${ownerIcon('search')}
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
        \`;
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
          .map((p) => \`<option value="\${escapeHtml(p.path)}" \${p.path === initialPage ? 'selected' : ''}>\${escapeHtml(p.label)} (\${escapeHtml(p.path)})</option>\`)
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

        const contentHtml = \`
          <!-- Phone (< 768px): Native Page & Section Quick-Edit Workspace -->
          <div class="op-phone-only">
            <div class="op-surface" style="margin-bottom:12px; padding:14px;">
              <div style="font-weight:700; font-size:14.5px; margin-bottom:3px;">Pages &amp; Sections</div>
              <p class="bc-muted" style="margin:0 0 10px; font-size:12.5px;">Tap a page to edit headings, copy, and image slots, or open the full interactive canvas on a tablet or desktop.</p>
              <button type="button" id="op-phone-site-details" class="bc-btn bc-btn-outline bc-btn-sm">\${ownerIcon('settings')}<span>Site Text &amp; Images</span></button>
            </div>
            <div class="op-list" id="op-phone-pages-list">
              \${phonePageCards.map((p) => \`
                <button type="button" class="op-list-row" data-phone-page="\${escapeHtml(p.id)}" data-phone-path="\${escapeHtml(p.path)}" style="width:100%; border-left:0; border-right:0; border-top:0; background:transparent; text-align:left; font-family:inherit;">
                  <span class="op-avatar">\${ownerIcon(p.icon)}</span>
                  <span class="op-row-main">
                    <span class="op-row-title"><span class="op-row-title-text">\${escapeHtml(p.label)}</span></span>
                    <span class="op-row-sub op-mono">\${escapeHtml(p.path)}</span>
                  </span>
                  <span class="op-row-end">
                    <span class="op-pill">\${p.id === 'home' ? 'Home' : 'Edit'}</span>
                    \${ownerIcon('chevronRight', 'op-row-chevron')}
                  </span>
                </button>
              \`).join('')}
            </div>
          </div>

          <!-- Tablet & Desktop (>= 768px): Full Edge-to-Edge Live Visual Studio Canvas -->
          <div class="op-tablet-desktop-only op-bleed">
            <div class="op-studio-bar">
              <div class="op-studio-group">
                <select id="bc-inline-page" class="bc-select" aria-label="Page to edit" style="width:auto; min-width:168px; height:34px; font-weight:600;">\${pageOptions}</select>
                <button type="button" id="bc-site-details-btn" class="bc-btn bc-btn-outline bc-btn-sm">\${ownerIcon('settings')}<span>Site Text &amp; Images</span></button>
              </div>

              <div class="op-studio-group">
                <div class="bc-inline-viewports" role="group" aria-label="Preview size">
                  ${Object.values(PREVIEW_VIEWPORTS)
                    .map(
                      (vp, idx) =>
                        `<button type="button" class="bc-inline-viewport${idx === 0 ? ' active' : ''}" data-viewport="${vp.id}" aria-pressed="${idx === 0 ? 'true' : 'false'}">${vp.shortLabel} <span>${vp.width}×${vp.height}</span></button>`
                    )
                    .join('\n                  ')}
                </div>
                <span id="bc-inline-viewport-tag" class="bc-inline-viewport-tag">${PREVIEW_VIEWPORTS.desktop.tag}</span>
              </div>

              <div class="op-studio-group">
                <span id="bc-inline-status" class="bc-inline-status">Ready</span>
                <a id="bc-inline-open" class="bc-btn bc-btn-outline bc-btn-sm" href="\${escapeHtml(initialPage)}" target="_blank" rel="noopener">\${ownerIcon('external')}<span>Open</span></a>
                <button type="button" id="bc-inline-save" class="bc-btn bc-btn-primary bc-btn-sm" disabled>\${ownerIcon('check')}<span>Save Changes</span></button>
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

              var siteDetailsData = \${JSON.stringify(siteDetails)};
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
              var phoneData = \${JSON.stringify(phoneEditableData)};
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
        \`;
        if (reqUrl.searchParams.get('embed') === '1') {
          return sendHtml(
            res,
            200,
            \`<!DOCTYPE html><html lang="en" class="\${OWNER_THEME_MODE === 'dark' ? 'dark' : ''}" data-studio-mode="\${OWNER_THEME_MODE}" data-owner-edit-embed="1"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><style>\${OWNER_THEME_CSS}</style><link rel="stylesheet" href="\${assetUrl('/owner.css')}" /><style>body{margin:0}.op-app{min-height:100dvh}.bc-owner-body{background:hsl(var(--background));color:hsl(var(--foreground));}.op-studio-bar{display:none!important}html[data-owner-edit-embed],html[data-owner-edit-embed] body{height:100%;overflow:hidden}html[data-owner-edit-embed] .bc-inline-frame-wrap{height:100dvh!important;min-height:0!important}html[data-owner-edit-embed] .bc-inline-frame-center{padding:12px!important}html[data-owner-edit-embed] .bc-inline-frame-badge{bottom:14px;right:14px}</style></head><body class="bc-owner-body"><div id="op-app" class="op-app">\${contentHtml}</div><script src="\${assetUrl('/owner.js')}"></script><script>
(function(){
  function sendState(){
    var statusEl=document.getElementById('bc-inline-status');
    var pageEl=document.getElementById('bc-inline-page');
    var text=statusEl?statusEl.textContent:'Ready';
    var m=text.match(/Unsaved \\((\\d+)\\)/);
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
</script></body></html>\`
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
    const overlaysHtml = overlayParts.join('\\n');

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
            reqUrl: new URL(\`http://localhost\${modRoute}\`),
            ctx
          });
          html = typeof rendered === 'string' ? rendered : rendered.html;
        }
        if (html) {
          homeParts.push(\`<div id="section-\${escapeHtml(mod.id)}" class="bc-home-section">\${html}</div>\`);
        }
      }

      if (homeParts.length > 0) {
        return sendHtml(
          res,
          200,
          renderPublicDocument({
            project,
            headerHtml,
            bodyHtml: homeParts.join('\\n'),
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
          res.writeHead(302, { Location: \`/#section-\${mod.id}\` });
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
        bodyHtml: \`<section class="bc-section"><div class="bc-container"><h1>404 — Page Not Found</h1><p>The page <code>\${escapeHtml(pathname)}</code> does not exist.</p><a href="/" class="bc-btn bc-btn-primary">Go Home</a></div></section>\`,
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
  console.log(\`[ByteCrushed Site] Running at http://localhost:\${PORT}\`);
});
`;
}

function buildSiteCss() {
  return `*, *::before, *::after { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body.bc-body {
  margin: 0;
  font-family: var(--font-sans, system-ui, -apple-system, sans-serif);
  background: hsl(var(--background));
  color: hsl(var(--foreground));
  line-height: 1.65;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  -webkit-font-smoothing: antialiased;
}
.bc-main { flex: 1; }
.bc-home-section { scroll-margin-top: 84px; }
.bc-container { max-width: 1180px; margin: 0 auto; padding: 0 1.5rem; }
.bc-section { padding: 4.5rem 0; }
.bc-section-muted { background: hsl(var(--muted) / 0.35); border-top: 1px solid hsl(var(--border)); border-bottom: 1px solid hsl(var(--border)); }
.bc-eyebrow {
  display: inline-block; font-size: 0.75rem; font-weight: 600;
  letter-spacing: 0.08em; color: hsl(var(--primary)); margin-bottom: 0.75rem;
}
.bc-display {
  font-size: clamp(2.25rem, 4.5vw, 3.5rem); line-height: 1.1;
  letter-spacing: -0.025em; font-weight: 700; margin: 0 0 1.25rem;
}
.bc-h1 { font-size: clamp(1.85rem, 3.2vw, 2.75rem); line-height: 1.15; letter-spacing: -0.02em; font-weight: 700; margin: 0 0 1rem; }
.bc-h2 { font-size: clamp(1.35rem, 2.2vw, 1.85rem); line-height: 1.25; letter-spacing: -0.015em; font-weight: 600; margin: 0 0 0.75rem; }
.bc-lead { font-size: 1.125rem; color: hsl(var(--muted-foreground)); line-height: 1.65; margin: 0 0 1.75rem; max-width: 62ch; }
.bc-prose { max-width: 68ch; font-size: 1.025rem; line-height: 1.75; color: hsl(var(--foreground) / 0.9); }
.bc-prose p { margin: 0 0 1.25rem; }
.bc-prose h1 { font-size: clamp(1.75rem, 3vw, 2.35rem); line-height: 1.2; font-weight: 700; margin: 2.25rem 0 0.85rem; color: hsl(var(--foreground)); }
.bc-prose h2 { font-size: clamp(1.35rem, 2.2vw, 1.75rem); line-height: 1.25; font-weight: 600; margin: 2rem 0 0.75rem; color: hsl(var(--foreground)); }
.bc-prose h3 { font-size: clamp(1.125rem, 1.8vw, 1.35rem); line-height: 1.35; font-weight: 600; margin: 1.65rem 0 0.6rem; color: hsl(var(--foreground)); }
.bc-prose h4 { font-size: 1.05rem; line-height: 1.4; font-weight: 600; margin: 1.4rem 0 0.5rem; color: hsl(var(--foreground)); }
.bc-prose a { color: hsl(var(--primary)); text-decoration: underline; text-underline-offset: 2px; }
.bc-prose a:hover { opacity: 0.85; }
.bc-prose ul, .bc-prose ol { margin: 0 0 1.25rem; padding-left: 1.5rem; }
.bc-prose ul { list-style: disc; }
.bc-prose ol { list-style: decimal; }
.bc-prose li { margin: 0.35rem 0; }
.bc-prose blockquote { margin: 1.5rem 0; padding: 0.75rem 1.25rem; border-left: 3px solid hsl(var(--primary)); background: hsl(var(--muted) / 0.35); border-radius: 0 var(--radius, 0.5rem) var(--radius, 0.5rem) 0; color: hsl(var(--foreground) / 0.88); font-style: italic; }
.bc-prose blockquote p:last-child { margin-bottom: 0; }
.bc-prose code { font-family: var(--font-mono, ui-monospace, monospace); font-size: 0.88em; background: hsl(var(--muted)); color: hsl(var(--foreground)); padding: 0.15rem 0.35rem; border-radius: 4px; }
.bc-prose pre { margin: 1.5rem 0; padding: 1rem 1.2rem; background: hsl(var(--muted) / 0.65); border: 1px solid hsl(var(--border)); border-radius: var(--radius, 0.5rem); overflow-x: auto; line-height: 1.55; }
.bc-prose pre code { background: transparent; padding: 0; font-size: 0.875rem; }
.bc-prose hr { border: 0; border-top: 1px solid hsl(var(--border)); margin: 2rem 0; }
.bc-prose img { max-width: 100%; height: auto; border-radius: var(--image-radius, var(--radius, 0.5rem)); margin: 1.5rem 0; display: block; }
.bc-prose figure { margin: 1.75rem 0; }
.bc-prose figure img { margin: 0 auto; }
.bc-prose figcaption { font-size: 0.85rem; color: hsl(var(--muted-foreground)); text-align: center; margin-top: 0.5rem; }
.bc-prose table { width: 100%; border-collapse: collapse; margin: 1.5rem 0; font-size: 0.94rem; overflow-x: auto; display: block; }
.bc-prose th, .bc-prose td { border: 1px solid hsl(var(--border)); padding: 0.6rem 0.85rem; text-align: left; }
.bc-prose th { background: hsl(var(--muted) / 0.5); font-weight: 600; color: hsl(var(--foreground)); }
.bc-prose [data-yoopta-callout], .bc-prose .yoopta-callout { margin: 1.5rem 0; padding: 1rem 1.25rem; border-radius: var(--radius, 0.5rem); border: 1px solid hsl(var(--border)); background: hsl(var(--muted) / 0.45); }
.bc-prose details { margin: 1.25rem 0; border: 1px solid hsl(var(--border)); border-radius: var(--radius, 0.5rem); padding: 0.75rem 1rem; background: hsl(var(--card)); }
.bc-prose summary { cursor: pointer; font-weight: 600; color: hsl(var(--foreground)); }
.bc-prose iframe { max-width: 100%; border: 0; border-radius: var(--radius, 0.5rem); margin: 1.5rem 0; display: block; }
.bc-hero { padding: 4.5rem 0; background: hsl(var(--background)); border-bottom: 1px solid hsl(var(--border)); }
.bc-hero-actions { display: flex; gap: 0.85rem; flex-wrap: wrap; align-items: center; }

/* Hero 1: Editorial Frame */
.bc-hero-frame { padding: clamp(2rem, 4.5vw, 3.75rem) 0; background: hsl(var(--muted) / 0.25); }
.bc-hero-frame-shell { background: hsl(var(--card)); border: 1px solid hsl(var(--border)); border-radius: var(--radius, 0.5rem); overflow: hidden; box-shadow: var(--shadow-sm); }
.bc-hero-frame-rail { padding: 0.9rem clamp(1.5rem, 3.5vw, 2.5rem); border-bottom: 1px solid hsl(var(--border)); display: flex; align-items: center; justify-content: space-between; }
.bc-hero-frame-rail .bc-eyebrow { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.14em; margin: 0; }
.bc-hero-frame-grid { display: grid; grid-template-columns: 1fr; }
.bc-hero-frame-copy { display: flex; flex-direction: column; justify-content: space-between; min-width: 0; }
.bc-hero-frame-head { padding: clamp(2rem, 4.5vw, 3.75rem) clamp(1.5rem, 3.5vw, 2.5rem); }
.bc-hero-frame-head .bc-display { font-size: clamp(2.75rem, 6.2vw, 5.5rem); line-height: 0.95; letter-spacing: -0.04em; margin: 0; max-width: 12ch; }
.bc-hero-frame-footer { display: grid; grid-template-columns: 1fr; gap: 1.25rem; align-items: end; padding: 1.4rem clamp(1.5rem, 3.5vw, 2.5rem); border-top: 1px solid hsl(var(--border)); background: hsl(var(--muted) / 0.22); }
.bc-hero-frame-footer .bc-lead { font-size: 0.94rem; line-height: 1.55; margin: 0; max-width: 40ch; }
.bc-hero-frame-media-col { border-top: 1px solid hsl(var(--border)); min-height: 300px; display: flex; }
.bc-hero-frame-media { width: 100%; height: 100%; border: 0 !important; border-radius: 0 !important; aspect-ratio: auto !important; }
.bc-hero-frame-media img { width: 100%; height: 100%; object-fit: cover; border-radius: 0 !important; }

/* Hero 2: Poster Grid */
.bc-hero-poster { position: relative; min-height: 82vh; display: flex; padding: 0; overflow: hidden; background: linear-gradient(135deg, hsl(var(--primary) / 0.28), hsl(var(--muted))); border-bottom: 1px solid hsl(var(--border)); }
.bc-hero-poster > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.bc-hero-poster > .bc-image-slot { position: absolute; inset: 0; width: 100%; height: 100%; aspect-ratio: auto !important; border: 0 !important; border-radius: 0 !important; }
.bc-hero-poster > .bc-image-slot img { width: 100%; height: 100%; object-fit: cover; border-radius: 0 !important; }
.bc-hero-poster::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0,0,0,0.34) 0%, rgba(0,0,0,0.12) 38%, rgba(0,0,0,0.78) 100%); }
.bc-hero-poster-shell { position: relative; z-index: 1; width: 100%; display: flex; flex-direction: column; justify-content: space-between; padding-top: clamp(2rem, 5vw, 3.5rem); padding-bottom: clamp(2.25rem, 5vw, 4rem); color: #fff; }
.bc-hero-poster-rail { padding-bottom: 0.9rem; border-bottom: 1px solid rgba(255,255,255,0.24); }
.bc-hero-poster-rail-empty { border-bottom: 0; padding: 0; }
.bc-hero-poster-rail .bc-eyebrow { color: rgba(255,255,255,0.86); font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.14em; margin: 0; }
.bc-hero-poster-grid { display: grid; grid-template-columns: 1fr; gap: 1.5rem; padding-top: 1.75rem; border-top: 1px solid rgba(255,255,255,0.28); align-items: end; }
.bc-hero-poster-title .bc-display { color: #fff; font-size: clamp(3rem, 8.2vw, 7rem); line-height: 0.93; letter-spacing: -0.045em; margin: 0; max-width: 13ch; }
.bc-hero-poster-side { display: flex; flex-direction: column; gap: 1.25rem; align-items: flex-start; }
.bc-hero-poster-side .bc-lead { color: rgba(255,255,255,0.86); font-size: 0.94rem; line-height: 1.55; margin: 0; max-width: 36ch; }

/* Hero 3: Monolith Split */
.bc-hero-monolith { padding: 0; background: hsl(var(--background)); border-bottom: 1px solid hsl(var(--border)); }
.bc-hero-monolith-grid { display: grid; grid-template-columns: 1fr; min-height: 76vh; }
.bc-hero-monolith-copy { display: grid; grid-template-rows: auto 1fr auto; padding: clamp(2.25rem, 5vw, 4rem) 1.5rem; min-width: 0; }
.bc-hero-monolith-rail { padding-bottom: 1rem; border-bottom: 1px solid hsl(var(--border)); margin-bottom: 2rem; }
.bc-hero-monolith-rail .bc-eyebrow { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.14em; margin: 0; }
.bc-hero-monolith-head { display: flex; align-items: center; padding: 1.25rem 0 2.25rem; }
.bc-hero-monolith-head .bc-display { font-size: clamp(3rem, 6.4vw, 5.75rem); line-height: 0.94; letter-spacing: -0.045em; margin: 0; max-width: 11ch; }
.bc-hero-monolith-footer { display: grid; grid-template-columns: 1fr; gap: 1.25rem; align-items: end; padding-top: 1.5rem; border-top: 1px solid hsl(var(--border)); }
.bc-hero-monolith-footer .bc-lead { font-size: 0.94rem; line-height: 1.55; margin: 0; max-width: 42ch; }
.bc-hero-monolith-media { min-height: 360px; border-top: 1px solid hsl(var(--border)); display: flex; }
.bc-hero-monolith-img { width: 100%; height: 100%; border: 0 !important; border-radius: 0 !important; aspect-ratio: auto !important; }
.bc-hero-monolith-img img { width: 100%; height: 100%; object-fit: cover; border-radius: 0 !important; }

/* Hero 4: Magazine Masthead */
.bc-hero-masthead { padding: clamp(2.5rem, 6vw, 4.75rem) 0 clamp(3rem, 6vw, 5rem); background: hsl(var(--background)); }
.bc-hero-masthead-rail { padding-bottom: 0.85rem; margin-bottom: 1.5rem; border-bottom: 1px solid hsl(var(--border)); }
.bc-hero-masthead-rail .bc-eyebrow { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.14em; margin: 0; }
.bc-hero-masthead-head { padding-bottom: clamp(1.75rem, 4vw, 3rem); }
.bc-hero-masthead-head .bc-display { font-size: clamp(3.25rem, 8.8vw, 7.75rem); line-height: 0.92; letter-spacing: -0.05em; margin: 0; max-width: 100%; }
.bc-hero-masthead-strip { display: grid; grid-template-columns: 1fr; gap: 1.25rem; align-items: center; padding: 1.35rem 0; border-top: 1px solid hsl(var(--border)); border-bottom: 1px solid hsl(var(--border)); margin-bottom: clamp(1.5rem, 3.5vw, 2.5rem); }
.bc-hero-masthead-lead .bc-lead { font-size: 0.95rem; line-height: 1.55; margin: 0; max-width: 52ch; }
.bc-hero-masthead-media { width: 100%; }
.bc-hero-masthead-img { width: 100%; }

/* Hero 5: Floating Dossier */
.bc-hero-dossier-section { min-height: 82vh; display: flex; align-items: flex-end; padding: clamp(3rem, 7vw, 5.5rem) 0; }
.bc-hero-dossier-grid { position: relative; z-index: 2; width: 100%; display: grid; grid-template-columns: 1fr; }
.bc-hero-dossier { background: hsl(var(--card)); color: hsl(var(--card-foreground)); border: 1px solid hsl(var(--border)); border-radius: var(--radius, 0.5rem); overflow: hidden; box-shadow: var(--shadow-lg); max-width: 640px; }
.bc-hero-dossier-top { padding: 0.85rem 1.75rem; border-bottom: 1px solid hsl(var(--border)); }
.bc-hero-dossier-top .bc-eyebrow { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.14em; margin: 0; color: hsl(var(--primary)); }
.bc-hero-dossier-body { padding: clamp(1.75rem, 3.5vw, 2.75rem) 1.75rem; }
.bc-hero-dossier-body .bc-display { font-size: clamp(2.4rem, 5vw, 4.25rem); line-height: 0.96; letter-spacing: -0.04em; margin: 0; max-width: 14ch; }
.bc-hero-dossier-footer { display: grid; grid-template-columns: 1fr; gap: 1.25rem; align-items: end; padding: 1.35rem 1.75rem; border-top: 1px solid hsl(var(--border)); background: hsl(var(--muted) / 0.35); }
.bc-hero-dossier-footer .bc-lead { color: hsl(var(--muted-foreground)); font-size: 0.92rem; line-height: 1.55; margin: 0; max-width: 42ch; }

/* Hero 6: Centered Stage */
.bc-hero-stage { min-height: 86vh; display: flex; align-items: stretch; padding: clamp(2.25rem, 5vw, 4rem) 0; }
.bc-hero-stage-wrap { display: flex; width: 100%; }
.bc-hero-stage-frame { width: 100%; display: flex; flex-direction: column; justify-content: space-between; border: 1px solid rgba(255,255,255,0.24); border-radius: var(--radius, 0.5rem); overflow: hidden; background: rgba(0,0,0,0.18); backdrop-filter: blur(2px); }
.bc-hero-stage-main { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: clamp(3.5rem, 8vw, 6.5rem) clamp(1.5rem, 4vw, 3rem); }
.bc-hero-stage-tag { margin-bottom: 1.5rem; padding: 0.35rem 0.9rem; border: 1px solid rgba(255,255,255,0.3); border-radius: 9999px; }
.bc-hero-stage-tag .bc-eyebrow { color: rgba(255,255,255,0.9); font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.14em; margin: 0; }
.bc-hero-stage-main .bc-display { color: #fff; font-size: clamp(3rem, 8vw, 6.75rem); line-height: 0.94; letter-spacing: -0.045em; margin: 0; max-width: 14ch; }
.bc-hero-stage-bar { display: grid; grid-template-columns: 1fr; gap: 1.25rem; align-items: center; padding: 1.35rem clamp(1.5rem, 3.5vw, 2.5rem); border-top: 1px solid rgba(255,255,255,0.24); background: rgba(0,0,0,0.32); }
.bc-hero-stage-bar .bc-lead { color: rgba(255,255,255,0.86); font-size: 0.94rem; line-height: 1.55; margin: 0; max-width: 52ch; }

/* Hero 7: Type Manifesto */
.bc-hero-manifesto { padding: clamp(3.5rem, 8vw, 6.5rem) 0 clamp(3rem, 7vw, 5.5rem); background: hsl(var(--background)); border-bottom: 1px solid hsl(var(--border)); }
.bc-hero-manifesto-rail { padding-bottom: 0.9rem; margin-bottom: clamp(2rem, 5vw, 3.5rem); border-bottom: 1px solid hsl(var(--border)); }
.bc-hero-manifesto-rail .bc-eyebrow { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.14em; margin: 0; }
.bc-hero-manifesto-head { padding-bottom: clamp(2.25rem, 5.5vw, 4.25rem); }
.bc-hero-manifesto-head .bc-display { font-size: clamp(3.4rem, 10.2vw, 8.75rem); line-height: 0.91; letter-spacing: -0.052em; margin: 0; max-width: 13ch; }
.bc-hero-manifesto-grid { display: grid; grid-template-columns: 1fr; gap: 1.5rem; padding-top: 1.75rem; border-top: 1px solid hsl(var(--border)); }
.bc-hero-manifesto-detail { display: flex; flex-direction: column; gap: 1.25rem; align-items: flex-start; }
.bc-hero-manifesto-detail .bc-lead { font-size: 0.96rem; line-height: 1.6; margin: 0; max-width: 44ch; }

@media (min-width: 640px) {
  .bc-hero-frame-footer { grid-template-columns: 1fr auto; gap: 1.5rem; }
  .bc-hero-dossier-footer { grid-template-columns: 1fr auto; gap: 1.5rem; }
}
@media (min-width: 760px) {
  .bc-hero-stage-bar { grid-template-columns: 1fr auto; gap: 2rem; }
}
@media (min-width: 900px) {
  .bc-hero-frame-grid { grid-template-columns: repeat(12, minmax(0, 1fr)); min-height: 540px; }
  .bc-hero-frame-copy { grid-column: span 7; }
  .bc-hero-frame-media-col { grid-column: span 5; border-top: 0; border-left: 1px solid hsl(var(--border)); }
  .bc-hero-poster { min-height: 88vh; }
  .bc-hero-poster-grid { grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 0; }
  .bc-hero-poster-title { grid-column: span 8; padding-right: 2.5rem; }
  .bc-hero-poster-title:only-child { grid-column: 1 / -1; padding-right: 0; }
  .bc-hero-poster-side { grid-column: span 4; border-left: 1px solid rgba(255,255,255,0.26); padding-left: 2rem; justify-content: space-between; align-self: stretch; }
  .bc-hero-monolith-grid { grid-template-columns: 1.06fr 0.94fr; min-height: 82vh; }
  .bc-hero-monolith-copy { padding-left: max(1.5rem, calc((100vw - var(--container-width, 1180px)) / 2 + 1.5rem)); padding-right: clamp(2rem, 4vw, 3.75rem); }
  .bc-hero-monolith-footer { grid-template-columns: 1fr auto; gap: 1.75rem; }
  .bc-hero-monolith-media { border-top: 0; border-left: 1px solid hsl(var(--border)); }
  .bc-hero-masthead-strip { grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 0; }
  .bc-hero-masthead-lead { grid-column: span 8; padding-right: 2rem; }
  .bc-hero-masthead-cta { grid-column: span 4; display: flex; justify-content: flex-end; border-left: 1px solid hsl(var(--border)); padding-left: 2rem; }
  .bc-hero-dossier-grid { grid-template-columns: repeat(12, minmax(0, 1fr)); }
  .bc-hero-dossier { grid-column: span 7; max-width: none; }
  .bc-hero-manifesto-grid { grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 0; }
  .bc-hero-manifesto-spacer { grid-column: span 7; }
  .bc-hero-manifesto-detail { grid-column: span 5; border-left: 1px solid hsl(var(--border)); padding-left: 2.25rem; }
}
.bc-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 1.75rem; }
.bc-split { display: grid; grid-template-columns: 1.1fr 0.9fr; gap: 3.5rem; align-items: center; }
.bc-card {
  background: hsl(var(--card));
  color: hsl(var(--card-foreground));
  border: 1px solid hsl(var(--border));
  border-radius: var(--radius, 0.5rem);
  padding: 1.75rem;
  box-shadow: var(--shadow-sm);
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease, border-color 0.2s ease;
}
.bc-card-interactive:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
  border-color: hsl(var(--primary) / 0.4);
}
.bc-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem;
  padding: 0.65rem 1.35rem; font-size: 0.925rem; font-weight: 500;
  border-radius: var(--radius, 0.5rem); border: 1px solid transparent;
  cursor: pointer; text-decoration: none;
  transition: opacity 0.15s ease, background 0.15s ease, transform 0.15s ease, border-color 0.15s ease;
}
.bc-btn:focus-visible { outline: 2px solid hsl(var(--ring)); outline-offset: 2px; }
.bc-btn-primary { background: hsl(var(--primary)); color: hsl(var(--primary-foreground)); }
.bc-btn-primary:hover { opacity: 0.92; }
.bc-btn-outline { background: transparent; border-color: hsl(var(--border)); color: hsl(var(--foreground)); }
.bc-btn-outline:hover { background: hsl(var(--accent)); }
.bc-input, .bc-textarea, .bc-select {
  width: 100%; padding: 0.65rem 0.85rem; font-size: 0.95rem; font-family: inherit;
  background: hsl(var(--background)); color: hsl(var(--foreground));
  border: 1px solid hsl(var(--input)); border-radius: var(--radius, 0.5rem);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.bc-input:focus, .bc-textarea:focus, .bc-select:focus {
  outline: none; border-color: hsl(var(--ring)); box-shadow: 0 0 0 3px hsl(var(--ring) / 0.15);
}
.bc-label { display: flex; flex-direction: column; gap: 0.4rem; font-size: 0.875rem; font-weight: 500; margin-bottom: 1.15rem; }
.bc-badge {
  display: inline-flex; align-items: center; padding: 0.22rem 0.65rem; font-size: 0.75rem; font-weight: 500;
  border-radius: 9999px; background: hsl(var(--secondary)); color: hsl(var(--secondary-foreground));
}
.bc-muted { color: hsl(var(--muted-foreground)); }
.bc-image-slot {
  position: relative; width: 100%; overflow: hidden;
  border-radius: var(--radius, 0.5rem);
  border: 1px solid hsl(var(--border));
  background: hsl(var(--muted) / 0.4);
}
.bc-image-slot-empty {
  background: linear-gradient(135deg, hsl(var(--muted) / 0.7) 0%, hsl(var(--muted) / 0.25) 100%);
  display: flex; align-items: center; justify-content: center;
}
.bc-image-slot-ornament {
  width: 48px; height: 48px; border-radius: 9999px;
  border: 1px dashed hsl(var(--border));
  background: hsl(var(--background) / 0.5);
  position: relative;
}
.bc-image-slot-ornament::after {
  content: ''; position: absolute; inset: 14px; border-radius: 4px;
  border: 1px solid hsl(var(--muted-foreground) / 0.25);
}
.bc-header-icon-btn {
  display: inline-flex; align-items: center; gap: 0.45rem;
  height: 38px; padding: 0 0.75rem; font-size: 0.85rem; font-weight: 500;
  border-radius: var(--radius, 0.5rem); border: 1px solid transparent;
  background: hsl(var(--primary)); color: hsl(var(--primary-foreground));
  cursor: pointer; text-decoration: none;
  transition: opacity 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}
.bc-header-icon-btn:hover { opacity: 0.92; border-color: transparent; }
.bc-header-icon-btn:focus-visible { outline: 2px solid hsl(var(--ring)); outline-offset: 2px; }
.bc-header-icon-btn .bc-count-pill {
  background: hsl(var(--primary-foreground));
  color: hsl(var(--primary));
}
.bc-header-icon-btn .bc-avatar-dot {
  background: hsl(var(--primary-foreground));
  color: hsl(var(--primary));
}
.bc-count-pill {
  display: inline-flex; align-items: center; justify-content: center;
  min-width: 20px; height: 20px; padding: 0 0.35rem; font-size: 0.72rem; font-weight: 600;
  border-radius: 9999px; background: hsl(var(--primary)); color: hsl(var(--primary-foreground));
}
.bc-avatar-dot {
  display: inline-flex; align-items: center; justify-content: center;
  width: 24px; height: 24px; border-radius: 9999px; font-size: 0.7rem; font-weight: 700;
  background: hsl(var(--primary)); color: hsl(var(--primary-foreground));
}
.bc-drawer-backdrop {
  position: fixed; inset: 0; z-index: 90;
  background: rgb(0 0 0 / 0.45); backdrop-filter: blur(2px);
  opacity: 0; pointer-events: none; transition: opacity 0.2s ease;
}
.bc-drawer-backdrop.open { opacity: 1; pointer-events: auto; }
.bc-drawer-panel {
  position: fixed; top: 0; right: 0; bottom: 0; z-index: 100;
  width: min(420px, 94vw); background: hsl(var(--card)); color: hsl(var(--card-foreground));
  border-left: 1px solid hsl(var(--border)); box-shadow: var(--shadow-lg);
  display: flex; flex-direction: column;
  transform: translateX(100%); transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}
.bc-drawer-panel.open { transform: translateX(0); }
.bc-drawer-head {
  display: flex; align-items: center; justify-content: space-between; gap: 0.75rem;
  padding: 1.15rem 1.35rem; border-bottom: 1px solid hsl(var(--border));
}
.bc-drawer-head h2 { margin: 0; font-size: 1.1rem; font-weight: 600; }
.bc-drawer-close {
  display: inline-flex; align-items: center; justify-content: center;
  width: 32px; height: 32px; border-radius: var(--radius, 0.5rem);
  border: 1px solid hsl(var(--border)); background: transparent; color: hsl(var(--foreground));
  cursor: pointer; font-size: 1.1rem; line-height: 1;
}
.bc-drawer-close:hover { background: hsl(var(--accent)); }
.bc-drawer-body { flex: 1; overflow-y: auto; padding: 1.25rem 1.35rem; }
.bc-drawer-footer {
  padding: 1.15rem 1.35rem; border-top: 1px solid hsl(var(--border));
  background: hsl(var(--muted) / 0.25);
}
.bc-blog-spread-lead { display: grid; grid-template-columns: 1fr; gap: 1.5rem; margin-bottom: 2.5rem; }
.bc-blog-spread-media { overflow: hidden; border-radius: var(--image-radius); }
.bc-blog-spread-media img { width: 100%; height: 100%; object-fit: cover; display: block; aspect-ratio: 16 / 10; }
.bc-blog-spread-body { max-width: 620px; }
.bc-blog-mosaic { display: grid; grid-template-columns: 1fr; gap: 1rem; }
.bc-blog-mosaic .bc-blog-mosaic-item { min-width: 0; }
.bc-blog-rail { display: flex; gap: 1rem; overflow-x: auto; scroll-snap-type: x mandatory; padding-bottom: 1rem; -webkit-overflow-scrolling: touch; }
.bc-blog-rail > article { flex: 0 0 88%; scroll-snap-align: start; }
.bc-blog-index-row { display: grid; grid-template-columns: 1fr; gap: 0.4rem; padding: 1.5rem 0; border-bottom: 1px solid hsl(var(--border)); }
.bc-blog-index-meta { font-size: 0.8rem; color: hsl(var(--muted-foreground)); display: flex; gap: 0.6rem; flex-wrap: wrap; }
@media (min-width: 700px) {
  .bc-blog-mosaic { grid-template-columns: repeat(6, 1fr); }
  .bc-blog-mosaic .bc-blog-mosaic-item { grid-column: span 2; }
  .bc-blog-mosaic .bc-blog-mosaic-item--wide { grid-column: span 4; }
  .bc-blog-rail > article { flex-basis: 44%; }
  .bc-blog-spread-lead { grid-template-columns: 1.15fr 0.85fr; align-items: end; }
}
@media (min-width: 1000px) {
  .bc-blog-rail > article { flex-basis: 30%; }
  .bc-blog-index-row { grid-template-columns: 180px 1fr; gap: 1.5rem; align-items: start; }
}
.bc-gallery-spotlight { display: flex; flex-direction: column; gap: 1.5rem; }
.bc-gallery-spotlight-grid { display: grid; grid-template-columns: 1fr; gap: 1rem; }
.bc-gallery-masonry { column-count: 1; column-gap: 1rem; }
.bc-gallery-masonry > figure { break-inside: avoid; margin: 0 0 1rem; }
.bc-gallery-contact { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem; }
.bc-gallery-contact figcaption { padding: 0.65rem 0.75rem; font-size: 0.8rem; }
.bc-gallery-filmstrip { display: flex; gap: 1rem; overflow-x: auto; scroll-snap-type: x mandatory; padding-bottom: 1rem; -webkit-overflow-scrolling: touch; }
.bc-gallery-filmstrip > figure { flex: 0 0 85%; scroll-snap-align: start; }
@media (min-width: 700px) {
  .bc-gallery-spotlight-grid { grid-template-columns: 1fr 1fr; }
  .bc-gallery-masonry { column-count: 2; }
  .bc-gallery-contact { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .bc-gallery-filmstrip > figure { flex-basis: 42%; }
}
@media (min-width: 1000px) {
  .bc-gallery-masonry { column-count: 3; }
  .bc-gallery-contact { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .bc-gallery-filmstrip > figure { flex-basis: 30%; }
}
.bc-layout-contact-centered-form .bc-split { grid-template-columns: 1fr; max-width: 680px; margin: 0 auto; }
.bc-layout-contact-centered-form .bc-split > div:first-child { text-align: center; }
.bc-layout-contact-centered-form .bc-image-slot { max-width: 520px; margin: 0 auto; }
.bc-layout-contact-full-bleed-lines .bc-split { grid-template-columns: 1fr; gap: 2.5rem; }
.bc-layout-contact-full-bleed-lines .bc-card { border: 0; background: transparent; padding: 0; box-shadow: none; }
.bc-layout-contact-full-bleed-lines .bc-input,
.bc-layout-contact-full-bleed-lines .bc-textarea { border-width: 0 0 1px; border-radius: 0; background: transparent; }
.bc-layout-contact-full-bleed-lines .bc-image-slot { display: none; }
.bc-layout-booking-centered-card .bc-split { grid-template-columns: 1fr; max-width: 700px; margin: 0 auto; }
.bc-layout-booking-centered-card .bc-split > div:first-child { text-align: center; }
.bc-layout-booking-centered-card .bc-image-slot { max-width: 520px; margin: 0 auto; }
.bc-layout-booking-minimal-inline .bc-split { grid-template-columns: 1fr; }
.bc-layout-booking-minimal-inline .bc-card { border: 0; background: transparent; padding: 0; box-shadow: none; }
.bc-layout-booking-minimal-inline .bc-input,
.bc-layout-booking-minimal-inline .bc-textarea,
.bc-layout-booking-minimal-inline .bc-select { border-width: 0 0 1px; border-radius: 0; background: transparent; }
.bc-layout-events-event-list .bc-grid { grid-template-columns: 1fr; }
.bc-layout-events-event-timeline .bc-grid { grid-template-columns: 1fr; gap: 1.25rem; }
.bc-layout-events-event-timeline .bc-card { border-left: 3px solid hsl(var(--primary)); border-radius: 0; }
.bc-layout-jobs-role-list .bc-grid { grid-template-columns: 1fr; }
.bc-layout-jobs-role-editorial .bc-card { border: 0; border-bottom: 1px solid hsl(var(--border)); border-radius: 0; box-shadow: none; padding: 1.5rem 0; background: transparent; }
.bc-layout-login-centered-card .bc-split { grid-template-columns: 1fr; max-width: 520px; margin: 0 auto; }
.bc-layout-login-centered-card .bc-split > div:first-child { display: none; }
.bc-layout-login-full-screen-type .bc-split { grid-template-columns: 1fr; max-width: 900px; margin: 0 auto; }
.bc-layout-login-full-screen-type .bc-split > div:first-child { text-align: center; }
.bc-layout-login-full-screen-type .bc-display { font-size: clamp(3rem, 8vw, 6rem); max-width: 12ch; margin-left: auto; margin-right: auto; }
.bc-layout-login-full-screen-type .bc-card { max-width: 520px; margin: 0 auto; }
.bc-layout-store-product-list .bc-grid { grid-template-columns: 1fr; }
.bc-layout-store-product-list .bc-grid > article { display: grid; grid-template-columns: 160px 1fr; gap: 1rem; align-items: center; }
.bc-layout-store-product-rail .bc-grid { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; padding-bottom: 1rem; -webkit-overflow-scrolling: touch; }
.bc-layout-store-product-rail .bc-grid > article { flex: 0 0 85%; scroll-snap-align: start; }
@media (min-width: 700px) {
  .bc-layout-store-product-rail .bc-grid > article { flex-basis: 42%; }
}
@media (min-width: 1000px) {
  .bc-layout-store-product-rail .bc-grid > article { flex-basis: 30%; }
}
.bc-section-intro { max-width: 680px; margin-bottom: 2.5rem; }
.bc-section-intro-center { text-align: center; margin-left: auto; margin-right: auto; }
.bc-bg-section { position: relative; overflow: hidden; background: hsl(var(--muted)); }
.bc-bg-image { position: absolute; inset: 0; width: 100%; height: 100%; aspect-ratio: auto !important; border: 0 !important; border-radius: 0 !important; z-index: 0; }
.bc-bg-image img { width: 100%; height: 100%; object-fit: cover; }
.bc-bg-overlay { position: absolute; inset: 0; z-index: 1; background: linear-gradient(180deg, rgba(0,0,0,0.22) 0%, rgba(0,0,0,0.74) 100%); }
.bc-bg-content { position: relative; z-index: 2; color: #fff; }
.bc-bg-content .bc-eyebrow { color: rgba(255,255,255,0.82); }
.bc-bg-content .bc-lead, .bc-bg-content .bc-muted, .bc-bg-content .bc-prose { color: rgba(255,255,255,0.86); }
.bc-bg-content .bc-btn-outline { border-color: rgba(255,255,255,0.5); color: #fff; }
.bc-feature-list { border-top: 1px solid hsl(var(--border)); }
.bc-feature-list-row { display: grid; grid-template-columns: 70px 1fr; gap: 1rem; padding: 1.5rem 0; border-bottom: 1px solid hsl(var(--border)); }
.bc-feature-list-row h3 { margin: 0 0 0.35rem; font-size: 1.15rem; }
.bc-feature-list-row p { margin: 0; }
.bc-feature-editorial { border-top: 1px solid hsl(var(--border)); }
.bc-feature-editorial-row { display: grid; grid-template-columns: 1fr; gap: 0.5rem; padding: 1.5rem 0; border-bottom: 1px solid hsl(var(--border)); }
.bc-feature-editorial-row > span { font-family: var(--font-mono); font-size: 0.75rem; color: hsl(var(--muted-foreground)); }
.bc-feature-editorial-row h3 { margin: 0; }
.bc-feature-editorial-row p { margin: 0; }
.bc-feature-bento { display: grid; grid-template-columns: 1fr; gap: 1.25rem; }
.bc-feature-bento-intro { min-width: 0; }
.bc-feature-bento-image { min-width: 0; }
.bc-feature-bento-cards { display: grid; gap: 1rem; }
.bc-feature-icons { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1.25rem; }
.bc-feature-icon-card { border-top: 1px solid hsl(var(--border)); padding-top: 1.1rem; }
.bc-feature-icon { display: inline-flex; width: 2rem; height: 2rem; align-items: center; justify-content: center; border-radius: 999px; background: hsl(var(--primary)); color: hsl(var(--primary-foreground)); font-family: var(--font-mono); font-size: 0.72rem; margin-bottom: 0.75rem; }
.bc-feature-icon-card h3 { margin: 0 0 0.4rem; }
.bc-feature-icon-card p { margin: 0; }
.bc-feature-background { padding: clamp(5rem, 10vw, 8rem) 0; }
.bc-feature-background-head { max-width: 620px; }
.bc-feature-background-list { display: grid; grid-template-columns: 1fr; gap: 1.25rem; margin-top: 2.5rem; }
.bc-feature-background-list > div { border-top: 1px solid rgba(255,255,255,0.35); padding-top: 1rem; }
.bc-feature-background-list span { display: block; font-family: var(--font-mono); font-size: 0.72rem; color: rgba(255,255,255,0.65); margin-bottom: 0.35rem; }
.bc-feature-background-list strong { display: block; margin-bottom: 0.35rem; }
.bc-feature-background-list p { margin: 0; color: rgba(255,255,255,0.8); }
.bc-about-centered { max-width: 900px; margin: 0 auto; }
.bc-about-centered-head { max-width: 720px; margin: 0 auto 2rem; text-align: center; }
.bc-about-centered-image { margin-bottom: 2rem; }
.bc-about-centered-prose { margin: 0 auto; }
.bc-about-editorial { max-width: 1080px; margin: 0 auto; }
.bc-about-editorial-head { max-width: 820px; margin-bottom: 2rem; }
.bc-about-editorial-grid { display: grid; grid-template-columns: 1fr; gap: 2rem; align-items: start; }
.bc-about-editorial-images { display: grid; gap: 1rem; }
.bc-about-background { padding: clamp(5rem, 10vw, 8rem) 0; }
.bc-about-background-panel { max-width: 720px; background: hsl(var(--card)); color: hsl(var(--foreground)); padding: 2rem; border-radius: var(--radius); box-shadow: var(--shadow-lg); }
.bc-about-background-panel .bc-prose { color: hsl(var(--foreground) / 0.86); }
.bc-about-text { max-width: 760px; margin: 0 auto; }
.bc-about-duo { display: grid; grid-template-columns: 1fr; gap: 1rem; }
.bc-image-grid { display: flex; flex-direction: column; gap: 1rem; }
.bc-image-grid-row { display: grid; grid-template-columns: 1fr; gap: 1rem; }
.bc-image-collage { display: flex; flex-direction: column; gap: 1rem; }
.bc-image-collage-pair { display: grid; grid-template-columns: 1fr; gap: 1rem; align-items: stretch; }
.bc-image-strip { display: flex; gap: 1rem; overflow-x: auto; scroll-snap-type: x mandatory; padding-bottom: 0.5rem; -webkit-overflow-scrolling: touch; }
.bc-image-strip > .bc-image-strip-item { flex: 1 0 82%; scroll-snap-align: start; }
.bc-text-centered { max-width: 760px; margin: 0 auto; text-align: center; }
.bc-text-centered .bc-prose { margin: 1.5rem auto 0; text-align: left; }
.bc-text-split { display: grid; grid-template-columns: 1fr; gap: 2rem; align-items: start; }
.bc-text-statement { max-width: 1000px; margin: 0 auto; }
.bc-text-statement .bc-display { font-size: clamp(2.4rem, 7vw, 5rem); max-width: 16ch; }
.bc-text-statement .bc-prose { max-width: 720px; }
.bc-text-columns { max-width: 1040px; margin: 0 auto; }
.bc-text-columns-head { max-width: 720px; margin-bottom: 1.5rem; }
.bc-text-columns-body { column-count: 1; column-gap: 2.5rem; }
.bc-text-narrow { max-width: 640px; margin: 0 auto; }
.bc-stat-bar { max-width: 1180px; margin: 0 auto; padding: 3.25rem 1.5rem; display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 2rem; text-align: center; border-top: 1px solid hsl(var(--border)); border-bottom: 1px solid hsl(var(--border)); }
.bc-stat-editorial { display: grid; grid-template-columns: 1fr; gap: 2rem; align-items: start; }
.bc-stat-editorial-list > div { display: grid; grid-template-columns: 140px 1fr; gap: 1rem; align-items: baseline; padding: 1rem 0; border-top: 1px solid hsl(var(--border)); }
.bc-stat-editorial-list span { font-size: clamp(1.8rem, 3vw, 2.5rem); font-weight: 700; }
.bc-stat-editorial-list p { margin: 0; }
.bc-stat-inline { display: flex; flex-wrap: wrap; justify-content: center; gap: 1.5rem 2.5rem; }
.bc-stat-inline > div { display: flex; flex-direction: column; gap: 0.15rem; text-align: center; }
.bc-stat-inline strong { font-size: clamp(1.6rem, 2.6vw, 2.1rem); letter-spacing: -0.02em; }
.bc-stat-background { padding: clamp(4rem, 9vw, 7rem) 0; }
.bc-stat-background-head { max-width: 680px; margin-bottom: 2rem; }
.bc-stat-background-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 1.5rem; }
.bc-stat-background-grid > div { border-top: 1px solid rgba(255,255,255,0.35); padding-top: 1rem; }
.bc-stat-background-grid strong { display: block; font-size: clamp(1.8rem, 3vw, 2.6rem); }
.bc-stat-background-grid span { display: block; color: rgba(255,255,255,0.78); font-size: 0.9rem; }
.bc-quote-feature { margin: 0 0 1.75rem; padding: 2.5rem; text-align: center; }
.bc-quote-feature p { margin: 0 auto 1.25rem; max-width: 48ch; font-size: clamp(1.25rem, 2.2vw, 1.65rem); font-weight: 500; line-height: 1.45; }
.bc-quote-list { border-top: 1px solid hsl(var(--border)); }
.bc-quote-list > div { display: grid; grid-template-columns: 1fr; gap: 0.35rem; padding: 1.5rem 0; border-bottom: 1px solid hsl(var(--border)); }
.bc-quote-list p { margin: 0; font-size: 1.05rem; }
.bc-quote-list span { display: block; font-size: 0.85rem; }
.bc-quote-rail { display: flex; gap: 1rem; overflow-x: auto; scroll-snap-type: x mandatory; padding-bottom: 1rem; -webkit-overflow-scrolling: touch; }
.bc-quote-rail > blockquote { flex: 0 0 86%; scroll-snap-align: start; }
.bc-quote-background { padding: clamp(5rem, 10vw, 8rem) 0; }
.bc-quote-background-inner { max-width: 780px; }
.bc-quote-background blockquote { margin: 2rem 0 0; padding-top: 1.5rem; border-top: 1px solid rgba(255,255,255,0.35); }
.bc-quote-background blockquote p { margin: 0 0 1rem; font-size: clamp(1.3rem, 2.4vw, 1.9rem); line-height: 1.45; }
.bc-quote-background blockquote footer span { color: rgba(255,255,255,0.7); }
.bc-team-list { display: grid; grid-template-columns: 1fr; gap: 1rem; }
.bc-team-list-row { display: grid; grid-template-columns: 84px 1fr; gap: 1rem; align-items: center; }
.bc-team-list-row strong { display: block; }
.bc-team-list-row span { font-size: 0.85rem; }
.bc-team-editorial { border-top: 1px solid hsl(var(--border)); }
.bc-team-editorial-row { display: grid; grid-template-columns: 84px 1fr; gap: 1rem; align-items: start; padding: 1.35rem 0; border-bottom: 1px solid hsl(var(--border)); }
.bc-team-editorial-row h3 { margin: 0; }
.bc-team-editorial-row p { margin: 0.5rem 0 0; }
.bc-team-spotlight { margin-bottom: 2rem; }
.bc-team-minimal { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1.5rem; }
.bc-team-minimal > div { border-top: 1px solid hsl(var(--border)); padding-top: 1rem; }
.bc-team-minimal strong { display: block; }
.bc-team-minimal span { display: block; font-size: 0.85rem; }
.bc-team-minimal p { margin: 0.6rem 0 0; font-size: 0.9rem; }
.bc-team-background-head { padding: clamp(5rem, 10vw, 8rem) 0; }
.bc-team-background-grid { margin-top: 2rem; }
.bc-pricing-card { display: flex; flex-direction: column; }
.bc-pricing-featured { border-color: hsl(var(--primary)); box-shadow: var(--shadow-md); }
.bc-pricing-list { display: flex; flex-direction: column; gap: 1rem; }
.bc-pricing-list-row { display: grid; grid-template-columns: 1fr; gap: 0.75rem; align-items: center; }
.bc-pricing-list-row p { margin: 0.35rem 0 0; font-size: 0.9rem; }
.bc-pricing-list-row > div:last-child { text-align: left; }
.bc-pricing-compare { display: flex; flex-direction: column; gap: 1rem; }
.bc-pricing-compare > div { display: grid; grid-template-columns: 1fr; gap: 0.5rem; align-items: center; }
.bc-pricing-compare-price { font-size: 1.4rem; font-weight: 700; margin-top: 0.25rem; }
.bc-pricing-minimal { display: flex; flex-direction: column; }
.bc-pricing-minimal > div { display: grid; grid-template-columns: 1fr auto; gap: 0.35rem 1rem; align-items: baseline; padding: 1.25rem 0; border-top: 1px solid hsl(var(--border)); }
.bc-pricing-minimal strong { font-size: 1.05rem; }
.bc-pricing-minimal span { font-weight: 700; }
.bc-pricing-minimal p { grid-column: 1 / -1; margin: 0; font-size: 0.9rem; }
.bc-pricing-background-head { padding: clamp(5rem, 10vw, 8rem) 0; }
.bc-pricing-background-grid { margin-top: 2rem; }
.bc-faq-list { max-width: 780px; margin: 0 auto; }
.bc-faq-item { padding: 1.15rem 1.35rem; margin-bottom: 0.75rem; }
.bc-faq-item summary { font-weight: 600; cursor: pointer; list-style: none; display: flex; justify-content: space-between; align-items: center; }
.bc-faq-item summary::-webkit-details-marker { display: none; }
.bc-faq-item p { margin: 0.75rem 0 0; font-size: 0.95rem; }
.bc-faq-editorial { border-top: 1px solid hsl(var(--border)); }
.bc-faq-editorial-row { display: grid; grid-template-columns: 1fr; gap: 0.35rem; padding: 1.35rem 0; border-bottom: 1px solid hsl(var(--border)); }
.bc-faq-editorial-row h3 { margin: 0; }
.bc-faq-editorial-row p { margin: 0; }
.bc-faq-split { align-items: start; }
.bc-faq-background-head { padding: clamp(5rem, 10vw, 8rem) 0; }
.bc-faq-background-list { max-width: 820px; margin: 2rem auto 0; }
.bc-process-timeline { list-style: none; margin: 0; padding: 0; max-width: 760px; margin-left: auto; margin-right: auto; position: relative; }
.bc-process-timeline-item { display: grid; grid-template-columns: 3rem 1fr; gap: 1.25rem; padding-bottom: 2rem; position: relative; }
.bc-process-timeline-item:not(:last-child)::before { content: ""; position: absolute; left: 1.45rem; top: 3rem; bottom: 0; width: 1px; background: hsl(var(--border)); }
.bc-process-timeline-marker { width: 3rem; height: 3rem; border-radius: 999px; display: inline-flex; align-items: center; justify-content: center; background: hsl(var(--primary)); color: hsl(var(--primary-foreground)); font-weight: 700; position: relative; z-index: 1; }
.bc-process-timeline-body h3 { margin: 0.2rem 0 0.35rem; font-size: 1.15rem; }
.bc-process-timeline-body p { margin: 0; }
.bc-process-meta { font-family: var(--font-mono); font-size: 0.72rem; letter-spacing: 0.04em; text-transform: uppercase; color: hsl(var(--primary)); }
.bc-process-numbered { list-style: none; margin: 2.5rem 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1.25rem; counter-reset: process; }
.bc-process-numbered-item { background: hsl(var(--card)); border: 1px solid hsl(var(--border)); border-radius: var(--radius); padding: 1.5rem; }
.bc-process-numbered-item h3 { margin: 0.65rem 0 0.35rem; font-size: 1.1rem; }
.bc-process-numbered-item p { margin: 0; }
.bc-process-number { display: inline-flex; width: 2.25rem; height: 2.25rem; align-items: center; justify-content: center; border-radius: 999px; background: hsl(var(--primary) / 0.12); color: hsl(var(--primary)); font-weight: 700; }
.bc-process-steps { list-style: none; margin: 2.5rem 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1.25rem; counter-reset: process; }
.bc-process-step { position: relative; padding-top: 1.75rem; }
.bc-process-step::before { content: ""; position: absolute; top: 0.75rem; left: 0; right: 0; height: 2px; background: hsl(var(--border)); }
.bc-process-step.is-current::before { background: hsl(var(--primary)); }
.bc-process-step-dot { position: absolute; top: 0; left: 0; width: 1.5rem; height: 1.5rem; border-radius: 999px; display: inline-flex; align-items: center; justify-content: center; background: hsl(var(--muted)); color: hsl(var(--muted-foreground)); font-size: 0.75rem; font-weight: 700; }
.bc-process-step.is-current .bc-process-step-dot { background: hsl(var(--primary)); color: hsl(var(--primary-foreground)); }
.bc-process-step h3 { margin: 0 0 0.35rem; font-size: 1.05rem; }
.bc-process-step p { margin: 0; }
.bc-hero-split-grid, .bc-hero-wide-grid, .bc-hero-product-grid { display: grid; grid-template-columns: 1.05fr 0.95fr; gap: clamp(2rem, 5vw, 4rem); align-items: center; padding: clamp(3.5rem, 8vw, 6rem) 0; }
.bc-hero-split-copy .bc-lead, .bc-hero-wide-copy .bc-lead, .bc-hero-product-copy .bc-lead { margin: 1.25rem 0 1.75rem; }
.bc-hero-split-media img, .bc-hero-wide-media img, .bc-hero-product-img img { border-radius: calc(var(--radius) * 1.15); }
.bc-hero-centered { padding: clamp(4rem, 10vw, 7rem) 0; text-align: center; }
.bc-hero-centered-inner { max-width: 780px; margin: 0 auto; }
.bc-hero-centered .bc-lead { margin: 1.25rem auto 1.75rem; }
.bc-hero-centered .bc-hero-actions { justify-content: center; }
.bc-hero-product-frame { border: 1px solid hsl(var(--border)); border-radius: calc(var(--radius) * 1.3); padding: 0.75rem; background: hsl(var(--muted) / 0.4); box-shadow: var(--shadow-lg); }
.bc-hero-product-img img { border-radius: calc(var(--radius) * 0.8); }
.bc-hero-image-led { display: flex; align-items: flex-end; padding: clamp(6rem, 14vw, 10rem) 0 clamp(4rem, 8vw, 6rem); }
.bc-hero-image-led-inner { max-width: 780px; }
.bc-hero-image-led .bc-display, .bc-hero-image-led .bc-lead { color: hsl(var(--background)); }
.bc-hero-image-led .bc-lead { color: hsl(var(--background) / 0.82); }
.bc-blog-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1.5rem; }
.bc-blog-horizontal { display: grid; gap: 1.25rem; }
.bc-blog-horizontal-item { display: grid; grid-template-columns: 220px 1fr; gap: 1.5rem; background: hsl(var(--card)); border: 1px solid hsl(var(--border)); border-radius: var(--radius); overflow: hidden; }
.bc-blog-horizontal-media img { height: 100%; object-fit: cover; }
.bc-blog-horizontal-copy { padding: 1.35rem 1.35rem 1.35rem 0; display: flex; flex-direction: column; gap: 0.55rem; }
.bc-blog-horizontal-copy h2 { margin: 0; font-size: 1.2rem; }
.bc-blog-horizontal-copy h2 a, .bc-blog-list-copy h2 a, .bc-blog-feature-copy h2 a, .bc-blog-feature-item h3 a, .bc-blog-overlay-body h2 a { color: inherit; text-decoration: none; }
.bc-blog-horizontal-copy p { margin: 0; }
.bc-blog-horizontal-meta { display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; font-size: 0.8rem; }
.bc-blog-readmore { color: hsl(var(--primary)); font-size: 0.875rem; font-weight: 600; text-decoration: none; }
.bc-blog-overlay-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1.25rem; }
.bc-blog-overlay-card { position: relative; min-height: 340px; border-radius: var(--radius); overflow: hidden; display: flex; align-items: flex-end; }
.bc-blog-overlay-img { position: absolute; inset: 0; }
.bc-blog-overlay-img img { width: 100%; height: 100%; object-fit: cover; }
.bc-blog-overlay-card::after { content: ""; position: absolute; inset: 0; background: linear-gradient(to top, hsl(var(--foreground) / 0.88), transparent 70%); }
.bc-blog-overlay-body { position: relative; z-index: 1; padding: 1.5rem; color: hsl(var(--background)); }
.bc-blog-overlay-body h2 { margin: 0.6rem 0 0.4rem; font-size: 1.25rem; }
.bc-blog-overlay-body p { margin: 0; font-size: 0.9rem; color: hsl(var(--background) / 0.8); }
.bc-blog-list { display: grid; gap: 1rem; }
.bc-blog-list-item { display: grid; grid-template-columns: 88px 1fr; gap: 1rem; padding-bottom: 1rem; border-bottom: 1px solid hsl(var(--border)); }
.bc-blog-list-thumb img { border-radius: var(--radius); }
.bc-blog-list-copy h2 { margin: 0.25rem 0; font-size: 1.05rem; }
.bc-blog-list-copy p { margin: 0; font-size: 0.9rem; }
.bc-blog-feature { display: grid; grid-template-columns: 1.5fr 0.75fr; gap: 2rem; align-items: start; }
.bc-blog-feature-media img { border-radius: var(--radius); }
.bc-blog-feature-copy { margin-top: 1rem; }
.bc-blog-feature-copy h2 { margin: 0.5rem 0; }
.bc-blog-feature-side { display: flex; flex-direction: column; gap: 1rem; border-left: 1px solid hsl(var(--border)); padding-left: 1.5rem; }
.bc-blog-feature-item { display: flex; flex-direction: column; gap: 0.35rem; }
.bc-blog-feature-item h3 { margin: 0; font-size: 1rem; }
.bc-store-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 1.5rem; }
.bc-store-category-chips { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: -0.5rem 0 1.5rem; }
.bc-store-category-chips .bc-badge.is-active { background: hsl(var(--primary)); color: hsl(var(--primary-foreground)); }
.bc-store-featured { display: grid; grid-template-columns: 1.1fr 0.9fr; gap: 2.5rem; align-items: center; background: hsl(var(--card)); border: 1px solid hsl(var(--border)); border-radius: calc(var(--radius) * 1.2); padding: 1.5rem; margin-bottom: 2.5rem; }
.bc-store-featured-media img { border-radius: var(--radius); }
.bc-store-featured-copy { display: flex; flex-direction: column; align-items: flex-start; gap: 0.75rem; }
.bc-store-featured-copy h2 { margin: 0; font-size: clamp(1.5rem, 3vw, 2.2rem); }
.bc-store-featured-copy h2 a { color: inherit; text-decoration: none; }
.bc-store-featured-copy p { margin: 0; }
.bc-store-featured-copy strong { font-size: 1.4rem; }
.bc-store-filter-form { display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: center; margin-bottom: 1.75rem; }
.bc-store-filter-form .bc-input { max-width: 280px; }
.bc-store-filter-form .bc-select { max-width: 200px; }
.bc-store-filter-count { font-size: 0.85rem; margin-left: auto; }
.bc-store-filtered { display: grid; grid-template-columns: 250px 1fr; gap: 2rem; align-items: start; }
.bc-store-filter-panel { position: sticky; top: 5rem; background: hsl(var(--card)); border: 1px solid hsl(var(--border)); border-radius: var(--radius); padding: 1.25rem; }
.bc-store-filter-panel .bc-h3 { margin-top: 0; }
.bc-store-filter-panel .bc-store-filter-form { flex-direction: column; align-items: stretch; }
.bc-store-filter-panel .bc-input, .bc-store-filter-panel .bc-select { max-width: none; width: 100%; }
.bc-store-filter-panel .bc-store-filter-count { margin-left: 0; }
.bc-job-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1.25rem; }
.bc-job-table-wrap { overflow-x: auto; border: 1px solid hsl(var(--border)); border-radius: var(--radius); }
.bc-job-table { width: 100%; min-width: 720px; border-collapse: collapse; font-size: 0.9rem; }
.bc-job-table th, .bc-job-table td { padding: 0.9rem 1rem; border-top: 1px solid hsl(var(--border)); text-align: left; }
.bc-job-table thead th { border-top: 0; font-weight: 600; background: hsl(var(--muted) / 0.35); }
.bc-job-table tbody th { font-weight: 600; }
.bc-job-table th a { color: inherit; text-decoration: none; }
.bc-job-table-actions { text-align: right; }
.bc-event-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1.5rem; }
.bc-event-timeline { display: grid; gap: 0; max-width: 820px; }
.bc-event-timeline-item { display: grid; grid-template-columns: 150px 1fr; gap: 1.5rem; padding: 1.5rem 0; border-top: 1px solid hsl(var(--border)); }
.bc-event-timeline-item:last-child { border-bottom: 1px solid hsl(var(--border)); }
.bc-event-timeline-date { display: flex; flex-direction: column; gap: 0.2rem; }
.bc-event-timeline-date strong { color: hsl(var(--primary)); }
.bc-event-timeline-date span { font-size: 0.85rem; color: hsl(var(--muted-foreground)); }
.bc-event-timeline-body h2 { margin: 0 0 0.35rem; font-size: 1.2rem; }
.bc-event-timeline-body p { margin: 0.5rem 0 0.85rem; }
.bc-booking-stepbar { list-style: none; margin: 0 0 1.5rem; padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.75rem; }
.bc-booking-stepbar li { display: flex; align-items: center; gap: 0.5rem; padding: 0.75rem; border: 1px solid hsl(var(--border)); border-radius: var(--radius); font-size: 0.9rem; color: hsl(var(--muted-foreground)); }
.bc-booking-stepbar li.is-current { border-color: hsl(var(--primary)); color: hsl(var(--foreground)); }
.bc-booking-stepbar span { display: inline-flex; width: 1.5rem; height: 1.5rem; border-radius: 999px; align-items: center; justify-content: center; background: hsl(var(--muted)); font-size: 0.75rem; font-weight: 700; }
.bc-booking-stepbar li.is-current span { background: hsl(var(--primary)); color: hsl(var(--primary-foreground)); }
.bc-booking-form-grid { display: grid; grid-template-columns: 0.9fr 1.1fr; gap: 2.5rem; align-items: start; }
.bc-booking-form-copy .bc-lead { margin-top: 1rem; }
.bc-booking-form-card .bc-card { margin: 0; }
.bc-login-panel { min-height: 70vh; display: flex; align-items: center; }
.bc-login-panel-inner { display: flex; justify-content: center; }
.bc-login-panel-card { width: min(100%, 30rem); background: hsl(var(--card)); border-radius: calc(var(--radius) * 1.15); padding: 2rem; box-shadow: var(--shadow-lg); text-align: center; }
.bc-login-panel-card .bc-card { text-align: left; border: 0; box-shadow: none; padding: 0; background: transparent; }
@media (max-width: 860px) {
  .bc-hero-split-grid, .bc-hero-wide-grid, .bc-hero-product-grid, .bc-store-featured, .bc-blog-feature, .bc-store-filtered, .bc-booking-form-grid { grid-template-columns: 1fr; }
  .bc-blog-horizontal-item { grid-template-columns: 1fr; }
  .bc-blog-horizontal-copy { padding: 0 1.25rem 1.25rem; }
  .bc-blog-feature-side { border-left: 0; padding-left: 0; border-top: 1px solid hsl(var(--border)); padding-top: 1rem; }
  .bc-store-filter-panel { position: static; }
  .bc-event-timeline-item { grid-template-columns: 1fr; gap: 0.5rem; }
}
@media (max-width: 640px) {
  .bc-booking-stepbar { grid-template-columns: 1fr; }
  .bc-blog-list-item { grid-template-columns: 64px 1fr; }
}
.bc-feature-card-title { margin: 0 0 0.45rem; font-size: 1.15rem; }
.bc-feature-card-copy { margin: 0; }
.bc-feature-badge { display: inline-flex; width: 2.75rem; height: 2.75rem; align-items: center; justify-content: center; border-radius: calc(var(--radius) * 0.8); background: hsl(var(--muted)); color: hsl(var(--primary)); margin-bottom: 1.1rem; }
.bc-feature-split { align-items: start; }
.bc-feature-split-list { display: flex; flex-direction: column; gap: 1.5rem; }
.bc-feature-split-item { display: flex; align-items: flex-start; gap: 1rem; }
.bc-feature-split-item .bc-feature-badge { margin-bottom: 0; flex: 0 0 auto; }
.bc-feature-split-item h3 { margin: 0 0 0.35rem; font-size: 1.1rem; }
.bc-feature-split-item p { margin: 0; }
.bc-feature-step { display: inline-flex; width: 2rem; height: 2rem; align-items: center; justify-content: center; border-radius: 999px; background: hsl(var(--primary)); color: hsl(var(--primary-foreground)); font-size: 0.85rem; font-weight: 600; margin-bottom: 1rem; }
.bc-stat-bordered-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 1rem; }
.bc-stat-bordered { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 0.35rem; padding: 2rem 1rem; border: 1px solid hsl(var(--border)); border-radius: var(--radius); background: hsl(var(--card)); }
.bc-stat-bordered strong { order: 1; font-size: clamp(2rem, 4vw, 2.75rem); font-weight: 800; color: hsl(var(--primary)); line-height: 1; }
.bc-stat-bordered span { order: 2; color: hsl(var(--muted-foreground)); font-weight: 500; }
.bc-stat-icon { display: flex; align-items: center; gap: 1rem; }
.bc-stat-icon-badge { display: inline-flex; width: 3rem; height: 3rem; align-items: center; justify-content: center; border-radius: 999px; background: hsl(var(--primary) / 0.12); color: hsl(var(--primary)); flex: 0 0 auto; }
.bc-stat-icon strong { display: block; font-size: 1.85rem; line-height: 1.1; }
.bc-stat-icon span { font-size: 0.9rem; color: hsl(var(--muted-foreground)); }
.bc-stat-stacked-top { display: flex; align-items: center; gap: 0.85rem; margin-bottom: 1rem; }
.bc-stat-stacked-top .bc-stat-icon-badge { width: 2.5rem; height: 2.5rem; }
.bc-stat-stacked strong { font-size: clamp(1.9rem, 3vw, 2.6rem); line-height: 1; }
.bc-quote-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1.25rem; }
.bc-quote-card { display: flex; flex-direction: column; justify-content: space-between; gap: 1.5rem; margin: 0; }
.bc-quote-card blockquote { margin: 0; }
.bc-quote-card blockquote p { margin: 0; font-size: 1rem; line-height: 1.65; }
.bc-quote-author { display: flex; align-items: center; gap: 0.75rem; }
.bc-quote-author strong { display: block; font-size: 0.95rem; }
.bc-quote-author span { font-size: 0.82rem; }
.bc-quote-author-center { justify-content: center; text-align: left; }
.bc-quote-avatar { width: 2.4rem; height: 2.4rem; border-radius: 999px; object-fit: cover; flex: 0 0 auto; }
.bc-quote-avatar-fallback { display: inline-flex; align-items: center; justify-content: center; background: hsl(var(--primary) / 0.12); color: hsl(var(--primary)); font-weight: 700; font-size: 0.9rem; }
.bc-quote-rating-list { display: grid; gap: 1rem; max-width: 720px; margin: 0 auto; }
.bc-quote-rating-card { display: flex; flex-direction: column; gap: 0.85rem; margin: 0; }
.bc-quote-rating-card blockquote { margin: 0; }
.bc-quote-rating-card blockquote p { margin: 0; }
.bc-quote-stars { color: #d97706; letter-spacing: 0.12em; font-size: 0.95rem; }
.bc-quote-centered { max-width: 760px; margin: 0 auto; text-align: center; }
.bc-quote-centered-figure { margin: 0; }
.bc-quote-mark { display: block; font-size: 3rem; line-height: 1; color: hsl(var(--primary)); font-family: Georgia, serif; }
.bc-quote-centered blockquote { margin: 1rem 0 1.5rem; }
.bc-quote-centered blockquote p { margin: 0; font-size: clamp(1.25rem, 2.2vw, 1.65rem); line-height: 1.5; font-weight: 500; }
.bc-team-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.75rem 1.25rem; }
.bc-team-card h3 { margin: 1rem 0 0.2rem; font-size: 1.05rem; }
.bc-team-card p { margin: 0; font-size: 0.9rem; }
.bc-team-profiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 2rem; }
.bc-team-profile h3 { margin: 1rem 0 0.2rem; }
.bc-team-profile .bc-team-role { margin: 0 0 0.5rem; font-size: 0.9rem; font-weight: 600; color: hsl(var(--primary)); }
.bc-team-profile p { margin: 0; }
.bc-team-compact-title { text-align: center; margin-bottom: 2rem; }
.bc-team-compact { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.75rem 1rem; text-align: center; }
.bc-team-compact-item h3 { margin: 0.75rem 0 0.15rem; font-size: 0.95rem; }
.bc-team-compact-item p { margin: 0; font-size: 0.8rem; }
.bc-team-compact-img { max-width: 7rem; margin: 0 auto; border-radius: 999px; overflow: hidden; }
.bc-team-compact-img img { border-radius: 999px; }
.bc-pricing-card-head { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; }
.bc-pricing-card-head h3 { margin: 0; font-size: 1.1rem; }
.bc-pricing-card-copy { margin: 0.5rem 0 0; font-size: 0.9rem; }
.bc-pricing-price { margin: 1rem 0; display: flex; align-items: baseline; gap: 0.35rem; }
.bc-pricing-price strong { font-size: 2.1rem; line-height: 1; }
.bc-pricing-price span { font-size: 0.85rem; }
.bc-pricing-features { list-style: none; margin: 0 0 1.5rem; padding: 0; display: grid; gap: 0.5rem; font-size: 0.9rem; flex: 1; }
.bc-pricing-features li::before { content: "✓"; color: hsl(var(--primary)); font-weight: 700; margin-right: 0.5rem; }
.bc-pricing-cta { width: 100%; justify-content: center; }
.bc-pricing-featured-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1.25rem; align-items: stretch; }
.bc-pricing-matrix-wrap { overflow-x: auto; border: 1px solid hsl(var(--border)); border-radius: var(--radius); }
.bc-pricing-matrix { width: 100%; min-width: 640px; border-collapse: collapse; font-size: 0.9rem; }
.bc-pricing-matrix th, .bc-pricing-matrix td { padding: 0.85rem 1rem; border-top: 1px solid hsl(var(--border)); text-align: center; }
.bc-pricing-matrix thead th { border-top: 0; font-weight: 600; }
.bc-pricing-matrix tbody th { text-align: left; font-weight: 500; }
.bc-pricing-matrix td:first-child { text-align: left; }
.bc-faq-divided { max-width: 820px; margin: 0 auto; }
.bc-faq-divided-item { border-top: 1px solid hsl(var(--border)); padding: 1.1rem 0; }
.bc-faq-divided-item:last-child { border-bottom: 1px solid hsl(var(--border)); }
.bc-faq-divided-item summary, .bc-faq-accordion-item summary { display: flex; align-items: center; justify-content: space-between; gap: 1rem; cursor: pointer; list-style: none; font-weight: 600; }
.bc-faq-divided-item summary::-webkit-details-marker, .bc-faq-accordion-item summary::-webkit-details-marker { display: none; }
.bc-faq-divided-item p { margin: 0.75rem 0 0; }
.bc-faq-chevron { transition: transform 0.2s ease; display: inline-block; }
.bc-faq-divided-item[open] .bc-faq-chevron, .bc-faq-accordion-item[open] .bc-faq-chevron, .bc-faq-item[open] .bc-faq-chevron { transform: rotate(180deg); }
.bc-faq-panel { max-width: 860px; margin: 0 auto; }
.bc-faq-panel-list { margin-top: 1.5rem; }
.bc-about-wide { display: grid; grid-template-columns: minmax(0, 0.85fr) minmax(0, 2.15fr); align-items: center; gap: 2.5rem; }
.bc-about-wide-copy { max-width: 34rem; }
.bc-about-stacked { display: grid; gap: 2rem; }
.bc-about-stacked-copy { max-width: 42rem; }
.bc-about-values { margin-top: 2.5rem; }
.bc-contact-form { max-width: 560px; margin: 0 auto; text-align: center; }
.bc-contact-form-head { margin-bottom: 2rem; }
.bc-contact-form .bc-contact-form-card { text-align: left; }
.bc-contact-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 2.5rem; align-items: start; }
.bc-contact-grid-head { max-width: 34rem; }
.bc-contact-form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
.bc-contact-form-grid .bc-label:first-child, .bc-contact-form-grid .bc-label:nth-child(3) { grid-column: 1 / -1; }
.bc-contact-form-grid button, .bc-contact-form-grid #bc-contact-result { grid-column: 1 / -1; }
.bc-contact-split { align-items: start; }
@media (min-width: 640px) {
  .bc-team-cards { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .bc-team-compact { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (min-width: 900px) {
  .bc-team-compact { grid-template-columns: repeat(6, minmax(0, 1fr)); }
}
@media (max-width: 860px) {
  .bc-about-wide, .bc-contact-grid, .bc-feature-split { grid-template-columns: 1fr; }
  .bc-contact-form-grid { grid-template-columns: 1fr; }
  .bc-contact-form-grid .bc-label:first-child, .bc-contact-form-grid .bc-label:nth-child(3) { grid-column: auto; }
}
.bc-cta-band { text-align: center; max-width: 740px; margin: 0 auto; }
.bc-cta-full { background: hsl(var(--primary)); color: hsl(var(--primary-foreground)); }
.bc-cta-full .bc-lead, .bc-cta-full .bc-muted { color: hsl(var(--primary-foreground) / 0.8); }
.bc-cta-full .bc-eyebrow { color: hsl(var(--primary-foreground) / 0.75); }
.bc-cta-full-inner { max-width: 780px; }
.bc-cta-background { padding: clamp(5rem, 10vw, 8rem) 0; }
.bc-cta-background-inner { max-width: 780px; }
.bc-cta-minimal { max-width: 740px; margin: 0 auto; }
.bc-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
.bc-logo-cloud-caption { margin: 0 0 1.25rem; font-size: 0.78rem; letter-spacing: 0.12em; text-transform: uppercase; color: hsl(var(--muted-foreground)); font-weight: 600; }
.bc-logo-cloud-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; overflow: hidden; border: 1px solid hsl(var(--border)); border-radius: var(--radius); background: hsl(var(--border)); }
.bc-logo-cloud-item { display: grid; place-items: center; min-height: 112px; padding: 1.5rem 1rem; background: hsl(var(--card)); }
.bc-logo-cloud-link { display: grid; place-items: center; }
.bc-logo-cloud-img { max-height: 2.25rem; width: auto; max-width: 100%; filter: grayscale(1); opacity: 0.72; transition: filter 0.2s ease, opacity 0.2s ease; }
.bc-logo-cloud-item:hover .bc-logo-cloud-img { filter: grayscale(0); opacity: 1; }
.bc-logo-cloud-wordmark { font-size: 1.15rem; font-weight: 700; letter-spacing: -0.01em; color: hsl(var(--muted-foreground)); }
.bc-logo-cloud-panel .bc-logo-cloud-grid { border: 0; background: transparent; }
.bc-logo-cloud-panel .bc-logo-cloud-item { aspect-ratio: 16 / 9; border-radius: calc(var(--radius) * 0.6); }
.bc-newsletter-inline { max-width: 36rem; }
.bc-newsletter-panel { border-radius: calc(var(--radius) * 1.15); padding: clamp(2rem, 5vw, 3.25rem); }
.bc-newsletter-panel-center { text-align: center; background: hsl(var(--muted) / 0.55); max-width: 52rem; margin: 0 auto; }
.bc-newsletter-panel-center .bc-newsletter-form { margin-left: auto; margin-right: auto; }
.bc-newsletter-panel-dark { background: hsl(var(--foreground)); color: hsl(var(--background)); display: grid; gap: 2rem; }
.bc-newsletter-panel-dark .bc-eyebrow { color: hsl(var(--primary)); }
.bc-newsletter-panel-dark .bc-h2 { color: hsl(var(--background)); }
.bc-newsletter-panel-dark .bc-lead { color: hsl(var(--background) / 0.8); }
.bc-newsletter-copy { max-width: 34rem; }
.bc-newsletter-action { max-width: 28rem; }
.bc-newsletter-benefits { list-style: none; margin: 1.5rem 0 0; padding: 0; display: flex; flex-direction: column; gap: 0.75rem; color: hsl(var(--background) / 0.84); }
.bc-newsletter-benefits li { position: relative; padding-left: 1.75rem; }
.bc-newsletter-benefits li::before { content: "\\2713"; position: absolute; left: 0; color: hsl(var(--primary)); font-weight: 700; }
.bc-newsletter-form { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: stretch; margin-top: 1.5rem; }
.bc-newsletter-field { flex: 1 1 16rem; min-width: 0; }
.bc-newsletter-input { width: 100%; height: 3rem; border-radius: calc(var(--radius) * 0.7); border: 1px solid hsl(var(--border)); background: hsl(var(--card)); color: hsl(var(--foreground)); padding: 0 1rem; font: inherit; }
.bc-newsletter-input:focus { outline: 2px solid hsl(var(--primary) / 0.5); outline-offset: 2px; }
.bc-newsletter-submit { height: 3rem; white-space: nowrap; }
.bc-newsletter-note { flex-basis: 100%; margin: 0; font-size: 0.9rem; color: hsl(var(--primary)); }
.bc-newsletter-help { margin: 0.85rem 0 0; font-size: 0.9rem; color: hsl(var(--muted-foreground)); }
.bc-newsletter-panel-dark .bc-newsletter-help { color: hsl(var(--background) / 0.7); }
.bc-newsletter-privacy { color: inherit; font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
.bc-newsletter-privacy:hover { text-decoration: none; }
.bc-announcement { position: relative; }
.bc-announcement-bar { padding: 0.65rem 0; }
.bc-announcement-inner { display: flex; align-items: center; gap: 1rem; justify-content: center; position: relative; }
.bc-announcement-bar .bc-announcement-text { margin: 0; text-align: center; font-size: 0.9rem; }
.bc-announcement-link { color: inherit; font-weight: 600; text-decoration: underline; text-underline-offset: 3px; margin-left: 0.35rem; }
.bc-announcement-link:hover { text-decoration: none; }
.bc-announcement-close { position: absolute; right: 1rem; top: 50%; transform: translateY(-50%); border: 0; background: transparent; color: inherit; font-size: 1.25rem; line-height: 1; cursor: pointer; padding: 0.25rem 0.5rem; border-radius: calc(var(--radius) * 0.5); }
.bc-announcement-close:hover { background: rgba(0, 0, 0, 0.12); }
.bc-announcement-card { max-width: 26rem; margin: 0 auto; display: flex; gap: 1rem; justify-content: space-between; padding: 1.25rem; border-radius: calc(var(--radius) * 0.9); border: 1px solid hsl(var(--border)); background: hsl(var(--card)); color: hsl(var(--foreground)); }
.bc-announcement-card .bc-announcement-close { position: static; transform: none; color: hsl(var(--muted-foreground)); }
.bc-announcement-title { margin: 0; font-weight: 600; }
.bc-announcement-text { margin: 0.35rem 0 0; color: inherit; opacity: 0.82; }
.bc-announcement-primary { background: hsl(var(--primary)); color: hsl(var(--primary-foreground)); }
.bc-announcement-foreground { background: hsl(var(--foreground)); color: hsl(var(--background)); }
.bc-announcement-muted { background: hsl(var(--muted)); color: hsl(var(--foreground)); }
@media (min-width: 640px) {
  .bc-logo-cloud-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (min-width: 768px) {
  .bc-newsletter-panel-dark { grid-template-columns: 1.1fr 0.9fr; align-items: center; }
}
@media (min-width: 1024px) {
  .bc-logo-cloud-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
@media (min-width: 700px) {
  .bc-image-grid-row { grid-template-columns: repeat(var(--bc-cols, 3), minmax(0, 1fr)); }
  .bc-image-collage-pair { grid-template-columns: 1.45fr 1fr; }
  .bc-image-collage-pair > .bc-image-collage-fill { aspect-ratio: auto !important; height: 100%; }
  .bc-image-strip > .bc-image-strip-item { flex-basis: 44%; }
  .bc-text-split { grid-template-columns: 0.9fr 1.1fr; }
  .bc-text-columns-body { column-count: 2; }
  .bc-about-editorial-grid { grid-template-columns: 1fr 0.85fr; }
  .bc-about-duo { grid-template-columns: 1fr 1fr; }
  .bc-feature-editorial-row { grid-template-columns: 60px 0.8fr 1.2fr; align-items: baseline; }
  .bc-feature-bento { grid-template-columns: 1.05fr 0.95fr; grid-template-areas: "intro image" "cards cards"; }
  .bc-feature-bento-intro { grid-area: intro; }
  .bc-feature-bento-image { grid-area: image; }
  .bc-feature-bento-cards { grid-area: cards; grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .bc-feature-background-list { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .bc-stat-editorial { grid-template-columns: 0.7fr 1.3fr; }
  .bc-stat-editorial-list > div { grid-template-columns: 160px 1fr; }
  .bc-quote-list > div { grid-template-columns: 2fr 1fr; align-items: center; }
  .bc-quote-rail > blockquote { flex-basis: 42%; }
  .bc-team-list { grid-template-columns: 1fr 1fr; }
  .bc-pricing-list-row { grid-template-columns: 1.4fr 1fr; }
  .bc-pricing-list-row > div:last-child { text-align: right; }
  .bc-pricing-compare > div { grid-template-columns: 1.1fr 1.4fr; }
  .bc-faq-editorial-row { grid-template-columns: 0.9fr 1.1fr; gap: 1.5rem; }
}
@media (min-width: 1000px) {
  .bc-image-strip > .bc-image-strip-item { flex-basis: 30%; }
  .bc-quote-rail > blockquote { flex-basis: 30%; }
}
@media (max-width: 900px) {
  .bc-split { grid-template-columns: 1fr; gap: 2rem; }
  .bc-section { padding: 3rem 0; }
  .bc-hero:not([class*="bc-hero-"]) { padding: 3.5rem 0; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; }
}
body.bc-thin-lines-off {
  --border-width: 0px;
  --divider-style: none;
}
body.bc-thin-lines-off *:not(input):not(textarea):not(select):not(button):not(.bc-btn):not(.bc-input):not(.bc-textarea):not(.bc-select) {
  border-color: transparent !important;
}
/* Minimal pill scrollbars */
* {
  scrollbar-width: thin;
  scrollbar-color: rgba(128, 128, 128, 0.45) transparent;
}
*::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
*::-webkit-scrollbar-track,
*::-webkit-scrollbar-track-piece,
*::-webkit-scrollbar-corner {
  background: transparent;
}
*::-webkit-scrollbar-thumb {
  background: rgba(128, 128, 128, 0.45);
  border-radius: 999px;
  border: 0;
}
*::-webkit-scrollbar-thumb:hover {
  background: rgba(128, 128, 128, 0.65);
}
*::-webkit-scrollbar-button,
*::-webkit-scrollbar-button:single-button,
*::-webkit-scrollbar-button:vertical:decrement,
*::-webkit-scrollbar-button:vertical:increment,
*::-webkit-scrollbar-button:horizontal:decrement,
*::-webkit-scrollbar-button:horizontal:increment {
  display: none;
  width: 0;
  height: 0;
  background: transparent;
}
`;
}

function buildSiteJs() {
  return `document.addEventListener('click', (e) => {
  const dismiss = e.target.closest('[data-bc-dismiss]');
  if (dismiss) {
    const announcement = dismiss.closest('[data-bc-announcement]');
    if (announcement) {
      announcement.hidden = true;
      try { localStorage.setItem('bc-announcement-dismissed', announcement.dataset.bcAnnouncement || '1'); } catch (err) {}
    }
  }

  const nav = document.querySelector('[data-bc-mobile-nav]');
  if (!nav) return;
  if (e.target.closest('[data-bc-nav-toggle]')) {
    nav.classList.toggle('open');
    return;
  }
  if (e.target.closest('[data-bc-mobile-nav] a')) {
    nav.classList.remove('open');
  }
});

document.addEventListener('submit', (e) => {
  const form = e.target.closest('[data-bc-newsletter]');
  if (!form) return;
  const action = (form.getAttribute('action') || '').trim();
  if (action && action !== '#') return;
  e.preventDefault();
  const note = form.querySelector('[data-bc-newsletter-note]');
  const input = form.querySelector('input[type="email"]');
  if (input && !input.value) { input.focus(); return; }
  if (note) {
    note.textContent = form.dataset.bcNewsletterSuccess || 'Thanks — you are on the list.';
    note.hidden = false;
  }
  if (input) input.value = '';
});

document.addEventListener('DOMContentLoaded', () => {
  let dismissed = '';
  try { dismissed = localStorage.getItem('bc-announcement-dismissed') || ''; } catch (err) {}
  if (!dismissed) return;
  document.querySelectorAll('[data-bc-announcement]').forEach((el) => {
    if ((el.dataset.bcAnnouncement || '') === dismissed) el.hidden = true;
  });
});
`;
}

function buildInlineEditJs() {
  return `/* ByteCrushed inline content editor */
(function () {
  var PREFIX = window.__bcPrefix || '';

  function sitePath() {
    var path = window.location.pathname || '/';
    if (PREFIX && path.indexOf(PREFIX) === 0) path = path.slice(PREFIX.length);
    if (!path) path = '/';
    if (path.length > 1 && path.charAt(path.length - 1) === '/') path = path.slice(0, -1);
    return path;
  }

  function api(path) {
    return (PREFIX || '') + path;
  }

  function resolveUrl(url) {
    if (!url) return url;
    if (/^(https?:|data:|blob:)/i.test(url)) return url;
    var value = url.charAt(0) === '/' ? url : '/' + url;
    if (PREFIX && value.indexOf(PREFIX + '/') !== 0) return PREFIX + value;
    return value;
  }

  function loadOverrides() {
    try {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', api('/api/public/inline-overrides?path=' + encodeURIComponent(sitePath())), false);
      xhr.send(null);
      if (xhr.status >= 200 && xhr.status < 300) return JSON.parse(xhr.responseText) || {};
    } catch (err) {}
    return {};
  }

  function isButtonElement(el) {
    return !!(el && el.closest && el.closest('button, [role="button"], a.bc-btn, .bc-btn'));
  }

  function applyOverrides() {
    var overrides = loadOverrides();
    Object.keys(overrides).forEach(function (selector) {
      var el;
      try { el = document.querySelector(selector); } catch (err) { return; }
      if (!el) return;
      if (el.closest && el.closest('[data-bc-no-edit]')) return;
      var o = overrides[selector];
      if (!o) return;
      if (o.kind === 'image') {
        var img = el.tagName === 'IMG' ? el : el.querySelector('img');
        if (img) {
          if (o.value && o.value.url) img.src = resolveUrl(o.value.url);
          if (o.value && typeof o.value.alt === 'string') img.alt = o.value.alt;
        }
      } else if (o.kind === 'text') {
        if (isButtonElement(el) || el.querySelector('a.bc-btn, button.bc-btn, button, [role="button"]')) return;
        el.textContent = o.value;
      }
    });
  }

  function cssPath(el) {
    var parts = [];
    var node = el;
    while (node && node.nodeType === 1 && node !== document.body) {
      var tag = node.tagName.toLowerCase();
      var parent = node.parentElement;
      if (!parent) break;
      var siblings = Array.prototype.filter.call(parent.children, function (child) {
        return child.tagName === node.tagName;
      });
      var index = siblings.indexOf(node) + 1;
      parts.unshift(tag + ':nth-of-type(' + index + ')');
      node = parent;
    }
    return 'body > ' + parts.join(' > ');
  }

  function post(message) {
    try { window.parent.postMessage(message, '*'); } catch (err) {}
  }

  function setupEditing() {
    var style = document.createElement('style');
    style.textContent = [
      '[data-bc-editable="1"]{outline:1px dashed rgba(79,70,229,0.32);outline-offset:3px;border-radius:4px;cursor:text;transition:outline-color 140ms ease,background-color 140ms ease;}',
      '[data-bc-editable="1"]:hover{outline:2px dashed rgba(79,70,229,0.8);background:rgba(79,70,229,0.03);}',
      '[data-bc-editable="1"]:focus{outline:2px solid rgba(79,70,229,0.95);background:rgba(79,70,229,0.05);}',
      'img[data-bc-edit-image="1"]{cursor:pointer;transition:outline 140ms ease,filter 140ms ease;}',
      'img[data-bc-edit-image="1"]:hover{outline:2px solid rgba(79,70,229,0.85);outline-offset:2px;}',
      '@media (hover: none), (pointer: coarse) {',
      '  [data-bc-editable="1"]{outline:1.5px dashed rgba(79,70,229,0.48);outline-offset:3px;}',
      '  img[data-bc-edit-image="1"]{outline:2px dashed rgba(79,70,229,0.55);outline-offset:2px;}',
      '}',
      '.bc-inline-touch-pill{position:fixed;z-index:2147483640;display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:999px;background:#18181b;color:#fff;font:600 13px/1 -apple-system,BlinkMacSystemFont,Inter,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.28);border:1px solid rgba(255,255,255,0.16);cursor:pointer;touch-action:manipulation;}'
    ].join('');
    document.head.appendChild(style);

    function requestImageChange(img) {
      post({
        type: 'bc-inline-image-request',
        path: sitePath(),
        selector: cssPath(img),
        value: { url: img.getAttribute('src') || '', alt: img.getAttribute('alt') || '' }
      });
    }

    document.addEventListener('click', function (e) {
      var image = e.target.closest('img[data-bc-edit-image="1"]');
      if (image) {
        e.preventDefault();
        e.stopPropagation();
        requestImageChange(image);
        return;
      }
      var editable = e.target.closest('[contenteditable="true"]');
      var link = e.target.closest('a[href]');
      if (editable) {
        var interactive = e.target.closest('a, button');
        if (interactive) e.preventDefault();
        return;
      }
      if (!link || link.target === '_blank') return;
      var href = link.getAttribute('href') || '';
      if (!href || href.charAt(0) === '#' || href.indexOf('mailto:') === 0 || href.indexOf('tel:') === 0) return;
      e.preventDefault();
      try {
        var url = new URL(link.href, window.location.href);
        url.searchParams.set('bcInline', '1');
        window.location.href = url.toString();
      } catch (err) {
        window.location.href = href;
      }
    }, true);

    document.addEventListener('submit', function (e) { e.preventDefault(); }, true);

    var isHome = sitePath() === '/';
    var isAbout = sitePath() === '/about';
    var selector = isHome
      ? 'main h1, main h2, main h3, main h4, main h5, main h6, main p, main blockquote, main summary, main figcaption, main li, main span.bc-eyebrow'
      : isAbout
        ? 'main .bc-display, main .bc-eyebrow, main .bc-lead, main .bc-prose p, main .bc-card .bc-h2, main .bc-card p.bc-muted, main .bc-split strong, main .bc-split p.bc-muted'
        : 'main .bc-display, main .bc-eyebrow, main .bc-lead, main .bc-h1, main [data-bc-edit="text"]';
    var all = Array.prototype.slice.call(document.querySelectorAll(selector));
    var nodes = all.filter(function (el) {
      if (!el.textContent || !el.textContent.trim()) return false;
      if (el.closest('header, footer, nav, .bc-owner-ui, [data-bc-no-edit]')) return false;
      if (isButtonElement(el)) return false;
      if (el.querySelector('a.bc-btn, button.bc-btn, button, [role="button"]')) return false;
      if (!isHome && !isAbout && el.closest('.bc-card, article, figure, table, .bc-grid, form')) return false;
      if (isAbout && el.closest('form')) return false;
      return !all.some(function (other) { return other !== el && other.contains(el); });
    });

    nodes.forEach(function (el) {
      el.setAttribute('data-bc-editable', '1');
      el.setAttribute('contenteditable', 'true');
      el.setAttribute('spellcheck', 'false');
      el.dataset.bcInitial = el.textContent.replace(/\\s+/g, ' ').trim();
      el.addEventListener('focus', function () { el.dataset.bcOriginal = el.textContent; });
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
          el.textContent = el.dataset.bcOriginal || el.textContent;
          el.blur();
        }
      });
      el.addEventListener('input', function () {
        var value = el.textContent.replace(/\\s+/g, ' ').trim();
        post({ type: 'bc-inline-save', path: sitePath(), selector: cssPath(el), kind: 'text', value: value });
      });
      el.addEventListener('blur', function () {
        var value = el.textContent.replace(/\\s+/g, ' ').trim();
        var original = (el.dataset.bcOriginal || '').replace(/\\s+/g, ' ').trim();
        if (value === original) return;
        el.dataset.bcOriginal = value;
        post({ type: 'bc-inline-save', path: sitePath(), selector: cssPath(el), kind: 'text', value: value });
      });
    });

    window.__bcCollectInline = function () {
      var out = [];
      Array.prototype.slice.call(document.querySelectorAll('[data-bc-editable="1"]')).forEach(function (el) {
        var value = el.textContent.replace(/\\s+/g, ' ').trim();
        var initial = (el.dataset.bcInitial || '').replace(/\\s+/g, ' ').trim();
        if (value === initial) return;
        out.push({ path: sitePath(), selector: cssPath(el), kind: 'text', value: value });
      });
      return out;
    };

    window.addEventListener('message', function (e) {
      if (!e.data) return;
      if (e.data.type === 'bc-inline-image-set') {
        var selector = e.data.selector;
        var value = e.data.value || {};
        var el;
        try { el = document.querySelector(selector); } catch (err) { return; }
        if (!el) return;
        var image = el.tagName === 'IMG' ? el : el.querySelector('img');
        if (!image) return;
        if (value.url) image.src = resolveUrl(value.url);
        image.alt = value.alt || '';
        return;
      }
      if (e.data.type !== 'bc-inline-saved') return;
      Array.prototype.slice.call(document.querySelectorAll('[data-bc-editable="1"]')).forEach(function (el) {
        el.dataset.bcInitial = el.textContent.replace(/\\s+/g, ' ').trim();
        el.dataset.bcOriginal = el.dataset.bcInitial;
      });
    });

    Array.prototype.slice.call(document.querySelectorAll('main img')).forEach(function (img) {
      if (img.closest('header, footer, nav, .bc-owner-ui, [data-bc-no-edit]')) return;
      img.setAttribute('data-bc-edit-image', '1');
      if (!img.getAttribute('title')) img.setAttribute('title', 'Click to change image');
    });

    post({ type: 'bc-inline-ready', path: sitePath() });
  }

  function init() {
    applyOverrides();
    var params = new URLSearchParams(window.location.search);
    if (params.get('bcInline') === '1') setupEditing();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
`;
}

function buildOwnerCss() {
  return `*, *::before, *::after { box-sizing: border-box; }

:root {
  --op-font-sans: var(--font-sans);
  --op-font-mono: var(--font-mono);
  --op-bg-app: hsl(var(--background));
  --op-bg-sidebar: hsl(var(--muted));
  --op-bg-surface: hsl(var(--card));
  --op-bg-elevated: hsl(var(--popover));
  --op-bg-subtle: hsl(var(--muted) / 0.55);
  --op-bg-muted: hsl(var(--muted));
  --op-bg-hover: hsl(var(--accent));
  --op-bg-active: hsl(var(--accent));
  --op-fg: hsl(var(--foreground));
  --op-fg-secondary: hsl(var(--foreground) / 0.82);
  --op-fg-muted: hsl(var(--muted-foreground));
  --op-border: hsl(var(--border));
  --op-border-strong: hsl(var(--border));
  --op-accent: hsl(var(--primary));
  --op-accent-hover: hsl(var(--primary) / 0.9);
  --op-accent-fg: hsl(var(--primary-foreground));
  --op-brand: hsl(var(--primary));
  --op-brand-soft: hsl(var(--primary) / 0.12);
  --op-success: hsl(142 71% 45%);
  --op-success-soft: hsl(142 71% 45% / 0.12);
  --op-warning: hsl(38 92% 50%);
  --op-warning-soft: hsl(38 92% 50% / 0.14);
  --op-danger: hsl(var(--destructive));
  --op-danger-soft: hsl(var(--destructive) / 0.12);
  --op-info: hsl(199 89% 48%);
  --op-info-soft: hsl(199 89% 48% / 0.12);
  --op-radius-xs: calc(var(--radius) * 0.35);
  --op-radius-sm: calc(var(--radius) * 0.55);
  --op-radius: var(--radius);
  --op-radius-lg: calc(var(--radius) * 1.15);
  --op-radius-xl: calc(var(--radius) * 1.35);
  --op-shadow-xs: 0 1px 2px hsl(var(--foreground) / 0.05);
  --op-shadow-sm: 0 4px 12px hsl(var(--foreground) / 0.06);
  --op-shadow-md: 0 12px 30px hsl(var(--foreground) / 0.10);
  --op-shadow-lg: 0 24px 60px hsl(var(--foreground) / 0.16);
  --op-sidebar-w: 16rem;
  --op-rail-w: 4.75rem;
  --op-topbar-h: 3.5rem;
}

html, body.bc-owner-body {
  margin: 0;
  padding: 0;
  font-family: var(--op-font-sans);
  background: var(--op-bg-app);
  color: var(--op-fg);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  font-size: 14px;
  line-height: 1.45;
}

/* Hide legacy alt inputs cleanly */
.bc-owner-body input[name$="Alt"],
.bc-owner-body input[id$="-alt"],
.bc-owner-body input[data-field="alt"],
.bc-owner-body input[data-img-alt],
.bc-owner-body input[data-pimg-alt] { display: none !important; }

/* ==========================================================================
   1. DESKTOP & TABLET APP SHELL (>= 768px: locked 100dvh application window)
   ========================================================================== */
@media (min-width: 768px) {
  body.bc-owner-body {
    height: 100dvh;
    width: 100vw;
    overflow: hidden;
  }
}

.op-app {
  display: flex;
  width: 100%;
  min-height: 100dvh;
}
@media (min-width: 768px) {
  .op-app {
    height: 100dvh;
    overflow: hidden;
  }
}

/* Left Sidebar / Icon Rail */
.op-sidebar {
  width: var(--op-sidebar-w);
  flex: 0 0 var(--op-sidebar-w);
  background: var(--op-bg-sidebar);
  border-right: 1px solid var(--op-border);
  display: flex;
  flex-direction: column;
  height: 100dvh;
  z-index: 45;
  transition: width 180ms cubic-bezier(0.22, 1, 0.36, 1), flex-basis 180ms cubic-bezier(0.22, 1, 0.36, 1), transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
  user-select: none;
}

.op-sidebar-head {
  height: var(--op-topbar-h);
  padding: 0 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  border-bottom: 1px solid var(--op-border);
  flex-shrink: 0;
}

.op-brand-pill {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  flex: 1;
  text-decoration: none;
  color: var(--op-fg);
  padding: 4px;
  border-radius: var(--op-radius-sm);
  transition: background 120ms ease;
}
.op-brand-pill:hover { background: var(--op-bg-hover); }

.op-brand-mark {
  width: 28px;
  height: 28px;
  border-radius: 7px;
  background: var(--op-accent);
  color: var(--op-accent-fg);
  font-weight: 700;
  font-size: 12px;
  letter-spacing: -0.02em;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
  box-shadow: var(--op-shadow-xs);
}
.op-brand-mark img { width: 100%; height: 100%; object-fit: cover; display: block; }

.op-brand-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  line-height: 1.15;
}
.op-brand-name {
  font-weight: 600;
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.op-brand-sub {
  font-size: 11px;
  color: var(--op-fg-muted);
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.op-live-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--op-success);
  display: inline-block;
  flex-shrink: 0;
}

.op-cmd-trigger {
  margin: 10px 10px 6px;
  height: 33px;
  padding: 0 10px;
  border-radius: var(--op-radius-sm);
  border: 1px solid var(--op-border);
  background: var(--op-bg-surface);
  color: var(--op-fg-muted);
  font: 500 12.5px/1 var(--op-font-sans);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: pointer;
  box-shadow: var(--op-shadow-xs);
  transition: border-color 120ms ease, color 120ms ease;
  flex-shrink: 0;
}
.op-cmd-trigger:hover { border-color: var(--op-border-strong); color: var(--op-fg); }
.op-cmd-trigger-left { display: inline-flex; align-items: center; gap: 7px; min-width: 0; }
.op-kbd {
  font: 500 10.5px/1 var(--op-font-mono);
  padding: 3px 5px;
  border-radius: 4px;
  background: var(--op-bg-muted);
  color: var(--op-fg-muted);
  border: 1px solid var(--op-border);
}

.op-nav-scroll {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 6px 10px 14px;
  scrollbar-width: thin;
}

.op-nav-group { margin-top: 12px; }
.op-nav-group:first-child { margin-top: 4px; }
.op-nav-group-label {
  padding: 0 8px 5px;
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--op-fg-muted);
  white-space: nowrap;
}

.op-nav-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.op-nav-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 9px;
  height: 34px;
  padding: 0 9px;
  border-radius: var(--op-radius-sm);
  color: var(--op-fg-secondary);
  text-decoration: none;
  font-size: 13px;
  font-weight: 500;
  transition: background 110ms ease, color 110ms ease;
  white-space: nowrap;
}
.op-nav-item:hover {
  background: var(--op-bg-hover);
  color: var(--op-fg);
}
.op-nav-item.active {
  background: var(--op-bg-surface);
  color: var(--op-fg);
  font-weight: 600;
  box-shadow: var(--op-shadow-xs), inset 0 0 0 1px var(--op-border);
}
.op-nav-item.active .op-nav-icon {
  color: var(--op-brand);
}
.op-nav-icon {
  width: 18px;
  height: 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: var(--op-fg-muted);
}
.op-nav-item:hover .op-nav-icon { color: var(--op-fg); }
.op-nav-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.op-nav-badge {
  font: 600 11px/1 var(--op-font-mono);
  font-variant-numeric: tabular-nums;
  padding: 3px 6px;
  border-radius: 999px;
  background: var(--op-brand-soft);
  color: var(--op-brand);
  flex-shrink: 0;
}

.op-sidebar-foot {
  padding: 8px 10px;
  border-top: 1px solid var(--op-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  flex-shrink: 0;
}

/* Collapsed 64px Icon Rail State (Desktop toggle OR Tablet 768..1119 default) */
.op-app.op-rail-collapsed .op-sidebar {
  width: var(--op-rail-w);
  flex-basis: var(--op-rail-w);
}
.op-app.op-rail-collapsed .op-brand-text,
.op-app.op-rail-collapsed .op-sidebar-ext,
.op-app.op-rail-collapsed .op-cmd-trigger-text,
.op-app.op-rail-collapsed .op-cmd-trigger .op-kbd,
.op-app.op-rail-collapsed .op-nav-group-label,
.op-app.op-rail-collapsed .op-nav-label,
.op-app.op-rail-collapsed .op-foot-label {
  display: none !important;
}
.op-app.op-rail-collapsed .op-sidebar-head {
  justify-content: center;
  padding: 0 6px;
}
.op-app.op-rail-collapsed .op-brand-pill {
  justify-content: center;
  flex: 0;
}
.op-app.op-rail-collapsed .op-cmd-trigger {
  justify-content: center;
  padding: 0;
  width: 40px;
  height: 36px;
  margin: 10px auto 4px;
}
.op-app.op-rail-collapsed .op-nav-scroll { padding: 6px 10px 12px; }
.op-app.op-rail-collapsed .op-nav-item {
  justify-content: center;
  padding: 0;
  width: 42px;
  height: 40px;
  margin: 0 auto;
}
.op-app.op-rail-collapsed .op-nav-badge {
  position: absolute;
  top: 4px;
  right: 4px;
  padding: 2px 4px;
  font-size: 9.5px;
  min-width: 15px;
  text-align: center;
}
.op-app.op-rail-collapsed .op-sidebar-foot {
  flex-direction: column;
  gap: 6px;
  padding: 8px 6px;
}

/* Tablet (768px - 1119px): 64px Icon Rail default + Floating Overlay Drawer when expanded */
.op-rail-backdrop {
  display: none;
  position: fixed;
  inset: 0;
  z-index: 44;
  background: rgba(9, 9, 11, 0.35);
  backdrop-filter: blur(2px);
}
@media (min-width: 768px) and (max-width: 1119px) {
  .op-app {
    padding-left: var(--op-rail-w);
  }
  .op-sidebar {
    position: fixed;
    left: 0;
    top: 0;
    bottom: 0;
    width: var(--op-rail-w);
  }
  .op-app:not(.op-tablet-drawer-open) .op-brand-text,
  .op-app:not(.op-tablet-drawer-open) .op-sidebar-ext,
  .op-app:not(.op-tablet-drawer-open) .op-cmd-trigger-text,
  .op-app:not(.op-tablet-drawer-open) .op-cmd-trigger .op-kbd,
  .op-app:not(.op-tablet-drawer-open) .op-nav-group-label,
  .op-app:not(.op-tablet-drawer-open) .op-nav-label,
  .op-app:not(.op-tablet-drawer-open) .op-foot-label {
    display: none !important;
  }
  .op-app:not(.op-tablet-drawer-open) .op-sidebar-head { justify-content: center; padding: 0 6px; }
  .op-app:not(.op-tablet-drawer-open) .op-brand-pill { justify-content: center; flex: 0; }
  .op-app:not(.op-tablet-drawer-open) .op-cmd-trigger { justify-content: center; padding: 0; width: 42px; height: 40px; margin: 10px auto 4px; }
  .op-app:not(.op-tablet-drawer-open) .op-nav-item { justify-content: center; padding: 0; width: 44px; height: 42px; margin: 0 auto; }
  .op-app:not(.op-tablet-drawer-open) .op-nav-badge { position: absolute; top: 4px; right: 4px; padding: 2px 4px; font-size: 9.5px; }
  .op-app:not(.op-tablet-drawer-open) .op-sidebar-foot { flex-direction: column; gap: 6px; padding: 8px 6px; }

  .op-app.op-tablet-drawer-open .op-sidebar {
    width: 248px;
    background: var(--op-bg-surface);
    box-shadow: var(--op-shadow-lg);
  }
  .op-app.op-tablet-drawer-open .op-rail-backdrop {
    display: block;
  }
}

/* Main Window Pane */
.op-window {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  height: 100dvh;
  background: var(--op-bg-app);
}

.op-topbar {
  height: var(--op-topbar-h);
  padding: 0 18px;
  background: var(--op-bg-surface);
  border-bottom: 1px solid var(--op-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-shrink: 0;
  z-index: 20;
}
.op-topbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  flex: 1;
}
.op-topbar-title-wrap {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex-shrink: 0;
}
.op-topbar-icon {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  background: var(--op-bg-muted);
  color: var(--op-fg);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.op-topbar-icon svg { width: 15px; height: 15px; }
.op-topbar-title {
  margin: 0;
  font-size: 14.5px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--op-fg);
  white-space: nowrap;
}
.op-topbar-sep {
  width: 1px;
  height: 18px;
  background: var(--op-border);
  flex-shrink: 0;
}
.op-topbar-sep:empty,
.op-topbar-tabs:empty { display: none; }

.op-topbar-tabs {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 3px;
  border-radius: var(--op-radius-sm);
  background: var(--op-bg-muted);
  overflow-x: auto;
  scrollbar-width: none;
}
.op-topbar-tabs::-webkit-scrollbar { display: none; }

.op-seg-tab {
  border: 0;
  background: transparent;
  color: var(--op-fg-muted);
  font: 500 12.5px/1 var(--op-font-sans);
  padding: 6px 11px;
  border-radius: 6px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  transition: background 120ms ease, color 120ms ease;
}
.op-seg-tab:hover { color: var(--op-fg); }
.op-seg-tab.active {
  background: var(--op-bg-surface);
  color: var(--op-fg);
  font-weight: 600;
  box-shadow: var(--op-shadow-xs);
}
.op-seg-count {
  font: 600 10.5px/1 var(--op-font-mono);
  font-variant-numeric: tabular-nums;
  padding: 2px 5px;
  border-radius: 999px;
  background: var(--op-bg-active);
  color: var(--op-fg-secondary);
}
.op-seg-tab.active .op-seg-count {
  background: var(--op-brand-soft);
  color: var(--op-brand);
}

.op-topbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.op-workspace {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  position: relative;
}

.bc-owner-main,
.op-page {
  padding: 20px 24px 36px;
  max-width: 1360px;
  width: 100%;
  margin: 0 auto;
}

/* Full-bleed Studio Canvas (Edit Website, Home Studio, Blog Editorial Studio) */
.op-workspace:has(.op-bleed) {
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.op-workspace:has(.op-bleed) > .bc-owner-main {
  padding: 0;
  max-width: none;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.op-bleed {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

/* ==========================================================================
   2. PHONE NATIVE APP SHELL (< 768px)
   ========================================================================== */
.op-mobile-bar,
.op-mobile-tabs-bar,
.op-bottom-nav {
  display: none;
}

@media (max-width: 767px) {
  .op-sidebar,
  .op-topbar,
  .op-rail-backdrop {
    display: none !important;
  }
  .op-app {
    display: block;
    min-height: 100dvh;
  }
  .op-window {
    height: auto;
    min-height: 100dvh;
    padding-bottom: calc(68px + env(safe-area-inset-bottom, 0px));
  }
  .op-workspace {
    overflow: visible;
  }
  .op-workspace:has(.op-bleed) {
    overflow: visible;
    display: block;
  }
  .op-workspace:has(.op-bleed) > .bc-owner-main {
    display: block;
  }
  .bc-owner-main,
  .op-page {
    padding: 14px 14px 28px;
  }

  .op-mobile-bar {
    position: sticky;
    top: 0;
    z-index: 35;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-height: calc(52px + env(safe-area-inset-top, 0px));
    padding: env(safe-area-inset-top, 0px) 14px 0;
    background: color-mix(in srgb, var(--op-bg-surface) 86%, transparent);
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    border-bottom: 1px solid var(--op-border);
  }
  .op-mobile-bar-left {
    display: flex;
    align-items: center;
    gap: 9px;
    min-width: 0;
    flex: 1;
  }
  .op-mobile-title {
    margin: 0;
    font-size: 16px;
    font-weight: 700;
    letter-spacing: -0.015em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .op-mobile-actions {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }

  .op-mobile-tabs-bar:not(:empty) {
    position: sticky;
    top: calc(52px + env(safe-area-inset-top, 0px));
    z-index: 32;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px;
    overflow-x: auto;
    scrollbar-width: none;
    background: color-mix(in srgb, var(--op-bg-app) 90%, transparent);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border-bottom: 1px solid var(--op-border);
  }
  .op-mobile-tabs-bar::-webkit-scrollbar { display: none; }
  .op-mobile-tabs-bar .op-seg-tab {
    padding: 8px 13px;
    font-size: 13px;
    border-radius: 999px;
    border: 1px solid var(--op-border);
    background: var(--op-bg-surface);
  }
  .op-mobile-tabs-bar .op-seg-tab.active {
    background: var(--op-accent);
    color: var(--op-accent-fg);
    border-color: var(--op-accent);
  }
  .op-mobile-tabs-bar .op-seg-tab.active .op-seg-count {
    background: rgba(255, 255, 255, 0.2);
    color: inherit;
  }

  .op-bottom-nav {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 40;
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    height: calc(58px + env(safe-area-inset-bottom, 0px));
    padding: 4px 6px env(safe-area-inset-bottom, 0px);
    background: color-mix(in srgb, var(--op-bg-surface) 90%, transparent);
    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);
    border-top: 1px solid var(--op-border);
  }
  .op-bottom-tab {
    position: relative;
    border: 0;
    background: transparent;
    color: var(--op-fg-muted);
    text-decoration: none;
    font: 500 10.5px/1.1 var(--op-font-sans);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 4px 2px;
    border-radius: 10px;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .op-bottom-tab svg { width: 20px; height: 20px; }
  .op-bottom-tab span {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .op-bottom-tab.active {
    color: var(--op-fg);
    font-weight: 600;
  }
  .op-bottom-tab.active svg {
    color: var(--op-brand);
  }
  .op-bottom-dot {
    position: absolute;
    top: 4px;
    right: calc(50% - 17px);
    min-width: 16px;
    height: 16px;
    padding: 0 4px;
    border-radius: 999px;
    background: var(--op-brand);
    color: #fff;
    font: 700 9.5px/16px var(--op-font-mono);
    text-align: center;
  }
}

/* Tablet & Touch Target Enhancements */
@media (min-width: 768px) and (max-width: 1023px), (pointer: coarse) {
  :root { --op-topbar-h: 56px; }
  .op-seg-tab { min-height: 36px; padding: 7px 13px; font-size: 13px; }
  .bc-btn, .op-btn { min-height: 38px; }
  .op-icon-btn { width: 38px; height: 38px; }
  .op-row-hover-actions { opacity: 1 !important; pointer-events: auto !important; }
}

/* Squircle App Launcher Grid (Phone Modules Sheet) */
.op-launcher-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.op-launcher-tile {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 14px 8px;
  border-radius: var(--op-radius-lg);
  background: var(--op-bg-subtle);
  border: 1px solid var(--op-border);
  text-decoration: none;
  color: var(--op-fg);
  font-size: 12.5px;
  font-weight: 600;
  text-align: center;
  transition: transform 120ms ease, background 120ms ease;
}
.op-launcher-tile:active { transform: scale(0.97); }
.op-launcher-tile.active {
  border-color: var(--op-brand);
  background: var(--op-brand-soft);
}
.op-squircle {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  background: var(--op-bg-surface);
  border: 1px solid var(--op-border);
  color: var(--op-brand);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: var(--op-shadow-xs);
}
.op-squircle svg { width: 20px; height: 20px; }
.op-launcher-badge {
  position: absolute;
  top: 7px;
  right: 7px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--op-brand);
  color: #fff;
  font: 700 10px/18px var(--op-font-mono);
}

/* ==========================================================================
   3. SHARED TYPOGRAPHY, BUTTONS, INPUTS, SWITCHES, PILLS & CARDS
   ========================================================================== */
.bc-icon, .bc-nav-svg { width: 16px; height: 16px; display: block; flex-shrink: 0; }
.bc-muted, .op-muted { color: var(--op-fg-muted); }

/* Hide redundant legacy page h1 when topbar already shows module title, or keep sleek compact subheader */
.bc-owner-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}
.bc-owner-header h1 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.02em;
  font-family: var(--op-font-sans);
  display: flex;
  align-items: center;
  gap: 8px;
}
.bc-owner-header p { margin: 2px 0 0; font-size: 13px; color: var(--op-fg-muted); }

.op-surface,
.bc-panel {
  background: var(--op-bg-surface);
  border: 1px solid var(--op-border);
  border-radius: var(--op-radius-lg);
  padding: 18px;
  margin-bottom: 16px;
  box-shadow: var(--op-shadow-xs);
}

.op-card-flush {
  background: var(--op-bg-surface);
  border: 1px solid var(--op-border);
  border-radius: var(--op-radius-lg);
  overflow: hidden;
  box-shadow: var(--op-shadow-xs);
}

/* Toolbar inside workspace */
.op-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}
.op-toolbar-left,
.op-toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.op-filter-pills {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-wrap: nowrap;
  overflow-x: auto;
  max-width: 100%;
  scrollbar-width: none;
}
.op-filter-pills::-webkit-scrollbar { display: none; }

.op-filter-pill {
  border: 1px solid var(--op-border);
  background: var(--op-bg-surface);
  color: var(--op-fg-secondary);
  border-radius: 999px;
  height: 32px;
  padding: 0 11px;
  font: 500 12.5px/1 var(--op-font-sans);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 120ms ease;
}
.op-filter-pill:hover { background: var(--op-bg-hover); color: var(--op-fg); }
.op-filter-pill.active {
  background: var(--op-accent);
  border-color: var(--op-accent);
  color: var(--op-accent-fg);
}

.op-search-box {
  position: relative;
  display: inline-flex;
  align-items: center;
  min-width: 210px;
}
.op-search-box svg {
  position: absolute;
  left: 10px;
  width: 14px;
  height: 14px;
  color: var(--op-fg-muted);
  pointer-events: none;
}
.op-search-box input {
  padding-left: 31px !important;
  height: 34px;
}

/* Buttons */
.bc-btn,
.op-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 34px;
  padding: 0 13px;
  font: 500 13px/1 var(--op-font-sans);
  border-radius: var(--op-radius-sm);
  border: 1px solid transparent;
  cursor: pointer;
  text-decoration: none;
  white-space: nowrap;
  transition: background 120ms ease, border-color 120ms ease, color 120ms ease, transform 80ms ease;
}
.bc-btn svg, .op-btn svg { width: 15px; height: 15px; flex-shrink: 0; }
.bc-btn:active:not(:disabled), .op-btn:active:not(:disabled) { transform: translateY(0.5px); }
.bc-btn:disabled, .op-btn:disabled { opacity: 0.45; cursor: not-allowed; }

.bc-btn-primary, .op-btn-primary {
  background: var(--op-accent);
  color: var(--op-accent-fg);
  box-shadow: var(--op-shadow-xs);
}
.bc-btn-primary:hover:not(:disabled), .op-btn-primary:hover:not(:disabled) { background: var(--op-accent-hover); }

.bc-btn-outline, .op-btn-outline {
  background: var(--op-bg-surface);
  border-color: var(--op-border-strong);
  color: var(--op-fg);
}
.bc-btn-outline:hover:not(:disabled), .op-btn-outline:hover:not(:disabled) { background: var(--op-bg-hover); }

.bc-btn-ghost, .op-btn-ghost {
  background: transparent;
  color: var(--op-fg-secondary);
}
.bc-btn-ghost:hover:not(:disabled), .op-btn-ghost:hover:not(:disabled) {
  background: var(--op-bg-hover);
  color: var(--op-fg);
}

.bc-btn-danger, .op-btn-danger {
  background: var(--op-danger-soft);
  border-color: color-mix(in srgb, var(--op-danger) 28%, transparent);
  color: var(--op-danger);
}
.bc-btn-danger:hover:not(:disabled), .op-btn-danger:hover:not(:disabled) {
  background: var(--op-danger);
  color: #fff;
}

.bc-btn-sm, .op-btn-sm { height: 29px; padding: 0 10px; font-size: 12px; border-radius: 7px; }
.bc-btn-full { width: 100%; }

.op-icon-btn {
  width: 32px;
  height: 32px;
  padding: 0;
  border-radius: var(--op-radius-sm);
  border: 1px solid transparent;
  background: transparent;
  color: var(--op-fg-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  text-decoration: none;
  flex-shrink: 0;
  transition: background 120ms ease, color 120ms ease, border-color 120ms ease;
}
.op-icon-btn svg { width: 16px; height: 16px; }
.op-icon-btn:hover { background: var(--op-bg-hover); color: var(--op-fg); }
.op-icon-btn.op-icon-btn-bordered {
  background: var(--op-bg-surface);
  border-color: var(--op-border-strong);
  color: var(--op-fg-secondary);
}

/* Forms & Inputs */
.bc-form, .op-form { display: flex; flex-direction: column; gap: 14px; }
.bc-label, .op-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--op-fg-secondary);
}
.op-field-hint { font-size: 11.5px; font-weight: 400; color: var(--op-fg-muted); margin-top: 2px; }

.bc-input, .bc-textarea, .bc-select,
.op-input, .op-textarea, .op-select {
  width: 100%;
  padding: 7px 11px;
  font: 400 13.5px/1.4 var(--op-font-sans);
  background: var(--op-bg-surface);
  color: var(--op-fg);
  border: 1px solid var(--op-border-strong);
  border-radius: var(--op-radius-sm);
  transition: border-color 120ms ease, box-shadow 120ms ease;
}
.bc-input, .bc-select, .op-input, .op-select { min-height: 36px; }
.bc-textarea, .op-textarea { resize: vertical; min-height: 76px; }
.bc-input:focus, .bc-textarea:focus, .bc-select:focus,
.op-input:focus, .op-textarea:focus, .op-select:focus {
  outline: none;
  border-color: var(--op-brand);
  box-shadow: 0 0 0 3px var(--op-brand-soft);
}

.op-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.op-grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.op-grid-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }

/* Native Switch Row */
.op-switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 11px 13px;
  border: 1px solid var(--op-border);
  border-radius: var(--op-radius);
  background: var(--op-bg-subtle);
}
.op-switch-copy { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.op-switch-title { font-size: 13px; font-weight: 600; color: var(--op-fg); }
.op-switch-desc { font-size: 12px; color: var(--op-fg-muted); }

.op-switch {
  position: relative;
  display: inline-flex;
  width: 38px;
  height: 22px;
  flex-shrink: 0;
  cursor: pointer;
}
.op-switch input { opacity: 0; width: 0; height: 0; position: absolute; }
.op-switch-track {
  position: absolute;
  inset: 0;
  border-radius: 999px;
  background: var(--op-border-strong);
  transition: background 150ms ease;
}
.op-switch-track::after {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
  transition: transform 150ms cubic-bezier(0.22, 1, 0.36, 1);
}
.op-switch input:checked + .op-switch-track { background: var(--op-brand); }
.op-switch input:checked + .op-switch-track::after { transform: translateX(16px); }

/* Semantic Badges & Status Pills */
.bc-badge,
.op-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 22px;
  padding: 0 8px;
  font: 600 11.5px/1 var(--op-font-sans);
  font-variant-numeric: tabular-nums;
  border-radius: 999px;
  background: var(--op-bg-muted);
  color: var(--op-fg-secondary);
  white-space: nowrap;
}
.op-pill-dot { width: 6px; height: 6px; border-radius: 999px; background: currentColor; }
.op-pill-success { background: var(--op-success-soft); color: var(--op-success); }
.op-pill-warning { background: var(--op-warning-soft); color: var(--op-warning); }
.op-pill-danger { background: var(--op-danger-soft); color: var(--op-danger); }
.op-pill-info { background: var(--op-info-soft); color: var(--op-info); }
.op-pill-brand { background: var(--op-brand-soft); color: var(--op-brand); }
.op-mono { font-family: var(--op-font-mono); font-variant-numeric: tabular-nums; }

/* ==========================================================================
   4. KPI BENTO, DATA LISTS, RESPONSIVE TABLES & MASTER-DETAIL SPLIT VIEW
   ========================================================================== */
.op-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}
@media (max-width: 1023px) {
  .op-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
.op-kpi-card {
  background: var(--op-bg-surface);
  border: 1px solid var(--op-border);
  border-radius: var(--op-radius-lg);
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  box-shadow: var(--op-shadow-xs);
  text-decoration: none;
  color: inherit;
  transition: border-color 120ms ease, transform 120ms ease;
}
a.op-kpi-card:hover { border-color: var(--op-brand); }
.op-kpi-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  font-weight: 500;
  color: var(--op-fg-muted);
}
.op-kpi-top svg { width: 15px; height: 15px; color: var(--op-fg-muted); }
.op-kpi-val {
  font-size: 23px;
  font-weight: 700;
  letter-spacing: -0.025em;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}
.op-kpi-sub { font-size: 11.5px; color: var(--op-fg-muted); }

/* Desktop Data Table + Automatic Tactile Card Lists */
.bc-table,
.op-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.bc-table th, .op-table th {
  text-align: left;
  padding: 10px 14px;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--op-fg-muted);
  background: var(--op-bg-subtle);
  border-bottom: 1px solid var(--op-border);
  white-space: nowrap;
}
.bc-table td, .op-table td {
  padding: 11px 14px;
  border-bottom: 1px solid var(--op-border);
  vertical-align: middle;
}
.bc-table tbody tr:last-child td,
.op-table tbody tr:last-child td { border-bottom: 0; }
.op-table tbody tr.op-row-clickable { cursor: pointer; transition: background 100ms ease; }
.op-table tbody tr.op-row-clickable:hover { background: var(--op-bg-hover); }
.op-table tbody tr.op-row-selected { background: var(--op-brand-soft); }

/* Tactile List Rows (Works seamlessly across Desktop, Tablet & Phone!) */
.op-list {
  display: flex;
  flex-direction: column;
  background: var(--op-bg-surface);
  border: 1px solid var(--op-border);
  border-radius: var(--op-radius-lg);
  overflow: hidden;
  box-shadow: var(--op-shadow-xs);
}
.op-list-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 15px;
  border-bottom: 1px solid var(--op-border);
  cursor: pointer;
  transition: background 100ms ease;
  text-decoration: none;
  color: inherit;
}
.op-list-row:last-child { border-bottom: 0; }
.op-list-row:hover { background: var(--op-bg-hover); }
.op-list-row.selected { background: var(--op-brand-soft); }

.op-avatar {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: var(--op-bg-muted);
  border: 1px solid var(--op-border);
  color: var(--op-fg-secondary);
  font-weight: 600;
  font-size: 13px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
}
.op-avatar img { width: 100%; height: 100%; object-fit: cover; display: block; }
.op-avatar-round { border-radius: 999px; }

.op-row-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.op-row-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--op-fg);
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}
.op-row-title-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.op-row-sub {
  font-size: 12px;
  color: var(--op-fg-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.op-row-end {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}
.op-row-chevron { color: var(--op-fg-muted); width: 15px; height: 15px; opacity: 0.65; }

/* Master-Detail 2-Pane Split View (>= 960px side-by-side; < 960px uses adaptive bcDrawer!) */
.op-split {
  display: grid;
  grid-template-columns: 380px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
.op-split-detail {
  background: var(--op-bg-surface);
  border: 1px solid var(--op-border);
  border-radius: var(--op-radius-lg);
  padding: 20px;
  min-height: 420px;
  box-shadow: var(--op-shadow-xs);
  position: sticky;
  top: 16px;
}
@media (max-width: 959px) {
  .op-split { grid-template-columns: 1fr; }
  .op-split-detail { display: none; }
}

/* Empty State */
.op-empty {
  padding: 42px 20px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--op-fg-muted);
}
.op-empty-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--op-bg-muted);
  color: var(--op-fg-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 4px;
}
.op-empty-icon svg { width: 20px; height: 20px; }
.op-empty h3 { margin: 0; font-size: 14.5px; font-weight: 600; color: var(--op-fg); }
.op-empty p { margin: 0; font-size: 12.5px; max-width: 340px; }

/* ==========================================================================
   5. ADAPTIVE SLIDE-OVER DRAWER (Desktop/Tablet) & BOTTOM SHEET (Phone)
   ========================================================================== */
.op-drawer-backdrop {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: rgba(9, 9, 11, 0.44);
  backdrop-filter: blur(3px);
  -webkit-backdrop-filter: blur(3px);
  opacity: 0;
  pointer-events: none;
  transition: opacity 180ms ease;
}
.op-drawer-backdrop.open {
  opacity: 1;
  pointer-events: auto;
}

.op-drawer {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 91;
  width: min(500px, 92vw);
  background: var(--op-bg-surface);
  border-left: 1px solid var(--op-border);
  box-shadow: var(--op-shadow-lg);
  display: flex;
  flex-direction: column;
  transform: translateX(104%);
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}
.op-drawer.op-drawer-lg { width: min(640px, 94vw); }
.op-drawer.open { transform: translateX(0); }

.op-drawer-handle { display: none; }
.op-drawer-head {
  padding: 15px 18px;
  border-bottom: 1px solid var(--op-border);
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-shrink: 0;
}
.op-drawer-title { margin: 0; font-size: 15.5px; font-weight: 700; letter-spacing: -0.015em; }
.op-drawer-sub { margin: 3px 0 0; font-size: 12px; color: var(--op-fg-muted); }
.op-drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.op-drawer-foot {
  padding: 12px 18px calc(12px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--op-border);
  background: var(--op-bg-subtle);
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
  flex-shrink: 0;
}
.op-drawer-foot:empty { display: none; }

@media (max-width: 767px) {
  .op-drawer,
  .op-drawer.op-drawer-lg {
    top: auto;
    left: 0;
    right: 0;
    bottom: 0;
    width: 100%;
    max-height: 92dvh;
    border-left: 0;
    border-top: 1px solid var(--op-border);
    border-radius: 20px 20px 0 0;
    transform: translateY(104%);
  }
  .op-drawer.open { transform: translateY(0); }
  .op-drawer-handle {
    display: flex;
    justify-content: center;
    padding: 9px 0 2px;
    flex-shrink: 0;
    touch-action: none;
  }
  .op-drawer-handle::after {
    content: '';
    width: 38px;
    height: 4px;
    border-radius: 999px;
    background: var(--op-border-strong);
  }
  .op-drawer-head { padding: 10px 16px 12px; }
  .op-drawer-body { padding: 16px; }
  .op-drawer-foot { padding: 12px 16px calc(14px + env(safe-area-inset-bottom, 0px)); }
  .op-grid-2, .op-grid-3, .op-grid-4 { grid-template-columns: 1fr; }
  .bc-input, .bc-textarea, .bc-select,
  .op-input, .op-textarea, .op-select { font-size: 16px; min-height: 42px; }
  .bc-btn, .op-btn { min-height: 40px; }
}

/* ==========================================================================
   6. UNIVERSAL VISUAL IMAGE SLOT PICKER & MEDIA LIBRARY
   ========================================================================== */
.op-img-slot {
  border: 1px solid var(--op-border-strong);
  border-radius: var(--op-radius);
  background: var(--op-bg-subtle);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.op-img-slot-preview {
  position: relative;
  aspect-ratio: 16 / 9;
  max-height: 180px;
  background: repeating-conic-gradient(var(--op-bg-muted) 0% 25%, var(--op-bg-subtle) 0% 50%) 50% / 16px 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  cursor: pointer;
}
.op-img-slot-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.op-img-slot-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  color: var(--op-fg-muted);
  font-size: 12px;
  font-weight: 500;
  padding: 18px;
  text-align: center;
}
.op-img-slot-empty svg { width: 22px; height: 22px; opacity: 0.7; }
.op-img-slot-bar {
  padding: 8px 10px;
  background: var(--op-bg-surface);
  border-top: 1px solid var(--op-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}
.op-img-slot-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--op-fg-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.op-img-slot-actions { display: flex; align-items: center; gap: 4px; }

/* Media Grid & Global Media Picker Modal/Sheet */
.bc-media-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
  gap: 12px;
}
@media (max-width: 767px) {
  .bc-media-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
  }
}
.bc-media-card,
.bc-media-pick {
  position: relative;
  border: 1px solid var(--op-border);
  border-radius: var(--op-radius);
  overflow: hidden;
  background: var(--op-bg-surface);
  display: flex;
  flex-direction: column;
  padding: 0;
  cursor: pointer;
  text-align: left;
  transition: border-color 120ms ease, box-shadow 120ms ease;
}
.bc-media-card:hover,
.bc-media-pick:hover { border-color: var(--op-border-strong); }
.bc-media-card.selected,
.bc-media-pick.selected {
  border-color: var(--op-brand);
  box-shadow: 0 0 0 2px var(--op-brand-soft);
}
.bc-media-thumb,
.bc-media-pick-thumb {
  aspect-ratio: 1 / 1;
  background: var(--op-bg-muted);
  display: block;
  overflow: hidden;
  width: 100%;
}
.bc-media-thumb img,
.bc-media-pick-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.bc-media-pick-name {
  font-size: 12px;
  font-weight: 500;
  padding: 7px 9px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--op-fg);
}
.bc-stock-meta {
  display: block;
  padding: 0 9px 7px;
  font-size: 10.5px;
  color: var(--op-fg-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
@media (max-width: 767px) {
  .op-photo-grid-mobile .bc-media-pick-name,
  .op-photo-grid-mobile .bc-stock-meta { display: none; }
  .op-photo-grid-mobile .bc-media-card { border-radius: 6px; }
}

.bc-media-modal {
  position: fixed;
  inset: 0;
  z-index: 110;
  background: rgba(9, 9, 11, 0.52);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.bc-media-dialog {
  width: 100%;
  max-width: 860px;
  max-height: 88dvh;
  display: flex;
  flex-direction: column;
  background: var(--op-bg-surface);
  border: 1px solid var(--op-border);
  border-radius: var(--op-radius-xl);
  box-shadow: var(--op-shadow-lg);
  overflow: hidden;
}
@media (max-width: 767px) {
  .bc-media-modal { align-items: flex-end; padding: 0; }
  .bc-media-dialog { max-height: 92dvh; border-radius: 20px 20px 0 0; }
}
.bc-media-dialog-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  border-bottom: 1px solid var(--op-border);
}
.bc-media-dialog-head h3 { margin: 0; font-size: 15px; font-weight: 700; }
.bc-media-dialog-body {
  padding: 14px 18px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1;
}
.bc-media-toolbar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.bc-media-toolbar .bc-input { flex: 1; min-width: 150px; }
.bc-media-tabs { display: inline-flex; gap: 4px; padding: 3px; background: var(--op-bg-muted); border-radius: var(--op-radius-sm); align-self: flex-start; }
.bc-media-tab {
  border: 0;
  background: transparent;
  color: var(--op-fg-muted);
  border-radius: 6px;
  padding: 6px 12px;
  font: 500 12.5px/1 var(--op-font-sans);
  cursor: pointer;
}
.bc-media-tab.active { background: var(--op-bg-surface); color: var(--op-fg); font-weight: 600; box-shadow: var(--op-shadow-xs); }
.bc-media-note { margin: 0; font-size: 11.5px; color: var(--op-fg-muted); }
.bc-media-status { min-height: 16px; font-size: 12px; color: var(--op-fg-muted); }
.bc-media-status[data-state="loading"] { color: var(--op-brand); }
.bc-media-status[data-state="error"] { color: var(--op-danger); }
.bc-media-dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 18px calc(12px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--op-border);
  background: var(--op-bg-subtle);
}

/* Image Cropper with 24px Touch Corner Handles */
.bc-image-editor {
  position: fixed;
  inset: 0;
  z-index: 130;
  background: rgba(9, 9, 11, 0.65);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.bc-image-editor-dialog {
  width: 100%;
  max-width: 960px;
  max-height: 92dvh;
  display: flex;
  flex-direction: column;
  background: var(--op-bg-surface);
  border: 1px solid var(--op-border);
  border-radius: var(--op-radius-xl);
  box-shadow: var(--op-shadow-lg);
  overflow: hidden;
}
.bc-image-editor-body { padding: 14px 18px; overflow: auto; display: flex; flex-direction: column; gap: 12px; align-items: center; }
.bc-image-editor-toolbar { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; width: 100%; }
.bc-image-editor-stage { position: relative; display: inline-block; overflow: hidden; max-width: 100%; touch-action: none; background: var(--op-bg-muted); border-radius: var(--op-radius-sm); }
.bc-image-editor-stage canvas { display: block; max-width: 100%; }
.bc-image-editor-crop {
  position: absolute;
  border: 2px solid #fff;
  box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.48), inset 0 0 0 1px rgba(0,0,0,0.25);
  pointer-events: none;
}
.bc-image-editor-crop::before,
.bc-image-editor-crop::after {
  content: '';
  position: absolute;
  width: 18px;
  height: 18px;
  border: 3px solid #fff;
  border-radius: 3px;
}
.bc-image-editor-crop::before { top: -3px; left: -3px; border-right: 0; border-bottom: 0; }
.bc-image-editor-crop::after { bottom: -3px; right: -3px; border-left: 0; border-top: 0; }
.bc-image-editor-status { font-size: 12.5px; color: var(--op-fg-muted); }

/* ==========================================================================
   7. VISUAL WEBSITE EDITOR (SCALED PREVIEW) & INLINE STUDIO
   ========================================================================== */
.op-studio-bar {
  height: 48px;
  padding: 0 14px;
  background: var(--op-bg-surface);
  border-bottom: 1px solid var(--op-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  overflow-x: auto;
  scrollbar-width: none;
  flex-shrink: 0;
}
.op-studio-bar::-webkit-scrollbar { display: none; }
.op-studio-group { display: inline-flex; align-items: center; gap: 8px; flex-shrink: 0; }

.bc-inline-viewports {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  background: var(--op-bg-muted);
  border-radius: var(--op-radius-sm);
}
.bc-inline-viewport {
  border: 0;
  background: transparent;
  color: var(--op-fg-muted);
  font: 500 12px/1 var(--op-font-sans);
  padding: 6px 10px;
  border-radius: 6px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}
.bc-inline-viewport span { font-size: 10.5px; opacity: 0.65; font-family: var(--op-font-mono); }
.bc-inline-viewport:hover { color: var(--op-fg); }
.bc-inline-viewport.active {
  background: var(--op-bg-surface);
  color: var(--op-fg);
  font-weight: 600;
  box-shadow: var(--op-shadow-xs);
}
.bc-inline-viewport-tag { font: 500 11px/1 var(--op-font-mono); color: var(--op-fg-muted); white-space: nowrap; }
.bc-inline-status { font-size: 12px; font-weight: 500; color: var(--op-fg-muted); white-space: nowrap; }
.bc-inline-status[data-state^="unsaved"] { color: var(--op-warning); }
.bc-inline-status[data-state="saved"] { color: var(--op-success); }
.bc-inline-status[data-state^="save failed"] { color: var(--op-danger); }

.bc-inline-frame-wrap {
  position: relative;
  flex: 1;
  width: 100%;
  min-height: 460px;
  height: calc(100dvh - var(--op-topbar-h) - 48px);
  overflow: hidden;
  background: radial-gradient(circle at 1px 1px, var(--op-border-strong) 1px, transparent 0) 0 0 / 20px 20px, var(--op-bg-app);
}
.bc-inline-frame-center {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 14px;
}
.bc-inline-frame-stage {
  position: relative;
  flex: 0 0 auto;
  overflow: hidden;
  border-radius: 10px;
  border: 1px solid var(--op-border-strong);
  background: #fff;
  box-shadow: var(--op-shadow-md);
}
.bc-inline-frame {
  display: block;
  border: 0;
  background: #fff;
  transform-origin: top left;
}
.bc-inline-frame-badge {
  pointer-events: none;
  position: absolute;
  bottom: 10px;
  right: 12px;
  border-radius: 6px;
  background: color-mix(in srgb, var(--op-bg-surface) 92%, transparent);
  backdrop-filter: blur(8px);
  padding: 4px 8px;
  font: 500 11px/1 var(--op-font-mono);
  color: var(--op-fg-muted);
  border: 1px solid var(--op-border);
  box-shadow: var(--op-shadow-xs);
}

/* Phone vs Tablet/Desktop Visibility Helpers (>= 768px is Tablet + Desktop!) */
.op-phone-only { display: none; }
@media (max-width: 767px) {
  .op-tablet-desktop-only { display: none !important; }
  .op-phone-only { display: block; }
}

/* ==========================================================================
   8. COMMAND PALETTE (⌘K), TOASTS, CONFIRM DIALOG, MENUS & LOGIN VAULT
   ========================================================================== */
.op-cmd-backdrop {
  position: fixed;
  inset: 0;
  z-index: 140;
  background: rgba(9, 9, 11, 0.48);
  backdrop-filter: blur(4px);
  display: none;
  align-items: flex-start;
  justify-content: center;
  padding: 11vh 16px 16px;
}
.op-cmd-backdrop.open { display: flex; }
.op-cmd-dialog {
  width: 100%;
  max-width: 540px;
  background: var(--op-bg-surface);
  border: 1px solid var(--op-border-strong);
  border-radius: var(--op-radius-xl);
  box-shadow: var(--op-shadow-lg);
  overflow: hidden;
}
.op-cmd-input-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 14px;
  height: 48px;
  border-bottom: 1px solid var(--op-border);
}
.op-cmd-input-row svg { width: 17px; height: 17px; color: var(--op-fg-muted); flex-shrink: 0; }
.op-cmd-input {
  flex: 1;
  border: 0;
  background: transparent;
  color: var(--op-fg);
  font: 400 14.5px/1 var(--op-font-sans);
  outline: none;
}
.op-cmd-list {
  max-height: 340px;
  overflow-y: auto;
  padding: 6px;
}
.op-cmd-item {
  width: 100%;
  border: 0;
  background: transparent;
  color: var(--op-fg);
  padding: 9px 11px;
  border-radius: var(--op-radius-sm);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font: 500 13px/1.2 var(--op-font-sans);
  cursor: pointer;
  text-align: left;
}
.op-cmd-item:hover,
.op-cmd-item.active { background: var(--op-bg-hover); }
.op-cmd-item-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
.op-cmd-item-left svg { width: 16px; height: 16px; color: var(--op-fg-muted); flex-shrink: 0; }
.op-cmd-item-group { font-size: 11px; color: var(--op-fg-muted); }

/* Stacked Toasts */
.op-toast-stack {
  position: fixed;
  right: 18px;
  bottom: 18px;
  z-index: 160;
  display: flex;
  flex-direction: column;
  gap: 8px;
  pointer-events: none;
}
@media (max-width: 767px) {
  .op-toast-stack {
    left: 14px;
    right: 14px;
    bottom: calc(68px + env(safe-area-inset-bottom, 0px));
    align-items: center;
  }
}
.op-toast {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 10px 14px;
  border-radius: var(--op-radius);
  background: var(--op-fg);
  color: var(--op-bg-surface);
  font: 500 13px/1.3 var(--op-font-sans);
  box-shadow: var(--op-shadow-md);
  animation: opToastIn 180ms cubic-bezier(0.22, 1, 0.36, 1);
}
.op-toast-error { background: var(--op-danger); color: #fff; }
@keyframes opToastIn {
  from { opacity: 0; transform: translateY(8px) scale(0.97); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

/* Confirm Dialog & Legacy Modal Support */
.bc-modal-backdrop,
.op-confirm-backdrop {
  display: none;
  position: fixed;
  inset: 0;
  z-index: 150;
  background: rgba(9, 9, 11, 0.5);
  backdrop-filter: blur(3px);
  padding: 16px;
  align-items: center;
  justify-content: center;
}
.bc-modal-backdrop.open,
.op-confirm-backdrop.open { display: flex; }
.bc-modal,
.op-confirm-box {
  width: 100%;
  max-width: 440px;
  max-height: 90dvh;
  overflow-y: auto;
  background: var(--op-bg-surface);
  color: var(--op-fg);
  border: 1px solid var(--op-border-strong);
  border-radius: var(--op-radius-xl);
  box-shadow: var(--op-shadow-lg);
  display: flex;
  flex-direction: column;
}
.bc-modal { max-width: 600px; }
.bc-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  border-bottom: 1px solid var(--op-border);
}
.bc-modal-head h2 { margin: 0; font-size: 15.5px; font-weight: 700; }
.bc-modal-body { padding: 18px; display: flex; flex-direction: column; gap: 12px; }
.bc-modal-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 18px;
  border-top: 1px solid var(--op-border);
  background: var(--op-bg-subtle);
}

/* Context Popover Menu */
.bc-menu-wrap { position: relative; }
.bc-menu-pop {
  display: none;
  position: absolute;
  right: 0;
  top: calc(100% + 4px);
  z-index: 40;
  min-width: 176px;
  background: var(--op-bg-surface);
  border: 1px solid var(--op-border-strong);
  border-radius: var(--op-radius);
  box-shadow: var(--op-shadow-md);
  padding: 4px;
}
.bc-menu-pop.open { display: flex; flex-direction: column; gap: 2px; }
.bc-menu-item {
  width: 100%;
  text-align: left;
  background: transparent;
  border: 0;
  padding: 7px 10px;
  font: 500 12.5px/1.2 var(--op-font-sans);
  color: var(--op-fg);
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
}
.bc-menu-item svg { width: 14px; height: 14px; color: var(--op-fg-muted); }
.bc-menu-item:hover:not(:disabled) { background: var(--op-bg-hover); }
.bc-menu-item:disabled { opacity: 0.35; cursor: not-allowed; }
.bc-menu-item-danger { color: var(--op-danger); }
.bc-menu-item-danger svg { color: var(--op-danger); }

.bc-accordion {
  border: 1px solid var(--op-border);
  border-radius: var(--op-radius);
  background: var(--op-bg-subtle);
}
.bc-accordion > summary {
  padding: 10px 13px;
  font-weight: 600;
  font-size: 13px;
  cursor: pointer;
  list-style: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.bc-accordion > summary::-webkit-details-marker { display: none; }
.bc-accordion-body {
  padding: 12px 13px;
  display: flex;
  flex-direction: column;
  gap: 11px;
  border-top: 1px solid var(--op-border);
  background: var(--op-bg-surface);
  border-radius: 0 0 var(--op-radius) var(--op-radius);
}

.bc-row-actions { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.bc-form-actions { display: flex; align-items: center; gap: 10px; margin-top: 4px; }
.bc-status-msg { font-size: 12.5px; color: var(--op-brand); font-weight: 500; }
.bc-link { color: var(--op-brand); text-decoration: none; font-weight: 500; }
.bc-link:hover { text-decoration: underline; }

/* Sign-In Vault Screen */
.bc-owner-login-body {
  margin: 0;
  min-height: 100dvh;
  padding: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(circle at 50% 0%, var(--op-brand-soft), transparent 52%), var(--op-bg-app);
  font-family: var(--op-font-sans);
  color: var(--op-fg);
}
.bc-login-card {
  width: 100%;
  max-width: 390px;
  background: var(--op-bg-surface);
  border: 1px solid var(--op-border);
  border-radius: var(--op-radius-xl);
  padding: 28px 26px;
  box-shadow: var(--op-shadow-lg);
}
.op-login-mark {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--op-accent);
  color: var(--op-accent-fg);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 16px;
  margin-bottom: 14px;
  box-shadow: var(--op-shadow-sm);
  overflow: hidden;
}
.op-login-mark img { width: 100%; height: 100%; object-fit: cover; }
.bc-login-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--op-brand);
  margin-bottom: 4px;
}
.bc-login-card h1 {
  margin: 0 0 6px;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.02em;
  font-family: var(--op-font-sans);
}
.bc-alert-error {
  background: var(--op-danger-soft);
  color: var(--op-danger);
  border: 1px solid color-mix(in srgb, var(--op-danger) 28%, transparent);
  border-radius: var(--op-radius-sm);
  padding: 9px 12px;
  font-size: 12.5px;
  font-weight: 500;
  margin: 10px 0;
}
.bc-login-footer { margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--op-border); text-align: center; font-size: 12.5px; }

/* Minimal pill scrollbars */
* {
  scrollbar-width: thin;
  scrollbar-color: rgba(128, 128, 128, 0.45) transparent;
}
*::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
*::-webkit-scrollbar-track,
*::-webkit-scrollbar-track-piece,
*::-webkit-scrollbar-corner {
  background: transparent;
}
*::-webkit-scrollbar-thumb {
  background: rgba(128, 128, 128, 0.45);
  border-radius: 999px;
  border: 0;
}
*::-webkit-scrollbar-thumb:hover {
  background: rgba(128, 128, 128, 0.65);
}
*::-webkit-scrollbar-button,
*::-webkit-scrollbar-button:single-button,
*::-webkit-scrollbar-button:vertical:decrement,
*::-webkit-scrollbar-button:vertical:increment,
*::-webkit-scrollbar-button:horizontal:decrement,
*::-webkit-scrollbar-button:horizontal:increment {
  display: none;
  width: 0;
  height: 0;
  background: transparent;
}
`;
}

function buildOwnerJs() {
  return `// Shared Owner Portal Application Runtime & UI Primitive Kit
${buildScaledPreviewClientJs()}

(function() {
  const ICONS = {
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
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
    crop: '<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    chevronLeft: '<path d="m15 18-6-6 6-6"/>',
    arrowUp: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
    arrowDown: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
    apps: '<rect width="7" height="7" x="3" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="14" rx="1.5"/><rect width="7" height="7" x="3" y="14" rx="1.5"/>',
    sidebar: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
    eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
    inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>'
  };

  window.bcIcon = function(name, className) {
    const paths = ICONS[name] || ICONS.page;
    return '<svg class="' + (className || 'bc-icon') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>';
  };

  window.bcEscapeHtml = function(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function(c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  window.bcOwnerFetch = async function(url, method = 'POST', body = null) {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: body ? JSON.stringify(body) : undefined
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  };

  window.bcSitePrefix = (function() {
    const idx = window.location.pathname.indexOf('/manage');
    return idx > 0 ? window.location.pathname.slice(0, idx) : '';
  })();

  window.bcAssetUrl = function(url) {
    if (!url) return url;
    if (/^(https?:|data:|blob:)/i.test(url)) return url;
    const value = url.charAt(0) === '/' ? url : '/' + url;
    const prefix = window.bcSitePrefix || '';
    if (prefix && value.indexOf(prefix + '/') !== 0) return prefix + value;
    return value;
  };

  // --- Portal Light / Dark Theme Controller (independent from public site theme) ---
  function applyPortalTheme(pref) {
    const root = document.documentElement;
    let isDark = false;
    if (pref === 'dark') isDark = true;
    else if (pref === 'light') isDark = false;
    else isDark = root.dataset.studioMode === 'dark';
    root.classList.toggle('op-dark', isDark);
    root.classList.toggle('dark', isDark);
    root.setAttribute('data-op-theme', isDark ? 'dark' : 'light');
    document.querySelectorAll('[data-op-theme-toggle]').forEach(function(btn) {
      btn.innerHTML = window.bcIcon(isDark ? 'sun' : 'moon') + '<span class="op-foot-label">' + (isDark ? 'Light UI' : 'Dark UI') + '</span>';
      btn.setAttribute('title', isDark ? 'Switch portal to light mode' : 'Switch portal to dark mode');
    });
  }
  window.bcTogglePortalTheme = function() {
    const cur = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    const next = cur === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('bc-op-theme', next); } catch (_) {}
    applyPortalTheme(next);
  };
  try {
    applyPortalTheme(localStorage.getItem('bc-op-theme') || 'auto');
  } catch (_) {
    applyPortalTheme('auto');
  }

  // --- Toast Notification Stack ---
  window.bcToast = function(message, type) {
    if (!message) return;
    let stack = document.getElementById('op-toast-stack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'op-toast-stack';
      stack.className = 'op-toast-stack';
      document.body.appendChild(stack);
    }
    const el = document.createElement('div');
    el.className = 'op-toast' + (type === 'error' ? ' op-toast-error' : '');
    el.innerHTML = window.bcIcon(type === 'error' ? 'x' : 'check') + '<span>' + window.bcEscapeHtml(message) + '</span>';
    stack.appendChild(el);
    setTimeout(function() {
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      el.style.transition = 'opacity 160ms ease, transform 160ms ease';
      setTimeout(function() { if (el.parentNode) el.parentNode.removeChild(el); }, 180);
    }, 2600);
  };
  window.bcToast.success = function(msg) { window.bcToast(msg, 'success'); };
  window.bcToast.error = function(msg) { window.bcToast(msg, 'error'); };

  // --- Promise-based Native Confirmation Dialog ---
  window.bcConfirm = function(opts) {
    if (typeof opts === 'string') opts = { title: 'Confirm Action', message: opts };
    opts = opts || {};
    return new Promise(function(resolve) {
      const wrap = document.createElement('div');
      wrap.className = 'op-confirm-backdrop open';
      wrap.innerHTML =
        '<div class="op-confirm-box" role="alertdialog" aria-modal="true">' +
          '<div class="bc-modal-head"><h2>' + window.bcEscapeHtml(opts.title || 'Are you sure?') + '</h2></div>' +
          '<div class="bc-modal-body"><p style="margin:0; font-size:13.5px; color:var(--op-fg-secondary);">' + window.bcEscapeHtml(opts.message || '') + '</p></div>' +
          '<div class="bc-modal-foot">' +
            '<button type="button" class="bc-btn bc-btn-outline" data-cancel>' + window.bcEscapeHtml(opts.cancelText || 'Cancel') + '</button>' +
            '<button type="button" class="bc-btn ' + (opts.danger !== false ? 'bc-btn-danger' : 'bc-btn-primary') + '" data-ok>' + window.bcEscapeHtml(opts.confirmText || 'Confirm') + '</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(wrap);
      function done(result) {
        document.removeEventListener('keydown', onKey);
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
        resolve(result);
      }
      function onKey(e) { if (e.key === 'Escape') done(false); }
      document.addEventListener('keydown', onKey);
      wrap.addEventListener('click', function(e) { if (e.target === wrap) done(false); });
      wrap.querySelector('[data-cancel]').addEventListener('click', function() { done(false); });
      const okBtn = wrap.querySelector('[data-ok]');
      okBtn.addEventListener('click', function() { done(true); });
      okBtn.focus();
    });
  };

  // --- Adaptive Slide-Over Drawer (Desktop/Tablet) & Swipeable Bottom Sheet (Phone) ---
  let activeDrawerCloseCb = null;
  function ensureDrawerDom() {
    let backdrop = document.getElementById('op-global-drawer-backdrop');
    let drawer = document.getElementById('op-global-drawer');
    if (!drawer) {
      backdrop = document.createElement('div');
      backdrop.id = 'op-global-drawer-backdrop';
      backdrop.className = 'op-drawer-backdrop';
      drawer = document.createElement('aside');
      drawer.id = 'op-global-drawer';
      drawer.className = 'op-drawer';
      drawer.setAttribute('role', 'dialog');
      drawer.setAttribute('aria-modal', 'true');
      drawer.innerHTML =
        '<div class="op-drawer-handle" data-drawer-handle></div>' +
        '<div class="op-drawer-head">' +
          '<div style="min-width:0;"><h2 class="op-drawer-title" id="op-drawer-title"></h2><p class="op-drawer-sub" id="op-drawer-sub"></p></div>' +
          '<button type="button" class="op-icon-btn" data-drawer-close aria-label="Close">' + window.bcIcon('x') + '</button>' +
        '</div>' +
        '<div class="op-drawer-body" id="op-drawer-body"></div>' +
        '<div class="op-drawer-foot" id="op-drawer-foot"></div>';
      document.body.appendChild(backdrop);
      document.body.appendChild(drawer);
      backdrop.addEventListener('click', function() { window.bcDrawer.close(); });
      drawer.querySelector('[data-drawer-close]').addEventListener('click', function() { window.bcDrawer.close(); });

      // Touch drag-down to dismiss on phone handle
      const handle = drawer.querySelector('[data-drawer-handle]');
      let startY = null;
      handle.addEventListener('pointerdown', function(e) {
        startY = e.clientY;
        handle.setPointerCapture(e.pointerId);
      });
      handle.addEventListener('pointermove', function(e) {
        if (startY === null) return;
        const dy = Math.max(0, e.clientY - startY);
        drawer.style.transform = 'translateY(' + dy + 'px)';
      });
      handle.addEventListener('pointerup', function(e) {
        if (startY === null) return;
        const dy = e.clientY - startY;
        startY = null;
        drawer.style.transform = '';
        if (dy > 72) window.bcDrawer.close();
      });
    }
    return { backdrop, drawer };
  }

  window.bcDrawer = {
    open: function(opts) {
      opts = opts || {};
      const dom = ensureDrawerDom();
      activeDrawerCloseCb = typeof opts.onClose === 'function' ? opts.onClose : null;
      dom.drawer.classList.toggle('op-drawer-lg', opts.size === 'lg');
      document.getElementById('op-drawer-title').textContent = opts.title || '';
      const subEl = document.getElementById('op-drawer-sub');
      subEl.textContent = opts.subtitle || '';
      subEl.style.display = opts.subtitle ? '' : 'none';
      const bodyEl = document.getElementById('op-drawer-body');
      const footEl = document.getElementById('op-drawer-foot');
      bodyEl.innerHTML = opts.html || '';
      footEl.innerHTML = opts.footerHtml || '';
      requestAnimationFrame(function() {
        dom.backdrop.classList.add('open');
        dom.drawer.classList.add('open');
      });
      window.bcWireImageSlots(bodyEl);
      if (typeof opts.onMount === 'function') opts.onMount(bodyEl, footEl, dom.drawer);
      return dom.drawer;
    },
    close: function() {
      const backdrop = document.getElementById('op-global-drawer-backdrop');
      const drawer = document.getElementById('op-global-drawer');
      if (backdrop) backdrop.classList.remove('open');
      if (drawer) drawer.classList.remove('open');
      if (activeDrawerCloseCb) {
        const cb = activeDrawerCloseCb;
        activeDrawerCloseCb = null;
        cb();
      }
    }
  };

  // --- Contextual Topbar & Mobile Segmented Tabs Mounter ---
  window.bcMountTopbar = function(cfg) {
    cfg = cfg || {};
    const desktopTabs = document.getElementById('op-topbar-tabs');
    const desktopSep = document.getElementById('op-topbar-sep');
    const mobileTabs = document.getElementById('op-mobile-tabs');
    const desktopActions = document.getElementById('op-topbar-actions');
    const mobileActions = document.getElementById('op-mobile-actions');

    const tabs = Array.isArray(cfg.tabs) ? cfg.tabs : [];
    const params = new URLSearchParams(window.location.search);
    let currentTab = cfg.activeTab || params.get('tab') || (tabs[0] && tabs[0].id) || '';
    if (tabs.length && !tabs.some(function(t) { return t.id === currentTab; })) {
      currentTab = tabs[0].id;
    }

    function renderTabs() {
      const html = tabs.map(function(t) {
        const active = t.id === currentTab ? ' active' : '';
        const countHtml = t.count !== undefined && t.count !== null && t.count !== ''
          ? '<span class="op-seg-count">' + window.bcEscapeHtml(t.count) + '</span>'
          : '';
        return '<button type="button" class="op-seg-tab' + active + '" data-op-tab="' + window.bcEscapeHtml(t.id) + '">' +
          (t.icon ? window.bcIcon(t.icon) : '') +
          '<span>' + window.bcEscapeHtml(t.label) + '</span>' +
          countHtml +
        '</button>';
      }).join('');
      if (desktopTabs) desktopTabs.innerHTML = html;
      if (desktopSep) desktopSep.style.display = tabs.length ? '' : 'none';
      if (mobileTabs) mobileTabs.innerHTML = html;
      document.querySelectorAll('[data-op-tab-panel]').forEach(function(panel) {
        panel.style.display = panel.getAttribute('data-op-tab-panel') === currentTab ? '' : 'none';
      });
    }

    function setTab(nextId, pushUrl) {
      currentTab = nextId;
      if (pushUrl !== false) {
        try {
          const u = new URL(window.location.href);
          u.searchParams.set('tab', nextId);
          window.history.replaceState({}, '', u.toString());
        } catch (_) {}
      }
      renderTabs();
      if (typeof cfg.onTabChange === 'function') cfg.onTabChange(nextId);
    }

    function onTabClick(e) {
      const btn = e.target.closest('[data-op-tab]');
      if (!btn) return;
      setTab(btn.getAttribute('data-op-tab'), true);
    }
    if (desktopTabs) desktopTabs.onclick = onTabClick;
    if (mobileTabs) mobileTabs.onclick = onTabClick;

    if (desktopActions && cfg.actionsHtml !== undefined) desktopActions.innerHTML = cfg.actionsHtml;
    if (mobileActions && (cfg.mobileActionsHtml !== undefined || cfg.actionsHtml !== undefined)) {
      mobileActions.innerHTML = cfg.mobileActionsHtml !== undefined ? cfg.mobileActionsHtml : cfg.actionsHtml;
    }

    if (tabs.length) setTab(currentTab, false);
    return {
      getTab: function() { return currentTab; },
      setTab: setTab,
      updateCount: function(tabId, count) {
        const found = tabs.find(function(t) { return t.id === tabId; });
        if (found) { found.count = count; renderTabs(); }
      }
    };
  };

  // --- Image Compression & Upload ---
  window.bcCompressImage = function(file, maxDim = 1800, quality = 0.85) {
    return new Promise(function(resolve, reject) {
      if (!file || !file.type || file.type.indexOf('image/') !== 0) {
        reject(new Error('Please choose an image file'));
        return;
      }
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      img.onload = function() {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(objectUrl);
        const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        resolve({ dataUrl: canvas.toDataURL(type, quality), name: file.name });
      };
      img.onerror = function() {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Could not read image'));
      };
      img.src = objectUrl;
    });
  };

  window.bcMediaSaveDataUrl = async function(dataUrl, name) {
    const res = await window.bcOwnerFetch('/api/owner/media', 'POST', {
      dataUrl,
      name: name || 'image'
    });
    return res.item;
  };

  window.bcMediaUpload = async function(file, customName) {
    const compressed = await window.bcCompressImage(file);
    return window.bcMediaSaveDataUrl(compressed.dataUrl, customName || compressed.name);
  };

  // --- Touch-Friendly Image Cropper ---
  window.bcOpenImageEditor = function(options) {
    options = options || {};
    const srcUrl = options.url || '';
    const baseName = options.name || 'image';
    if (!srcUrl) return;

    let rotation = 0;
    let flipX = false;
    let flipY = false;
    let crop = { x: 0, y: 0, w: 1, h: 1 };
    let dragStart = null;
    let loaded = false;
    const img = new Image();

    const root = document.createElement('div');
    root.className = 'bc-image-editor';
    root.innerHTML =
      '<div class="bc-image-editor-dialog" role="dialog" aria-modal="true">' +
        '<div class="bc-media-dialog-head"><h3>Crop &amp; Adjust Image</h3><button type="button" class="op-icon-btn" data-close aria-label="Close">' + window.bcIcon('x') + '</button></div>' +
        '<div class="bc-image-editor-body">' +
          '<div class="bc-image-editor-toolbar">' +
            '<button type="button" class="bc-btn bc-btn-outline bc-btn-sm" data-rotate="-90">↺ Rotate Left</button>' +
            '<button type="button" class="bc-btn bc-btn-outline bc-btn-sm" data-rotate="90">↻ Rotate Right</button>' +
            '<button type="button" class="bc-btn bc-btn-outline bc-btn-sm" data-flip="x">⇆ Flip H</button>' +
            '<button type="button" class="bc-btn bc-btn-outline bc-btn-sm" data-flip="y">⇅ Flip V</button>' +
            '<button type="button" class="bc-btn bc-btn-ghost bc-btn-sm" data-reset>Reset Crop</button>' +
            '<span class="bc-muted" style="font-size:12px; margin-left:auto;">Drag across image to crop</span>' +
          '</div>' +
          '<div class="bc-image-editor-stage" data-stage>' +
            '<canvas data-canvas></canvas>' +
            '<div class="bc-image-editor-crop" data-crop></div>' +
          '</div>' +
          '<div class="bc-image-editor-status" data-status></div>' +
        '</div>' +
        '<div class="bc-media-dialog-actions">' +
          '<button type="button" class="bc-btn bc-btn-outline" data-cancel>Cancel</button>' +
          '<button type="button" class="bc-btn bc-btn-primary" data-save>Save Edited Copy</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(root);

    const canvas = root.querySelector('[data-canvas]');
    const cropEl = root.querySelector('[data-crop]');
    const stage = root.querySelector('[data-stage]');
    const statusEl = root.querySelector('[data-status]');
    const saveBtn = root.querySelector('[data-save]');

    function setStatus(text) { statusEl.textContent = text || ''; }
    function close() { if (root.parentNode) root.parentNode.removeChild(root); }
    function orientedSize() {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      return (rotation % 180 === 0) ? { w, h } : { w: h, h: w };
    }
    function positionCrop() {
      cropEl.style.left = (crop.x * canvas.width) + 'px';
      cropEl.style.top = (crop.y * canvas.height) + 'px';
      cropEl.style.width = (crop.w * canvas.width) + 'px';
      cropEl.style.height = (crop.h * canvas.height) + 'px';
    }
    function draw() {
      if (!loaded) return;
      const os = orientedSize();
      const maxW = Math.min(860, Math.max(280, root.clientWidth - 64));
      const maxH = Math.min(500, Math.max(240, window.innerHeight - 250));
      const scale = Math.min(maxW / os.w, maxH / os.h, 1);
      const cw = Math.max(1, Math.round(os.w * scale));
      const ch = Math.max(1, Math.round(os.h * scale));
      canvas.width = cw;
      canvas.height = ch;
      canvas.style.width = cw + 'px';
      canvas.style.height = ch + 'px';
      const ctx = canvas.getContext('2d');
      ctx.save();
      ctx.clearRect(0, 0, cw, ch);
      ctx.translate(cw / 2, ch / 2);
      ctx.rotate(rotation * Math.PI / 180);
      ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
      const dw = (rotation % 180 === 0) ? cw : ch;
      const dh = (rotation % 180 === 0) ? ch : cw;
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
      positionCrop();
    }
    function resetCrop() { crop = { x: 0, y: 0, w: 1, h: 1 }; positionCrop(); }
    function rotate(delta) { rotation = (rotation + delta + 360) % 360; resetCrop(); draw(); }
    function flip(axis) { if (axis === 'x') flipX = !flipX; else flipY = !flipY; draw(); }
    function pointFromEvent(e) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
        y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
      };
    }
    function renderOutput() {
      const os = orientedSize();
      const full = document.createElement('canvas');
      full.width = os.w;
      full.height = os.h;
      const ctx = full.getContext('2d');
      ctx.translate(os.w / 2, os.h / 2);
      ctx.rotate(rotation * Math.PI / 180);
      ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
      const dw = (rotation % 180 === 0) ? os.w : os.h;
      const dh = (rotation % 180 === 0) ? os.h : os.w;
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
      const sx = Math.round(crop.x * os.w);
      const sy = Math.round(crop.y * os.h);
      const sw = Math.max(1, Math.round(crop.w * os.w));
      const sh = Math.max(1, Math.round(crop.h * os.h));
      const out = document.createElement('canvas');
      out.width = sw;
      out.height = sh;
      out.getContext('2d').drawImage(full, sx, sy, sw, sh, 0, 0, sw, sh);
      return out.toDataURL('image/jpeg', 0.9);
    }

    root.querySelector('[data-close]').addEventListener('click', close);
    root.querySelector('[data-cancel]').addEventListener('click', close);
    root.addEventListener('click', function(e) { if (e.target === root) close(); });
    root.querySelectorAll('[data-rotate]').forEach(function(btn) {
      btn.addEventListener('click', function() { rotate(Number(btn.getAttribute('data-rotate'))); });
    });
    root.querySelectorAll('[data-flip]').forEach(function(btn) {
      btn.addEventListener('click', function() { flip(btn.getAttribute('data-flip')); });
    });
    root.querySelector('[data-reset]').addEventListener('click', resetCrop);

    stage.addEventListener('pointerdown', function(e) {
      if (e.target.closest('button, input')) return;
      e.preventDefault();
      dragStart = pointFromEvent(e);
      crop = { x: dragStart.x, y: dragStart.y, w: 0, h: 0 };
      positionCrop();
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', function(e) {
      if (!dragStart) return;
      const p = pointFromEvent(e);
      const x = Math.min(dragStart.x, p.x);
      const y = Math.min(dragStart.y, p.y);
      crop = { x, y, w: Math.abs(p.x - dragStart.x), h: Math.abs(p.y - dragStart.y) };
      positionCrop();
    });
    stage.addEventListener('pointerup', function() {
      if (!dragStart) return;
      dragStart = null;
      if (crop.w < 0.02 || crop.h < 0.02) resetCrop();
    });

    saveBtn.addEventListener('click', async function() {
      if (!loaded) return;
      saveBtn.disabled = true;
      setStatus('Saving...');
      try {
        const dataUrl = renderOutput();
        const name = String(baseName).replace(/\\.[^.]+$/, '') + '-edited.jpg';
        const item = await window.bcMediaSaveDataUrl(dataUrl, name);
        window.bcToast('Edited image saved to Media');
        if (typeof options.onSaved === 'function') options.onSaved(item);
        close();
      } catch (err) {
        setStatus(err.message || 'Could not save image');
        saveBtn.disabled = false;
      }
    });

    img.onload = function() { loaded = true; resetCrop(); draw(); };
    img.onerror = function() { setStatus('Could not load image'); };
    img.src = srcUrl;
  };

  // --- Global Media Picker Modal / Sheet (My Media + Upload + Free Stock Photos + Cropper) ---
  window.bcOpenMediaPicker = function(opts) {
    opts = opts || {};
    let selectedUrl = opts.currentUrl || '';
    let selectedName = '';
    let mediaItems = [];
    let stockResults = [];
    let selectedStockIdx = -1;
    let stockImporting = false;
    const esc = window.bcEscapeHtml;

    const modal = document.createElement('div');
    modal.className = 'bc-media-modal';
    modal.innerHTML =
      '<div class="bc-media-dialog" role="dialog" aria-modal="true">' +
        '<div class="bc-media-dialog-head">' +
          '<h3>' + esc(opts.title || 'Choose Image') + '</h3>' +
          '<button type="button" class="op-icon-btn" data-mp-close aria-label="Close">' + window.bcIcon('x') + '</button>' +
        '</div>' +
        '<div class="bc-media-dialog-body">' +
          '<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">' +
            '<div class="bc-media-tabs" role="tablist">' +
              '<button type="button" class="bc-media-tab active" data-mp-tab="library">Media Library</button>' +
              '<button type="button" class="bc-media-tab" data-mp-tab="stock">Free Stock Photos</button>' +
            '</div>' +
            '<label class="bc-btn bc-btn-primary bc-btn-sm" style="cursor:pointer;">' + window.bcIcon('upload') + '<span>Upload Image</span><input type="file" accept="image/*" data-mp-upload style="display:none;" /></label>' +
          '</div>' +
          '<div data-mp-panel="library" style="display:flex; flex-direction:column; gap:10px;">' +
            '<div class="bc-media-toolbar">' +
              '<input class="bc-input" data-mp-search placeholder="Search your media..." />' +
              '<input class="bc-input" data-mp-url placeholder="Or paste external image URL..." value="' + esc(selectedUrl) + '" />' +
            '</div>' +
            '<div class="bc-media-grid" data-mp-grid></div>' +
          '</div>' +
          '<div data-mp-panel="stock" style="display:none; flex-direction:column; gap:10px;">' +
            '<div class="bc-media-toolbar">' +
              '<input class="bc-input" data-mp-stock-q placeholder="Search commercial-ready stock photos (e.g. architecture, studio, cafe)..." />' +
              '<button type="button" class="bc-btn bc-btn-primary" data-mp-stock-go>Search</button>' +
            '</div>' +
            '<p class="bc-media-note">Powered by Openverse (commercial-use &amp; modifiable licences).</p>' +
            '<div class="bc-media-status" data-mp-stock-status></div>' +
            '<div class="bc-media-grid" data-mp-stock-grid></div>' +
          '</div>' +
        '</div>' +
        '<div class="bc-media-dialog-actions">' +
          '<button type="button" class="bc-btn bc-btn-outline" data-mp-crop style="margin-right:auto;" disabled>' + window.bcIcon('crop') + '<span>Crop</span></button>' +
          '<button type="button" class="bc-btn bc-btn-outline" data-mp-cancel>Cancel</button>' +
          '<button type="button" class="bc-btn bc-btn-primary" data-mp-apply disabled>Use Selected Image</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);

    const gridEl = modal.querySelector('[data-mp-grid]');
    const searchEl = modal.querySelector('[data-mp-search]');
    const urlEl = modal.querySelector('[data-mp-url]');
    const applyBtn = modal.querySelector('[data-mp-apply]');
    const cropBtn = modal.querySelector('[data-mp-crop]');
    const stockQ = modal.querySelector('[data-mp-stock-q]');
    const stockGo = modal.querySelector('[data-mp-stock-go]');
    const stockStatus = modal.querySelector('[data-mp-stock-status]');
    const stockGrid = modal.querySelector('[data-mp-stock-grid]');

    function close() { if (modal.parentNode) modal.parentNode.removeChild(modal); }
    function syncButtons() {
      applyBtn.disabled = !selectedUrl || stockImporting;
      cropBtn.disabled = !selectedUrl || /^https?:/i.test(selectedUrl);
    }
    function selectItem(url, name) {
      selectedUrl = String(url || '').trim();
      selectedName = name || selectedName || '';
      urlEl.value = selectedUrl;
      syncButtons();
    }
    function renderLibrary() {
      const q = String(searchEl.value || '').trim().toLowerCase();
      const filtered = mediaItems.filter(function(item) {
        if (!q) return true;
        return (item.name || '').toLowerCase().includes(q) || (item.alt || '').toLowerCase().includes(q);
      });
      if (!filtered.length) {
        gridEl.innerHTML = '<div class="op-empty" style="grid-column:1/-1; padding:24px;"><p>No images found. Upload an image or search Free Stock Photos.</p></div>';
        return;
      }
      gridEl.innerHTML = filtered.map(function(item) {
        const sel = item.url === selectedUrl ? ' selected' : '';
        const meta = item.source === 'placeholder' ? 'Built-in' : (item.source === 'site' ? 'Site asset' : (item.creator || 'Uploaded'));
        return '<button type="button" class="bc-media-pick' + sel + '" data-pick-url="' + esc(item.url) + '" data-pick-name="' + esc(item.name || '') + '">' +
          '<span class="bc-media-pick-thumb"><img src="' + esc(window.bcAssetUrl(item.url)) + '" alt="' + esc(item.alt || '') + '" loading="lazy" /></span>' +
          '<span class="bc-media-pick-name">' + esc(item.name || 'Image') + '</span>' +
          '<span class="bc-stock-meta">' + esc(meta) + '</span>' +
        '</button>';
      }).join('');
    }

    async function loadLibrary() {
      gridEl.innerHTML = '<p class="bc-muted" style="grid-column:1/-1;">Loading media...</p>';
      try {
        const res = await fetch('/api/owner/media');
        const data = await res.json();
        mediaItems = data.media || [];
        renderLibrary();
      } catch (_) {
        gridEl.innerHTML = '<p class="bc-muted" style="grid-column:1/-1;">Could not load media library.</p>';
      }
    }

    function renderStock() {
      stockGrid.innerHTML = stockResults.map(function(item, idx) {
        const thumb = item.thumbnail || item.url || '';
        const sel = idx === selectedStockIdx ? ' selected' : '';
        return '<button type="button" class="bc-media-pick' + sel + '" data-sidx="' + idx + '" ' + (stockImporting ? 'disabled' : '') + '>' +
          '<span class="bc-media-pick-thumb"><img src="' + esc(thumb) + '" alt="' + esc(item.title || '') + '" loading="lazy" /></span>' +
          '<span class="bc-media-pick-name">' + esc(item.title || 'Untitled') + '</span>' +
          '<span class="bc-stock-meta">' + esc(item.creator || 'Creator') + '</span>' +
        '</button>';
      }).join('');
    }

    async function searchStock() {
      const q = String(stockQ.value || '').trim();
      if (!q) { stockQ.focus(); return; }
      stockGo.disabled = true;
      stockStatus.textContent = 'Searching Openverse...';
      stockStatus.setAttribute('data-state', 'loading');
      try {
        const res = await fetch('https://api.openverse.org/v1/images/?q=' + encodeURIComponent(q) + '&page_size=12&license_type=commercial,modification&mature=false');
        const data = await res.json();
        stockResults = (data.results || []).filter(function(i) { return i && (i.thumbnail || i.url); });
        renderStock();
        stockStatus.textContent = stockResults.length ? 'Tap a photo to import it into your site media.' : 'No stock photos matched.';
        stockStatus.setAttribute('data-state', '');
      } catch (_) {
        stockStatus.textContent = 'Could not connect to Openverse.';
        stockStatus.setAttribute('data-state', 'error');
      } finally {
        stockGo.disabled = false;
      }
    }

    modal.querySelectorAll('[data-mp-tab]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        const tab = btn.getAttribute('data-mp-tab');
        modal.querySelectorAll('[data-mp-tab]').forEach(function(b) { b.classList.toggle('active', b === btn); });
        modal.querySelector('[data-mp-panel="library"]').style.display = tab === 'stock' ? 'none' : 'flex';
        modal.querySelector('[data-mp-panel="stock"]').style.display = tab === 'stock' ? 'flex' : 'none';
        if (tab === 'stock') stockQ.focus();
      });
    });

    modal.addEventListener('click', function(e) { if (e.target === modal) close(); });
    modal.querySelector('[data-mp-close]').addEventListener('click', close);
    modal.querySelector('[data-mp-cancel]').addEventListener('click', close);
    searchEl.addEventListener('input', renderLibrary);
    urlEl.addEventListener('input', function() { selectItem(urlEl.value, ''); renderLibrary(); });

    gridEl.addEventListener('click', function(e) {
      const card = e.target.closest('[data-pick-url]');
      if (!card) return;
      selectItem(card.getAttribute('data-pick-url'), card.getAttribute('data-pick-name'));
      renderLibrary();
    });

    modal.querySelector('[data-mp-upload]').addEventListener('change', async function(e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const item = await window.bcMediaUpload(file);
        mediaItems.unshift(item);
        selectItem(item.url, item.name);
        renderLibrary();
        window.bcToast('Image uploaded');
      } catch (err) {
        window.bcToast.error(err.message || 'Upload failed');
      }
      e.target.value = '';
    });

    stockGo.addEventListener('click', searchStock);
    stockQ.addEventListener('keydown', function(e) { if (e.key === 'Enter') { e.preventDefault(); searchStock(); } });
    stockGrid.addEventListener('click', async function(e) {
      const card = e.target.closest('[data-sidx]');
      if (!card || stockImporting) return;
      const idx = Number(card.getAttribute('data-sidx'));
      const item = stockResults[idx];
      if (!item) return;
      selectedStockIdx = idx;
      stockImporting = true;
      syncButtons();
      renderStock();
      stockStatus.textContent = 'Importing photo...';
      stockStatus.setAttribute('data-state', 'loading');
      try {
        const res = await window.bcOwnerFetch('/api/owner/media/import', 'POST', {
          url: item.url,
          name: item.title || 'Stock photo',
          creator: item.creator || '',
          attribution: item.attribution || '',
          sourceUrl: item.foreign_landing_url || '',
          license: [item.license, item.license_version].filter(Boolean).join(' ')
        });
        mediaItems.unshift(res.item);
        selectItem(res.item.url, res.item.name);
        renderLibrary();
        stockStatus.textContent = 'Imported! Click "Use Selected Image" below.';
        stockStatus.setAttribute('data-state', '');
      } catch (err) {
        stockStatus.textContent = err.message || 'Could not import photo.';
        stockStatus.setAttribute('data-state', 'error');
      } finally {
        stockImporting = false;
        syncButtons();
        renderStock();
      }
    });

    cropBtn.addEventListener('click', function() {
      if (!selectedUrl || /^https?:/i.test(selectedUrl)) return;
      window.bcOpenImageEditor({
        url: window.bcAssetUrl(selectedUrl),
        name: selectedName || 'image',
        onSaved: function(item) {
          mediaItems.unshift(item);
          selectItem(item.url, item.name);
          renderLibrary();
        }
      });
    });

    applyBtn.addEventListener('click', function() {
      if (!selectedUrl) return;
      if (typeof opts.onSelect === 'function') {
        opts.onSelect({ url: selectedUrl, name: selectedName || 'Image', alt: selectedName || 'Website image' });
      }
      close();
    });

    syncButtons();
    loadLibrary();
  };

  // --- Declarative Visual Image Slot Component Helper ---
  window.bcRenderImageSlot = function(opts) {
    opts = opts || {};
    const id = opts.id || ('slot-' + Math.random().toString(36).slice(2, 8));
    const url = opts.url || '';
    const label = opts.label || 'Image';
    const ratio = opts.ratio || '16 / 9';
    const inputName = opts.name || '';
    const esc = window.bcEscapeHtml;
    return (
      '<div class="op-img-slot" data-bc-img-slot="' + esc(id) + '">' +
        '<input type="hidden" data-slot-input ' + (inputName ? 'name="' + esc(inputName) + '"' : '') + ' id="' + esc(id) + '" value="' + esc(url) + '" />' +
        '<div class="op-img-slot-preview" data-slot-pick style="aspect-ratio:' + esc(ratio) + ';">' +
          (url
            ? '<img src="' + esc(window.bcAssetUrl(url)) + '" alt="' + esc(label) + '" />'
            : '<div class="op-img-slot-empty">' + window.bcIcon('media') + '<span>Choose or upload ' + esc(label.toLowerCase()) + '</span></div>') +
        '</div>' +
        '<div class="op-img-slot-bar">' +
          '<span class="op-img-slot-label">' + esc(label) + '</span>' +
          '<div class="op-img-slot-actions">' +
            '<button type="button" class="bc-btn bc-btn-outline bc-btn-sm" data-slot-pick>' + (url ? 'Replace' : 'Browse') + '</button>' +
            '<button type="button" class="bc-btn bc-btn-ghost bc-btn-sm" data-slot-crop style="' + (url && !/^https?:/i.test(url) ? '' : 'display:none;') + '">Crop</button>' +
            '<button type="button" class="bc-btn bc-btn-ghost bc-btn-sm" data-slot-clear style="' + (url ? '' : 'display:none;') + '">Remove</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  };

  window.bcWireImageSlots = function(root) {
    const scope = root || document;
    scope.querySelectorAll('[data-bc-img-slot]').forEach(function(slot) {
      if (slot.dataset.wired === '1') return;
      slot.dataset.wired = '1';
      const input = slot.querySelector('[data-slot-input]');
      const preview = slot.querySelector('.op-img-slot-preview');
      const label = (slot.querySelector('.op-img-slot-label') || {}).textContent || 'Image';
      const cropBtn = slot.querySelector('[data-slot-crop]');
      const clearBtn = slot.querySelector('[data-slot-clear]');
      const browseBtn = slot.querySelector('.op-img-slot-bar [data-slot-pick]');

      function setUrl(nextUrl) {
        const val = String(nextUrl || '').trim();
        input.value = val;
        if (val) {
          preview.innerHTML = '<img src="' + window.bcEscapeHtml(window.bcAssetUrl(val)) + '" alt="' + window.bcEscapeHtml(label) + '" />';
          if (browseBtn) browseBtn.textContent = 'Replace';
          if (clearBtn) clearBtn.style.display = '';
          if (cropBtn) cropBtn.style.display = /^https?:/i.test(val) ? 'none' : '';
        } else {
          preview.innerHTML = '<div class="op-img-slot-empty">' + window.bcIcon('media') + '<span>Choose or upload ' + window.bcEscapeHtml(label.toLowerCase()) + '</span></div>';
          if (browseBtn) browseBtn.textContent = 'Browse';
          if (clearBtn) clearBtn.style.display = 'none';
          if (cropBtn) cropBtn.style.display = 'none';
        }
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }

      slot.querySelectorAll('[data-slot-pick]').forEach(function(el) {
        el.addEventListener('click', function() {
          window.bcOpenMediaPicker({
            title: 'Select ' + label,
            currentUrl: input.value,
            onSelect: function(picked) { setUrl(picked.url); }
          });
        });
      });
      if (cropBtn) {
        cropBtn.addEventListener('click', function() {
          if (!input.value) return;
          window.bcOpenImageEditor({
            url: window.bcAssetUrl(input.value),
            name: label,
            onSaved: function(item) { setUrl(item.url); }
          });
        });
      }
      if (clearBtn) {
        clearBtn.addEventListener('click', function() { setUrl(''); });
      }
    });
  };

  // --- App Shell Interactions: Rail Collapse, Tablet Overlay, Launcher Sheet, Command Palette ---
  document.addEventListener('DOMContentLoaded', function() {
    window.bcWireImageSlots(document);

    const app = document.getElementById('op-app');
    if (app) {
      try {
        if (localStorage.getItem('bc-op-rail') === 'collapsed' && window.innerWidth >= 1120) {
          app.classList.add('op-rail-collapsed');
        }
      } catch (_) {}

      document.querySelectorAll('[data-op-rail-toggle]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          if (window.innerWidth >= 768 && window.innerWidth < 1120) {
            app.classList.toggle('op-tablet-drawer-open');
          } else {
            const collapsed = app.classList.toggle('op-rail-collapsed');
            try { localStorage.setItem('bc-op-rail', collapsed ? 'collapsed' : 'expanded'); } catch (_) {}
          }
        });
      });

      const railBackdrop = document.getElementById('op-rail-backdrop');
      if (railBackdrop) {
        railBackdrop.addEventListener('click', function() {
          app.classList.remove('op-tablet-drawer-open');
        });
      }
    }

    document.querySelectorAll('[data-op-theme-toggle]').forEach(function(btn) {
      btn.addEventListener('click', window.bcTogglePortalTheme);
    });

    // Phone "Modules" Squircle App Launcher Sheet
    document.querySelectorAll('[data-op-open-launcher]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        const tpl = document.getElementById('op-launcher-template');
        if (!tpl) return;
        window.bcDrawer.open({
          title: 'Workspace & Modules',
          subtitle: 'Jump to any tool or site module',
          html: tpl.innerHTML,
          onMount: function(body) {
            const themeBtn = body.querySelector('[data-op-launcher-theme]');
            if (themeBtn) themeBtn.addEventListener('click', window.bcTogglePortalTheme);
          }
        });
      });
    });

    // Command Palette (⌘K / Ctrl+K)
    const cmdBackdrop = document.getElementById('op-cmd-backdrop');
    const cmdInput = document.getElementById('op-cmd-input');
    const cmdList = document.getElementById('op-cmd-list');
    const cmdItems = Array.isArray(window.__OP_COMMANDS) ? window.__OP_COMMANDS : [];
    let cmdIdx = 0;

    function filteredCommands() {
      const q = String((cmdInput && cmdInput.value) || '').trim().toLowerCase();
      if (!q) return cmdItems;
      return cmdItems.filter(function(c) {
        return (c.label + ' ' + (c.group || '') + ' ' + (c.keywords || '')).toLowerCase().includes(q);
      });
    }

    function renderCommands() {
      if (!cmdList) return;
      const list = filteredCommands();
      if (cmdIdx >= list.length) cmdIdx = 0;
      if (!list.length) {
        cmdList.innerHTML = '<div class="op-empty" style="padding:20px;"><p>No matching commands</p></div>';
        return;
      }
      cmdList.innerHTML = list.map(function(c, i) {
        return '<button type="button" class="op-cmd-item' + (i === cmdIdx ? ' active' : '') + '" data-cidx="' + i + '">' +
          '<span class="op-cmd-item-left">' + window.bcIcon(c.icon || 'page') + '<span>' + window.bcEscapeHtml(c.label) + '</span></span>' +
          '<span class="op-cmd-item-group">' + window.bcEscapeHtml(c.group || '') + '</span>' +
        '</button>';
      }).join('');
    }

    function runCommand(cmd) {
      if (!cmd) return;
      closeCmd();
      if (cmd.action === 'theme') { window.bcTogglePortalTheme(); return; }
      if (cmd.href) {
        const prefix = window.bcSitePrefix || '';
        const target = cmd.href.startsWith('/') && prefix && !cmd.href.startsWith(prefix + '/') ? prefix + cmd.href : cmd.href;
        if (cmd.external) window.open(target, '_blank', 'noopener');
        else window.location.href = target;
      }
    }

    function openCmd() {
      if (!cmdBackdrop) return;
      cmdBackdrop.classList.add('open');
      cmdInput.value = '';
      cmdIdx = 0;
      renderCommands();
      setTimeout(function() { cmdInput.focus(); }, 20);
    }
    function closeCmd() {
      if (cmdBackdrop) cmdBackdrop.classList.remove('open');
    }

    document.querySelectorAll('[data-op-cmd-open]').forEach(function(btn) {
      btn.addEventListener('click', openCmd);
    });
    if (cmdBackdrop) {
      cmdBackdrop.addEventListener('click', function(e) { if (e.target === cmdBackdrop) closeCmd(); });
      cmdInput.addEventListener('input', function() { cmdIdx = 0; renderCommands(); });
      cmdInput.addEventListener('keydown', function(e) {
        const list = filteredCommands();
        if (e.key === 'ArrowDown') { e.preventDefault(); cmdIdx = (cmdIdx + 1) % Math.max(1, list.length); renderCommands(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); cmdIdx = (cmdIdx - 1 + Math.max(1, list.length)) % Math.max(1, list.length); renderCommands(); }
        else if (e.key === 'Enter') { e.preventDefault(); runCommand(list[cmdIdx]); }
        else if (e.key === 'Escape') { closeCmd(); }
      });
      cmdList.addEventListener('click', function(e) {
        const btn = e.target.closest('[data-cidx]');
        if (!btn) return;
        runCommand(filteredCommands()[Number(btn.getAttribute('data-cidx'))]);
      });
    }

    document.addEventListener('keydown', function(e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (cmdBackdrop && cmdBackdrop.classList.contains('open')) closeCmd();
        else openCmd();
      } else if (e.key === 'Escape') {
        document.querySelectorAll('.bc-menu-pop.open').forEach(function(m) { m.classList.remove('open'); });
        if (cmdBackdrop && cmdBackdrop.classList.contains('open')) closeCmd();
        else window.bcDrawer.close();
      }
    });

    // Global context menu closer
    document.addEventListener('click', function(e) {
      if (!e.target.closest('.bc-menu-wrap')) {
        document.querySelectorAll('.bc-menu-pop.open').forEach(function(m) { m.classList.remove('open'); });
      }
    });
  });
})();
`;
}

function installProjectPlaceholders(projectDir, project) {
  const destDir = path.join(projectDir, 'public', 'uploads', 'placeholders');
  const map = {};
  const labelPools = {};
  ensureDir(destDir);

  const moduleIds = new Set(Object.keys(project.modules || {}));
  for (const moduleId of moduleIds) {
    const candidates = [
      path.join(MODULE_LIBRARY_DIR, moduleId, 'manifest.json'),
      path.join(projectDir, 'modules', moduleId, 'manifest.json')
    ];
    let manifest = null;
    for (const candidate of candidates) {
      manifest = readJson(candidate, null);
      if (manifest?.imageSlots) break;
    }
    if (!manifest?.imageSlots) continue;

    for (const slot of Object.values(manifest.imageSlots)) {
      const label = slot?.label || slot?.slotName || '';
      const pool = Array.isArray(slot?.placeholderPool) ? slot.placeholderPool : [];
      for (const entry of pool) {
        if (!entry?.seed) continue;
        const item = getPlaceholderBySeed(entry.seed, entry.width, entry.height);
        if (!item) continue;
        const source = getPlaceholderFilePath(item.id);
        if (!source) continue;
        const destination = path.join(destDir, item.filename);
        if (!fs.existsSync(destination)) {
          fs.copyFileSync(source, destination);
        }
        const url = `/uploads/placeholders/${item.filename}`;
        map[entry.seed] = url;
        map[`${entry.seed}@${entry.width}x${entry.height}`] = url;
        if (label) {
          labelPools[label] = labelPools[label] || [];
          labelPools[label].push(url);
        }
      }
    }
  }

  map.__labelPools = labelPools;
  writeJson(path.join(projectDir, 'data', 'placeholders.json'), map);
  return map;
}

function copyOwnerPortalAssets(projectDir, studioManifest, report, force = false) {
  const sourceRoot = path.join(FRONTEND_DIR, 'dist-owner');
  if (!fs.existsSync(sourceRoot)) return;
  const walk = (dir, relBase = '') => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      const rel = path.join(relBase, entry.name);
      if (entry.isDirectory()) {
        walk(full, rel);
        continue;
      }
      const targetRel = rel === 'owner.html' ? 'index.html' : rel;
      const res = safeWriteProjectFile(
        projectDir,
        path.join('public', 'owner-app', targetRel),
        fs.readFileSync(full),
        studioManifest,
        force
      );
      report[res.status].push(res.path);
    }
  };
  walk(sourceRoot);
}

export function generateWebsite(slug, options = {}) {
  const { force = false, syncModules = false } = options;
  const projectDir = getProjectDir(slug);
  const projectFile = path.join(projectDir, 'project.json');
  const project = readJson(projectFile);
  if (!project) {
    throw new Error(`Project "${slug}" not found`);
  }

  ensureDir(path.join(projectDir, 'data'));
  ensureDir(path.join(projectDir, 'public'));

  installProjectPlaceholders(projectDir, project);

  const studioManifest = readStudioManifest(projectDir);
  const report = {
    slug,
    written: [],
    unchanged: [],
    preserved: []
  };

  // Optionally sync module files from library (still respects developer modifications unless force=true)
  if (syncModules) {
    for (const moduleId of Object.keys(project.modules || {})) {
      if (!getModuleById(moduleId)) continue;
      const modRes = copyModuleIntoProject(moduleId, projectDir, { force });
      report.written.push(...modRes.results.written);
      report.unchanged.push(...modRes.results.unchanged);
      report.preserved.push(...modRes.results.preserved);
    }
  }

  // Re-read manifest after module sync
  const latestManifest = readStudioManifest(projectDir);
  const { theme, foundationStyle, typeStyle, effectStyle, palette } = resolveProjectDesign(project);
  const themeCss = generateCssFromTheme(theme, palette);
  const designCss = generateDesignCss(foundationStyle, typeStyle);

  const generatedFiles = {
    'package.json': buildGeneratedPackageJson(project),
    'README.md': buildGeneratedReadme(project),
    '.env.example': buildGeneratedEnvExample(project),
    'server.js': buildGeneratedServerJs(),
    'public/theme.css': themeCss,
    'public/design.css': designCss,
    'public/site.css': buildSiteCss() + '\n' + buildEffectsCss(effectStyle),
    'public/site.js': buildSiteJs(),
    'public/inline-edit.js': buildInlineEditJs(),
    'public/owner.css': buildOwnerCss(),
    'public/owner.js': buildOwnerJs()
  };

  // Ship the precompiled HyperUI-derived utility layer when it has been built.
  if (fs.existsSync(BLOCKS_CSS_PATH)) {
    generatedFiles['public/blocks.css'] = fs.readFileSync(BLOCKS_CSS_PATH, 'utf-8');
  }

  for (const [relPath, content] of Object.entries(generatedFiles)) {
    const res = safeWriteProjectFile(projectDir, relPath, Buffer.from(content, 'utf-8'), latestManifest, force);
    report[res.status].push(res.path);
  }

  // Copy the shared Studio-UI owner portal bundle into the generated site
  copyOwnerPortalAssets(projectDir, latestManifest, report, force);

  writeJson(path.join(projectDir, 'data', 'design.json'), {
    themeId: theme?.id || project.themeId || null,
    paletteId: palette?.id || project.paletteId || null,
    theme,
    foundationStyle,
    typeStyle
  });

  latestManifest.generatedAt = new Date().toISOString();
  writeStudioManifest(projectDir, latestManifest);

  project.lastGeneratedAt = latestManifest.generatedAt;
  writeJson(projectFile, project);

  logInfo(`Generated website for "${slug}"`, {
    written: report.written.length,
    preserved: report.preserved.length
  });

  return report;
}

function escapeHtmlServer(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function placeholderPreviewUrl(slotDef, counters) {
  const pool = Array.isArray(slotDef?.placeholderPool) ? slotDef.placeholderPool : [];
  if (!pool.length) return '';
  const key = slotDef.moduleId
    ? `${slotDef.moduleId}:${slotDef.slotName || slotDef.label || 'slot'}`
    : slotDef.label || 'slot';
  const count = counters[key] || 0;
  counters[key] = count + 1;
  const entry = pool[count % pool.length];
  const item = getPlaceholderBySeed(entry.seed, entry.width, entry.height);
  return item ? `/api/placeholder-gallery/${encodeURIComponent(item.id)}/image` : '';
}

export async function renderModuleLayoutPreviewHtml({
  slug = null,
  moduleId,
  layoutId,
  layoutScope = null,
  themeId = null,
  themeMode = null,
  foundationStyleId = null,
  typeStyleId = null,
  focusSection = null
}) {
  const projectDir = slug ? getProjectDir(slug) : null;
  const project = projectDir ? readJson(path.join(projectDir, 'project.json'), null) : null;

  const resolveModDir = (id) =>
    projectDir && fs.existsSync(path.join(projectDir, 'modules', id, 'manifest.json'))
      ? path.join(projectDir, 'modules', id)
      : path.join(MODULE_LIBRARY_DIR, id);

  const modDir = resolveModDir(moduleId);
  const manifest = readJson(path.join(modDir, 'manifest.json'));
  if (!manifest) throw new Error(`Module "${moduleId}" not found`);

  const projectDesign = resolveProjectDesign(project);
  const effectiveThemeId = themeId || project?.themeId || 'bytecrushed-default';
  const themeBundle = themeId
    ? resolveThemeDesign(effectiveThemeId, { foundationStyleId, typeStyleId })
    : {
        ...projectDesign,
        foundationStyle: foundationStyleId
          ? getFoundationStyle(foundationStyleId)
          : projectDesign.foundationStyle,
        typeStyle: typeStyleId ? getTypeStyle(typeStyleId) : projectDesign.typeStyle
      };
  const effectiveThemeMode =
    themeMode === 'dark' || themeMode === 'light' || themeMode === 'auto'
      ? themeMode
      : project?.themeMode === 'dark' || project?.themeMode === 'light' || project?.themeMode === 'auto'
        ? project.themeMode
        : themeBundle.mode;

  const theme = themeBundle.theme;
  const themeCss = generateCssFromTheme(theme, themeBundle.palette);
  const foundationStyle = themeBundle.foundationStyle;
  const typeStyle = themeBundle.typeStyle;
  const designCss = generateDesignCss(foundationStyle, typeStyle);
  const designImports = (designCss.match(/@import[^\n]+\n?/g) || []).join('\n');
  const designRest = designCss.replace(/@import[^\n]+\n?/g, '');
  const siteCss = buildSiteCss() + '\n' + buildEffectsCss(projectDesign.effectStyle);
  const siteJs = buildSiteJs();
  const bodyClass = buildBodyClass(theme.tokens);

  const loadPreviewModule = async (id) => {
    const dir = resolveModDir(id);
    const man = readJson(path.join(dir, 'manifest.json'));
    if (!man) return null;
    const pub = man.entryPoints?.public
      ? await import(`${pathToFileURL(path.join(dir, man.entryPoints.public)).href}?t=${Date.now()}`)
      : null;
    const existingReg = project?.modules?.[id];
    let config = existingReg?.config ? structuredClone(existingReg.config) : {};
    if (id === moduleId && layoutId) {
      if (id === 'base' && layoutScope === 'header') {
        config.headerLayout = layoutId;
      } else if (id === 'base' && layoutScope === 'footer') {
        config.footerLayout = layoutId;
      } else if (id === 'base' && layoutScope === 'mobile') {
        config.mobileLayout = layoutId;
      } else {
        config.layout = layoutId;
      }
    }
    return {
      id,
      manifest: man,
      registration: existingReg ? { ...existingReg, config } : { id, config },
      public: pub
    };
  };

  const targetMod = await loadPreviewModule(moduleId);
  const baseMod = moduleId === 'base' ? targetMod : await loadPreviewModule('base');
  // Load any project modules that contribute global header actions/overlays (e.g. store, login)
  const previewModules = [];
  const seenIds = new Set();
  const pushMod = (m) => {
    if (m && !seenIds.has(m.id)) {
      seenIds.add(m.id);
      previewModules.push(m);
    }
  };
  pushMod(baseMod);
  pushMod(targetMod);
  for (const extraId of ['store', 'login']) {
    if (project?.modules?.[extraId] && !seenIds.has(extraId)) {
      pushMod(await loadPreviewModule(extraId));
    }
  }

  const effectiveHomepageConfig = normalizeHomepageConfig(project?.homepageConfig);
  const ROUTE_TO_MOD = Object.fromEntries(
    Object.entries(MODULE_ROUTE_BY_ID).map(([id, href]) => [href, id])
  );
  const installedSet = new Set(Object.keys(project?.modules || { base: true, [moduleId]: true }));

  const previewDb = new DatabaseSync(':memory:');
  try {
    const isModuleSeparatePage = (modId) => {
      if (!MODULE_ROUTE_BY_ID[modId]) return false;
      return effectiveHomepageConfig.separatePages.includes(modId);
    };
    const resolveModuleHref = (href) => {
      if (!href || typeof href !== 'string') return href;
      const ownerMod = ROUTE_TO_MOD[href];
      if (ownerMod && installedSet.has(ownerMod) && !isModuleSeparatePage(ownerMod)) {
        return `/#section-${ownerMod}`;
      }
      return href;
    };

    const previewPlaceholderCounters = {};
    const ctx = {
      project: project || {
        name: 'Preview Site',
        siteSettings: { siteTitle: 'Preview Site' },
        themeMode: 'light',
        homepageConfig: effectiveHomepageConfig
      },
      modules: previewModules,
      dataDir: projectDir ? path.join(projectDir, 'data') : '',
      db: previewDb,
      moduleRoutes: MODULE_ROUTE_BY_ID,
      isModuleSeparatePage,
      resolveModuleHref,
      readModuleData(id, fallback = {}) {
        if (projectDir) {
          const dataPath = path.join(projectDir, 'data', `${id}.json`);
          if (fs.existsSync(dataPath)) return readJson(dataPath, fallback);
        }
        const defPath = path.join(MODULE_LIBRARY_DIR, id, 'config', 'defaults.json');
        return readJson(defPath, fallback);
      },
      writeModuleData(_id, data) {
        return data;
      },
      getModule(id) {
        return previewModules.find((m) => m.id === id) || null;
      },
      getFoundationStyle() { return foundationStyle; },
      getTypeStyle() { return typeStyle; },
      getModuleLayout(id) {
        if (id === moduleId && layoutId) return layoutId;
        const found = previewModules.find((m) => m.id === id);
        const layouts = found?.manifest?.layouts || [];
        const configured = found?.registration?.config?.layout;
        if (configured && layouts.some((layout) => layout.id === configured)) return configured;
        const defaultLayout = layouts.find((layout) => layout.default);
        return defaultLayout?.id || layouts[0]?.id || 'default';
      },
      renderImageSlot(slotValue, slotDef = {}, className = '') {
        const ratio = slotDef.aspectRatio || '16 / 9';
        const fit = slotDef.objectFit || 'cover';
        const pos = slotDef.objectPosition || 'center';
        let url = slotValue?.url || '';
        let alt = slotValue?.alt || slotDef.label || '';
        if (!url) {
          const placeholderUrl = placeholderPreviewUrl(slotDef, previewPlaceholderCounters);
          if (placeholderUrl) {
            url = placeholderUrl;
            alt = alt || slotDef.placeholderPool?.[0]?.alt || '';
          }
        }
        if (url) {
          return `<div class="bc-image-slot ${escapeHtmlServer(className)}" style="aspect-ratio:${escapeHtmlServer(ratio)};">
          <img src="${escapeHtmlServer(url)}" alt="${escapeHtmlServer(alt)}" style="width:100%; height:100%; object-fit:${escapeHtmlServer(fit)}; object-position:${escapeHtmlServer(pos)}; display:block;" />
        </div>`;
        }
        return `<div class="bc-image-slot bc-image-slot-empty ${escapeHtmlServer(className)}" style="aspect-ratio:${escapeHtmlServer(ratio)};" aria-hidden="true">
        <div class="bc-image-slot-ornament"></div>
      </div>`;
      },
      escapeHtml: escapeHtmlServer
    };

    const samplePath =
      moduleId === 'base' ? '/' :
      moduleId === 'contact' ? '/contact' :
      moduleId === 'blog' ? '/blog' :
      moduleId === 'gallery' ? '/gallery' :
      moduleId === 'booking' ? '/book' :
      moduleId === 'store' ? '/shop' :
      moduleId === 'events' ? '/events' :
      moduleId === 'jobs' ? '/careers' :
      moduleId === 'login' ? '/login' :
      moduleId === 'about' ? '/about' :
      moduleId === 'faq' ? '/faq' :
      moduleId === 'team' ? '/team' :
      moduleId === 'pricing' ? '/pricing' : '/';

    const req = { headers: {} };
    const header = baseMod?.public?.renderHeader ? await baseMod.public.renderHeader({ req, pathname: samplePath, ctx }) : '';
    const footer = baseMod?.public?.renderFooter ? await baseMod.public.renderFooter({ req, pathname: samplePath, ctx }) : '';

    let mainInner = '';
    const pubMod = targetMod?.public;
    if (moduleId === 'base') {
      mainInner = `<section class="bc-section"><div class="bc-container"><span class="bc-eyebrow">Header &amp; Footer Layout</span><h1 class="bc-h1">${escapeHtmlServer(layoutId || 'default')} Layout</h1><p class="bc-lead">Previewing how the global navigation bar, spacing, and footer frame your website at full resolution.</p></div></section>`;
    } else if (pubMod?.render || pubMod?.renderSection) {
      if (pubMod.renderSection && !pubMod.render) {
        mainInner = await pubMod.renderSection({ req, pathname: samplePath, ctx });
      } else {
        const rendered = await pubMod.render({ req, pathname: samplePath, reqUrl: new URL(`http://localhost${samplePath}`), ctx });
        mainInner = typeof rendered === 'string' ? rendered : rendered.html;
      }
    }

    const overlayParts = [];
    for (const m of previewModules) {
      if (typeof m.public?.renderGlobalOverlay === 'function') {
        const part = await m.public.renderGlobalOverlay({ req, pathname: samplePath, ctx });
        if (part) overlayParts.push(part);
      }
    }

    const previewNavGuard = `document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href]');
  if (!link) return;
  const href = link.getAttribute('href') || '';
  if (!href.startsWith('#')) e.preventDefault();
});
(function() {
  function focusSection(id, instant) {
    if (!id) return;
    document.querySelectorAll('.bc-preview-focused').forEach((el) => el.classList.remove('bc-preview-focused'));
    const el = document.getElementById('section-' + id);
    if (!el) return;
    el.classList.add('bc-preview-focused');
    el.scrollIntoView({ behavior: instant ? 'auto' : 'smooth', block: 'center' });
  }
  const initialFocus = ${JSON.stringify(focusSection || '')};
  if (initialFocus) {
    window.addEventListener('load', () => focusSection(initialFocus, true));
    setTimeout(() => focusSection(initialFocus, true), 60);
  }
  window.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'bc-preview-focus') {
      focusSection(e.data.sectionId, false);
    }
  });
})();`;

    const focusCss = `.bc-preview-focused { outline: 3px solid hsl(var(--primary)); outline-offset: -3px; }`;
    const mobilePreviewScript =
      layoutScope === 'mobile'
        ? `<script>setTimeout(function(){var n=document.querySelector('[data-bc-mobile-nav]'); if(n) n.classList.add('open');},80);</script>`
        : '';

    return `<!DOCTYPE html>
<html lang="en" class="${effectiveThemeMode === 'dark' ? 'dark' : ''}" data-theme-mode="${effectiveThemeMode}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>${designImports}</style>
  <style>${themeCss}\n${siteCss}\n${designRest}\n${focusCss}</style>
</head>
<body class="${bodyClass}">${header}<main class="bc-main">${mainInner}</main>${footer}${overlayParts.join('')}<script>${siteJs}\n${previewNavGuard}</script>${mobilePreviewScript}</body>
</html>`;
  } finally {
    previewDb.close();
  }
}

export async function renderVirtualSitePreviewHtml({
  modulesList = null,
  moduleConfig = {},
  pathname = '/',
  themeId = 'bytecrushed-default',
  themeMode = 'light',
  foundationStyleId = null,
  typeStyleId = null,
  themeLight = null,
  themeDark = null,
  themeAccents = null,
  themeBackgrounds = null,
  themeTokens = null,
  separatePages = [],
  siteName = '',
  siteTagline = '',
  logoUrl = '',
  logoAlt = '',
  logoIncludesBrandName = false,
  focusSection = ''
} = {}) {
  const requestedModules =
    Array.isArray(modulesList) && modulesList.length > 0 ? modulesList : ['base'];

  const resolved = resolveModules(requestedModules, { moduleConfig });
  if (resolved.errors.length > 0) {
    throw new Error(`Module resolution failed: ${resolved.errors.join('; ')}`);
  }

  const normalizedPath = typeof pathname === 'string' && pathname.startsWith('/') ? pathname : '/';
  const effectiveThemeId = themeId || 'bytecrushed-default';
  const effectiveMode = themeMode === 'dark' || themeMode === 'auto' ? themeMode : 'light';
  const parsedSeparate = Array.isArray(separatePages)
    ? separatePages
    : typeof separatePages === 'string' && separatePages.trim()
      ? separatePages.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
  const effectiveHomepageConfig = normalizeHomepageConfig({ separatePages: parsedSeparate });

  const displayTitle = String(siteName || '').trim() || 'Your Business Name';
  const displayTagline = String(siteTagline || '').trim() || 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.';

  const virtualFoundationId = foundationStyleId || 'minimal';
  const generatedVirtualColors =
    themeAccents || themeBackgrounds
      ? generateThemeColors({
          accents: themeAccents || DEFAULT_THEME_SEEDS.accents,
          backgrounds: themeBackgrounds || DEFAULT_THEME_SEEDS.backgrounds,
          foundation: getFoundationStyle(virtualFoundationId)
        })
      : null;
  const themeBundle = resolveProjectDesign({
    themeId: effectiveThemeId,
    themeLight: generatedVirtualColors?.light || themeLight,
    themeDark: generatedVirtualColors?.dark || themeDark,
    foundationStyleId: virtualFoundationId,
    typeStyleId: typeStyleId || 'editorial-contrast',
    themeTokens: { ...(themeTokens || {}) },
    themeMode: effectiveMode
  });
  const theme = themeBundle.theme;
  const palette = themeBundle.palette;
  const themeCss = generateCssFromTheme(theme, palette);
  const designCss = generateDesignCss(themeBundle.foundationStyle, themeBundle.typeStyle);
  const designImports = (designCss.match(/@import[^\n]+\n?/g) || []).join('\n');
  const designRest = designCss.replace(/@import[^\n]+\n?/g, '');
  const siteCss = buildSiteCss() + '\n' + buildEffectsCss(themeBundle.effectStyle);
  const siteJs = buildSiteJs();
  const bodyClass = buildBodyClass(theme.tokens);

  const virtualProject = {
    id: 'wizard-preview',
    name: displayTitle,
    slug: 'wizard-preview',
    description: displayTagline,
    themeId: effectiveThemeId,
    themeMode: effectiveMode,
    themeLight: themeBundle.palette?.light || null,
    themeDark: themeBundle.palette?.dark || null,
    foundationStyleId: themeBundle.foundationStyle?.id || foundationStyleId || null,
    typeStyleId: themeBundle.typeStyle?.id || typeStyleId || null,
    themeTokens: { ...(themeBundle.theme?.tokens || {}), ...(themeTokens || {}) },
    homepageConfig: effectiveHomepageConfig,
    siteSettings: {
      siteTitle: displayTitle,
      tagline: displayTagline,
      language: 'en'
    },
    businessDetails: {
      businessName: displayTitle,
      tagline: displayTagline,
      brandLogo: {
        url: String(logoUrl || ''),
        alt: String(logoAlt || displayTitle),
        includesBrandName: Boolean(logoIncludesBrandName)
      }
    },
    modules: {}
  };

  const seededData = new Map();
  const loadedModules = [];

  for (const mod of resolved.modules) {
    const schemaDefaults = getSchemaDefaultsForModule(mod);
    const customCfg = moduleConfig?.[mod.id] ? structuredClone(moduleConfig[mod.id]) : {};
    const mergedConfig = {
      ...structuredClone(mod.defaultConfig || {}),
      ...schemaDefaults,
      ...customCfg
    };
    const registration = {
      id: mod.id,
      name: mod.name,
      version: mod.version,
      required: Boolean(mod.required),
      enabled: true,
      config: mergedConfig
    };
    virtualProject.modules[mod.id] = registration;

    const seed = buildModuleSeedData({
      mod,
      projectName: displayTitle,
      installedModuleIds: resolved.moduleIds,
      moduleConfig: mergedConfig
    });
    seededData.set(mod.id, seed);

    const modDir = path.join(MODULE_LIBRARY_DIR, mod.id);
    const sharedMod = mod.shared?.entryPoint
      ? await import(pathToFileURL(path.join(modDir, mod.shared.entryPoint)).href)
      : null;
    const publicMod = mod.entryPoints?.public
      ? await import(pathToFileURL(path.join(modDir, mod.entryPoints.public)).href)
      : null;

    loadedModules.push({
      id: mod.id,
      manifest: mod,
      registration,
      shared: sharedMod,
      public: publicMod
    });
  }

  const previewDb = new DatabaseSync(':memory:');
  try {
    const ROUTE_TO_MOD = Object.fromEntries(
      Object.entries(MODULE_ROUTE_BY_ID).map(([id, href]) => [href, id])
    );
    const installedSet = new Set(loadedModules.map((m) => m.id));
    const isModuleSeparatePage = (modId) => {
      if (!MODULE_ROUTE_BY_ID[modId]) return false;
      return effectiveHomepageConfig.separatePages.includes(modId);
    };
    const isHrefAvailable = (href) => {
      if (!href || typeof href !== 'string') return false;
      const trimmed = href.trim();
      if (!trimmed) return false;
      if (trimmed === '/' || /^https?:\/\//i.test(trimmed) || trimmed.startsWith('mailto:') || trimmed.startsWith('tel:')) {
        return true;
      }
      const cleanPath = trimmed.split('?')[0].split('#')[0];
      if (cleanPath === '/account' || cleanPath === '/verify-email') return installedSet.has('login');
      const ownerMod = ROUTE_TO_MOD[cleanPath];
      if (ownerMod) return installedSet.has(ownerMod);
      const secMatch = trimmed.match(/^\/?#section-([a-z0-9-]+)$/i);
      if (secMatch) {
        return installedIds.has(secMatch[1]);
      }
    return true;
    };
    const resolveModuleHref = (href) => {
      if (!href || typeof href !== 'string') return href;
      const ownerMod = ROUTE_TO_MOD[href];
      if (ownerMod && installedSet.has(ownerMod) && !isModuleSeparatePage(ownerMod)) {
        return `/#section-${ownerMod}`;
      }
      return href;
    };
    const getBusinessDetails = () => {
      const baseData = seededData.get('base') || {};
      const contactData = seededData.get('contact') || {};
      const baseHeader = baseData?.header || {};
      const baseFooter = baseData?.footer || {};
      const contactSettings = contactData?.settings || {};
      return {
        businessName: displayTitle,
        tagline: displayTagline,
        brandLogo:
          virtualProject.businessDetails?.brandLogo ||
          baseHeader.brandLogo ||
          { url: '', alt: '', includesBrandName: false },
        contactEmail: contactSettings.contactEmail || baseFooter.contactEmail || '',
        contactPhone: contactSettings.contactPhone || baseFooter.contactPhone || '',
        address: contactSettings.address || baseFooter.address || '',
        openingHours: contactSettings.openingHours || '',
        copyrightText: `© ${new Date().getFullYear()} ${displayTitle}. All rights reserved.`,
        showSocials: true,
        socialLinks: Array.isArray(baseFooter.socialLinks) ? baseFooter.socialLinks : []
      };
    };

    const previewPlaceholderCounters = {};
    const ctx = {
      project: virtualProject,
      modules: loadedModules,
      dataDir: '',
      db: previewDb,
      moduleRoutes: MODULE_ROUTE_BY_ID,
      isModuleSeparatePage,
      isHrefAvailable,
      resolveModuleHref,
      getBusinessDetails,
      readModuleData(id, fallback = {}) {
        return seededData.has(id) ? seededData.get(id) : fallback;
      },
      writeModuleData(id, data) {
        seededData.set(id, data);
        return data;
      },
      getModule(id) {
        return loadedModules.find((m) => m.id === id) || null;
      },
      getModuleLayout(id) {
        const mod = loadedModules.find((m) => m.id === id);
        const layouts = mod?.manifest?.layouts || [];
        const configured = mod?.registration?.config?.layout;
        if (configured && layouts.some((layout) => layout.id === configured)) return configured;
        const defaultLayout = layouts.find((layout) => layout.default);
        return defaultLayout?.id || layouts[0]?.id || 'default';
      },
      renderImageSlot(slotValue, slotDef = {}, className = '') {
        const ratio = slotDef.aspectRatio || '16 / 9';
        const fit = slotDef.objectFit || 'cover';
        const pos = slotDef.objectPosition || 'center';
        let url = slotValue?.url || '';
        let alt = slotValue?.alt || slotDef.label || '';
        if (!url) {
          const placeholderUrl = placeholderPreviewUrl(slotDef, previewPlaceholderCounters);
          if (placeholderUrl) {
            url = placeholderUrl;
            alt = alt || slotDef.placeholderPool?.[0]?.alt || '';
          }
        }
        if (url) {
          return `<div class="bc-image-slot ${escapeHtmlServer(className)}" style="aspect-ratio:${escapeHtmlServer(ratio)};">
            <img src="${escapeHtmlServer(url)}" alt="${escapeHtmlServer(alt)}" style="width:100%; height:100%; object-fit:${escapeHtmlServer(fit)}; object-position:${escapeHtmlServer(pos)}; display:block;" />
          </div>`;
        }
        return `<div class="bc-image-slot bc-image-slot-empty ${escapeHtmlServer(className)}" style="aspect-ratio:${escapeHtmlServer(ratio)};" aria-hidden="true">
          <div class="bc-image-slot-ornament"></div>
        </div>`;
      },
      escapeHtml: escapeHtmlServer
    };

    const baseMod = loadedModules.find((m) => m.id === 'base');
    const mockReq = { headers: {} };
    const headerHtml = baseMod?.public?.renderHeader
      ? await baseMod.public.renderHeader({ req: mockReq, pathname: normalizedPath, ctx })
      : '';
    const footerHtml = baseMod?.public?.renderFooter
      ? await baseMod.public.renderFooter({ ctx })
      : '';
    const overlayParts = [];
    for (const mod of loadedModules) {
      if (mod.id === 'base') continue;
      if (typeof mod.public?.renderGlobalOverlay === 'function') {
        const part = await mod.public.renderGlobalOverlay({ req: mockReq, pathname: normalizedPath, ctx });
        if (part) overlayParts.push(part);
      }
    }

    let bodyHtml = '';
    const reqUrl = new URL(`http://localhost${normalizedPath}`);

    if (normalizedPath === '/') {
      const homeParts = [];
      for (const mod of loadedModules) {
        if (mod.id === 'base' || mod.id === 'login') continue;
        if (isModuleSeparatePage(mod.id)) continue;
        if (!mod.public?.render && !mod.public?.renderSection) continue;

        let html = '';
        if (mod.public.renderSection) {
          html = await mod.public.renderSection({ pathname: '/', reqUrl, ctx });
        } else if (mod.public.render) {
          const modRoute = MODULE_ROUTE_BY_ID[mod.id] || '/';
          const rendered = await mod.public.render({
            req: mockReq,
            pathname: modRoute,
            reqUrl: new URL(`http://localhost${modRoute}`),
            ctx
          });
          html = typeof rendered === 'string' ? rendered : rendered.html;
        }
        if (html) {
          homeParts.push(`<div id="section-${escapeHtmlServer(mod.id)}" class="bc-home-section">${html}</div>`);
        }
      }

      if (homeParts.length > 0) {
        bodyHtml = homeParts.join('\n');
      } else {
        const landingMod = loadedModules.find(
          (m) => m.id !== 'base' && m.id !== 'login' && m.public?.render
        );
        if (landingMod) {
          const landingRoute = MODULE_ROUTE_BY_ID[landingMod.id] || '/';
          const rendered = await landingMod.public.render({
            req: mockReq,
            pathname: landingRoute,
            reqUrl: new URL(`http://localhost${landingRoute}`),
            ctx
          });
          bodyHtml = typeof rendered === 'string' ? rendered : rendered.html;
        }
      }
    } else {
      let matched = false;
      for (const mod of loadedModules) {
        if (mod.id === 'base') continue;
        if (mod.public?.matchRoute && mod.public.matchRoute(normalizedPath, ctx)) {
          const rendered = await mod.public.render({ req: mockReq, pathname: normalizedPath, reqUrl, ctx });
          bodyHtml = typeof rendered === 'string' ? rendered : rendered.html;
          matched = true;
          break;
        }
      }
      if (!matched) {
        bodyHtml = `<section class="bc-section"><div class="bc-container"><h1 class="bc-h1">Page Not Included</h1><p class="bc-lead">Enable the matching module to include <code>${escapeHtmlServer(normalizedPath)}</code>.</p></div></section>`;
      }
    }

    const focusCss = `.bc-preview-focused { outline: 3px solid hsl(var(--primary)); outline-offset: -3px; }`;
    const wizardScript = `
(function() {
  function focusSection(id, instant) {
    document.querySelectorAll('.bc-preview-focused').forEach(function(el) { el.classList.remove('bc-preview-focused'); });
    if (!id) return;
    var el = document.getElementById('section-' + id);
    if (!el) return;
    el.classList.add('bc-preview-focused');
    el.scrollIntoView({ behavior: instant ? 'auto' : 'smooth', block: 'center' });
  }
  var initialFocus = ${JSON.stringify(focusSection || '')};
  if (initialFocus) {
    window.addEventListener('load', function() { focusSection(initialFocus, true); });
    setTimeout(function() { focusSection(initialFocus, true); }, 60);
  }
  window.addEventListener('message', function(e) {
    if (e.data && e.data.type === 'bc-preview-focus') {
      focusSection(e.data.sectionId, false);
    }
  });
  document.addEventListener('click', function(e) {
    var link = e.target.closest('a[href]');
    if (!link) return;
    var href = link.getAttribute('href') || '';
    if (!href || href.startsWith('mailto:') || href.startsWith('tel:') || /^https?:\\/\\//i.test(href)) {
      e.preventDefault();
      return;
    }
    if (href.startsWith('/#')) {
      e.preventDefault();
      var targetId = href.slice(2);
      var targetEl = document.getElementById(targetId);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        try { window.parent.postMessage({ type: 'bc-wizard-preview-nav', path: '/', focus: targetId.replace(/^section-/, '') }, '*'); } catch (_) {}
      }
      return;
    }
    if (href.startsWith('/')) {
      e.preventDefault();
      try { window.parent.postMessage({ type: 'bc-wizard-preview-nav', path: href }, '*'); } catch (_) {}
    }
  });
})();`;

    return `<!DOCTYPE html>
<html lang="en" class="${effectiveMode === 'dark' ? 'dark' : ''}" data-theme-mode="${effectiveMode}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtmlServer(displayTitle)}</title>
  <style>${designImports}</style>
  <style>${themeCss}\n${siteCss}\n${designRest}\n${focusCss}</style>
</head>
<body class="${bodyClass}">
  ${headerHtml}
  <main class="bc-main">${bodyHtml}</main>
  ${footerHtml}
  ${overlayParts.join('\n')}
  <script>${siteJs}\n${wizardScript}</script>
</body>
</html>`;
  } finally {
    previewDb.close();
  }
}


export function renderDesignPreviewHtml({
  foundationStyleId = null,
  typeStyleId = null,
  themeId = null,
  themeMode = null,
  paletteId = null
} = {}) {
  const themeBundle = resolveThemeDesign(themeId || undefined);
  const theme = themeBundle.theme;
  const foundation = foundationStyleId
    ? getFoundationStyle(foundationStyleId)
    : themeBundle.foundationStyle;
  const type = typeStyleId ? getTypeStyle(typeStyleId) : themeBundle.typeStyle;
  const palette = paletteId ? getPalette(paletteId) : null;
  const themeCss = generateCssFromTheme(theme, palette);
  const designCss = generateDesignCss(foundation, type);
  const siteCss = buildSiteCss() + '\n' + buildEffectsCss(getEffectStyle());
  const siteJs = buildSiteJs();
  const imports = (designCss.match(/@import[^\n]+\n?/g) || []).join('\n');
  const designRest = designCss.replace(/@import[^\n]+\n?/g, '');
  const modeClass = (themeMode || theme?.defaultMode || 'light') === 'dark' ? 'dark' : '';
  const bodyClass = buildBodyClass(theme?.tokens);

  return `<!DOCTYPE html>
<html lang="en" class="${modeClass}" data-theme-mode="${(themeMode || theme?.defaultMode || 'auto') === 'auto' ? 'auto' : (modeClass ? 'dark' : 'light')}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Design Preview — ${escapeHtmlServer(foundation?.name || 'Foundation')} / ${escapeHtmlServer(type?.name || 'Type')}</title>
  <style>${imports}</style>
  <style>${themeCss}\n${siteCss}\n${designRest}</style>
</head>
<body class="${bodyClass}">
  <header style="border-bottom:1px solid hsl(var(--border));">
    <div class="bc-container" style="display:flex; align-items:center; justify-content:space-between; gap:1.5rem; min-height:72px; flex-wrap:wrap;">
      <strong style="font-family:var(--font-heading); font-size:1.1rem;">Preview Site</strong>
      <nav style="display:flex; gap:1.25rem; flex-wrap:wrap; font-family:var(--font-label); font-size:0.85rem;">
        <span>Work</span><span>About</span><span>Journal</span><span>Contact</span>
      </nav>
      <span class="bc-btn bc-btn-outline">Get in touch</span>
    </div>
  </header>
  <main>
    <section class="bc-section">
      <div class="bc-container bc-split" style="align-items:center;">
        <div>
          <span class="bc-eyebrow">Design Preview</span>
          <h1 class="bc-display">A considered website starts with type, space, and restraint.</h1>
          <p class="bc-lead">This preview combines the selected Foundation Style and Type Style with the active Color Theme.</p>
          <div style="display:flex; gap:0.6rem; flex-wrap:wrap; margin-top:1.5rem;">
            <span class="bc-btn bc-btn-primary">Primary action</span>
            <span class="bc-btn bc-btn-outline">Secondary action</span>
          </div>
        </div>
        <div style="border-radius:var(--image-radius); overflow:hidden; aspect-ratio:4 / 3; background:linear-gradient(135deg, hsl(var(--primary) / 0.22), hsl(var(--muted))); display:flex; align-items:center; justify-content:center;">
          <span class="bc-muted" style="font-family:var(--font-mono); font-size:0.75rem;">IMAGE SLOT</span>
        </div>
      </div>
    </section>
    <section class="bc-section bc-section-muted">
      <div class="bc-container">
        <div style="max-width:660px;">
          <span class="bc-eyebrow">System</span>
          <h2 class="bc-h1">A flexible visual language</h2>
          <p class="bc-lead">Cards, spacing, borders, and motion all respond to the selected Foundation Style.</p>
        </div>
        <div class="bc-grid" style="margin-top:2rem;">
          <article class="bc-card"><h3 class="bc-h2">Clear hierarchy</h3><p class="bc-muted">Display and heading roles remain distinct at every size.</p></article>
          <article class="bc-card"><h3 class="bc-h2">Deliberate spacing</h3><p class="bc-muted">Density and section rhythm are controlled centrally.</p></article>
          <article class="bc-card"><h3 class="bc-h2">Quiet motion</h3><p class="bc-muted">Easing and timing follow the same design language.</p></article>
        </div>
      </div>
    </section>
    <section class="bc-section">
      <div class="bc-container" style="max-width:640px;">
        <span class="bc-eyebrow">Forms</span>
        <h2 class="bc-h1">Inputs and actions</h2>
        <label class="bc-label"><span>Email address</span><input class="bc-input" placeholder="you@example.com" /></label>
        <label class="bc-label"><span>Message</span><textarea class="bc-textarea" rows="3" placeholder="Tell us about the project"></textarea></label>
        <div style="margin-top:0.75rem;"><span class="bc-btn bc-btn-primary">Send message</span></div>
      </div>
    </section>
  </main>
  <footer style="border-top:1px solid hsl(var(--border)); padding:2rem 0;">
    <div class="bc-container" style="display:flex; justify-content:space-between; gap:1rem; flex-wrap:wrap;">
      <span class="bc-muted">Preview Site</span>
      <span class="bc-muted" style="font-family:var(--font-mono); font-size:0.75rem;">${escapeHtmlServer(foundation?.name || '')} + ${escapeHtmlServer(type?.name || '')}</span>
    </div>
  </footer>
  <script>${siteJs}</script>
</body>
</html>`;
}

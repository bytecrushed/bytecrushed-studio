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

  // Enforce single-source-of-truth order: base shell first, then Home ALWAYS first, then moduleOrder
  const orderedIds = [];
  const seen = new Set();
  const pushId = (id) => {
    if (installed[id] && !seen.has(id)) {
      seen.add(id);
      orderedIds.push(id);
    }
  };
  pushId('base');
  pushId('home');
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
    blog: '/blog',
    gallery: '/gallery',
    about: '/about',
    contact: '/contact',
    booking: '/book',
    store: '/shop',
    events: '/events',
    quotes: '/quotes',
    jobs: '/careers',
    login: '/login'
  };
  const ROUTE_TO_MODULE = Object.fromEntries(
    Object.entries(MODULE_DEFAULT_ROUTE).map(([id, href]) => [href, id])
  );
  const homepageCfg = project.homepageConfig || { mode: 'multi-page', separatePages: [] };
  const installedIds = new Set(modules.map((m) => m.id));

  function isModuleSeparatePage(moduleId) {
    if (!MODULE_DEFAULT_ROUTE[moduleId]) return false;
    if (homepageCfg.mode === 'single-page') return false;
    if (homepageCfg.mode === 'custom') {
      return Array.isArray(homepageCfg.separatePages) && homepageCfg.separatePages.includes(moduleId);
    }
    return true;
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
    if (secMatch) {
      const targetId = secMatch[1];
      if (MODULE_DEFAULT_ROUTE[targetId]) return installedIds.has(targetId);
      const homeMod = modules.find((m) => m.id === 'home');
      if (!homeMod) return false;
      const catalog = Array.isArray(homeMod.manifest?.sectionCatalog) ? homeMod.manifest.sectionCatalog : [];
      if (catalog.some((s) => s.id === targetId)) {
        const cfgSecs = homeMod.registration?.config?.sections;
        if (Array.isArray(cfgSecs) && cfgSecs.length > 0) {
          return cfgSecs.some((s) => s.id === targetId && s.enabled);
        }
        return Boolean(catalog.find((s) => s.id === targetId)?.defaultEnabled);
      }
    }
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
      writeJson(path.join(DATA_DIR, `${moduleId}.json`), data);
      return data;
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
      const configured = mod?.registration?.config?.layout;
      if (configured) return configured;
      const defaultLayout = (mod?.manifest?.layouts || []).find((l) => l.default);
      return defaultLayout?.id || mod?.manifest?.layouts?.[0]?.id || 'default';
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
  const bodyClass =
    project.themeTokens?.thinLines === false ? 'bc-body bc-thin-lines-off' : 'bc-body';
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
  const ownerThemeMode = project.themeMode === 'light' || project.themeMode === 'dark' ? project.themeMode : 'auto';
  return `<!DOCTYPE html>
<html lang="en" class="${ownerThemeMode === 'dark' ? 'dark' : ''}" data-theme-mode="${ownerThemeMode}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Owner Login — ${escapeHtml(project.name)}</title>
  <link rel="stylesheet" href="${assetUrl('/theme.css')}" />
  <link rel="stylesheet" href="${assetUrl('/design.css')}" />
  <link rel="stylesheet" href="${assetUrl('/owner.css')}" />
</head>
<body class="bc-owner-login-body">
  <div class="bc-login-card">
    <div class="bc-login-badge">Owner Management</div>
    <h1>${escapeHtml(project.siteSettings?.siteTitle || project.name)}</h1>
    <p class="bc-muted">Enter the owner password to manage your website content and installed modules.</p>
    ${error ? `<div class="bc-alert-error">${escapeHtml(error)}</div>` : ''}
    <form method="POST" action="/api/owner/auth-login" class="bc-form">
      <label class="bc-label">
        <span>Owner Password</span>
        <input type="password" name="password" required autofocus placeholder="Enter owner password" class="bc-input" />
      </label>
      <button type="submit" class="bc-btn bc-btn-primary bc-btn-full">Sign In to Manage</button>
    </form>
    <div class="bc-login-footer">
      <a href="/" class="bc-link">← Back to Public Website</a>
    </div>
  </div>
</body>
</html>`;
}

const OWNER_ICON_PATHS = {
  pencil: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>',
  settings: '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
  home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  gallery: '<rect width="16" height="16" x="6" y="2" rx="2"/><path d="M18 22H4a2 2 0 0 1-2-2V6"/><path d="m22 13-1.296-1.296a2.41 2.41 0 0 0-3.408 0L11 18"/><circle cx="12" cy="8" r="2"/>',
  quotes: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M14 8H8"/><path d="M16 12H8"/><path d="M13 16H8"/>',
  contact: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  login: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  blog: '<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0V5"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6Z"/>',
  booking: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M16 14h.01"/><path d="M8 18h.01"/><path d="M12 18h.01"/><path d="M16 18h.01"/>',
  store: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  events: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/>',
  jobs: '<rect width="20" height="14" x="2" y="6" rx="2"/><path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  page: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="M15 3v18"/>'
};

function ownerIcon(name, className) {
  const paths = OWNER_ICON_PATHS[name] || OWNER_ICON_PATHS.page;
  return '<svg class="' + (className || 'bc-icon') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + paths + '</svg>';
}

const OWNER_NAV_META = {
  edit: { label: 'Edit Website', icon: 'pencil' },
  settings: { label: 'Site Settings', icon: 'settings' },
  media: { label: 'Media', icon: 'gallery' },
  home: { label: 'Home', icon: 'home' },
  about: { label: 'About', icon: 'page' },
  gallery: { label: 'Gallery', icon: 'gallery' },
  quotes: { label: 'Quotes', icon: 'quotes' },
  contact: { label: 'Contact', icon: 'contact' },
  login: { label: 'Account', icon: 'login' },
  blog: { label: 'Blog', icon: 'blog' },
  booking: { label: 'Booking', icon: 'booking' },
  store: { label: 'Shop', icon: 'store' },
  events: { label: 'Events', icon: 'events' },
  jobs: { label: 'Careers', icon: 'jobs' }
};

const INLINE_PAGES = [
  { id: 'home', label: 'Home', path: '/' },
  { id: 'about', label: 'About', path: '/about' },
  { id: 'gallery', label: 'Gallery', path: '/gallery' },
  { id: 'quotes', label: 'Quotes', path: '/quotes' },
  { id: 'contact', label: 'Contact', path: '/contact' },
  { id: 'blog', label: 'Blog', path: '/blog' },
  { id: 'booking', label: 'Booking', path: '/book' },
  { id: 'events', label: 'Events', path: '/events' },
  { id: 'jobs', label: 'Careers', path: '/careers' },
  { id: 'store', label: 'Shop', path: '/shop' },
  { id: 'login', label: 'Account', path: '/login' }
];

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
  const ownerThemeMode = project.themeMode === 'light' || project.themeMode === 'dark' ? project.themeMode : 'auto';
  const baseMod = modules.find((m) => m.id === 'base');

  const primaryNav = [
    { id: 'edit', href: '/manage/edit', label: 'Edit Website', icon: 'pencil' },
    { id: 'media', href: '/manage/media', label: 'Media', icon: 'gallery' },
    { id: 'settings', href: '/manage/settings', label: 'Site Settings', icon: 'settings' }
  ];
  const featureNav = modules
    .filter((m) => m.id !== 'base' && m.id !== 'home' && m.owner && typeof m.owner.renderOwnerPage === 'function')
    .map((m) => {
      const meta = OWNER_NAV_META[m.id] || { label: m.manifest.name, icon: 'page' };
      return { id: m.id, href: `/manage/${m.id}`, label: meta.label, icon: meta.icon };
    });
  const ownerNavItems = [...primaryNav, ...featureNav].map((item) => ({
    id: item.id,
    href: item.href,
    label: item.label,
    active: activeModuleId === item.id,
    iconHtml: `<span class="bc-nav-icon">${ownerIcon(item.icon, 'bc-nav-svg')}</span>`
  }));

  const ownerActionsHtml = `
    <div class="bc-owner-header-actions">
      <a href="/" target="_blank" rel="noopener" class="bc-btn bc-btn-outline">View Site ↗</a>
      <form method="POST" action="/api/owner/auth-logout" style="margin:0;">
        <button type="submit" class="bc-btn bc-btn-ghost">Sign Out</button>
      </form>
    </div>`;
  const ownerMobileExtraHtml = `
    <a href="/" target="_blank" rel="noopener" class="bc-mobile-link">View Public Site ↗</a>
    <form method="POST" action="/api/owner/auth-logout" style="margin:0;">
      <button type="submit" class="bc-owner-mobile-signout">Sign Out</button>
    </form>`;

  const headerHtml = baseMod?.public?.renderHeader
    ? await baseMod.public.renderHeader({
        req,
        pathname,
        ctx,
        ownerNav: {
          items: ownerNavItems,
          brandHref: '/manage/edit',
          actionsHtml: ownerActionsHtml,
          mobileExtraHtml: ownerMobileExtraHtml
        }
      })
    : `<header class="bc-owner-header-bar" style="border-bottom:1px solid hsl(var(--border)); background:hsl(var(--card));">
        <div class="bc-container" style="display:flex; align-items:center; justify-content:space-between; min-height:64px;">
          <strong>${escapeHtml(project.siteSettings?.siteTitle || project.name)}</strong>
          <a href="/manage/edit" class="bc-btn bc-btn-outline">Owner Portal</a>
        </div>
      </header>`;

  const activeMeta = OWNER_NAV_META[activeModuleId];
  const mainHtml = activeMeta
    ? String(contentHtml).replace(/<h1([^>]*)>/, '<h1$1><span class="bc-owner-header-icon">' + ownerIcon(activeMeta.icon, 'bc-owner-header-svg') + '</span>')
    : contentHtml;

  return `<!DOCTYPE html>
<html lang="en" class="${ownerThemeMode === 'dark' ? 'dark' : ''}" data-theme-mode="${ownerThemeMode}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Manage — ${escapeHtml(project.name)}</title>
  <link rel="stylesheet" href="${assetUrl('/theme.css')}" />
  <link rel="stylesheet" href="${assetUrl('/design.css')}" />
  <link rel="stylesheet" href="${assetUrl('/owner.css')}" />
</head>
<body class="bc-owner-body">
  ${headerHtml}
  <main class="bc-owner-main">
    ${mainHtml}
  </main>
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
    if (pathname === '/theme.css' || pathname === '/design.css' || pathname === '/site.css' || pathname === '/site.js' || pathname === '/inline-edit.js' || pathname === '/owner.css' || pathname === '/owner.js') {
      const filePath = path.join(PUBLIC_DIR, pathname.slice(1));
      if (fs.existsSync(filePath)) {
        const ext = path.extname(filePath);
        const ct = ext === '.css' ? 'text/css; charset=utf-8' : 'application/javascript; charset=utf-8';
        res.writeHead(200, { 'Content-Type': ct });
        return fs.createReadStream(filePath).pipe(res);
      }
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

    // Owner Auth Endpoints (use /api/owner/auth-login & /manage/sign-in so "login" module routes never collide)
    if (pathname === '/api/owner/auth-login' && req.method === 'POST') {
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
      const setCookies = [
        `${cookieName}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax`,
        `${LEGACY_COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0`
      ];
      if ((req.headers.accept || '').includes('application/json')) {
        return sendJson(res, 200, { ok: true, role: project.ownerAuth?.role || 'owner' }, { 'Set-Cookie': setCookies });
      }
      res.writeHead(302, { Location: '/manage', 'Set-Cookie': setCookies });
      return res.end();
    }

    if (pathname === '/api/owner/auth-logout' && req.method === 'POST') {
      const cookieName = getOwnerCookieName(project);
      const clearCookies = [
        `${cookieName}=; Path=/; HttpOnly; Max-Age=0`,
        `${LEGACY_COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0`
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

      // Media library
      if (pathname === '/api/owner/media' && req.method === 'GET') {
        return sendJson(res, 200, { media: readMedia() });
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
          alt: String(body.alt || '').trim(),
          mime,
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
        const body = await parseBody(req);
        const media = readMedia();
        const item = media.find((m) => m.id === id);
        if (!item) return sendJson(res, 404, { error: 'Media not found' });
        if (body.alt !== undefined) item.alt = String(body.alt || '').trim();
        if (body.name !== undefined) item.name = String(body.name || '').trim();
        writeMedia(media);
        return sendJson(res, 200, { ok: true, item });
      }
      if (pathname.startsWith('/api/owner/media/') && req.method === 'DELETE') {
        const id = decodeURIComponent(pathname.slice('/api/owner/media/'.length));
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
          const alt = String(value.alt || '').trim();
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
            alt: String(pick(bizIn.brandLogo?.alt, body.brandLogoAlt, curBiz.brandLogo?.alt || '')).trim(),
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

        return sendJson(res, 200, { ok: true, siteSettings: next.siteSettings, businessDetails: nextBiz, themeMode: next.themeMode });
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
      const segment = subPath.split('/')[0] || 'edit';

      if (!subPath || subPath === 'home') {
        res.writeHead(302, { Location: '/manage/edit' });
        return res.end();
      }

      // Base shell details are edited through Site Settings.
      if (segment === 'base') {
        res.writeHead(302, { Location: '/manage/edit' });
        return res.end();
      }

      // Site Settings: basics, contact info, and global brand assets
      if (segment === 'settings') {
        const biz = project.businessDetails || {};
        const logo = biz.brandLogo || {};
        const currentThemeMode =
          project.themeMode === 'light' || project.themeMode === 'dark' ? project.themeMode : 'auto';
        const socialLines = (biz.socialLinks || [])
          .map((s) => (s.platform || '') + ' | ' + (s.href || ''))
          .join('\n');
        const contentHtml = `
          <div class="bc-owner-header">
            <h1>Site Settings</h1>
            <p class="bc-muted">Edit your basic site details, contact information, and global brand assets. Changes apply across the whole site.</p>
          </div>
          <form id="bc-settings-form" class="bc-form">
            <div class="bc-panel">
              <h2 style="margin:0 0 0.35rem; font-size:1.1rem;">Basic Information</h2>
              <p class="bc-muted" style="margin:0 0 1rem; font-size:0.85rem;">Used in the browser title, site header, and footer.</p>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.75rem;">
                <label class="bc-label"><span>Site Title</span><input class="bc-input" name="siteTitle" value="${escapeHtml(project.siteSettings?.siteTitle || project.name)}" required /></label>
                <label class="bc-label"><span>Business Name</span><input class="bc-input" name="businessName" value="${escapeHtml(biz.businessName || project.siteSettings?.siteTitle || project.name)}" /></label>
              </div>
              <label class="bc-label" style="margin-top:0.75rem;"><span>Tagline</span><input class="bc-input" name="tagline" value="${escapeHtml(project.siteSettings?.tagline || biz.tagline || '')}" /></label>
              <label class="bc-label" style="margin-top:0.75rem;"><span>Copyright Text</span><input class="bc-input" name="copyrightText" value="${escapeHtml(biz.copyrightText || '')}" /></label>
            </div>

            <div class="bc-panel">
              <h2 style="margin:0 0 0.35rem; font-size:1.1rem;">Contact Information</h2>
              <p class="bc-muted" style="margin:0 0 1rem; font-size:0.85rem;">Shown on the Contact page, footer, and anywhere your business details appear.</p>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.75rem;">
                <label class="bc-label"><span>Contact Email</span><input class="bc-input" type="email" name="contactEmail" value="${escapeHtml(biz.contactEmail || '')}" /></label>
                <label class="bc-label"><span>Contact Phone</span><input class="bc-input" name="contactPhone" value="${escapeHtml(biz.contactPhone || '')}" /></label>
              </div>
              <label class="bc-label" style="margin-top:0.75rem;"><span>Address</span><input class="bc-input" name="address" value="${escapeHtml(biz.address || '')}" /></label>
              <label class="bc-label" style="margin-top:0.75rem;"><span>Opening Hours</span><input class="bc-input" name="openingHours" value="${escapeHtml(biz.openingHours || '')}" placeholder="Mon–Fri 09:00–17:00" /></label>
              <label class="bc-label" style="margin-top:0.75rem;"><span>Social Links (one per line: Platform | https://url)</span><textarea class="bc-textarea" name="socialLinks" rows="3">${escapeHtml(socialLines)}</textarea></label>
              <label style="display:flex; align-items:center; gap:0.5rem; margin-top:0.75rem; font-size:0.9rem;">
                <input type="checkbox" name="showSocials" ${biz.showSocials !== false ? 'checked' : ''} /> Show social links in footer
              </label>
            </div>

            <div class="bc-panel">
              <h2 style="margin:0 0 0.35rem; font-size:1.1rem;">Display Mode</h2>
              <p class="bc-muted" style="margin:0 0 1rem; font-size:0.85rem;">Choose how the public site appears. Auto follows the visitor’s device setting.</p>
              <label class="bc-label"><span>Site appearance</span>
                <select class="bc-select" name="themeMode">
                  <option value="auto" ${currentThemeMode === 'auto' ? 'selected' : ''}>Auto — follow device</option>
                  <option value="light" ${currentThemeMode === 'light' ? 'selected' : ''}>Light</option>
                  <option value="dark" ${currentThemeMode === 'dark' ? 'selected' : ''}>Dark</option>
                </select>
              </label>
            </div>

            <div class="bc-panel">
              <h2 style="margin:0 0 0.35rem; font-size:1.1rem;">Global Assets</h2>
              <p class="bc-muted" style="margin:0 0 1rem; font-size:0.85rem;">Your logo appears in the site header. Leave it blank to use your business name as text.</p>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.75rem;">
                <label class="bc-label"><span>Logo URL</span><input class="bc-input" name="brandLogoUrl" value="${escapeHtml(logo.url || '')}" placeholder="https://... or /uploads/..." /></label>
                <label class="bc-label"><span>Logo Alt Text</span><input class="bc-input" name="brandLogoAlt" value="${escapeHtml(logo.alt || '')}" /></label>
              </div>
              <label class="bc-label" style="margin-top:0.75rem;"><span>Does the logo include your brand name?</span>
                <select class="bc-select" name="brandLogoIncludesBrandName">
                  <option value="no" ${logo.includesBrandName ? '' : 'selected'}>No — show the brand name next to the logo (recommended)</option>
                  <option value="yes" ${logo.includesBrandName ? 'selected' : ''}>Yes — the logo already contains the name</option>
                </select>
              </label>
              ${logo.url ? `<div style="margin-top:0.85rem; padding:0.85rem; border:1px solid hsl(var(--border)); border-radius:0.5rem; background:hsl(var(--muted) / 0.35);">
                <div class="bc-muted" style="font-size:0.78rem; margin-bottom:0.4rem;">Logo preview</div>
                <img src="${escapeHtml(logo.url)}" alt="${escapeHtml(logo.alt || 'Logo')}" style="max-height:56px; max-width:220px; object-fit:contain;" />
              </div>` : ''}
            </div>

            <div class="bc-form-actions">
              <button type="submit" class="bc-btn bc-btn-primary">Save Settings</button>
              <span id="bc-settings-status" class="bc-status-msg"></span>
            </div>
          </form>
          <script>
            (function() {
              function parseSocialLines(text) {
                return String(text || '').split('\n').map(function(l) { return l.trim(); }).filter(Boolean).map(function(line) {
                  var parts = line.split('|');
                  return { platform: (parts[0] || '').trim(), href: (parts.slice(1).join('|') || '').trim() };
                }).filter(function(s) { return s.platform || s.href; });
              }
              document.getElementById('bc-settings-form').addEventListener('submit', async function(e) {
                e.preventDefault();
                var fd = new FormData(e.target);
                var status = document.getElementById('bc-settings-status');
                status.textContent = 'Saving...';
                var payload = {
                  siteTitle: fd.get('siteTitle'),
                  tagline: fd.get('tagline'),
                  themeMode: fd.get('themeMode'),
                  businessDetails: {
                    businessName: fd.get('businessName'),
                    tagline: fd.get('tagline'),
                    contactEmail: fd.get('contactEmail'),
                    contactPhone: fd.get('contactPhone'),
                    address: fd.get('address'),
                    openingHours: fd.get('openingHours'),
                    copyrightText: fd.get('copyrightText'),
                    showSocials: fd.get('showSocials') === 'on',
                    brandLogo: {
                      url: fd.get('brandLogoUrl'),
                      alt: fd.get('brandLogoAlt'),
                      includesBrandName: fd.get('brandLogoIncludesBrandName') === 'yes'
                    },
                    socialLinks: parseSocialLines(fd.get('socialLinks'))
                  }
                };
                try {
                  var res = await fetch('/api/owner/settings', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                  });
                  if (res.ok) {
                    status.textContent = 'Saved! Reloading...';
                    setTimeout(function() { location.reload(); }, 400);
                  } else {
                    var data = await res.json().catch(function() { return {}; });
                    status.textContent = data.error || 'Save failed';
                  }
                } catch (err) {
                  status.textContent = 'Save failed';
                }
              });
            })();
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
      // Media Library
      if (segment === 'media') {
        const contentHtml = `
          <div class="bc-owner-header">
            <h1>Media Library</h1>
            <p class="bc-muted">Upload, organize, and reuse images across your website. Large images are resized automatically.</p>
          </div>
          <div class="bc-panel">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem; flex-wrap:wrap;">
              <input id="bc-media-search" class="bc-input" placeholder="Search media..." style="max-width:320px;" />
              <label class="bc-btn bc-btn-primary" style="cursor:pointer;">Upload Images<input type="file" id="bc-media-upload" accept="image/*" multiple style="display:none;" /></label>
            </div>
            <div id="bc-media-status" class="bc-status-msg" style="margin-top:0.5rem;"></div>
            <div id="bc-media-grid" class="bc-media-grid"></div>
          </div>
          <script>
            (function() {
              var media = [];
              var searchEl = document.getElementById('bc-media-search');
              var gridEl = document.getElementById('bc-media-grid');
              var statusEl = document.getElementById('bc-media-status');
              var uploadEl = document.getElementById('bc-media-upload');

              function setStatus(text) { statusEl.textContent = text || ''; }
              function esc(value) {
                return String(value == null ? '' : value).replace(/[&<>"']/g, function(c) {
                  return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
                });
              }
              function visible() {
                var q = String(searchEl.value || '').trim().toLowerCase();
                if (!q) return media;
                return media.filter(function(item) {
                  return (item.name || '').toLowerCase().indexOf(q) !== -1 || (item.alt || '').toLowerCase().indexOf(q) !== -1;
                });
              }
              function render() {
                var items = visible();
                if (!items.length) {
                  gridEl.innerHTML = '<p class="bc-muted">No media yet. Upload your first image.</p>';
                  return;
                }
                gridEl.innerHTML = items.map(function(item) {
                  return '<div class="bc-media-card">' +
                    '<div class="bc-media-thumb"><img src="' + esc(window.bcAssetUrl(item.url)) + '" alt="' + esc(item.alt || '') + '" /></div>' +
                    '<div class="bc-media-meta">' +
                      '<input class="bc-input" data-name="' + esc(item.id) + '" value="' + esc(item.name) + '" placeholder="File name" />' +
                      '<input class="bc-input" data-alt="' + esc(item.id) + '" value="' + esc(item.alt || '') + '" placeholder="Alt text" />' +
                      '<div class="bc-row-actions">' +
                        '<button type="button" class="bc-btn bc-btn-outline" data-edit-url="' + esc(item.url) + '" data-edit-name="' + esc(item.name) + '" data-edit-alt="' + esc(item.alt || '') + '">Edit</button>' +
                        '<button type="button" class="bc-btn bc-btn-outline" data-copy="' + esc(item.url) + '">Copy URL</button>' +
                        '<button type="button" class="bc-btn bc-btn-danger" data-del="' + esc(item.id) + '">Delete</button>' +
                      '</div>' +
                    '</div>' +
                  '</div>';
                }).join('');
              }
              async function load() {
                setStatus('Loading...');
                try {
                  var res = await fetch('/api/owner/media');
                  var data = await res.json();
                  media = data.media || [];
                  render();
                  setStatus('');
                } catch (err) { setStatus('Could not load media'); }
              }
              uploadEl.addEventListener('change', async function() {
                var files = Array.prototype.slice.call(uploadEl.files || []);
                if (!files.length) return;
                setStatus('Uploading ' + files.length + ' image' + (files.length === 1 ? '' : 's') + '...');
                try {
                  for (var i = 0; i < files.length; i++) {
                    var item = await window.bcMediaUpload(files[i]);
                    media.unshift(item);
                  }
                  uploadEl.value = '';
                  render();
                  setStatus('Uploaded');
                } catch (err) { setStatus(err.message || 'Upload failed'); }
              });
              searchEl.addEventListener('input', render);
              gridEl.addEventListener('change', async function(e) {
                var id = e.target.getAttribute('data-alt');
                var nameId = e.target.getAttribute('data-name');
                if (!id && !nameId) return;
                var item = media.find(function(m) { return m.id === (id || nameId); });
                if (!item) return;
                var payload = {};
                if (id) payload.alt = e.target.value;
                if (nameId) payload.name = e.target.value;
                try {
                  await fetch('/api/owner/media/' + encodeURIComponent(item.id), {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                  });
                  if (id) item.alt = e.target.value;
                  if (nameId) item.name = e.target.value;
                  setStatus('Saved');
                } catch (err) { setStatus('Save failed'); }
              });
              gridEl.addEventListener('click', async function(e) {
                var editUrl = e.target.getAttribute('data-edit-url');
                if (editUrl) {
                  window.bcOpenImageEditor({
                    url: window.bcAssetUrl(editUrl),
                    name: e.target.getAttribute('data-edit-name') || 'image',
                    alt: e.target.getAttribute('data-edit-alt') || '',
                    onSaved: function(item) {
                      media.unshift(item);
                      render();
                      setStatus('Edited image saved');
                    }
                  });
                  return;
                }
                var copy = e.target.getAttribute('data-copy');
                if (copy) {
                  try { await navigator.clipboard.writeText(location.origin + copy); setStatus('URL copied'); }
                  catch (err) { setStatus(copy); }
                  return;
                }
                var del = e.target.getAttribute('data-del');
                if (del) {
                  if (!window.confirm('Delete this image? It will be removed from the media library.')) return;
                  try {
                    await fetch('/api/owner/media/' + encodeURIComponent(del), { method: 'DELETE' });
                    media = media.filter(function(m) { return m.id !== del; });
                    render();
                    setStatus('Deleted');
                  } catch (err) { setStatus('Delete failed'); }
                }
              });
              load();
            })();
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

      // Edit Website: click-to-edit on the live site
      if (segment === 'edit') {
        const pages = INLINE_PAGES.filter((p) => modules.some((m) => m.id === p.id && m.public?.render));
        if (!pages.length) {
          return sendHtml(res, 200, await renderOwnerShell({
            project,
            modules,
            activeModuleId: 'edit',
            contentHtml: '<div class="bc-panel"><h2>Nothing to edit yet</h2><p class="bc-muted">Install a module with a public page to edit it here.</p></div>',
            owner,
            req,
            ctx,
            pathname
          }));
        }
        const pageOptions = pages
          .map((p) => `<option value="${escapeHtml(p.path)}">${escapeHtml(p.label)}</option>`)
          .join('');
        const contentHtml = `
          <div class="bc-owner-header" style="display:flex; justify-content:space-between; align-items:flex-end; gap:1rem; flex-wrap:wrap;">
            <div>
              <h1>Edit Website</h1>
              <p class="bc-muted">Click any text on the page to edit it. Click an image to change its URL. Use <strong>Save changes</strong> when you are done.</p>
            </div>
            <div style="display:flex; align-items:center; gap:0.6rem; flex-wrap:wrap;">
              <label class="bc-inline-page-label"><span>Page</span>
                <select id="bc-inline-page" class="bc-select" style="width:auto; min-width:170px;">${pageOptions}</select>
              </label>
              <button type="button" id="bc-inline-save" class="bc-btn bc-btn-primary" disabled>Save changes</button>
              <a id="bc-inline-open" class="bc-btn bc-btn-outline" href="/" target="_blank">Open page ↗</a>
              <span id="bc-inline-status" class="bc-inline-status">Ready</span>
            </div>
          </div>
          <div class="bc-inline-frame-wrap">
            <iframe id="bc-inline-frame" class="bc-inline-frame" title="Inline website editor"></iframe>
          </div>
          <div id="bc-media-modal" class="bc-media-modal" style="display:none;">
            <div class="bc-media-dialog" role="dialog" aria-modal="true" aria-labelledby="bc-media-dialog-title">
              <div class="bc-media-dialog-head">
                <h3 id="bc-media-dialog-title">Choose Image</h3>
                <button type="button" id="bc-media-modal-close" class="bc-btn bc-btn-ghost" aria-label="Close">×</button>
              </div>
              <div class="bc-media-dialog-body">
                <div class="bc-media-toolbar">
                  <input id="bc-media-modal-search" class="bc-input" placeholder="Search media..." />
                  <label class="bc-btn bc-btn-primary" style="cursor:pointer;">Upload<input type="file" id="bc-media-modal-upload" accept="image/*" style="display:none;" /></label>
                  <input id="bc-media-modal-url" class="bc-input" placeholder="Or paste an image URL" />
                  <button type="button" id="bc-media-modal-use-url" class="bc-btn bc-btn-outline">Use URL</button>
                </div>
                <div id="bc-media-modal-grid" class="bc-media-grid"></div>
                <label class="bc-label"><span>Alt text</span><input id="bc-media-modal-alt" class="bc-input" placeholder="Describe the image" /></label>
              </div>
              <div class="bc-media-dialog-actions">
                <button type="button" id="bc-media-modal-edit" class="bc-btn bc-btn-outline">Edit selected</button>
                <button type="button" id="bc-media-modal-cancel" class="bc-btn bc-btn-outline">Cancel</button>
                <button type="button" id="bc-media-modal-apply" class="bc-btn bc-btn-primary" disabled>Apply</button>
              </div>
            </div>
          </div>
          <script>
            (function() {
              var sitePrefix = '';
              var manageIdx = window.location.pathname.indexOf('/manage');
              if (manageIdx > 0) sitePrefix = window.location.pathname.slice(0, manageIdx);
              var select = document.getElementById('bc-inline-page');
              var frame = document.getElementById('bc-inline-frame');
              var openLink = document.getElementById('bc-inline-open');
              var statusEl = document.getElementById('bc-inline-status');
              var saveBtn = document.getElementById('bc-inline-save');
              var pending = {};
              var currentPath = select.value;

              var mediaModal = document.getElementById('bc-media-modal');
              var mediaGrid = document.getElementById('bc-media-modal-grid');
              var mediaSearch = document.getElementById('bc-media-modal-search');
              var mediaUrlInput = document.getElementById('bc-media-modal-url');
              var mediaAltInput = document.getElementById('bc-media-modal-alt');
              var mediaApply = document.getElementById('bc-media-modal-apply');
              var mediaItems = [];
              var picker = { path: '', selector: '', url: '', alt: '' };

              function escapeHtml(value) {
                return String(value == null ? '' : value).replace(/[&<>"']/g, function(c) {
                  return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
                });
              }
              function updateMediaApply() {
                mediaApply.disabled = !picker.url;
              }
              function selectMedia(url, alt) {
                picker.url = url || '';
                picker.alt = alt || '';
                mediaUrlInput.value = picker.url;
                mediaAltInput.value = picker.alt;
                updateMediaApply();
              }
              function renderMedia() {
                var q = String(mediaSearch.value || '').trim().toLowerCase();
                var items = mediaItems.filter(function(item) {
                  if (!q) return true;
                  return (item.name || '').toLowerCase().indexOf(q) !== -1 || (item.alt || '').toLowerCase().indexOf(q) !== -1;
                });
                if (!items.length) {
                  mediaGrid.innerHTML = '<p class="bc-muted">No media yet. Upload an image or paste a URL.</p>';
                  return;
                }
                mediaGrid.innerHTML = items.map(function(item) {
                  var selected = item.url === picker.url ? ' selected' : '';
                  return '<button type="button" class="bc-media-pick' + selected + '" data-url="' + escapeHtml(item.url) + '" data-alt="' + escapeHtml(item.alt || '') + '">' +
                    '<span class="bc-media-pick-thumb"><img src="' + escapeHtml(window.bcAssetUrl(item.url)) + '" alt="' + escapeHtml(item.alt || '') + '" /></span>' +
                    '<span class="bc-media-pick-name">' + escapeHtml(item.name || '') + '</span>' +
                  '</button>';
                }).join('');
              }
              async function loadMedia() {
                try {
                  var res = await fetch('/api/owner/media');
                  var data = await res.json();
                  mediaItems = data.media || [];
                  renderMedia();
                } catch (err) {
                  mediaGrid.innerHTML = '<p class="bc-muted">Could not load media.</p>';
                }
              }
              function closeMediaPicker() {
                mediaModal.style.display = 'none';
              }
              function openMediaPicker(d) {
                picker = {
                  path: d.path || currentPath,
                  selector: d.selector || '',
                  url: (d.value && d.value.url) || '',
                  alt: (d.value && d.value.alt) || ''
                };
                mediaModal.style.display = 'flex';
                mediaSearch.value = '';
                mediaUrlInput.value = picker.url;
                mediaAltInput.value = picker.alt;
                updateMediaApply();
                loadMedia();
              }

              mediaModal.addEventListener('click', function(e) {
                if (e.target === mediaModal) closeMediaPicker();
              });
              document.getElementById('bc-media-modal-close').addEventListener('click', closeMediaPicker);
              document.getElementById('bc-media-modal-cancel').addEventListener('click', closeMediaPicker);
              mediaSearch.addEventListener('input', renderMedia);
              mediaUrlInput.addEventListener('input', function() { selectMedia(mediaUrlInput.value, mediaAltInput.value); });
              mediaAltInput.addEventListener('input', function() { picker.alt = mediaAltInput.value; });
              document.getElementById('bc-media-modal-use-url').addEventListener('click', function() {
                selectMedia(mediaUrlInput.value.trim(), mediaAltInput.value);
              });
              document.getElementById('bc-media-modal-edit').addEventListener('click', function() {
                if (!picker.url) return;
                var found = mediaItems.find(function(item) { return item.url === picker.url; });
                window.bcOpenImageEditor({
                  url: window.bcAssetUrl(picker.url),
                  name: found ? found.name : 'image',
                  alt: mediaAltInput.value || '',
                  onSaved: function(item) {
                    mediaItems.unshift(item);
                    selectMedia(item.url, item.alt || '');
                    renderMedia();
                  }
                });
              });
              mediaGrid.addEventListener('click', function(e) {
                var card = e.target.closest('.bc-media-pick');
                if (!card) return;
                selectMedia(card.getAttribute('data-url') || '', card.getAttribute('data-alt') || '');
                renderMedia();
              });
              document.getElementById('bc-media-modal-upload').addEventListener('change', async function(e) {
                var file = e.target.files && e.target.files[0];
                if (!file) return;
                try {
                  var item = await window.bcMediaUpload(file, mediaAltInput.value || '');
                  mediaItems.unshift(item);
                  selectMedia(item.url, item.alt || '');
                  renderMedia();
                } catch (err) {
                  window.alert(err.message || 'Upload failed');
                }
                e.target.value = '';
              });
              mediaApply.addEventListener('click', function() {
                if (!picker.url) return;
                var value = { url: picker.url, alt: String(mediaAltInput.value || '').trim() };
                pending[picker.path + '|' + picker.selector] = {
                  path: picker.path,
                  selector: picker.selector,
                  kind: 'image',
                  value: value
                };
                updateSaveState();
                try {
                  frame.contentWindow.postMessage({ type: 'bc-inline-image-set', selector: picker.selector, value: value }, window.location.origin);
                } catch (err) {}
                closeMediaPicker();
              });

              function countPending() { return Object.keys(pending).length; }
              function setStatus(text) {
                statusEl.textContent = text;
                statusEl.setAttribute('data-state', text.toLowerCase());
              }
              function updateSaveState() {
                var count = countPending();
                saveBtn.disabled = count === 0;
                if (count > 0) setStatus('Unsaved changes (' + count + ')');
              }
              function loadPage(path) {
                setStatus('Loading...');
                frame.src = sitePrefix + path + '?bcInline=1';
                openLink.href = sitePrefix + path;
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
                if (!keys.length) { setStatus('Nothing to save'); return; }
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
                  setTimeout(function() {
                    if (statusEl.textContent === 'Saved') setStatus('Ready');
                  }, 1500);
                }).catch(function() {
                  setStatus('Save failed — try again');
                  saveBtn.disabled = false;
                });
              }

              select.addEventListener('change', function() {
                if (countPending() && !window.confirm('You have unsaved changes. Discard them and switch pages?')) {
                  select.value = currentPath;
                  return;
                }
                pending = {};
                updateSaveState();
                loadPage(select.value);
              });
              frame.addEventListener('load', function() { setStatus('Ready'); });
              saveBtn.addEventListener('click', saveAll);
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
                  if (d.path) {
                    currentPath = d.path;
                    var hasOption = Array.prototype.some.call(select.options, function(opt) { return opt.value === d.path; });
                    if (hasOption) select.value = d.path;
                    openLink.href = sitePrefix + d.path;
                  }
                  setStatus(countPending() ? 'Unsaved changes (' + countPending() + ')' : 'Ready — click text to edit');
                  return;
                }
                if (d.type === 'bc-inline-image-request') { openMediaPicker(d); return; }
                if (d.type !== 'bc-inline-save') return;
                pending[d.path + '|' + d.selector] = {
                  path: d.path,
                  selector: d.selector,
                  kind: d.kind,
                  value: d.value
                };
                updateSaveState();
              });

              loadPage(select.value);
            })();
          </script>
        `;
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

      if (subPath === 'home/preview') {
        const homeMod = modules.find((m) => m.id === 'home');
        if (!homeMod?.public?.render) {
          return sendHtml(res, 404, '<p>Home module is not installed.</p>');
        }
        const sectionsRaw = reqUrl.searchParams.get('sections');
        if (sectionsRaw) {
          try {
            const parsedSections = JSON.parse(sectionsRaw);
            if (Array.isArray(parsedSections) && homeMod.registration) {
              homeMod.registration = {
                ...homeMod.registration,
                config: { ...(homeMod.registration.config || {}), sections: parsedSections }
              };
            }
          } catch {}
        }
        const onlySection = reqUrl.searchParams.get('onlySection') || '';
        const focusSection = reqUrl.searchParams.get('focus') || '';
        if (onlySection && homeMod.registration) {
          const curSecs = Array.isArray(homeMod.registration.config?.sections)
            ? homeMod.registration.config.sections
            : [];
          const targetSec = curSecs.find((s) => s.id === onlySection) || { id: onlySection, enabled: true };
          homeMod.registration = {
            ...homeMod.registration,
            config: {
              ...(homeMod.registration.config || {}),
              sections: [{ ...targetSec, enabled: true }]
            }
          };
        }

        const baseMod = modules.find((m) => m.id === 'base');
        const headerHtml = baseMod?.public?.renderHeader ? await baseMod.public.renderHeader({ req, pathname: '/', ctx }) : '';
        const footerHtml = baseMod?.public?.renderFooter ? await baseMod.public.renderFooter({ ctx }) : '';
        const rendered = await homeMod.public.render({ req, pathname: '/', reqUrl, ctx });
        const bodyHtml = typeof rendered === 'string' ? rendered : rendered.html;
        const doc = renderPublicDocument({
          project,
          headerHtml: onlySection ? '' : headerHtml,
          bodyHtml,
          footerHtml: onlySection ? '' : footerHtml,
          overlaysHtml: '',
          title: 'Home Preview'
        });
        const focusScript = `<script>
          (function() {
            function highlight(id) {
              document.querySelectorAll('.bc-preview-focused').forEach(function(el) {
                el.classList.remove('bc-preview-focused');
                el.style.outline = '';
                el.style.outlineOffset = '';
              });
              if (!id) return;
              var target = document.getElementById('section-' + id);
              if (target) {
                target.classList.add('bc-preview-focused');
                target.style.outline = '3px solid hsl(var(--primary))';
                target.style.outlineOffset = '-3px';
                target.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }
            }
            var initialFocus = ${JSON.stringify(focusSection)};
            if (initialFocus) setTimeout(function() { highlight(initialFocus); }, 80);
            window.addEventListener('message', function(ev) {
              if (ev.data && ev.data.type === 'bc-preview-focus') highlight(ev.data.sectionId || '');
            });
          })();
        </script>`;
        return sendHtml(res, 200, doc.replace('</body>', focusScript + '</body>'));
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

    // Route matching across installed modules that integrate into base
    if (pathname === '/') {
      const sectionParts = [];
      const homeMod = modules.find((m) => m.id === 'home');
      if (homeMod?.public?.render) {
        const rendered = await homeMod.public.render({ req, pathname, reqUrl, ctx });
        const html = typeof rendered === 'string' ? rendered : rendered.html;
        sectionParts.push(`<div id="section-home" class="bc-home-section">${html}</div>`);
      }
      for (const mod of modules) {
        if (mod.id === 'base' || mod.id === 'home') continue;
        if (ctx.isModuleSeparatePage(mod.id)) continue;
        if (mod.public?.renderSection) {
          const html = await mod.public.renderSection({ pathname, reqUrl, ctx });
          sectionParts.push(`<div id="section-${escapeHtml(mod.id)}" class="bc-home-section">${html}</div>`);
        } else if (mod.public?.render) {
          const modRoute = ctx.moduleRoutes?.[mod.id] || '/';
          const rendered = await mod.public.render({
            req,
            pathname: modRoute,
            reqUrl: new URL(`http://localhost${modRoute}`),
            ctx
          });
          const html = typeof rendered === 'string' ? rendered : rendered.html;
          sectionParts.push(`<div id="section-${escapeHtml(mod.id)}" class="bc-home-section">${html}</div>`);
        }
      }
      if (sectionParts.length > 0) {
        return sendHtml(res, 200, renderPublicDocument({ project, headerHtml, bodyHtml: sectionParts.join('\n'), footerHtml, overlaysHtml, title: 'Home' }));
      }
    }

    for (const mod of modules) {
      if (mod.id === 'base') continue;
      if (mod.public?.matchRoute && mod.public.matchRoute(pathname, ctx)) {
        if (mod.id !== 'home') {
          const defaultModRoute = ctx.moduleRoutes?.[mod.id];
          if (defaultModRoute && pathname === defaultModRoute && !ctx.isModuleSeparatePage(mod.id)) {
            res.writeHead(302, { Location: `/#section-${mod.id}` });
            return res.end();
          }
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

    // Fallback homepage if no module matched '/'
    if (pathname === '/') {
      const modLinks = modules
        .filter((m) => m.id !== 'base')
        .map((m) => `<div class="bc-card"><h3>${escapeHtml(m.manifest.name)}</h3><p>${escapeHtml(m.manifest.description)}</p></div>`)
        .join('');
      const bodyHtml = `
        <section class="bc-hero">
          <div class="bc-container">
            <h1>${escapeHtml(project.siteSettings?.siteTitle || project.name)}</h1>
            <p class="bc-hero-sub">${escapeHtml(project.siteSettings?.tagline || '')}</p>
            <div class="bc-hero-actions">
              <a href="/manage" class="bc-btn bc-btn-primary">Open Owner Portal</a>
            </div>
          </div>
        </section>
        <section class="bc-section">
          <div class="bc-container bc-grid">${modLinks}</div>
        </section>
      `;
      return sendHtml(res, 200, renderPublicDocument({ project, headerHtml, bodyHtml, footerHtml, overlaysHtml, title: 'Home' }));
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

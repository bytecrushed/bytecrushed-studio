import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 4300);
const DATA_DIR = path.join(__dirname, 'data');
const MODULES_DIR = path.join(__dirname, 'modules');
const PUBLIC_DIR = path.join(__dirname, 'public');

// Ephemeral session secret per server boot (or from env in production)
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const COOKIE_NAME = 'bc_owner_session';

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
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

function signSession(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifySession(token) {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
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

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k) cookies[k] = decodeURIComponent(rest.join('='));
  }
  return cookies;
}

function getAuthenticatedOwner(req) {
  const cookies = parseCookies(req);
  const token = cookies[COOKIE_NAME];
  return verifySession(token);
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 5 * 1024 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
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

  for (const [id, reg] of Object.entries(installed)) {
    if (!reg.enabled) continue;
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
  return {
    project,
    modules,
    dataDir: DATA_DIR,
    readModuleData(moduleId, fallback = {}) {
      return readJson(path.join(DATA_DIR, `${moduleId}.json`), fallback);
    },
    writeModuleData(moduleId, data) {
      writeJson(path.join(DATA_DIR, `${moduleId}.json`), data);
      return data;
    },
    getModule(moduleId) {
      return modules.find((m) => m.id === moduleId) || null;
    },
    escapeHtml
  };
}

// --- Layout Renderers ---

function renderPublicDocument({ project, headerHtml, bodyHtml, footerHtml, title }) {
  const modeClass = project.themeMode === 'dark' ? 'dark' : '';
  return `<!DOCTYPE html>
<html lang="${escapeHtml(project.siteSettings?.language || 'en')}" class="${modeClass}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title ? `${title} — ${project.siteSettings?.siteTitle || project.name}` : (project.siteSettings?.siteTitle || project.name))}</title>
  <link rel="stylesheet" href="/theme.css" />
  <link rel="stylesheet" href="/site.css" />
</head>
<body class="bc-body">
  ${headerHtml}
  <main class="bc-main">
    ${bodyHtml}
  </main>
  ${footerHtml}
  <script src="/site.js"></script>
</body>
</html>`;
}

function renderOwnerLogin({ project, error = '' }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Owner Login — ${escapeHtml(project.name)}</title>
  <link rel="stylesheet" href="/theme.css" />
  <link rel="stylesheet" href="/owner.css" />
</head>
<body class="bc-owner-login-body">
  <div class="bc-login-card">
    <div class="bc-login-badge">Owner Management</div>
    <h1>${escapeHtml(project.siteSettings?.siteTitle || project.name)}</h1>
    <p class="bc-muted">Sign in to manage your website content and installed modules.</p>
    ${error ? `<div class="bc-alert-error">${escapeHtml(error)}</div>` : ''}
    <form method="POST" action="/api/owner/login" class="bc-form">
      <label class="bc-label">
        <span>Email</span>
        <input type="email" name="email" required value="${escapeHtml(project.ownerAuth?.email || '')}" class="bc-input" />
      </label>
      <label class="bc-label">
        <span>Password</span>
        <input type="password" name="password" required placeholder="Enter owner password" class="bc-input" />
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

function renderOwnerShell({ project, modules, activeModuleId, contentHtml, owner }) {
  const navItems = modules
    .filter((m) => m.owner && typeof m.owner.renderOwnerPage === 'function')
    .map((m) => {
      const active = activeModuleId === m.id ? 'active' : '';
      return `<a href="/manage/${escapeHtml(m.id)}" class="bc-owner-nav-item ${active}">
        <span>${escapeHtml(m.manifest.name)}</span>
        <span class="bc-nav-cat">${escapeHtml(m.manifest.category)}</span>
      </a>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Manage — ${escapeHtml(project.name)}</title>
  <link rel="stylesheet" href="/theme.css" />
  <link rel="stylesheet" href="/owner.css" />
</head>
<body class="bc-owner-body">
  <aside class="bc-owner-sidebar">
    <div class="bc-owner-brand">
      <div class="bc-owner-brand-title">${escapeHtml(project.siteSettings?.siteTitle || project.name)}</div>
      <div class="bc-owner-brand-sub">Owner Portal</div>
    </div>
    <nav class="bc-owner-nav">
      <a href="/manage" class="bc-owner-nav-item ${activeModuleId === 'overview' ? 'active' : ''}">
        <span>Overview</span>
      </a>
      <div class="bc-owner-nav-label">Installed Modules</div>
      ${navItems}
      <div class="bc-owner-nav-label">Configuration</div>
      <a href="/manage/settings" class="bc-owner-nav-item ${activeModuleId === 'settings' ? 'active' : ''}">
        <span>Website Settings</span>
      </a>
    </nav>
    <div class="bc-owner-sidebar-footer">
      <a href="/" target="_blank" class="bc-btn bc-btn-outline bc-btn-full">View Public Site ↗</a>
      <form method="POST" action="/api/owner/logout" style="margin-top:0.5rem;">
        <button type="submit" class="bc-btn bc-btn-ghost bc-btn-full">Sign Out (${escapeHtml(owner.email)})</button>
      </form>
    </div>
  </aside>
  <main class="bc-owner-main">
    ${contentHtml}
  </main>
  <script src="/owner.js"></script>
</body>
</html>`;
}

// --- HTTP Request Handler ---

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = reqUrl.pathname;
    const project = loadProject();
    const modules = await loadInstalledModules(project);
    const ctx = createModuleContext(project, modules);

    // Health check
    if (pathname === '/health') {
      return sendJson(res, 200, { ok: true, project: project.slug, modules: modules.map((m) => m.id) });
    }

    // Static generated assets
    if (pathname === '/theme.css' || pathname === '/site.css' || pathname === '/site.js' || pathname === '/owner.css' || pathname === '/owner.js') {
      const filePath = path.join(PUBLIC_DIR, pathname.slice(1));
      if (fs.existsSync(filePath)) {
        const ext = path.extname(filePath);
        const ct = ext === '.css' ? 'text/css; charset=utf-8' : 'application/javascript; charset=utf-8';
        res.writeHead(200, { 'Content-Type': ct });
        return fs.createReadStream(filePath).pipe(res);
      }
    }

    // Owner Auth Endpoints
    if (pathname === '/api/owner/login' && req.method === 'POST') {
      const body = await parseBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const storedEmail = String(project.ownerAuth?.email || '').trim().toLowerCase();
      const valid = email === storedEmail && verifyPassword(password, project.ownerAuth?.passwordHash);

      if (!valid) {
        if ((req.headers.accept || '').includes('application/json')) {
          return sendJson(res, 401, { error: 'Invalid email or password' });
        }
        return sendHtml(res, 401, renderOwnerLogin({ project, error: 'Invalid email or password' }));
      }

      const token = signSession({
        email: project.ownerAuth.email,
        role: project.ownerAuth.role || 'owner',
        exp: Date.now() + 1000 * 60 * 60 * 24
      });

      const cookieHeader = `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax`;
      if ((req.headers.accept || '').includes('application/json')) {
        return sendJson(res, 200, { ok: true, email: project.ownerAuth.email }, { 'Set-Cookie': cookieHeader });
      }
      res.writeHead(302, { Location: '/manage', 'Set-Cookie': cookieHeader });
      return res.end();
    }

    if (pathname === '/api/owner/logout' && req.method === 'POST') {
      const clearCookie = `${COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0`;
      res.writeHead(302, { Location: '/manage/login', 'Set-Cookie': clearCookie });
      return res.end();
    }

    // Public Module APIs: /api/public/:moduleId/*
    if (pathname.startsWith('/api/public/')) {
      const parts = pathname.split('/').filter(Boolean); // ['api', 'public', moduleId, ...]
      const mod = modules.find((m) => m.id === parts[2]);
      if (mod?.public?.handleApi) {
        const body = req.method === 'POST' || req.method === 'PUT' ? await parseBody(req) : {};
        const result = await mod.public.handleApi({ req, res, pathname, parts, body, ctx });
        if (result !== undefined) {
          return sendJson(res, result.status || 200, result.data ?? result);
        }
        return;
      }
      return sendJson(res, 404, { error: 'Public module API not found' });
    }

    // Protected Owner APIs: /api/owner/*
    if (pathname.startsWith('/api/owner/')) {
      const owner = getAuthenticatedOwner(req);
      if (!owner) {
        return sendJson(res, 401, { error: 'Authentication required' });
      }

      if (pathname === '/api/owner/settings' && req.method === 'POST') {
        const body = await parseBody(req);
        const nextProject = {
          ...project,
          siteSettings: {
            ...project.siteSettings,
            siteTitle: body.siteTitle ?? project.siteSettings?.siteTitle,
            tagline: body.tagline ?? project.siteSettings?.tagline
          },
          themeMode: body.themeMode === 'dark' ? 'dark' : 'light',
          updatedAt: new Date().toISOString()
        };
        writeJson(path.join(__dirname, 'project.json'), nextProject);
        return sendJson(res, 200, { ok: true, siteSettings: nextProject.siteSettings });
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

    // Owner Login Page
    if (pathname === '/manage/login') {
      const owner = getAuthenticatedOwner(req);
      if (owner) {
        res.writeHead(302, { Location: '/manage' });
        return res.end();
      }
      return sendHtml(res, 200, renderOwnerLogin({ project }));
    }

    // Protected Owner Management Routes: /manage*
    if (pathname === '/manage' || pathname.startsWith('/manage/')) {
      const owner = getAuthenticatedOwner(req);
      if (!owner) {
        res.writeHead(302, { Location: '/manage/login' });
        return res.end();
      }

      const subPath = pathname.replace(/^\/manage\/?/, '');
      const segment = subPath.split('/')[0] || 'overview';

      if (segment === 'overview') {
        const cards = modules
          .filter((m) => m.owner && typeof m.owner.renderOwnerPage === 'function')
          .map((m) => `
            <a href="/manage/${escapeHtml(m.id)}" class="bc-owner-card">
              <div class="bc-owner-card-head">
                <h3>${escapeHtml(m.manifest.name)}</h3>
                <span class="bc-badge">${escapeHtml(m.manifest.category)}</span>
              </div>
              <p>${escapeHtml(m.manifest.description)}</p>
              <span class="bc-card-cta">Manage ${escapeHtml(m.manifest.name)} →</span>
            </a>
          `)
          .join('');

        const contentHtml = `
          <div class="bc-owner-header">
            <h1>Website Management Overview</h1>
            <p class="bc-muted">Manage content, navigation, and installed modules for <strong>${escapeHtml(project.siteSettings?.siteTitle || project.name)}</strong>.</p>
          </div>
          <div class="bc-owner-grid">${cards}</div>
        `;
        return sendHtml(res, 200, renderOwnerShell({ project, modules, activeModuleId: 'overview', contentHtml, owner }));
      }

      if (segment === 'settings') {
        const contentHtml = `
          <div class="bc-owner-header">
            <h1>Website Settings</h1>
            <p class="bc-muted">Configure general site title, tagline, and display mode.</p>
          </div>
          <div class="bc-panel">
            <form id="bc-settings-form" class="bc-form">
              <label class="bc-label">
                <span>Site Title</span>
                <input type="text" name="siteTitle" class="bc-input" value="${escapeHtml(project.siteSettings?.siteTitle || project.name)}" required />
              </label>
              <label class="bc-label">
                <span>Tagline</span>
                <input type="text" name="tagline" class="bc-input" value="${escapeHtml(project.siteSettings?.tagline || '')}" />
              </label>
              <label class="bc-label">
                <span>Theme Mode</span>
                <select name="themeMode" class="bc-input">
                  <option value="light" ${project.themeMode !== 'dark' ? 'selected' : ''}>Light</option>
                  <option value="dark" ${project.themeMode === 'dark' ? 'selected' : ''}>Dark</option>
                </select>
              </label>
              <div class="bc-form-actions">
                <button type="submit" class="bc-btn bc-btn-primary">Save Settings</button>
                <span id="bc-settings-status" class="bc-status-msg"></span>
              </div>
            </form>
          </div>
          <script>
            document.getElementById('bc-settings-form').addEventListener('submit', async (e) => {
              e.preventDefault();
              const fd = new FormData(e.target);
              const res = await fetch('/api/owner/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(Object.fromEntries(fd.entries()))
              });
              const status = document.getElementById('bc-settings-status');
              status.textContent = res.ok ? 'Saved! Reloading...' : 'Failed to save';
              if (res.ok) setTimeout(() => location.reload(), 400);
            });
          </script>
        `;
        return sendHtml(res, 200, renderOwnerShell({ project, modules, activeModuleId: 'settings', contentHtml, owner }));
      }

      const targetMod = modules.find((m) => m.id === segment);
      if (targetMod?.owner?.renderOwnerPage) {
        const contentHtml = await targetMod.owner.renderOwnerPage({ req, pathname, ctx, owner });
        return sendHtml(res, 200, renderOwnerShell({ project, modules, activeModuleId: targetMod.id, contentHtml, owner }));
      }

      return sendHtml(res, 404, renderOwnerShell({
        project,
        modules,
        activeModuleId: segment,
        contentHtml: '<div class="bc-panel"><h2>Module Not Found</h2><p>This module is not installed or has no owner interface.</p></div>',
        owner
      }));
    }

    // --- Public Website Routes ---

    const baseMod = modules.find((m) => m.id === 'base');

    const headerHtml = baseMod?.public?.renderHeader ? await baseMod.public.renderHeader({ pathname, ctx }) : '';
    const footerHtml = baseMod?.public?.renderFooter ? await baseMod.public.renderFooter({ ctx }) : '';

    // Route matching across installed modules that integrate into base
    for (const mod of modules) {
      if (mod.id === 'base') continue;
      if (mod.public?.matchRoute && mod.public.matchRoute(pathname, ctx)) {
        const rendered = await mod.public.render({ pathname, reqUrl, ctx });
        const html = typeof rendered === 'string' ? rendered : rendered.html;
        const title = typeof rendered === 'object' ? rendered.title : mod.manifest.name;
        return sendHtml(res, 200, renderPublicDocument({ project, headerHtml, bodyHtml: html, footerHtml, title }));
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
      return sendHtml(res, 200, renderPublicDocument({ project, headerHtml, bodyHtml, footerHtml, title: 'Home' }));
    }

    return sendHtml(
      res,
      404,
      renderPublicDocument({
        project,
        headerHtml,
        bodyHtml: `<section class="bc-section"><div class="bc-container"><h1>404 — Page Not Found</h1><p>The page <code>${escapeHtml(pathname)}</code> does not exist.</p><a href="/" class="bc-btn bc-btn-primary">Go Home</a></div></section>`,
        footerHtml,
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

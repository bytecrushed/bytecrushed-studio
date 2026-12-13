import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { ensureSiteRunning } from '../../core/preview-system/index.js';
import { getProjectDir } from '../../core/project-manager/index.js';

const RESERVED_PREFIXES = new Set(['api', 'assets', 'health', 'favicon.ico', 'robots.txt']);

function buildClientPrefixShim(prefix) {
  const safePrefix = JSON.stringify(prefix);
  return `<script data-bc-prefix-shim>(function(){var P=${safePrefix};window.__bcPrefix=P;function rw(u){if(typeof u!=='string')return u;if(u.startsWith('/')&&!u.startsWith('//')&&u!==P&&!u.startsWith(P+'/'))return P+u;return u;}window.__bcUrl=rw;var origFetch=window.fetch;if(origFetch){window.fetch=function(input,init){if(typeof input==='string')return origFetch.call(this,rw(input),init);if(input&&typeof input.url==='string'){var raw=input.url;if(raw.startsWith(window.location.origin+'/')){var rel=raw.slice(window.location.origin.length);var next=rw(rel);if(next!==rel)return origFetch.call(this,new Request(window.location.origin+next,input),init);}}return origFetch.call(this,input,init);};}document.addEventListener('click',function(e){var a=e.target&&e.target.closest?e.target.closest('a[href]'):null;if(!a)return;var h=a.getAttribute('href');if(h&&h.startsWith('/')&&!h.startsWith('//')&&h!==P&&!h.startsWith(P+'/')){a.setAttribute('href',P+h);}},true);document.addEventListener('submit',function(e){var f=e.target;if(!f||!f.getAttribute)return;var act=f.getAttribute('action');if(act&&act.startsWith('/')&&!act.startsWith('//')&&act!==P&&!act.startsWith(P+'/')){f.setAttribute('action',P+act);}},true);})();</script>`;
}

function readRequestBody(req, maxBytes = 20 * 1024 * 1024) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.readableEnded) {
    return Promise.resolve(null);
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Request body too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export function rewriteHtmlForPrefix(html, prefix) {
  const slugNoSlash = prefix.replace(/^\/+/, '');
  const rewritten = html.replace(
    /\b(href|src|action)=(["'])\/(?!\/)([^"']*)\2/gi,
    (match, attr, quote, rest) => {
      if (rest === slugNoSlash || rest.startsWith(`${slugNoSlash}/`)) {
        return match;
      }
      return `${attr}=${quote}${prefix}/${rest}${quote}`;
    }
  );
  const shim = buildClientPrefixShim(prefix);
  if (/<head[^>]*>/i.test(rewritten)) {
    return rewritten.replace(/<head[^>]*>/i, (tag) => `${tag}\n  ${shim}`);
  }
  return `${shim}\n${rewritten}`;
}

function rewriteLocationHeader(location, prefix) {
  if (!location || typeof location !== 'string') return location;
  if (location.startsWith('/') && !location.startsWith('//') && location !== prefix && !location.startsWith(`${prefix}/`)) {
    return `${prefix}${location}`;
  }
  return location;
}

function rewriteSetCookieHeaders(cookies, prefix) {
  if (!cookies) return cookies;
  const list = Array.isArray(cookies) ? cookies : [cookies];
  return list.map((cookie) =>
    String(cookie).replace(/;\s*Path=\/(?=;|$)/i, `; Path=${prefix}`)
  );
}

/**
 * Unified Preview & Staging Host middleware.
 * Automatically hosts every website project at /<slug>/ on the same Studio address,
 * auto-starting the site process on demand and rewriting root-relative paths, cookies,
 * redirects, and fetch calls so clients can browse live sites before adding a custom domain.
 */
export function createSiteHostProxy() {
  return async function siteHostProxyMiddleware(req, res, next) {
    const match = req.path.match(/^\/([a-z0-9][a-z0-9-]*)(\/.*)?$/i);
    if (!match) return next();

    const slug = match[1];
    if (RESERVED_PREFIXES.has(slug.toLowerCase())) return next();

    let projectDir;
    try {
      projectDir = getProjectDir(slug);
    } catch {
      return next();
    }

    if (!fs.existsSync(path.join(projectDir, 'project.json'))) {
      return next();
    }

    const prefix = `/${slug}`;
    const restPath = match[2] || '';

    // Redirect bare /<slug> -> /<slug>/ so relative URLs and path-scoped cookies work consistently
    if (!restPath && (req.method === 'GET' || req.method === 'HEAD')) {
      const qsIndex = req.originalUrl.indexOf('?');
      const qs = qsIndex >= 0 ? req.originalUrl.slice(qsIndex) : '';
      res.writeHead(302, { Location: `${prefix}/${qs}` });
      return res.end();
    }

    // Buffer request body BEFORE awaiting cold-start site boot so POST bodies (e.g. owner login) are never lost
    let bufferedBody = null;
    try {
      bufferedBody = await readRequestBody(req);
    } catch (err) {
      res.status(413).send(`<h1>Request Error</h1><pre>${err.message}</pre>`);
      return;
    }

    let site;
    try {
      site = await ensureSiteRunning(slug);
    } catch (err) {
      res.status(502).send(`<h1>Failed to start site "${slug}"</h1><pre>${err.message}</pre>`);
      return;
    }

    const qsIndex = req.originalUrl.indexOf('?');
    const qs = qsIndex >= 0 ? req.originalUrl.slice(qsIndex) : '';
    const targetPath = `${restPath || '/'}${qs}`;

    const forwardHeaders = { ...req.headers };
    delete forwardHeaders['accept-encoding']; // receive uncompressed HTML for clean prefix rewriting
    delete forwardHeaders['transfer-encoding'];
    if (bufferedBody !== null) {
      forwardHeaders['content-length'] = String(bufferedBody.length);
    }
    forwardHeaders.host = `127.0.0.1:${site.port}`;
    forwardHeaders['x-forwarded-host'] = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
    forwardHeaders['x-forwarded-proto'] = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    forwardHeaders['x-forwarded-prefix'] = prefix;

    const proxyReq = http.request(
      {
        hostname: '127.0.0.1',
        port: site.port,
        method: req.method,
        path: targetPath,
        headers: forwardHeaders
      },
      (proxyRes) => {
        const outHeaders = { ...proxyRes.headers };
        if (outHeaders.location) {
          outHeaders.location = rewriteLocationHeader(outHeaders.location, prefix);
        }
        if (outHeaders['set-cookie']) {
          outHeaders['set-cookie'] = rewriteSetCookieHeaders(outHeaders['set-cookie'], prefix);
        }

        const contentType = String(outHeaders['content-type'] || '').toLowerCase();
        if (contentType.includes('text/html')) {
          const chunks = [];
          proxyRes.on('data', (chunk) => chunks.push(chunk));
          proxyRes.on('end', () => {
            const html = Buffer.concat(chunks).toString('utf8');
            const rewritten = rewriteHtmlForPrefix(html, prefix);
            const buf = Buffer.from(rewritten, 'utf8');
            delete outHeaders['content-length'];
            delete outHeaders['transfer-encoding'];
            outHeaders['content-length'] = String(buf.length);
            res.writeHead(proxyRes.statusCode || 200, outHeaders);
            res.end(buf);
          });
          return;
        }

        res.writeHead(proxyRes.statusCode || 200, outHeaders);
        proxyRes.pipe(res);
      }
    );

    proxyReq.on('error', (err) => {
      if (!res.headersSent) {
        res.status(502).send(`<h1>Site Proxy Error</h1><pre>${err.message}</pre>`);
      } else {
        res.end();
      }
    });

    if (bufferedBody !== null) {
      proxyReq.end(bufferedBody);
    } else {
      proxyReq.end();
    }
  };
}

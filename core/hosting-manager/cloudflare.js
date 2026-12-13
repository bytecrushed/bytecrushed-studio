import { execFile, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  CONFIG_DIR,
  ROOT_DIR,
  ensureDir,
  getStudioConfig,
  logError,
  logInfo,
  readJson,
  writeJson
} from '../configuration/index.js';
import { listProjects } from '../project-manager/index.js';

const execFileAsync = promisify(execFile);

const HOSTING_CONFIG_FILE = path.join(CONFIG_DIR, 'hosting.json');
const RUNTIME_BIN_DIR = path.join(ROOT_DIR, '.studio-runtime', 'bin');

let tunnelRuntime = null; // { process, pid, startedAt, connected, tunnelId, logs }

function defaultProviderConfig() {
  return {
    serverName: `Server 01 — ${os.hostname()}`,
    provider: 'cloudflare-tunnel',
    cloudflare: {
      studioDomain: '',
      accountId: '',
      apiToken: '',
      tunnelId: '',
      tunnelName: 'bytecrushed-studio',
      tunnelToken: '',
      verifiedAt: null,
      lastSyncedAt: null
    },
    resend: {
      fromEmail: 'noreply@bytecrushed.com',
      apiKey: '',
      apiUrl: 'https://api.resend.com/emails'
    },
    stripe: {
      secretKey: '',
      webhookSecret: '',
      currency: 'gbp',
      apiUrl: 'https://api.stripe.com/v1',
      accountName: '',
      mode: '',
      verifiedAt: null
    }
  };
}

export function getRawProviderConfig() {
  const stored = readJson(HOSTING_CONFIG_FILE, null);
  const def = defaultProviderConfig();
  if (!stored) return def;
  return {
    ...def,
    ...stored,
    cloudflare: {
      ...def.cloudflare,
      ...(stored.cloudflare || {})
    },
    resend: {
      ...def.resend,
      ...(stored.resend || {})
    },
    stripe: {
      ...def.stripe,
      ...(stored.stripe || {})
    }
  };
}

export function saveRawProviderConfig(next) {
  writeJson(HOSTING_CONFIG_FILE, next);
  return next;
}

function detectStripeMode(secretKey) {
  const key = String(secretKey || '').trim();
  if (key.startsWith('sk_live_') || key.startsWith('rk_live_')) return 'live';
  if (key.startsWith('sk_test_') || key.startsWith('rk_test_')) return 'test';
  return key ? 'custom' : '';
}

export function sanitizeProviderConfig(cfg) {
  const cf = cfg.cloudflare || {};
  const rs = cfg.resend || {};
  const st = cfg.stripe || {};
  return {
    serverName: cfg.serverName,
    provider: cfg.provider || 'cloudflare-tunnel',
    cloudflare: {
      studioDomain: cleanDomain(cf.studioDomain || ''),
      accountId: cf.accountId || '',
      hasApiToken: Boolean(cf.apiToken),
      tunnelId: cf.tunnelId || '',
      tunnelName: cf.tunnelName || 'bytecrushed-studio',
      hasTunnelToken: Boolean(cf.tunnelToken),
      tunnelTarget: cf.tunnelId ? `${cf.tunnelId}.cfargotunnel.com` : '',
      verifiedAt: cf.verifiedAt || null,
      lastSyncedAt: cf.lastSyncedAt || null
    },
    resend: {
      fromEmail: rs.fromEmail || 'noreply@bytecrushed.com',
      apiUrl: rs.apiUrl || 'https://api.resend.com/emails',
      hasApiKey: Boolean(rs.apiKey)
    },
    stripe: {
      hasSecretKey: Boolean(st.secretKey),
      hasWebhookSecret: Boolean(st.webhookSecret),
      currency: (st.currency || 'gbp').toLowerCase(),
      apiUrl: st.apiUrl || 'https://api.stripe.com/v1',
      accountName: st.accountName || '',
      mode: detectStripeMode(st.secretKey) || st.mode || '',
      verifiedAt: st.verifiedAt || null
    }
  };
}

export function updateProviderConfig(updates = {}) {
  const current = getRawProviderConfig();
  const cfIn = updates.cloudflare || {};
  const rsIn = updates.resend || {};
  const stIn = updates.stripe || {};
  const nextStripeKey = stIn.secretKey ? String(stIn.secretKey).trim() : current.stripe.secretKey;
  const next = {
    ...current,
    serverName: updates.serverName !== undefined ? String(updates.serverName).trim() || current.serverName : current.serverName,
    provider: updates.provider === 'nginx' ? 'nginx' : 'cloudflare-tunnel',
    cloudflare: {
      ...current.cloudflare,
      studioDomain:
        cfIn.studioDomain !== undefined
          ? cleanDomain(cfIn.studioDomain)
          : cleanDomain(current.cloudflare.studioDomain || ''),
      accountId: cfIn.accountId !== undefined ? String(cfIn.accountId).trim() : current.cloudflare.accountId,
      apiToken: cfIn.apiToken ? String(cfIn.apiToken).trim() : current.cloudflare.apiToken,
      tunnelId: cfIn.tunnelId !== undefined ? String(cfIn.tunnelId).trim() : current.cloudflare.tunnelId,
      tunnelName: cfIn.tunnelName !== undefined ? String(cfIn.tunnelName).trim() || 'bytecrushed-studio' : current.cloudflare.tunnelName,
      tunnelToken: cfIn.tunnelToken ? String(cfIn.tunnelToken).trim() : current.cloudflare.tunnelToken
    },
    resend: {
      ...current.resend,
      fromEmail:
        rsIn.fromEmail !== undefined
          ? String(rsIn.fromEmail).trim() || 'noreply@bytecrushed.com'
          : current.resend.fromEmail,
      apiUrl:
        rsIn.apiUrl !== undefined
          ? String(rsIn.apiUrl).trim() || 'https://api.resend.com/emails'
          : current.resend.apiUrl,
      apiKey: rsIn.apiKey ? String(rsIn.apiKey).trim() : current.resend.apiKey
    },
    stripe: {
      ...current.stripe,
      secretKey: stIn.clearSecretKey ? '' : nextStripeKey,
      webhookSecret: stIn.clearWebhookSecret
        ? ''
        : stIn.webhookSecret
          ? String(stIn.webhookSecret).trim()
          : current.stripe.webhookSecret,
      currency:
        stIn.currency !== undefined
          ? String(stIn.currency).trim().toLowerCase() || 'gbp'
          : current.stripe.currency || 'gbp',
      apiUrl:
        stIn.apiUrl !== undefined
          ? String(stIn.apiUrl).trim().replace(/\/+$/, '') || 'https://api.stripe.com/v1'
          : current.stripe.apiUrl || 'https://api.stripe.com/v1',
      mode: detectStripeMode(stIn.clearSecretKey ? '' : nextStripeKey),
      verifiedAt: stIn.secretKey || stIn.clearSecretKey ? null : current.stripe.verifiedAt,
      accountName: stIn.clearSecretKey ? '' : current.stripe.accountName
    }
  };
  saveRawProviderConfig(next);
  return sanitizeProviderConfig(next);
}

export function getGlobalResendEnv() {
  const { resend = {} } = getRawProviderConfig();
  return {
    ...(resend.apiKey ? { RESEND_API_KEY: resend.apiKey } : {}),
    ...(resend.fromEmail ? { RESEND_FROM_EMAIL: resend.fromEmail } : {}),
    ...(resend.apiUrl ? { RESEND_API_URL: resend.apiUrl } : {})
  };
}

export function getGlobalStripeEnv() {
  const { stripe = {} } = getRawProviderConfig();
  return {
    ...(stripe.secretKey ? { STRIPE_SECRET_KEY: stripe.secretKey } : {}),
    ...(stripe.webhookSecret ? { STRIPE_WEBHOOK_SECRET: stripe.webhookSecret } : {}),
    ...(stripe.currency ? { STRIPE_CURRENCY: String(stripe.currency).toLowerCase() } : {}),
    ...(stripe.apiUrl ? { STRIPE_API_URL: String(stripe.apiUrl).replace(/\/+$/, '') } : {})
  };
}

export async function verifyStripeCredentials() {
  const cfg = getRawProviderConfig();
  const secretKey = cfg.stripe?.secretKey || process.env.STRIPE_SECRET_KEY || '';
  const apiUrl = (cfg.stripe?.apiUrl || process.env.STRIPE_API_URL || 'https://api.stripe.com/v1').replace(/\/+$/, '');
  if (!secretKey) {
    throw new Error('Global Stripe Secret Key is not configured yet');
  }

  const resp = await fetch(`${apiUrl}/account`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${secretKey}`
    }
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data?.error?.message || `Stripe API error (${resp.status})`);
  }

  const accountName =
    data.business_profile?.name ||
    data.settings?.dashboard?.display_name ||
    data.email ||
    data.id ||
    'Stripe Account';
  const mode = detectStripeMode(secretKey) || (data.livemode ? 'live' : 'test');

  cfg.stripe = {
    ...cfg.stripe,
    accountName,
    mode,
    verifiedAt: new Date().toISOString()
  };
  saveRawProviderConfig(cfg);
  logInfo(`Verified global Stripe account "${accountName}" (${mode})`);
  return {
    verified: true,
    accountId: data.id || null,
    accountName,
    mode,
    defaultCurrency: data.default_currency || cfg.stripe.currency || 'gbp'
  };
}

export async function sendTestResendEmail(to) {
  const recipient = String(to || '').trim();
  if (!recipient || !recipient.includes('@')) {
    throw new Error('A valid recipient email address is required');
  }
  const { resend = {} } = getRawProviderConfig();
  const apiKey = resend.apiKey || process.env.RESEND_API_KEY || '';
  const from = resend.fromEmail || process.env.RESEND_FROM_EMAIL || 'noreply@bytecrushed.com';
  const endpoint = resend.apiUrl || process.env.RESEND_API_URL || 'https://api.resend.com/emails';

  if (!apiKey) {
    throw new Error('Global Resend API Key is not configured yet');
  }

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from,
      to: [recipient],
      subject: 'ByteCrushed Studio — Test Email',
      text: `This is a test email from ByteCrushed Studio (${from}) confirming your global Resend configuration works.`,
      html: `<p>This is a test email from <strong>ByteCrushed Studio</strong> (<code>${from}</code>) confirming your global Resend configuration works.</p>`
    })
  });
  const out = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(out.message || out.error || `Resend API error (${resp.status})`);
  }
  return { sent: true, id: out.id || null, from, to: recipient };
}

// --- Zero-OS-Dependency cloudflared Binary Management ---

function getPlatformAssetName() {
  const platform = process.platform;
  const arch = process.arch;
  if (platform === 'linux') {
    if (arch === 'x64') return { asset: 'cloudflared-linux-amd64', binName: 'cloudflared' };
    if (arch === 'arm64') return { asset: 'cloudflared-linux-arm64', binName: 'cloudflared' };
    if (arch === 'arm') return { asset: 'cloudflared-linux-arm', binName: 'cloudflared' };
  }
  if (platform === 'darwin') {
    if (arch === 'arm64') return { asset: 'cloudflared-darwin-arm64.tgz', binName: 'cloudflared', tgz: true };
    if (arch === 'x64') return { asset: 'cloudflared-darwin-amd64.tgz', binName: 'cloudflared', tgz: true };
  }
  if (platform === 'win32' && arch === 'x64') {
    return { asset: 'cloudflared-windows-amd64.exe', binName: 'cloudflared.exe' };
  }
  return null;
}

export async function detectCloudflaredBinary() {
  const binName = process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared';
  const candidates = [
    path.join(RUNTIME_BIN_DIR, binName),
    path.join(ROOT_DIR, 'node_modules', '.bin', binName),
    path.join(ROOT_DIR, 'node_modules', 'cloudflared', 'bin', binName)
  ];

  for (const cand of candidates) {
    if (fs.existsSync(cand)) {
      let version = '';
      try {
        const { stdout } = await execFileAsync(cand, ['--version'], { timeout: 4000 });
        version = stdout.trim().split('\n')[0];
      } catch {
        // binary exists even if version probe failed
      }
      return { installed: true, path: cand, managed: cand.startsWith(RUNTIME_BIN_DIR), version };
    }
  }

  // Fallback check on system PATH
  try {
    const { stdout } = await execFileAsync('cloudflared', ['--version'], { timeout: 4000 });
    return {
      installed: true,
      path: 'cloudflared',
      managed: false,
      version: stdout.trim().split('\n')[0]
    };
  } catch {
    return { installed: false, path: null, managed: false, version: '' };
  }
}

export async function installCloudflaredBinary() {
  const info = getPlatformAssetName();
  if (!info) {
    throw new Error(`Unsupported platform/architecture (${process.platform}/${process.arch}) for automatic cloudflared download`);
  }

  ensureDir(RUNTIME_BIN_DIR);
  const url = `https://github.com/cloudflare/cloudflared/releases/latest/download/${info.asset}`;
  logInfo(`Downloading cloudflared connector from ${url}`);

  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) {
    throw new Error(`Failed to download cloudflared (${res.status} ${res.statusText})`);
  }

  const buf = Buffer.from(await res.arrayBuffer());
  const targetPath = path.join(RUNTIME_BIN_DIR, info.binName);

  if (info.tgz) {
    const tmpArchive = path.join(RUNTIME_BIN_DIR, info.asset);
    fs.writeFileSync(tmpArchive, buf);
    await execFileAsync('tar', ['-xzf', tmpArchive, '-C', RUNTIME_BIN_DIR]);
    fs.rmSync(tmpArchive, { force: true });
  } else {
    fs.writeFileSync(targetPath, buf);
  }

  if (process.platform !== 'win32') {
    fs.chmodSync(targetPath, 0o755);
  }

  const detected = await detectCloudflaredBinary();
  logInfo(`Installed managed cloudflared connector at ${targetPath}`, { version: detected.version });
  return detected;
}

// --- Direct Cloudflare REST API (Built-in Node fetch, zero SDKs) ---

function getCloudflareApiBase() {
  return (process.env.CLOUDFLARE_API_BASE || 'https://api.cloudflare.com/client/v4').replace(/\/$/, '');
}

async function cfApi(endpoint, { method = 'GET', body = null, token = null } = {}) {
  const cfg = getRawProviderConfig();
  const apiToken = token || cfg.cloudflare.apiToken;
  if (!apiToken) {
    throw new Error('Cloudflare API Token is not configured');
  }

  const res = await fetch(`${getCloudflareApiBase()}${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    const errMsg =
      (Array.isArray(data.errors) && data.errors.map((e) => e.message).filter(Boolean).join('; ')) ||
      data.message ||
      `Cloudflare API error (${res.status})`;
    throw new Error(errMsg);
  }
  return data.result;
}

export async function verifyCloudflareCredentials() {
  const cfg = getRawProviderConfig();
  const verifyRes = await cfApi('/user/tokens/verify');
  cfg.cloudflare.verifiedAt = new Date().toISOString();
  saveRawProviderConfig(cfg);

  let tunnels = [];
  if (cfg.cloudflare.accountId) {
    try {
      const list = await cfApi(`/accounts/${encodeURIComponent(cfg.cloudflare.accountId)}/cfd_tunnel?is_deleted=false`);
      tunnels = (Array.isArray(list) ? list : []).map((t) => ({
        id: t.id,
        name: t.name,
        status: t.status || 'inactive',
        createdAt: t.created_at || null
      }));
    } catch (err) {
      logError('Could not list Cloudflare tunnels during verification', err);
    }
  }

  return {
    verified: true,
    tokenStatus: verifyRes?.status || 'active',
    verifiedAt: cfg.cloudflare.verifiedAt,
    tunnels
  };
}

export async function provisionCloudflareTunnel({ name } = {}) {
  const cfg = getRawProviderConfig();
  const accountId = cfg.cloudflare.accountId;
  if (!accountId) throw new Error('Cloudflare Account ID is required to provision a tunnel');

  const tunnelName = String(name || cfg.cloudflare.tunnelName || 'bytecrushed-studio').trim();
  const tunnelSecret = crypto.randomBytes(32).toString('base64');

  const created = await cfApi(`/accounts/${encodeURIComponent(accountId)}/cfd_tunnel`, {
    method: 'POST',
    body: {
      name: tunnelName,
      tunnel_secret: tunnelSecret,
      config_src: 'cloudflare'
    }
  });

  const tunnelId = created?.id;
  if (!tunnelId) throw new Error('Cloudflare did not return a tunnel ID');

  let tunnelToken = created?.token || '';
  if (!tunnelToken) {
    const tokenRes = await cfApi(
      `/accounts/${encodeURIComponent(accountId)}/cfd_tunnel/${encodeURIComponent(tunnelId)}/token`
    );
    tunnelToken = typeof tokenRes === 'string' ? tokenRes : tokenRes?.token || '';
  }

  cfg.cloudflare.tunnelId = tunnelId;
  cfg.cloudflare.tunnelName = created?.name || tunnelName;
  if (tunnelToken) cfg.cloudflare.tunnelToken = tunnelToken;
  saveRawProviderConfig(cfg);

  logInfo(`Provisioned Cloudflare Tunnel "${cfg.cloudflare.tunnelName}" (${tunnelId})`);
  return {
    tunnelId,
    tunnelName: cfg.cloudflare.tunnelName,
    tunnelTarget: `${tunnelId}.cfargotunnel.com`,
    hasTunnelToken: Boolean(cfg.cloudflare.tunnelToken),
    provider: sanitizeProviderConfig(cfg)
  };
}

export async function selectCloudflareTunnel(tunnelId) {
  const cfg = getRawProviderConfig();
  const accountId = cfg.cloudflare.accountId;
  if (!accountId) throw new Error('Cloudflare Account ID is required');
  if (!tunnelId) throw new Error('Tunnel ID is required');

  const tunnel = await cfApi(
    `/accounts/${encodeURIComponent(accountId)}/cfd_tunnel/${encodeURIComponent(tunnelId)}`
  );
  const tokenRes = await cfApi(
    `/accounts/${encodeURIComponent(accountId)}/cfd_tunnel/${encodeURIComponent(tunnelId)}/token`
  );
  const tunnelToken = typeof tokenRes === 'string' ? tokenRes : tokenRes?.token || '';

  cfg.cloudflare.tunnelId = tunnel?.id || tunnelId;
  cfg.cloudflare.tunnelName = tunnel?.name || cfg.cloudflare.tunnelName;
  if (tunnelToken) cfg.cloudflare.tunnelToken = tunnelToken;
  saveRawProviderConfig(cfg);

  return {
    tunnelId: cfg.cloudflare.tunnelId,
    tunnelName: cfg.cloudflare.tunnelName,
    tunnelTarget: `${cfg.cloudflare.tunnelId}.cfargotunnel.com`,
    hasTunnelToken: Boolean(cfg.cloudflare.tunnelToken),
    provider: sanitizeProviderConfig(cfg)
  };
}

// --- Multi-Site Hostname Normalization, Ingress Rules & DNS Records ---

export function cleanDomain(input) {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/\.+$/, '');
}

export function getRootDomain(hostname) {
  const clean = cleanDomain(hostname);
  const parts = clean.split('.').filter(Boolean);
  if (parts.length <= 2) return clean;
  // Handle common two-part public suffixes (.co.uk, .org.uk, .com.au, etc.)
  const lastTwo = parts.slice(-2).join('.');
  const twoPartTlds = new Set(['co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'com.au', 'net.au', 'co.nz', 'co.za', 'com.br']);
  if (twoPartTlds.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return parts.slice(-2).join('.');
}

export function getProjectHostnames(hosting = {}) {
  const hostnames = [];
  const seen = new Set();
  const add = (raw) => {
    const d = cleanDomain(raw);
    if (!d || d.endsWith('.local') || d === 'localhost') return;
    if (!seen.has(d)) {
      seen.add(d);
      hostnames.push(d);
    }
  };

  const primary = cleanDomain(hosting.domain);
  if (primary && !primary.endsWith('.local') && primary !== 'localhost') {
    add(primary);
    if (hosting.includeWww !== false && !primary.startsWith('www.')) {
      const root = getRootDomain(primary);
      if (primary === root) {
        add(`www.${primary}`);
      }
    }
  }

  for (const extra of hosting.additionalDomains || []) {
    add(extra);
  }

  return hostnames;
}

export function generateDnsRecordsForHosting(hosting = {}, tunnelId = '') {
  const hostnames = getProjectHostnames(hosting);
  const target = tunnelId ? `${tunnelId}.cfargotunnel.com` : '<provision-tunnel-first>.cfargotunnel.com';

  return hostnames.map((fqdn) => {
    const root = getRootDomain(fqdn);
    const name = fqdn === root ? '@' : fqdn.slice(0, fqdn.length - root.length - 1);
    return {
      type: 'CNAME',
      name,
      fqdn,
      rootDomain: root,
      target,
      proxied: true,
      ttl: 'Auto'
    };
  });
}

export function getStudioAppPort() {
  return Number(process.env.PORT || getStudioConfig()?.port || 4100);
}

export function getStudioDnsRecords(cfg = getRawProviderConfig()) {
  const studioDomain = cleanDomain(cfg.cloudflare?.studioDomain || '');
  if (!studioDomain || studioDomain.endsWith('.local') || studioDomain === 'localhost') {
    return [];
  }
  return generateDnsRecordsForHosting(
    { domain: studioDomain, includeWww: false },
    cfg.cloudflare?.tunnelId || ''
  );
}

export function buildAllTunnelIngressRules() {
  const cfg = getRawProviderConfig();
  const studioDomain = cleanDomain(cfg.cloudflare?.studioDomain || '');
  const studioPort = getStudioAppPort();
  const projects = listProjects();
  const ingress = [];
  const siteRoutes = [];
  const seenHostnames = new Set();
  let studioRoute = null;

  if (studioDomain && !studioDomain.endsWith('.local') && studioDomain !== 'localhost') {
    seenHostnames.add(studioDomain);
    const service = `http://127.0.0.1:${studioPort}`;
    ingress.push({
      hostname: studioDomain,
      service
    });
    studioRoute = {
      hostname: studioDomain,
      port: studioPort,
      service
    };
  }

  for (const proj of projects) {
    const h = proj.hosting || {};
    if ((h.connectionMethod || 'cloudflare-tunnel') !== 'cloudflare-tunnel') continue;
    const port = Number(h.port || 4300);
    const hostnames = getProjectHostnames(h);
    if (hostnames.length === 0) continue;

    for (const hostname of hostnames) {
      if (seenHostnames.has(hostname)) continue;
      seenHostnames.add(hostname);
      ingress.push({
        hostname,
        service: `http://127.0.0.1:${port}`
      });
    }

    siteRoutes.push({
      slug: proj.slug,
      name: proj.name,
      port,
      hostnames
    });
  }

  ingress.push({ service: 'http_status:404' });
  return { ingress, siteRoutes, studioRoute };
}

export async function syncCloudflareTunnelIngress() {
  const cfg = getRawProviderConfig();
  const { accountId, tunnelId } = cfg.cloudflare;
  if (!accountId || !tunnelId) {
    throw new Error('Cloudflare Account ID and Tunnel ID must be configured before syncing routes');
  }

  const { ingress, siteRoutes, studioRoute } = buildAllTunnelIngressRules();
  await cfApi(
    `/accounts/${encodeURIComponent(accountId)}/cfd_tunnel/${encodeURIComponent(tunnelId)}/configurations`,
    {
      method: 'PUT',
      body: {
        config: { ingress }
      }
    }
  );

  cfg.cloudflare.lastSyncedAt = new Date().toISOString();
  saveRawProviderConfig(cfg);
  logInfo(`Synced ${ingress.length - 1} Cloudflare Tunnel hostname route(s) to tunnel ${tunnelId}`);

  return {
    synced: true,
    tunnelId,
    routeCount: ingress.length - 1,
    ingress,
    studioRoute,
    siteRoutes,
    lastSyncedAt: cfg.cloudflare.lastSyncedAt
  };
}

export async function autoConfigureCloudflareDns(hosting = {}) {
  const cfg = getRawProviderConfig();
  const tunnelId = cfg.cloudflare.tunnelId;
  if (!tunnelId) {
    throw new Error('Provision or select a Cloudflare Tunnel before creating DNS records');
  }

  const records = generateDnsRecordsForHosting(hosting, tunnelId);
  if (records.length === 0) {
    throw new Error('Enter a public domain name (not .local) before configuring DNS');
  }

  const zoneCache = new Map();
  const results = [];

  for (const rec of records) {
    let zoneId = zoneCache.get(rec.rootDomain);
    if (!zoneId) {
      const zones = await cfApi(`/zones?name=${encodeURIComponent(rec.rootDomain)}`);
      const zone = Array.isArray(zones) ? zones[0] : null;
      if (!zone?.id) {
        throw new Error(
          `Zone "${rec.rootDomain}" was not found in this Cloudflare account. Add the DNS records manually at your domain registrar.`
        );
      }
      zoneId = zone.id;
      zoneCache.set(rec.rootDomain, zoneId);
    }

    const existingList = await cfApi(
      `/zones/${encodeURIComponent(zoneId)}/dns_records?name=${encodeURIComponent(rec.fqdn)}`
    );
    const existing = Array.isArray(existingList)
      ? existingList.find((r) => r.type === 'CNAME' || r.type === 'A' || r.type === 'AAAA')
      : null;

    if (existing && existing.type === 'CNAME') {
      await cfApi(`/zones/${encodeURIComponent(zoneId)}/dns_records/${encodeURIComponent(existing.id)}`, {
        method: 'PUT',
        body: {
          type: 'CNAME',
          name: rec.fqdn,
          content: rec.target,
          proxied: true,
          ttl: 1
        }
      });
      results.push({ ...rec, action: 'updated', status: 'configured' });
    } else {
      await cfApi(`/zones/${encodeURIComponent(zoneId)}/dns_records`, {
        method: 'POST',
        body: {
          type: 'CNAME',
          name: rec.fqdn,
          content: rec.target,
          proxied: true,
          ttl: 1
        }
      });
      results.push({ ...rec, action: 'created', status: 'configured' });
    }
  }

  return { ok: true, records: results };
}

export async function checkDnsRecordsStatus(hosting = {}, tunnelId = '') {
  const records = generateDnsRecordsForHosting(hosting, tunnelId);
  if (records.length === 0) {
    return { status: 'not-configured', checkedAt: new Date().toISOString(), records: [] };
  }

  const expectedTarget = tunnelId ? `${tunnelId}.cfargotunnel.com` : '';
  const checked = [];

  for (const rec of records) {
    let recordStatus = 'pending';
    let observed = [];
    let detail = 'Awaiting DNS record';

    try {
      const cnames = await dns.resolveCname(rec.fqdn);
      observed = cnames;
      if (
        expectedTarget &&
        cnames.some((c) => cleanDomain(c) === cleanDomain(expectedTarget))
      ) {
        recordStatus = 'verified';
        detail = `CNAME points to ${expectedTarget}`;
      } else if (cnames.length > 0) {
        detail = `Points to ${cnames[0]} (expected ${expectedTarget || 'tunnel target'})`;
      }
    } catch {
      // Cloudflare proxied CNAME records can flatten to A/AAAA at lookup time.
      // Only treat A/AAAA resolution as "verified" when we cannot confirm a tunnel target,
      // or when the hostname is actually a Cloudflare-proxied record we cannot distinguish here.
      // If an expected tunnel CNAME target exists but DNS resolves to unrelated A records,
      // report it as misconfigured so the UI doesn't claim the tunnel is working.
      try {
        const addrs = await dns.resolve4(rec.fqdn);
        if (addrs.length > 0) {
          observed = addrs;
          if (expectedTarget) {
            recordStatus = 'misconfigured';
            detail = `Resolves to ${addrs[0]} (expected CNAME to ${expectedTarget}). Update the DNS record at your domain provider.`;
          } else {
            recordStatus = 'verified';
            detail = `Resolves live (${addrs[0]})`;
          }
        }
      } catch {
        try {
          const addrs6 = await dns.resolve6(rec.fqdn);
          if (addrs6.length > 0) {
            observed = addrs6;
            if (expectedTarget) {
              recordStatus = 'misconfigured';
              detail = `Resolves to ${addrs6[0]} (expected CNAME to ${expectedTarget}). Update the DNS record at your domain provider.`;
            } else {
              recordStatus = 'verified';
              detail = `Resolves live (${addrs6[0]})`;
            }
          }
        } catch {
          detail = 'No DNS record found yet';
        }
      }
    }

    checked.push({ ...rec, status: recordStatus, observed, detail });
  }

  const allVerified = checked.length > 0 && checked.every((r) => r.status === 'verified');
  return {
    status: allVerified ? 'connected' : 'awaiting-dns',
    checkedAt: new Date().toISOString(),
    records: checked
  };
}

// --- Managed cloudflared Tunnel Connector Process ---

export function getTunnelProcessStatus() {
  if (!tunnelRuntime || tunnelRuntime.process.killed) {
    return {
      running: false,
      connected: false,
      pid: null,
      startedAt: null,
      tunnelId: getRawProviderConfig().cloudflare.tunnelId || '',
      logs: tunnelRuntime?.logs || []
    };
  }
  return {
    running: true,
    connected: tunnelRuntime.connected,
    pid: tunnelRuntime.pid,
    startedAt: tunnelRuntime.startedAt,
    tunnelId: tunnelRuntime.tunnelId,
    logs: tunnelRuntime.logs
  };
}

export async function startCloudflareTunnel({ restart = false } = {}) {
  const cfg = getRawProviderConfig();
  const token = cfg.cloudflare.tunnelToken;
  if (!token) {
    throw new Error('Tunnel connector token is missing. Configure your Cloudflare credentials first.');
  }

  if (tunnelRuntime && !tunnelRuntime.process.killed) {
    if (!restart && tunnelRuntime.token === token) {
      return getTunnelProcessStatus();
    }
    stopCloudflareTunnel();
  }

  let binary = await detectCloudflaredBinary();
  if (!binary.installed || !binary.path) {
    logInfo('cloudflared binary missing; downloading automatically...');
    binary = await installCloudflaredBinary();
  }

  const logs = [];
  const child = spawn(binary.path, ['tunnel', '--no-autoupdate', 'run', '--token', token], {
    stdio: ['ignore', 'pipe', 'pipe']
  });

  const entry = {
    process: child,
    pid: child.pid,
    startedAt: new Date().toISOString(),
    connected: false,
    tunnelId: cfg.cloudflare.tunnelId || '',
    token,
    logs
  };
  tunnelRuntime = entry;

  const onChunk = (chunk) => {
    const lines = chunk.toString().split('\n').filter(Boolean);
    for (const line of lines) {
      logs.push(line);
      if (logs.length > 120) logs.shift();
      if (line.includes('Registered tunnel connection') || line.includes('Connection registered')) {
        entry.connected = true;
      }
    }
  };

  child.stdout.on('data', onChunk);
  child.stderr.on('data', onChunk);
  child.on('exit', (code) => {
    logInfo(`Cloudflare Tunnel connector exited with code ${code}`);
    entry.connected = false;
    if (tunnelRuntime === entry) {
      tunnelRuntime = { ...entry, process: { killed: true } };
    }
  });

  // Give the connector a brief moment to report immediate startup errors or connect
  for (let i = 0; i < 6; i += 1) {
    await new Promise((r) => setTimeout(r, 250));
    if (child.exitCode !== null) {
      throw new Error(
        `Cloudflare Tunnel connector exited immediately (${child.exitCode}). Logs: ${logs.slice(-5).join(' | ')}`
      );
    }
    if (entry.connected) break;
  }

  logInfo(`Started Cloudflare Tunnel connector (PID ${child.pid})`);
  return getTunnelProcessStatus();
}

export function stopCloudflareTunnel() {
  if (!tunnelRuntime || tunnelRuntime.process.killed) {
    return { running: false, connected: false, stopped: false };
  }
  try {
    tunnelRuntime.process.kill('SIGTERM');
  } catch {
    // ignore
  }
  tunnelRuntime.connected = false;
  return { running: false, connected: false, stopped: true };
}

export async function checkStudioDnsStatus() {
  const cfg = getRawProviderConfig();
  const studioDomain = cleanDomain(cfg.cloudflare?.studioDomain || '');
  if (!studioDomain) {
    throw new Error('Enter a Studio App Domain first before checking DNS.');
  }
  return checkDnsRecordsStatus(
    { domain: studioDomain, includeWww: false },
    cfg.cloudflare?.tunnelId || ''
  );
}

export async function configureAndConnectCloudflare(updates = {}) {
  updateProviderConfig({
    ...(updates.serverName !== undefined ? { serverName: updates.serverName } : {}),
    cloudflare: updates.cloudflare || {}
  });

  const cfg = getRawProviderConfig();
  const accountId = String(cfg.cloudflare?.accountId || '').trim();
  const apiToken = String(cfg.cloudflare?.apiToken || '').trim();
  if (!accountId || !apiToken) {
    throw new Error('Both Cloudflare Account ID and Cloudflare API Token are required.');
  }

  // 1. Verify API token & list active tunnels on the account
  try {
    await cfApi('/user/tokens/verify');
  } catch {
    // Account-scoped API tokens may not respond to /user/tokens/verify, which is fine —
    // the account tunnel query right below authoritatively validates both Account ID and token permissions.
  }

  const rawTunnels = await cfApi(
    `/accounts/${encodeURIComponent(accountId)}/cfd_tunnel?is_deleted=false`
  );
  const tunnels = Array.isArray(rawTunnels) ? rawTunnels : [];
  cfg.cloudflare.verifiedAt = new Date().toISOString();
  saveRawProviderConfig(cfg);

  // 2. Reuse existing tunnel (matching saved tunnelId or tunnelName) or provision one automatically
  const desiredName = String(cfg.cloudflare?.tunnelName || 'bytecrushed-studio').trim() || 'bytecrushed-studio';
  const existing =
    (cfg.cloudflare?.tunnelId && tunnels.find((t) => t.id === cfg.cloudflare.tunnelId)) ||
    tunnels.find((t) => String(t.name || '').toLowerCase() === desiredName.toLowerCase()) ||
    null;

  if (existing?.id) {
    await selectCloudflareTunnel(existing.id);
  } else {
    await provisionCloudflareTunnel({ name: desiredName });
  }

  // 3. Push ingress rules (Studio App Domain -> local Studio port + all client websites)
  await syncCloudflareTunnelIngress();

  // 4. Best-effort automatic Cloudflare DNS record creation if token has Zone DNS permissions
  let dnsAutoConfigured = null;
  const freshCfg = getRawProviderConfig();
  const studioDomain = cleanDomain(freshCfg.cloudflare?.studioDomain || '');
  if (studioDomain && !studioDomain.endsWith('.local') && studioDomain !== 'localhost') {
    try {
      const dnsRes = await autoConfigureCloudflareDns({ domain: studioDomain, includeWww: false });
      dnsAutoConfigured = { ok: true, records: dnsRes.records || [] };
    } catch (err) {
      dnsAutoConfigured = { ok: false, reason: err.message };
    }
  }

  // 5. Ensure cloudflared binary is installed and tunnel daemon is running
  await startCloudflareTunnel();

  const status = await getCloudflareProviderStatus();
  return {
    ...status,
    dnsAutoConfigured
  };
}

export function ensureCloudflareTunnelOnBoot() {
  const cfg = getRawProviderConfig();
  if (!cfg.cloudflare?.tunnelToken) return;

  (async () => {
    if (cfg.cloudflare.accountId && cfg.cloudflare.apiToken && cfg.cloudflare.tunnelId) {
      try {
        await syncCloudflareTunnelIngress();
      } catch (err) {
        logError('Could not sync Cloudflare Tunnel routes on startup', err);
      }
    }
    try {
      await startCloudflareTunnel();
    } catch (err) {
      logError('Could not auto-start Cloudflare Tunnel on startup', err);
    }
  })();
}

export async function getCloudflareProviderStatus() {
  const cfg = getRawProviderConfig();
  const binary = await detectCloudflaredBinary();
  const connector = getTunnelProcessStatus();
  const { ingress, siteRoutes, studioRoute } = buildAllTunnelIngressRules();
  const studioDnsRecords = getStudioDnsRecords(cfg);

  return {
    provider: sanitizeProviderConfig(cfg),
    connectorBinary: binary,
    tunnelProcess: connector,
    studioRoute,
    studioDnsRecords,
    siteRoutes,
    ingressPreview: ingress
  };
}

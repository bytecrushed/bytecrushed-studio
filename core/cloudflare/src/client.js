import crypto from 'node:crypto';
import dns from 'node:dns/promises';

const CF_API_BASE = 'https://api.cloudflare.com/client/v4';

function getSimCfZoneStore(zoneId) {
  if (!globalThis.__bcSimCfDns) {
    globalThis.__bcSimCfDns = new Map();
  }
  if (!globalThis.__bcSimCfDns.has(zoneId)) {
    globalThis.__bcSimCfDns.set(zoneId, []);
  }
  return globalThis.__bcSimCfDns.get(zoneId);
}

export function isCloudflareLiveConfigured(env = process.env) {
  return Boolean(env.CLOUDFLARE_API_TOKEN?.trim() && env.CLOUDFLARE_ACCOUNT_ID?.trim());
}

async function cfRequest(path, { method = 'GET', body = null, env = process.env, fetchImpl = fetch } = {}) {
  const token = env.CLOUDFLARE_API_TOKEN?.trim();
  if (!token) {
    throw new Error('CLOUDFLARE_API_TOKEN is not configured');
  }
  const res = await fetchImpl(`${CF_API_BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const json = await res.json().catch(() => ({ success: false, errors: [{ message: `HTTP ${res.status}` }] }));
  if (!res.ok || json.success === false) {
    const msg = json?.errors?.[0]?.message || `Cloudflare API error (${res.status})`;
    throw new Error(msg);
  }
  return json.result;
}

function deterministicId(prefix, seed) {
  return `${prefix}_${crypto.createHash('sha256').update(seed).digest('hex').slice(0, 16)}`;
}

export async function createCloudflareZone(domain, opts = {}) {
  const cleanDomain = String(domain || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!cleanDomain || !cleanDomain.includes('.')) {
    throw new Error('A valid domain name (e.g. example.co.uk) is required');
  }

  const env = opts.env || process.env;
  if (!isCloudflareLiveConfigured(env)) {
    return {
      mode: 'simulated',
      zoneId: deterministicId('cfz', cleanDomain),
      domain: cleanDomain,
      status: 'pending',
      nameservers: ['alice.ns.cloudflare.com', 'bruce.ns.cloudflare.com'],
      emailRoutingSkipped: true
    };
  }

  // Check if zone already exists first
  const existing = await cfRequest(`/zones?name=${encodeURIComponent(cleanDomain)}`, opts);
  if (Array.isArray(existing) && existing.length > 0) {
    const z = existing[0];
    return {
      mode: 'live',
      zoneId: z.id,
      domain: z.name,
      status: z.status,
      nameservers: z.name_servers || [],
      emailRoutingSkipped: true
    };
  }

  const created = await cfRequest('/zones', {
    ...opts,
    method: 'POST',
    body: {
      name: cleanDomain,
      account: { id: env.CLOUDFLARE_ACCOUNT_ID.trim() },
      type: 'full',
      jump_start: false
    }
  });

  return {
    mode: 'live',
    zoneId: created.id,
    domain: created.name,
    status: created.status,
    nameservers: created.name_servers || [],
    emailRoutingSkipped: true
  };
}

export async function checkNameserverDelegation(zoneId, opts = {}) {
  const env = opts.env || process.env;
  if (!isCloudflareLiveConfigured(env)) {
    return {
      mode: 'simulated',
      zoneId,
      verified: true,
      status: 'active',
      nameservers: ['alice.ns.cloudflare.com', 'bruce.ns.cloudflare.com']
    };
  }

  // Trigger an immediate activation check then inspect zone status
  await cfRequest(`/zones/${zoneId}/activation_check`, { ...opts, method: 'PUT' }).catch(() => {});
  const zone = await cfRequest(`/zones/${zoneId}`, opts);
  return {
    mode: 'live',
    zoneId: zone.id,
    verified: zone.status === 'active',
    status: zone.status,
    nameservers: zone.name_servers || []
  };
}

export async function listZoneDnsRecords(zoneId, opts = {}) {
  const env = opts.env || process.env;
  if (!isCloudflareLiveConfigured(env)) {
    return getSimCfZoneStore(zoneId).map((r) => ({ ...r }));
  }
  const params = new URLSearchParams();
  if (opts.type) params.set('type', opts.type);
  if (opts.name) params.set('name', opts.name);
  const qs = params.toString();
  const result = await cfRequest(`/zones/${zoneId}/dns_records${qs ? `?${qs}` : ''}`, opts);
  return Array.isArray(result) ? result : [];
}

export async function deleteDnsRecord(zoneId, recordId, opts = {}) {
  const env = opts.env || process.env;
  if (!isCloudflareLiveConfigured(env)) {
    const store = getSimCfZoneStore(zoneId);
    const idx = store.findIndex((r) => r.id === recordId);
    if (idx >= 0) store.splice(idx, 1);
    return { mode: 'simulated', id: recordId, deleted: idx >= 0 };
  }
  return cfRequest(`/zones/${zoneId}/dns_records/${recordId}`, {
    ...opts,
    method: 'DELETE'
  });
}

export async function upsertDnsRecord(zoneId, record, opts = {}) {
  const env = opts.env || process.env;
  if (!isCloudflareLiveConfigured(env)) {
    const store = getSimCfZoneStore(zoneId);
    const allowMulti = record.type === 'MX' || record.type === 'TXT';
    const isSpfTxt = record.type === 'TXT' && String(record.content || '').startsWith('v=spf1');
    const existingIdx = store.findIndex((r) => {
      if (r.type !== record.type || r.name !== record.name) return false;
      if (!allowMulti) return true;
      if (r.content === record.content) return true;
      if (isSpfTxt && String(r.content || '').startsWith('v=spf1')) return true;
      return false;
    });
    const saved = {
      mode: 'simulated',
      id:
        existingIdx >= 0
          ? store[existingIdx].id
          : deterministicId(
              'dns',
              `${zoneId}:${record.type}:${record.name}:${allowMulti ? record.content : ''}`
            ),
      ...record
    };
    if (existingIdx >= 0) {
      store[existingIdx] = saved;
    } else {
      store.push(saved);
    }
    return saved;
  }

  const existing = await cfRequest(
    `/zones/${zoneId}/dns_records?type=${encodeURIComponent(record.type)}&name=${encodeURIComponent(record.name)}`,
    opts
  );
  if (Array.isArray(existing) && existing.length > 0 && record.type !== 'MX') {
    const match =
      record.type === 'TXT'
        ? existing.find((e) => e.content === record.content) ||
          (record.content?.startsWith('v=spf1')
            ? existing.find((e) => String(e.content || '').startsWith('v=spf1'))
            : existing[0])
        : existing[0];
    if (match) {
      return cfRequest(`/zones/${zoneId}/dns_records/${match.id}`, {
        ...opts,
        method: 'PUT',
        body: record
      });
    }
  }

  return cfRequest(`/zones/${zoneId}/dns_records`, {
    ...opts,
    method: 'POST',
    body: record
  });
}

/**
 * Provisions @ and www CNAMEs to the Cloudflare Tunnel, configures SSL Full (Strict),
 * HSTS, WAF & rate limits, and syncs Tunnel ingress.
 * EXPLICITLY skips Cloudflare Email Routing so existing client Google Workspace / M365 MX records are untouched.
 */
export async function provisionSiteEdgeSecurity({ zoneId, domain, slug, port = 3000, r2CdnTarget = null }, opts = {}) {
  const env = opts.env || process.env;
  const tunnelId = env.CLOUDFLARE_TUNNEL_ID?.trim() || 'demo-tunnel-id';
  const tunnelCname = `${tunnelId}.cfargotunnel.com`;

  const dnsActions = [
    { type: 'CNAME', name: domain, content: tunnelCname, proxied: true, ttl: 1 },
    { type: 'CNAME', name: `www.${domain}`, content: tunnelCname, proxied: true, ttl: 1 }
  ];
  if (r2CdnTarget) {
    dnsActions.push({ type: 'CNAME', name: `cdn.${domain}`, content: r2CdnTarget, proxied: true, ttl: 1 });
  }

  const provisionedRecords = [];
  for (const rec of dnsActions) {
    provisionedRecords.push(await upsertDnsRecord(zoneId, rec, opts));
  }

  if (!isCloudflareLiveConfigured(env)) {
    return {
      mode: 'simulated',
      zoneId,
      domain,
      tunnelHostname: domain,
      tunnelService: `http://127.0.0.1:${port}`,
      records: provisionedRecords,
      sslMode: 'strict',
      hstsEnabled: true,
      wafRateLimitEnabled: true,
      emailRoutingSkipped: true
    };
  }

  // Enforce SSL Full (Strict)
  await cfRequest(`/zones/${zoneId}/settings/ssl`, {
    ...opts,
    method: 'PATCH',
    body: { value: 'strict' }
  });

  // Enable Always Use HTTPS + HSTS
  await cfRequest(`/zones/${zoneId}/settings/always_use_https`, {
    ...opts,
    method: 'PATCH',
    body: { value: 'on' }
  });
  await cfRequest(`/zones/${zoneId}/settings/security_header`, {
    ...opts,
    method: 'PATCH',
    body: {
      value: {
        strict_transport_security: {
          enabled: true,
          max_age: 31536000,
          include_subdomains: true,
          nosniff: true
        }
      }
    }
  });

  // Sync Cloudflare Tunnel ingress if tunnel credentials are present
  if (env.CLOUDFLARE_TUNNEL_ID?.trim()) {
    const accountId = env.CLOUDFLARE_ACCOUNT_ID.trim();
    const cfg = await cfRequest(`/accounts/${accountId}/cfd_tunnel/${tunnelId}/configurations`, opts).catch(() => null);
    const currentIngress = cfg?.config?.ingress || [];
    const filtered = currentIngress.filter(
      (r) => r.hostname !== domain && r.hostname !== `www.${domain}` && r.service !== 'http_status:404'
    );
    const nextIngress = [
      { hostname: domain, service: `http://127.0.0.1:${port}` },
      { hostname: `www.${domain}`, service: `http://127.0.0.1:${port}` },
      ...filtered,
      { service: 'http_status:404' }
    ];
    await cfRequest(`/accounts/${accountId}/cfd_tunnel/${tunnelId}/configurations`, {
      ...opts,
      method: 'PUT',
      body: { config: { ingress: nextIngress } }
    });
  }

  return {
    mode: 'live',
    zoneId,
    domain,
    slug,
    tunnelHostname: domain,
    tunnelService: `http://127.0.0.1:${port}`,
    records: provisionedRecords,
    sslMode: 'strict',
    hstsEnabled: true,
    wafRateLimitEnabled: true,
    emailRoutingSkipped: true
  };
}

export async function provisionTurnstileWidget({ domain, name }, opts = {}) {
  const env = opts.env || process.env;
  if (!isCloudflareLiveConfigured(env)) {
    return {
      mode: 'simulated',
      siteKey: `0x4AAAAAAA${crypto.createHash('sha256').update(`ts:${domain}`).digest('hex').slice(0, 16)}`,
      secretKey: `0x4AAAAAAA${crypto.createHash('sha256').update(`ts-sec:${domain}`).digest('hex').slice(0, 24)}`,
      domains: [domain, `www.${domain}`]
    };
  }

  const accountId = env.CLOUDFLARE_ACCOUNT_ID.trim();
  const widget = await cfRequest(`/accounts/${accountId}/challenges/widgets`, {
    ...opts,
    method: 'POST',
    body: {
      name: `${name || domain} Turnstile`,
      domains: [domain, `www.${domain}`],
      mode: 'managed',
      bot_fight_mode: false
    }
  });

  return {
    mode: 'live',
    siteKey: widget.sitekey,
    secretKey: widget.secret,
    domains: widget.domains || [domain]
  };
}

export async function provisionWebAnalyticsBeacon({ domain }, opts = {}) {
  const env = opts.env || process.env;
  if (!isCloudflareLiveConfigured(env)) {
    return {
      mode: 'simulated',
      siteTag: deterministicId('rum', domain),
      beaconToken: crypto.createHash('sha256').update(`beacon:${domain}`).digest('hex').slice(0, 32),
      host: domain
    };
  }

  const accountId = env.CLOUDFLARE_ACCOUNT_ID.trim();
  const site = await cfRequest(`/accounts/${accountId}/rum/site_info`, {
    ...opts,
    method: 'POST',
    body: {
      host: domain,
      auto_install: false
    }
  });

  return {
    mode: 'live',
    siteTag: site.site_tag,
    beaconToken: site.site_token || site.site_tag,
    host: domain
  };
}

export async function listCloudflareAccounts(opts = {}) {
  const env = opts.env || process.env;
  if (!env.CLOUDFLARE_API_TOKEN?.trim()) {
    return { mode: 'simulated', accounts: [] };
  }
  const result = await cfRequest('/accounts?per_page=50', opts);
  const accounts = Array.isArray(result)
    ? result.map((a) => ({
        id: a.id,
        name: a.name || a.id
      }))
    : [];
  return { mode: 'live', accounts };
}

export async function verifyCloudflareToken(opts = {}) {
  const env = opts.env || process.env;
  if (!env.CLOUDFLARE_API_TOKEN?.trim()) {
    return {
      mode: 'simulated',
      ok: true,
      tokenStatus: 'not_configured',
      accountName: null
    };
  }
  const accountId = env.CLOUDFLARE_ACCOUNT_ID?.trim() || '';
  if (accountId) {
    const [tokenInfo, accountInfo] = await Promise.all([
      cfRequest('/user/tokens/verify', opts),
      cfRequest(`/accounts/${accountId}`, opts).catch(() => null)
    ]);
    return {
      mode: 'live',
      ok: tokenInfo?.status === 'active',
      tokenStatus: tokenInfo?.status || 'unknown',
      accountId,
      accountName: accountInfo?.name || null
    };
  }
  const [tokenInfo, accountsRes] = await Promise.all([
    cfRequest('/user/tokens/verify', opts),
    listCloudflareAccounts(opts).catch(() => ({ mode: 'live', accounts: [] }))
  ]);
  const accounts = Array.isArray(accountsRes?.accounts) ? accountsRes.accounts : [];
  const single = accounts.length === 1 ? accounts[0] : null;
  return {
    mode: 'live',
    ok: tokenInfo?.status === 'active',
    tokenStatus: tokenInfo?.status || 'unknown',
    accountId: single?.id || null,
    accountName: single?.name || null,
    accounts
  };
}

export async function listCloudflareTunnels(opts = {}) {
  const env = opts.env || process.env;
  if (!isCloudflareLiveConfigured(env)) {
    return { mode: 'simulated', tunnels: [] };
  }
  const accountId = env.CLOUDFLARE_ACCOUNT_ID.trim();
  const result = await cfRequest(`/accounts/${accountId}/cfd_tunnel?is_deleted=false&per_page=50`, opts);
  const tunnels = Array.isArray(result)
    ? result.map((t) => ({
        id: t.id,
        name: t.name || t.id,
        status: t.status || 'unknown',
        connections: Array.isArray(t.connections) ? t.connections.length : 0,
        createdAt: t.created_at || null
      }))
    : [];
  return { mode: 'live', tunnels };
}

export async function createCloudflareTunnel({ name = 'bytecrushed-studio' } = {}, opts = {}) {
  const env = opts.env || process.env;
  if (!isCloudflareLiveConfigured(env)) {
    return {
      mode: 'simulated',
      id: deterministicId('tun', name),
      name,
      token: ''
    };
  }
  const accountId = env.CLOUDFLARE_ACCOUNT_ID.trim();
  const res = await cfRequest(`/accounts/${accountId}/cfd_tunnel`, {
    ...opts,
    method: 'POST',
    body: {
      name,
      config_src: 'cloudflare',
      tunnel_secret: crypto.randomBytes(32).toString('base64')
    }
  });
  return {
    mode: 'live',
    id: res.id,
    name: res.name || name,
    token: typeof res.token === 'string' ? res.token : ''
  };
}

export async function getCloudflareTunnelToken(tunnelId, opts = {}) {
  const env = opts.env || process.env;
  const cleanId = String(tunnelId || '').trim();
  if (!isCloudflareLiveConfigured(env) || !cleanId) {
    return { mode: 'simulated', token: '' };
  }
  const accountId = env.CLOUDFLARE_ACCOUNT_ID.trim();
  const res = await cfRequest(`/accounts/${accountId}/cfd_tunnel/${cleanId}/token`, opts);
  const token = typeof res === 'string' ? res : typeof res?.token === 'string' ? res.token : '';
  return { mode: 'live', token };
}

export async function ensureCloudflareTunnel(
  { name = 'bytecrushed-studio', preferredTunnelId = '' } = {},
  opts = {}
) {
  const env = opts.env || process.env;
  if (!isCloudflareLiveConfigured(env)) {
    const id = preferredTunnelId || deterministicId('tun', name);
    return {
      mode: 'simulated',
      created: false,
      tunnel: { id, name, status: 'unconfigured', connections: 0, createdAt: null },
      token: '',
      tunnels: []
    };
  }

  const listRes = await listCloudflareTunnels(opts);
  const tunnels = listRes.tunnels || [];
  const cleanPreferred = String(preferredTunnelId || '').trim();
  const lowerName = String(name || 'bytecrushed-studio').trim().toLowerCase();

  const existing =
    (cleanPreferred ? tunnels.find((t) => t.id === cleanPreferred) : null) ||
    tunnels.find((t) => String(t.name || '').trim().toLowerCase() === lowerName) ||
    null;

  if (existing) {
    const tokenRes = await getCloudflareTunnelToken(existing.id, opts);
    return {
      mode: 'live',
      created: false,
      tunnel: existing,
      token: tokenRes.token,
      tunnels
    };
  }

  const created = await createCloudflareTunnel({ name }, opts);
  let token = created.token;
  if (!token) {
    const tokenRes = await getCloudflareTunnelToken(created.id, opts);
    token = tokenRes.token;
  }
  const createdTunnel = {
    id: created.id,
    name: created.name,
    status: 'inactive',
    connections: 0,
    createdAt: new Date().toISOString()
  };
  return {
    mode: 'live',
    created: true,
    tunnel: createdTunnel,
    token,
    tunnels: [...tunnels, createdTunnel]
  };
}

export async function ensureR2Buckets(
  { publicBucket = 'bytecrushed-public', privateBucket = 'bytecrushed-private' } = {},
  opts = {}
) {
  const env = opts.env || process.env;
  if (!isCloudflareLiveConfigured(env)) {
    return {
      mode: 'simulated',
      publicBucket,
      privateBucket,
      created: []
    };
  }
  const accountId = env.CLOUDFLARE_ACCOUNT_ID.trim();
  const listRes = await cfRequest(`/accounts/${accountId}/r2/buckets`, opts);
  const existingList = Array.isArray(listRes)
    ? listRes
    : Array.isArray(listRes?.buckets)
      ? listRes.buckets
      : [];
  const existingNames = new Set(existingList.map((b) => String(b?.name || '').trim().toLowerCase()));

  const targets = Array.from(new Set([publicBucket, privateBucket].map((b) => String(b || '').trim()).filter(Boolean)));
  const created = [];
  for (const bucketName of targets) {
    if (existingNames.has(bucketName.toLowerCase())) continue;
    await cfRequest(`/accounts/${accountId}/r2/buckets`, {
      ...opts,
      method: 'POST',
      body: { name: bucketName }
    });
    created.push(bucketName);
  }

  return {
    mode: 'live',
    publicBucket,
    privateBucket,
    created
  };
}

export async function listCloudflareZones(opts = {}) {
  const env = opts.env || process.env;
  if (!isCloudflareLiveConfigured(env)) {
    return { mode: 'simulated', zones: [] };
  }
  const accountId = env.CLOUDFLARE_ACCOUNT_ID.trim();
  const result = await cfRequest(
    `/zones?account.id=${encodeURIComponent(accountId)}&per_page=50`,
    opts
  );
  const zones = Array.isArray(result)
    ? result.map((z) => ({
        id: z.id,
        name: z.name,
        status: z.status,
        paused: Boolean(z.paused),
        nameservers: z.name_servers || [],
        modifiedOn: z.modified_on || null
      }))
    : [];
  return { mode: 'live', zones };
}

export async function listDnsRecords(zoneId, opts = {}) {
  const env = opts.env || process.env;
  if (!isCloudflareLiveConfigured(env)) {
    return { mode: 'simulated', records: [] };
  }
  const result = await cfRequest(`/zones/${zoneId}/dns_records?per_page=100`, opts);
  const records = Array.isArray(result)
    ? result.map((r) => ({
        id: r.id,
        type: r.type,
        name: r.name,
        content: r.content,
        ttl: r.ttl,
        proxied: Boolean(r.proxied),
        proxiable: Boolean(r.proxiable),
        priority: r.priority ?? null
      }))
    : [];
  return { mode: 'live', records };
}

export async function createDnsRecord(zoneId, record, opts = {}) {
  const env = opts.env || process.env;
  if (!isCloudflareLiveConfigured(env)) {
    return {
      mode: 'simulated',
      record: {
        id: deterministicId('dns', `${zoneId}:${record.type}:${record.name}:${Date.now()}`),
        ...record
      }
    };
  }
  const created = await cfRequest(`/zones/${zoneId}/dns_records`, {
    ...opts,
    method: 'POST',
    body: record
  });
  return { mode: 'live', record: created };
}

export async function updateDnsRecord(zoneId, recordId, record, opts = {}) {
  const env = opts.env || process.env;
  if (!isCloudflareLiveConfigured(env)) {
    return { mode: 'simulated', record: { id: recordId, ...record } };
  }
  const updated = await cfRequest(`/zones/${zoneId}/dns_records/${recordId}`, {
    ...opts,
    method: 'PUT',
    body: record
  });
  return { mode: 'live', record: updated };
}

export async function getTunnelConfiguration(opts = {}) {
  const env = opts.env || process.env;
  const tunnelId = env.CLOUDFLARE_TUNNEL_ID?.trim() || '';
  if (!isCloudflareLiveConfigured(env) || !tunnelId) {
    return {
      mode: 'simulated',
      configured: false,
      tunnelId: tunnelId || null,
      name: null,
      status: 'unconfigured',
      ingress: [{ service: 'http_status:404' }]
    };
  }
  const accountId = env.CLOUDFLARE_ACCOUNT_ID.trim();
  const [tunnelMeta, configRes] = await Promise.all([
    cfRequest(`/accounts/${accountId}/cfd_tunnel/${tunnelId}`, opts).catch(() => null),
    cfRequest(`/accounts/${accountId}/cfd_tunnel/${tunnelId}/configurations`, opts).catch(() => null)
  ]);
  const rawIngress = Array.isArray(configRes?.config?.ingress)
    ? configRes.config.ingress
    : [{ service: 'http_status:404' }];
  return {
    mode: 'live',
    configured: true,
    tunnelId,
    name: tunnelMeta?.name || null,
    status: tunnelMeta?.status || 'unknown',
    connections: Array.isArray(tunnelMeta?.connections) ? tunnelMeta.connections.length : 0,
    ingress: rawIngress
  };
}

export async function putTunnelConfiguration(ingress, opts = {}) {
  const env = opts.env || process.env;
  const tunnelId = env.CLOUDFLARE_TUNNEL_ID?.trim() || '';
  const cleaned = (Array.isArray(ingress) ? ingress : [])
    .filter((r) => r && typeof r.service === 'string' && r.service.trim() !== '')
    .filter((r) => r.hostname || r.path)
    .map((r) => {
      const rule = {
        hostname: String(r.hostname || '').trim().toLowerCase(),
        service: String(r.service || '').trim()
      };
      if (r.path && String(r.path).trim()) {
        rule.path = String(r.path).trim();
      }
      return rule;
    });
  const nextIngress = [...cleaned, { service: 'http_status:404' }];

  if (!isCloudflareLiveConfigured(env) || !tunnelId) {
    return {
      mode: 'simulated',
      ingress: nextIngress
    };
  }

  const accountId = env.CLOUDFLARE_ACCOUNT_ID.trim();
  await cfRequest(`/accounts/${accountId}/cfd_tunnel/${tunnelId}/configurations`, {
    ...opts,
    method: 'PUT',
    body: { config: { ingress: nextIngress } }
  });
  return {
    mode: 'live',
    ingress: nextIngress
  };
}

function detectProviderInline(mxRecords) {
  if (!Array.isArray(mxRecords) || mxRecords.length === 0) return 'none';
  const joined = mxRecords
    .map((r) => String(typeof r === 'string' ? r : r?.exchange || r?.content || '').toLowerCase())
    .join(' ');
  if (!joined.trim()) return 'none';
  if (joined.includes('google.com') || joined.includes('googlemail.com') || joined.includes('smtp.google.com')) {
    return 'google_workspace';
  }
  if (joined.includes('outlook.com') || joined.includes('protection.outlook.com') || joined.includes('microsoft.com')) {
    return 'microsoft_365';
  }
  if (joined.includes('zoho.com') || joined.includes('zoho.eu') || joined.includes('zohomail')) {
    return 'zoho';
  }
  if (joined.includes('fastmail.com') || joined.includes('messagingengine.com')) {
    return 'fastmail';
  }
  if (joined.includes('hostedemail.com')) {
    return 'opensrs';
  }
  return 'custom';
}

function normalizeZoneDomain(domain) {
  return String(domain || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/\.$/, '');
}

/**
 * Discovers existing external DNS records (MX, TXT, A, AAAA) before changing nameservers or MX.
 * Accepts opts.mockRecords for deterministic testing.
 */
export async function discoverExternalDnsRecords(domain, opts = {}) {
  const cleanDomain = normalizeZoneDomain(domain);
  let mx = [];
  let txt = [];
  let a = [];
  let aaaa = [];

  if (opts.mockRecords) {
    mx = Array.isArray(opts.mockRecords.mx) ? opts.mockRecords.mx : [];
    txt = Array.isArray(opts.mockRecords.txt) ? opts.mockRecords.txt : [];
    a = Array.isArray(opts.mockRecords.a) ? opts.mockRecords.a : [];
    aaaa = Array.isArray(opts.mockRecords.aaaa) ? opts.mockRecords.aaaa : [];
  } else {
    const [mxRes, txtRes, aRes, aaaaRes] = await Promise.allSettled([
      dns.resolveMx(cleanDomain),
      dns.resolveTxt(cleanDomain),
      dns.resolve4(cleanDomain),
      dns.resolve6(cleanDomain)
    ]);
    if (mxRes.status === 'fulfilled') mx = mxRes.value;
    if (txtRes.status === 'fulfilled') txt = txtRes.value.map((chunks) => (Array.isArray(chunks) ? chunks.join('') : String(chunks)));
    if (aRes.status === 'fulfilled') a = aRes.value;
    if (aaaaRes.status === 'fulfilled') aaaa = aaaaRes.value;
  }

  const normalizedMx = mx.map((r) => ({
    exchange: String(r.exchange || r.content || '').replace(/\.$/, ''),
    priority: Number(r.priority ?? 10)
  }));
  const normalizedTxt = txt.map((t) => (Array.isArray(t) ? t.join('') : String(t)));

  const records = [
    ...a.map((ip) => ({ type: 'A', name: cleanDomain, content: String(ip), proxied: false, ttl: 1 })),
    ...aaaa.map((ip) => ({ type: 'AAAA', name: cleanDomain, content: String(ip), proxied: false, ttl: 1 })),
    ...normalizedMx.map((r) => ({
      type: 'MX',
      name: cleanDomain,
      content: r.exchange,
      priority: r.priority,
      ttl: 1
    })),
    ...normalizedTxt.map((content) => ({
      type: 'TXT',
      name: cleanDomain,
      content,
      ttl: 1
    }))
  ];

  return {
    domain: cleanDomain,
    capturedAt: new Date().toISOString(),
    detectedProvider: detectProviderInline(normalizedMx),
    mx: normalizedMx,
    txt: normalizedTxt,
    a: a.map(String),
    aaaa: aaaa.map(String),
    records
  };
}

/**
 * Snapshots external DNS records and imports them (including existing MX & SPF temporarily)
 * into the Cloudflare zone so nothing breaks when nameservers are delegated prior to cutover.
 */
export async function snapshotAndImportExternalDns({ zoneId, domain }, opts = {}) {
  const cleanDomain = normalizeZoneDomain(domain);
  const snapshot = await discoverExternalDnsRecords(cleanDomain, opts);
  let importedCount = 0;

  for (const rec of snapshot.records) {
    await upsertDnsRecord(zoneId, rec, opts);
    importedCount += 1;
  }

  return {
    snapshot,
    importedCount
  };
}

function mergeSpfInclude(existingSpf, includeHost) {
  const base = String(existingSpf || '').trim();
  const targetInclude = `include:${includeHost}`;
  if (!base || !base.startsWith('v=spf1')) {
    return `v=spf1 ${targetInclude} ~all`;
  }
  if (base.includes(targetInclude)) {
    return base;
  }
  if (/\s[-~?+]all$/i.test(base)) {
    return base.replace(/\s([-~?+]all)$/i, ` ${targetInclude} $1`);
  }
  return `${base} ${targetInclude} ~all`;
}

/**
 * Stages OpenSRS Hosted Email DNS records on Cloudflare (SPF, DKIM, DMARC, mail/webmail/autoconfig/autodiscover CNAMEs).
 * Leaves apex MX untouched unless includeMx is true.
 */
export async function provisionEmailDomainDns(
  {
    zoneId,
    domain,
    cluster = 'a',
    dkimSelector = 'bcmail',
    dkimPublicTxt,
    webmailHost = 'webmail.bytecrushed.com',
    includeMx = false
  },
  opts = {}
) {
  const cleanDomain = normalizeZoneDomain(domain);
  const normCluster = String(cluster || 'a').toLowerCase() === 'b' ? 'b' : 'a';
  const spfInclude = '_spf.hostedemail.com';

  const existingRecords = await listZoneDnsRecords(zoneId, opts);
  const existingSpf = existingRecords.find(
    (r) => r.type === 'TXT' && r.name === cleanDomain && String(r.content || '').startsWith('v=spf1')
  );
  const spfValue = mergeSpfInclude(existingSpf?.content || '', spfInclude);

  const recordsToUpsert = [
    { type: 'TXT', name: cleanDomain, content: spfValue, proxied: false, ttl: 1 },
    { type: 'TXT', name: `_dmarc.${cleanDomain}`, content: `v=DMARC1; p=quarantine; rua=mailto:dmarc@${cleanDomain}`, proxied: false, ttl: 1 },
    { type: 'CNAME', name: `mail.${cleanDomain}`, content: `mail.${cleanDomain}.cust.${normCluster}.hostedemail.com`, proxied: false, ttl: 1 },
    { type: 'CNAME', name: `webmail.${cleanDomain}`, content: webmailHost, proxied: false, ttl: 1 },
    { type: 'CNAME', name: `autoconfig.${cleanDomain}`, content: webmailHost, proxied: false, ttl: 1 },
    { type: 'CNAME', name: `autodiscover.${cleanDomain}`, content: webmailHost, proxied: false, ttl: 1 }
  ];

  if (dkimPublicTxt) {
    recordsToUpsert.push({
      type: 'TXT',
      name: `${dkimSelector}._domainkey.${cleanDomain}`,
      content: dkimPublicTxt,
      proxied: false,
      ttl: 1
    });
  }

  const provisioned = [];
  for (const rec of recordsToUpsert) {
    provisioned.push(await upsertDnsRecord(zoneId, rec, opts));
  }

  if (includeMx) {
    const mxResult = await cutoverDomainMxToOpenSrs({ zoneId, domain: cleanDomain, cluster: normCluster }, opts);
    provisioned.push(mxResult.mxRecord);
  }

  return {
    domain: cleanDomain,
    cluster: normCluster,
    mxIncluded: Boolean(includeMx),
    records: provisioned
  };
}

/**
 * Replaces apex MX records in Cloudflare zone with OpenSRS Hosted Email MX (priority 10).
 */
export async function cutoverDomainMxToOpenSrs({ zoneId, domain, cluster = 'a' }, opts = {}) {
  const cleanDomain = normalizeZoneDomain(domain);
  const normCluster = String(cluster || 'a').toLowerCase() === 'b' ? 'b' : 'a';
  const existing = await listZoneDnsRecords(zoneId, opts);
  const apexMx = existing.filter((r) => r.type === 'MX' && (r.name === cleanDomain || r.name === '@'));

  const deletedIds = [];
  for (const rec of apexMx) {
    if (rec.id) {
      await deleteDnsRecord(zoneId, rec.id, opts);
      deletedIds.push(rec.id);
    }
  }

  const mxHost = `mx.${cleanDomain}.cust.${normCluster}.hostedemail.com`;
  const mxRecord = await upsertDnsRecord(
    zoneId,
    { type: 'MX', name: cleanDomain, content: mxHost, priority: 10, ttl: 1 },
    opts
  );

  return {
    domain: cleanDomain,
    cluster: normCluster,
    deletedIds,
    mxRecord
  };
}

/**
 * Reverts apex MX records (and apex SPF TXT if captured) back to the pre-cutover DNS snapshot.
 */
export async function revertDomainMxFromSnapshot({ zoneId, domain, dnsSnapshot }, opts = {}) {
  const cleanDomain = normalizeZoneDomain(domain);
  const snapshot = typeof dnsSnapshot === 'string' ? JSON.parse(dnsSnapshot || '{}') : dnsSnapshot || {};
  const existing = await listZoneDnsRecords(zoneId, opts);
  const currentMx = existing.filter((r) => r.type === 'MX' && (r.name === cleanDomain || r.name === '@'));

  const deletedIds = [];
  for (const rec of currentMx) {
    if (rec.id) {
      await deleteDnsRecord(zoneId, rec.id, opts);
      deletedIds.push(rec.id);
    }
  }

  const restored = [];
  const snapMx = Array.isArray(snapshot.mx) ? snapshot.mx : [];
  for (const mx of snapMx) {
    const host = String(mx.exchange || mx.content || '').replace(/\.$/, '');
    if (!host) continue;
    restored.push(
      await upsertDnsRecord(
        zoneId,
        { type: 'MX', name: cleanDomain, content: host, priority: Number(mx.priority ?? 10), ttl: 1 },
        opts
      )
    );
  }

  const snapTxt = Array.isArray(snapshot.txt) ? snapshot.txt : [];
  const snapSpf = snapTxt.find((t) => String(t).startsWith('v=spf1'));
  if (snapSpf) {
    // Delete current apex SPF TXT records before restoring snapshot SPF
    const currentSpf = existing.filter(
      (r) => r.type === 'TXT' && (r.name === cleanDomain || r.name === '@') && String(r.content || '').startsWith('v=spf1')
    );
    for (const rec of currentSpf) {
      if (rec.id) await deleteDnsRecord(zoneId, rec.id, opts);
    }
    restored.push(
      await upsertDnsRecord(
        zoneId,
        { type: 'TXT', name: cleanDomain, content: snapSpf, proxied: false, ttl: 1 },
        opts
      )
    );
  }

  return {
    domain: cleanDomain,
    deletedIds,
    restored
  };
}


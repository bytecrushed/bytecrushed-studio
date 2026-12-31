import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ensureCloudflareTunnel,
  ensureR2Buckets,
  getCloudflareTunnelToken,
  listCloudflareAccounts,
  provisionResendDomainOnCloudflare,
  verifyCloudflareToken
} from '@bytecrushed/cloudflare';

function makeMockFetch(routes) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const u = new URL(url);
    const method = (init.method || 'GET').toUpperCase();
    const key = `${method} ${u.pathname}`;
    calls.push({ method, path: u.pathname, search: u.search, body: init.body ? JSON.parse(init.body) : null });
    const handler = routes[key];
    if (!handler) {
      return {
        ok: false,
        status: 404,
        json: async () => ({ success: false, errors: [{ message: `No mock for ${key}` }] })
      };
    }
    const result = typeof handler === 'function' ? handler(u, init) : handler;
    return {
      ok: true,
      status: 200,
      json: async () => ({ success: true, result })
    };
  };
  return { fetchImpl, calls };
}

test('Cloudflare auto-setup: simulated fallbacks when unconfigured', async () => {
  const emptyEnv = {};
  const accts = await listCloudflareAccounts({ env: emptyEnv });
  assert.equal(accts.mode, 'simulated');
  assert.deepEqual(accts.accounts, []);

  const verify = await verifyCloudflareToken({ env: emptyEnv });
  assert.equal(verify.mode, 'simulated');
  assert.equal(verify.ok, true);
  assert.equal(verify.tokenStatus, 'not_configured');
  assert.equal(verify.accountName, null);

  const ensured = await ensureCloudflareTunnel({ name: 'bytecrushed-studio' }, { env: emptyEnv });
  assert.equal(ensured.mode, 'simulated');
  assert.equal(ensured.created, false);
  assert.ok(ensured.tunnel.id.startsWith('tun_'));

  const tok = await getCloudflareTunnelToken('tun_123', { env: emptyEnv });
  assert.equal(tok.mode, 'simulated');
  assert.equal(tok.token, '');

  const buckets = await ensureR2Buckets({}, { env: emptyEnv });
  assert.equal(buckets.mode, 'simulated');
  assert.deepEqual(buckets.created, []);
});

test('Cloudflare auto-setup: verifyCloudflareToken auto-discovers single account', async () => {
  const env = { CLOUDFLARE_API_TOKEN: 'cf_tok_123' };
  const { fetchImpl } = makeMockFetch({
    'GET /client/v4/user/tokens/verify': { status: 'active' },
    'GET /client/v4/accounts': [{ id: 'acc_abc', name: 'ByteCrushed Ltd' }]
  });
  const res = await verifyCloudflareToken({ env, fetchImpl });
  assert.equal(res.mode, 'live');
  assert.equal(res.ok, true);
  assert.equal(res.accountId, 'acc_abc');
  assert.equal(res.accountName, 'ByteCrushed Ltd');
});

test('Cloudflare auto-setup: ensureCloudflareTunnel creates when missing and fetches raw string token', async () => {
  const env = { CLOUDFLARE_API_TOKEN: 'cf_tok_123', CLOUDFLARE_ACCOUNT_ID: 'acc_1' };
  const { fetchImpl, calls } = makeMockFetch({
    'GET /client/v4/accounts/acc_1/cfd_tunnel': [],
    'POST /client/v4/accounts/acc_1/cfd_tunnel': {
      id: 'tun-uuid-new',
      name: 'bytecrushed-studio'
    },
    'GET /client/v4/accounts/acc_1/cfd_tunnel/tun-uuid-new/token': 'eyJ_raw_run_token'
  });

  const res = await ensureCloudflareTunnel({ name: 'bytecrushed-studio' }, { env, fetchImpl });
  assert.equal(res.mode, 'live');
  assert.equal(res.created, true);
  assert.equal(res.tunnel.id, 'tun-uuid-new');
  assert.equal(res.token, 'eyJ_raw_run_token');

  const createCall = calls.find((c) => c.method === 'POST' && c.path.endsWith('/cfd_tunnel'));
  assert.ok(createCall);
  assert.equal(createCall.body.config_src, 'cloudflare');
  assert.equal(createCall.body.name, 'bytecrushed-studio');
  assert.ok(createCall.body.tunnel_secret);
});

test('Cloudflare auto-setup: ensureCloudflareTunnel reuses existing tunnel by name or preferredTunnelId', async () => {
  const env = { CLOUDFLARE_API_TOKEN: 'cf_tok_123', CLOUDFLARE_ACCOUNT_ID: 'acc_1' };
  const { fetchImpl, calls } = makeMockFetch({
    'GET /client/v4/accounts/acc_1/cfd_tunnel': [
      { id: 'tun-existing', name: 'bytecrushed-studio', status: 'healthy', connections: [{ id: 'c1' }] },
      { id: 'tun-other', name: 'other', status: 'inactive', connections: [] }
    ],
    'GET /client/v4/accounts/acc_1/cfd_tunnel/tun-existing/token': { token: 'obj_run_token' },
    'GET /client/v4/accounts/acc_1/cfd_tunnel/tun-other/token': 'other_run_token'
  });

  const byName = await ensureCloudflareTunnel({ name: 'bytecrushed-studio' }, { env, fetchImpl });
  assert.equal(byName.created, false);
  assert.equal(byName.tunnel.id, 'tun-existing');
  assert.equal(byName.tunnel.connections, 1);
  assert.equal(byName.token, 'obj_run_token');

  const byPref = await ensureCloudflareTunnel(
    { name: 'bytecrushed-studio', preferredTunnelId: 'tun-other' },
    { env, fetchImpl }
  );
  assert.equal(byPref.created, false);
  assert.equal(byPref.tunnel.id, 'tun-other');
  assert.equal(byPref.token, 'other_run_token');

  assert.equal(calls.filter((c) => c.method === 'POST').length, 0);
});

test('Cloudflare auto-setup: ensureR2Buckets creates only missing buckets', async () => {
  const env = { CLOUDFLARE_API_TOKEN: 'cf_tok_123', CLOUDFLARE_ACCOUNT_ID: 'acc_1' };
  const { fetchImpl, calls } = makeMockFetch({
    'GET /client/v4/accounts/acc_1/r2/buckets': {
      buckets: [{ name: 'bytecrushed-public' }]
    },
    'POST /client/v4/accounts/acc_1/r2/buckets': (_u, init) => ({
      name: JSON.parse(init.body).name
    })
  });

  const res = await ensureR2Buckets(
    { publicBucket: 'bytecrushed-public', privateBucket: 'bytecrushed-private' },
    { env, fetchImpl }
  );
  assert.equal(res.mode, 'live');
  assert.deepEqual(res.created, ['bytecrushed-private']);
  const posts = calls.filter((c) => c.method === 'POST');
  assert.equal(posts.length, 1);
  assert.equal(posts[0].body.name, 'bytecrushed-private');
});

test('Resend auto-setup: reuses existing alerts.<domain>, skips apex MX, and triggers verify', async () => {
  const env = {
    CLOUDFLARE_API_TOKEN: 'cf_tok',
    CLOUDFLARE_ACCOUNT_ID: 'acc_1',
    RESEND_API_KEY: 're_tok'
  };
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const u = new URL(url);
    const method = (init.method || 'GET').toUpperCase();
    calls.push({ host: u.host, method, path: u.pathname, body: init.body ? JSON.parse(init.body) : null });

    // Resend API
    if (u.host === 'api.resend.com') {
      if (method === 'GET' && u.pathname === '/domains') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: [{ id: 'dom_alerts', name: 'alerts.bytecrushed.com', status: 'pending' }]
          })
        };
      }
      if (method === 'GET' && u.pathname === '/domains/dom_alerts') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            id: 'dom_alerts',
            name: 'alerts.bytecrushed.com',
            status: 'pending',
            records: [
              { type: 'TXT', name: 'resend._domainkey.alerts', value: 'p=MIGf...' },
              { type: 'CNAME', name: 'send.alerts.bytecrushed.com', value: 'send.forge.rmta.net' },
              { type: 'MX', name: 'bytecrushed.com', value: 'feedback.smtp.com', priority: 10 }
            ]
          })
        };
      }
      if (method === 'POST' && u.pathname === '/domains/dom_alerts/verify') {
        return {
          ok: true,
          status: 200,
          json: async () => ({ id: 'dom_alerts', status: 'verified' })
        };
      }
    }

    // Cloudflare API
    if (u.host === 'api.cloudflare.com') {
      if (method === 'GET') {
        return { ok: true, status: 200, json: async () => ({ success: true, result: [] }) };
      }
      if (method === 'POST') {
        const b = JSON.parse(init.body);
        return { ok: true, status: 200, json: async () => ({ success: true, result: { id: 'dns_1', ...b } }) };
      }
    }

    return { ok: false, status: 404, json: async () => ({ message: `Unexpected ${method} ${u.href}` }) };
  };

  const res = await provisionResendDomainOnCloudflare(
    { zoneId: 'zone_1', domain: 'bytecrushed.com' },
    { env, fetchImpl }
  );
  assert.equal(res.mode, 'live');
  assert.equal(res.reused, true);
  assert.equal(res.domain, 'alerts.bytecrushed.com');
  assert.equal(res.verified, true);
  assert.equal(res.clientRootMxPreserved, true);
  assert.equal(calls.filter((c) => c.host === 'api.resend.com' && c.method === 'POST' && c.path === '/domains').length, 0);
  const cfPosts = calls.filter((c) => c.host === 'api.cloudflare.com' && c.method === 'POST');
  assert.ok(!cfPosts.some((c) => c.body.type === 'MX' && c.body.name === 'bytecrushed.com'));
  assert.ok(cfPosts.some((c) => c.body.type === 'TXT' && c.body.name === '_dmarc.bytecrushed.com'));
  assert.ok(cfPosts.some((c) => c.body.name === 'send.alerts.bytecrushed.com'));
});

test('Resend auto-setup: creates new sending domain when absent', async () => {
  const env = {
    CLOUDFLARE_API_TOKEN: 'cf_tok',
    CLOUDFLARE_ACCOUNT_ID: 'acc_1',
    RESEND_API_KEY: 're_tok'
  };
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const u = new URL(url);
    const method = (init.method || 'GET').toUpperCase();
    calls.push({ host: u.host, method, path: u.pathname, body: init.body ? JSON.parse(init.body) : null });

    if (u.host === 'api.resend.com') {
      if (method === 'GET' && u.pathname === '/domains') {
        return { ok: true, status: 200, json: async () => ({ data: [] }) };
      }
      if (method === 'POST' && u.pathname === '/domains') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            id: 'dom_new',
            name: 'example.co.uk',
            status: 'pending',
            records: [{ type: 'TXT', name: 'resend._domainkey', value: 'p=NEWKEY' }]
          })
        };
      }
      if (method === 'POST' && u.pathname === '/domains/dom_new/verify') {
        return { ok: true, status: 200, json: async () => ({ id: 'dom_new', status: 'pending' }) };
      }
    }

    if (u.host === 'api.cloudflare.com') {
      if (method === 'GET') {
        return { ok: true, status: 200, json: async () => ({ success: true, result: [] }) };
      }
      if (method === 'POST') {
        const b = JSON.parse(init.body);
        return { ok: true, status: 200, json: async () => ({ success: true, result: { id: 'dns_new', ...b } }) };
      }
    }

    return { ok: false, status: 404, json: async () => ({ message: `Unexpected ${method} ${u.href}` }) };
  };

  const res = await provisionResendDomainOnCloudflare(
    { zoneId: 'zone_2', domain: 'example.co.uk' },
    { env, fetchImpl }
  );
  assert.equal(res.mode, 'live');
  assert.equal(res.reused, false);
  assert.equal(res.domain, 'example.co.uk');
  assert.equal(res.verified, false);
  const created = calls.find((c) => c.host === 'api.resend.com' && c.method === 'POST' && c.path === '/domains');
  assert.ok(created);
  assert.equal(created.body.name, 'example.co.uk');
  const cfDkim = calls.find((c) => c.host === 'api.cloudflare.com' && c.method === 'POST' && c.body.name === 'resend._domainkey.example.co.uk');
  assert.ok(cfDkim);
});

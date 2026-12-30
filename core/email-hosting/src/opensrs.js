import { EMAIL_STORAGE_TIERS, getOpenSrsClusterConfig, normalizeCluster, normalizeDomain } from './helpers.js';

const TOKEN_TTL_MS = 10 * 60 * 1000;

export function createOpenSrsProvider(config = {}) {
  const env = config.env || process.env;
  const fetchImpl = config.fetchImpl || fetch;
  const user = String(config.user ?? env.OPENSRS_EMAIL_USER ?? '').trim();
  const password = String(config.password ?? env.OPENSRS_EMAIL_PASSWORD ?? '').trim();
  const defaultCompany = String(config.company ?? env.OPENSRS_EMAIL_COMPANY ?? 'bytecrushed').trim();
  const cluster = normalizeCluster(config.cluster ?? env.OPENSRS_EMAIL_CLUSTER ?? 'a');
  const clusterCfg = getOpenSrsClusterConfig(cluster);
  const apiBase = String(config.apiBase || clusterCfg.apiBase).replace(/\/$/, '');

  let cachedToken = null;
  let tokenExpiresAt = 0;

  async function authenticate() {
    if (!user || !password) {
      throw new Error('OPENSRS_EMAIL_USER and OPENSRS_EMAIL_PASSWORD are required');
    }
    if (cachedToken && Date.now() < tokenExpiresAt) {
      return cachedToken;
    }

    const res = await fetchImpl(`${apiBase}/authenticate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        credentials: { user, password }
      })
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.success === false || !json.session_token) {
      throw new Error(json.error || `OpenSRS OMA authentication failed (${res.status})`);
    }
    cachedToken = json.session_token;
    tokenExpiresAt = Date.now() + TOKEN_TTL_MS;
    return cachedToken;
  }

  async function omaCall(methodName, payload = {}) {
    const token = await authenticate();
    const res = await fetchImpl(`${apiBase}/${methodName}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        credentials: {
          user,
          session_token: token
        },
        ...payload
      })
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.success === false) {
      throw new Error(json.error || `OpenSRS OMA ${methodName} error (${res.status})`);
    }
    return json;
  }

  return {
    mode: 'live',
    cluster,
    apiBase,

    async createDomain({ domain, company = defaultCompany }) {
      const cleanDomain = normalizeDomain(domain);
      const out = await omaCall('change_domain', {
        domain: cleanDomain,
        attributes: {
          company: company || defaultCompany
        }
      });
      return {
        mode: 'live',
        domain: cleanDomain,
        providerDomainId: out.domain_id || `opensrs:${cleanDomain}`,
        cluster,
        status: 'active'
      };
    },

    async configureDkim({ domain, selector = 'bcmail', privateKeyPem }) {
      const cleanDomain = normalizeDomain(domain);
      await omaCall('change_domain', {
        domain: cleanDomain,
        attributes: {
          dkim_selector: selector,
          dkim_private_key: privateKeyPem
        }
      });
      return {
        mode: 'live',
        domain: cleanDomain,
        selector,
        configured: true
      };
    },

    async createMailbox({ domain, localPart, password: mailboxPassword, displayName = '', quotaMb = EMAIL_STORAGE_TIERS.standard.quotaMb }) {
      const cleanDomain = normalizeDomain(domain);
      const cleanLocal = String(localPart || '').trim().toLowerCase();
      const email = `${cleanLocal}@${cleanDomain}`;
      await omaCall('change_user', {
        user: email,
        attributes: {
          password: mailboxPassword,
          name: displayName || cleanLocal,
          storage_quota: Number(quotaMb) || EMAIL_STORAGE_TIERS.standard.quotaMb,
          type: 'mailbox',
          allow_imap: true,
          allow_pop: true,
          allow_smtp: true,
          allow_webmail: true,
          suspended: false
        }
      });
      return {
        mode: 'live',
        email,
        domain: cleanDomain,
        localPart: cleanLocal,
        displayName: displayName || cleanLocal,
        quotaMb: Number(quotaMb) || EMAIL_STORAGE_TIERS.standard.quotaMb,
        status: 'active'
      };
    },

    async updateMailbox({ email, password: mailboxPassword, displayName, quotaMb }) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      const attributes = {};
      if (mailboxPassword !== undefined) attributes.password = mailboxPassword;
      if (displayName !== undefined) attributes.name = displayName;
      if (quotaMb !== undefined) attributes.storage_quota = Number(quotaMb);
      await omaCall('change_user', {
        user: cleanEmail,
        attributes
      });
      return {
        mode: 'live',
        email: cleanEmail,
        ...attributes
      };
    },

    async suspendMailbox({ email, allowInbound = true }) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      await omaCall('change_user', {
        user: cleanEmail,
        attributes: {
          suspended: allowInbound ? false : true,
          allow_imap: false,
          allow_pop: false,
          allow_smtp: false,
          allow_webmail: false
        }
      });
      return {
        mode: 'live',
        email: cleanEmail,
        status: allowInbound ? 'suspended_inbound_only' : 'suspended',
        allowInbound: Boolean(allowInbound)
      };
    },

    async restoreMailbox({ email }) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      await omaCall('change_user', {
        user: cleanEmail,
        attributes: {
          suspended: false,
          allow_imap: true,
          allow_pop: true,
          allow_smtp: true,
          allow_webmail: true
        }
      });
      return {
        mode: 'live',
        email: cleanEmail,
        status: 'active',
        allowInbound: true
      };
    },

    async deleteMailbox({ email }) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      await omaCall('delete_user', { user: cleanEmail });
      return {
        mode: 'live',
        email: cleanEmail,
        deleted: true
      };
    },

    async createAlias({ domain, sourceLocalPart, targets = [] }) {
      const cleanDomain = normalizeDomain(domain);
      const cleanLocal = String(sourceLocalPart || '').trim().toLowerCase();
      const sourceEmail = `${cleanLocal}@${cleanDomain}`;
      const cleanTargets = Array.isArray(targets)
        ? targets.map((t) => String(t).trim().toLowerCase()).filter(Boolean)
        : [];
      await omaCall('change_user', {
        user: sourceEmail,
        attributes: {
          type: 'forward',
          forward_recipients: cleanTargets
        }
      });
      return {
        mode: 'live',
        sourceEmail,
        domain: cleanDomain,
        sourceLocalPart: cleanLocal,
        targets: cleanTargets
      };
    },

    async deleteAlias({ domain, sourceLocalPart }) {
      const cleanDomain = normalizeDomain(domain);
      const cleanLocal = String(sourceLocalPart || '').trim().toLowerCase();
      const sourceEmail = `${cleanLocal}@${cleanDomain}`;
      await omaCall('delete_user', { user: sourceEmail });
      return {
        mode: 'live',
        sourceEmail,
        deleted: true
      };
    },

    async startImapMigration({ domain, sourceHost, sourcePort = 993, sourceUsername, sourcePassword, targetEmail, ssl = true }) {
      const cleanDomain = normalizeDomain(domain);
      const out = await omaCall('migrate_users', {
        domain: cleanDomain,
        server_hostname: sourceHost,
        server_protocol: ssl ? 'IMAP4S' : 'IMAP4',
        server_ports: [Number(sourcePort) || (ssl ? 993 : 143)],
        users: [
          {
            source_username: sourceUsername,
            source_password: sourcePassword,
            local_username: String(targetEmail || '').toLowerCase()
          }
        ]
      });
      return {
        mode: 'live',
        jobId: out.job_id || `opensrs_job_${Date.now()}`,
        status: out.status || 'running',
        migratedCount: Number(out.migrated_count || 0),
        skippedCount: Number(out.skipped_count || 0),
        errorCount: Number(out.error_count || 0),
        errors: Array.isArray(out.errors) ? out.errors : []
      };
    },

    async getMigrationStatus({ jobId }) {
      const out = await omaCall('get_job_status', { job_id: jobId });
      return {
        mode: 'live',
        jobId,
        status: out.status || 'running',
        migratedCount: Number(out.migrated_count || 0),
        skippedCount: Number(out.skipped_count || 0),
        errorCount: Number(out.error_count || 0),
        errors: Array.isArray(out.errors) ? out.errors : []
      };
    }
  };
}

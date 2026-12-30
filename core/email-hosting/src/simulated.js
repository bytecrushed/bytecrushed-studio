import crypto from 'node:crypto';
import { EMAIL_STORAGE_TIERS, getOpenSrsClusterConfig, normalizeDomain } from './helpers.js';

function getSimState() {
  if (!globalThis.__bcSimulatedEmailState) {
    globalThis.__bcSimulatedEmailState = {
      domains: new Map(),
      mailboxes: new Map(),
      aliases: new Map(),
      migrations: new Map()
    };
  }
  return globalThis.__bcSimulatedEmailState;
}

function deterministicId(prefix, seed) {
  return `${prefix}_${crypto.createHash('sha256').update(seed).digest('hex').slice(0, 14)}`;
}

export function resetSimulatedEmailState() {
  globalThis.__bcSimulatedEmailState = {
    domains: new Map(),
    mailboxes: new Map(),
    aliases: new Map(),
    migrations: new Map()
  };
}

export function createSimulatedEmailProvider(opts = {}) {
  const cluster = opts.cluster || process.env.OPENSRS_EMAIL_CLUSTER || 'a';

  return {
    mode: 'simulated',
    cluster: cluster === 'b' ? 'b' : 'a',

    async createDomain({ domain, company = 'bytecrushed' }) {
      const cleanDomain = normalizeDomain(domain);
      if (!cleanDomain || !cleanDomain.includes('.')) {
        throw new Error('A valid domain name is required');
      }
      const state = getSimState();
      const clusterCfg = getOpenSrsClusterConfig(cluster, cleanDomain);
      const id = deterministicId('osrsd', cleanDomain);
      const existing = state.domains.get(cleanDomain);
      const record = {
        domain: cleanDomain,
        providerDomainId: id,
        company,
        cluster: clusterCfg.cluster,
        dkimSelector: existing?.dkimSelector || null,
        dkimConfigured: existing?.dkimConfigured || false,
        status: 'active',
        createdAt: existing?.createdAt || new Date().toISOString()
      };
      state.domains.set(cleanDomain, record);
      return { mode: 'simulated', ...record };
    },

    async configureDkim({ domain, selector = 'bcmail', privateKeyPem }) {
      const cleanDomain = normalizeDomain(domain);
      if (!cleanDomain) throw new Error('Domain is required for DKIM configuration');
      if (!privateKeyPem) throw new Error('DKIM private key is required');
      const state = getSimState();
      const existing = state.domains.get(cleanDomain) || {
        domain: cleanDomain,
        providerDomainId: deterministicId('osrsd', cleanDomain),
        cluster: cluster === 'b' ? 'b' : 'a',
        status: 'active',
        createdAt: new Date().toISOString()
      };
      existing.dkimSelector = selector;
      existing.dkimConfigured = true;
      state.domains.set(cleanDomain, existing);
      return { mode: 'simulated', domain: cleanDomain, selector, configured: true };
    },

    async createMailbox({ domain, localPart, password, displayName = '', quotaMb = EMAIL_STORAGE_TIERS.standard.quotaMb }) {
      const cleanDomain = normalizeDomain(domain);
      const cleanLocal = String(localPart || '').trim().toLowerCase();
      if (!cleanDomain || !cleanLocal) {
        throw new Error('Domain and localPart are required');
      }
      const email = `${cleanLocal}@${cleanDomain}`;
      const state = getSimState();
      const record = {
        email,
        domain: cleanDomain,
        localPart: cleanLocal,
        displayName: displayName || cleanLocal,
        quotaMb: Number(quotaMb) || EMAIL_STORAGE_TIERS.standard.quotaMb,
        hasPassword: Boolean(password),
        status: 'active',
        allowInbound: true,
        allowLogin: true,
        allowSending: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      state.mailboxes.set(email, record);
      return { mode: 'simulated', ...record };
    },

    async updateMailbox({ email, password, displayName, quotaMb }) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      const state = getSimState();
      const existing = state.mailboxes.get(cleanEmail) || {
        email: cleanEmail,
        domain: cleanEmail.split('@')[1] || '',
        localPart: cleanEmail.split('@')[0] || '',
        displayName: cleanEmail.split('@')[0] || '',
        quotaMb: EMAIL_STORAGE_TIERS.standard.quotaMb,
        status: 'active',
        allowInbound: true,
        allowLogin: true,
        allowSending: true,
        createdAt: new Date().toISOString()
      };
      if (password !== undefined) existing.hasPassword = Boolean(password);
      if (displayName !== undefined) existing.displayName = displayName;
      if (quotaMb !== undefined) existing.quotaMb = Number(quotaMb);
      existing.updatedAt = new Date().toISOString();
      state.mailboxes.set(cleanEmail, existing);
      return { mode: 'simulated', ...existing };
    },

    async suspendMailbox({ email, allowInbound = true }) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      const state = getSimState();
      const existing = state.mailboxes.get(cleanEmail) || {
        email: cleanEmail,
        domain: cleanEmail.split('@')[1] || '',
        localPart: cleanEmail.split('@')[0] || '',
        quotaMb: EMAIL_STORAGE_TIERS.standard.quotaMb
      };
      existing.status = allowInbound ? 'suspended_inbound_only' : 'suspended';
      existing.allowInbound = Boolean(allowInbound);
      existing.allowLogin = false;
      existing.allowSending = false;
      existing.updatedAt = new Date().toISOString();
      state.mailboxes.set(cleanEmail, existing);
      return { mode: 'simulated', email: cleanEmail, status: existing.status, allowInbound: existing.allowInbound };
    },

    async restoreMailbox({ email }) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      const state = getSimState();
      const existing = state.mailboxes.get(cleanEmail) || {
        email: cleanEmail,
        domain: cleanEmail.split('@')[1] || '',
        localPart: cleanEmail.split('@')[0] || '',
        quotaMb: EMAIL_STORAGE_TIERS.standard.quotaMb
      };
      existing.status = 'active';
      existing.allowInbound = true;
      existing.allowLogin = true;
      existing.allowSending = true;
      existing.updatedAt = new Date().toISOString();
      state.mailboxes.set(cleanEmail, existing);
      return { mode: 'simulated', email: cleanEmail, status: 'active', allowInbound: true };
    },

    async deleteMailbox({ email }) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      const state = getSimState();
      state.mailboxes.delete(cleanEmail);
      return { mode: 'simulated', email: cleanEmail, deleted: true };
    },

    async createAlias({ domain, sourceLocalPart, targets = [] }) {
      const cleanDomain = normalizeDomain(domain);
      const cleanLocal = String(sourceLocalPart || '').trim().toLowerCase();
      const sourceEmail = `${cleanLocal}@${cleanDomain}`;
      const state = getSimState();
      const record = {
        sourceEmail,
        domain: cleanDomain,
        sourceLocalPart: cleanLocal,
        targets: Array.isArray(targets) ? targets.map((t) => String(t).trim().toLowerCase()).filter(Boolean) : [],
        createdAt: new Date().toISOString()
      };
      state.aliases.set(sourceEmail, record);
      return { mode: 'simulated', ...record };
    },

    async deleteAlias({ domain, sourceLocalPart }) {
      const cleanDomain = normalizeDomain(domain);
      const cleanLocal = String(sourceLocalPart || '').trim().toLowerCase();
      const sourceEmail = `${cleanLocal}@${cleanDomain}`;
      const state = getSimState();
      state.aliases.delete(sourceEmail);
      return { mode: 'simulated', sourceEmail, deleted: true };
    },

    async startImapMigration({ domain, sourceHost, sourcePort = 993, sourceUsername, sourcePassword, targetEmail, ssl = true }) {
      const state = getSimState();
      const jobId = `migjob_${crypto.randomBytes(6).toString('hex')}`;

      let result;
      if (!sourceHost || !String(sourceHost).trim() || sourcePassword === 'INVALID_PASSWORD') {
        result = {
          mode: 'simulated',
          jobId,
          domain: normalizeDomain(domain),
          sourceHost: String(sourceHost || ''),
          sourcePort: Number(sourcePort) || 993,
          sourceUsername: String(sourceUsername || ''),
          targetEmail: String(targetEmail || '').toLowerCase(),
          ssl: Boolean(ssl),
          status: 'failed',
          migratedCount: 0,
          skippedCount: 0,
          errorCount: 1,
          errors: ['IMAP authentication failed: invalid credentials or host unreachable']
        };
      } else if (sourcePassword === 'PARTIAL_ERROR') {
        result = {
          mode: 'simulated',
          jobId,
          domain: normalizeDomain(domain),
          sourceHost: String(sourceHost || ''),
          sourcePort: Number(sourcePort) || 993,
          sourceUsername: String(sourceUsername || ''),
          targetEmail: String(targetEmail || '').toLowerCase(),
          ssl: Boolean(ssl),
          status: 'failed',
          migratedCount: 12,
          skippedCount: 1,
          errorCount: 2,
          errors: ['2 messages failed IMAP APPEND']
        };
      } else {
        result = {
          mode: 'simulated',
          jobId,
          domain: normalizeDomain(domain),
          sourceHost: String(sourceHost || ''),
          sourcePort: Number(sourcePort) || 993,
          sourceUsername: String(sourceUsername || ''),
          targetEmail: String(targetEmail || '').toLowerCase(),
          ssl: Boolean(ssl),
          status: 'completed',
          migratedCount: 42,
          skippedCount: 0,
          errorCount: 0,
          errors: []
        };
      }

      state.migrations.set(jobId, result);
      return result;
    },

    async getMigrationStatus({ jobId }) {
      const state = getSimState();
      const job = state.migrations.get(jobId);
      if (!job) {
        return {
          mode: 'simulated',
          jobId,
          status: 'failed',
          migratedCount: 0,
          skippedCount: 0,
          errorCount: 1,
          errors: ['Migration job not found']
        };
      }
      return job;
    }
  };
}

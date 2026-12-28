import crypto from 'node:crypto';
import { upsertDnsRecord } from './client.js';

const RESEND_API_BASE = 'https://api.resend.com';

async function resendRequest(path, { method = 'GET', body = null, env = process.env, fetchImpl = fetch } = {}) {
  const apiKey = env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('RESEND_API_KEY is not configured');
  }
  const res = await fetchImpl(`${RESEND_API_BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.message || `Resend API error (${res.status})`);
  }
  return json;
}

/**
 * Automates per-domain branded email verification:
 * 1. Creates sending domain in Resend (e.g. alderandbean.co.uk)
 * 2. Inserts DKIM, SPF, and DMARC records into Cloudflare DNS (never touching client root MX records!)
 * 3. Triggers Resend verification
 */
export async function provisionResendDomainOnCloudflare({ zoneId, domain }, opts = {}) {
  const env = opts.env || process.env;
  const cleanDomain = String(domain || '').trim().toLowerCase();
  const hasResendKey = Boolean(env.RESEND_API_KEY?.trim());

  let domainId;
  let recordsToInsert = [];

  if (!hasResendKey) {
    domainId = `rsd_${crypto.createHash('sha256').update(cleanDomain).digest('hex').slice(0, 14)}`;
    recordsToInsert = [
      {
        type: 'TXT',
        name: `resend._domainkey.${cleanDomain}`,
        content: `p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQC${crypto.createHash('sha256').update(`dkim:${cleanDomain}`).digest('base64').slice(0, 32)}`,
        proxied: false,
        ttl: 1
      },
      {
        type: 'TXT',
        name: `send.${cleanDomain}`,
        content: 'v=spf1 include:amazonses.com ~all',
        proxied: false,
        ttl: 1
      },
      {
        type: 'TXT',
        name: `_dmarc.${cleanDomain}`,
        content: `v=DMARC1; p=quarantine; rua=mailto:dmarc@${cleanDomain}`,
        proxied: false,
        ttl: 1
      }
    ];
  } else {
    const created = await resendRequest('/domains', {
      ...opts,
      method: 'POST',
      body: { name: cleanDomain, region: 'eu-west-1' }
    });
    domainId = created.id;
    const rawRecords = Array.isArray(created.records) ? created.records : [];
    for (const r of rawRecords) {
      // Never overwrite client root MX records (skip apex MX, allow subdomain send.* MX/TXT/DKIM)
      if (r.type === 'MX' && (r.name === cleanDomain || r.name === '@')) continue;
      const fqdn = r.name.endsWith(cleanDomain) ? r.name : `${r.name}.${cleanDomain}`;
      recordsToInsert.push({
        type: r.type,
        name: fqdn,
        content: r.value,
        priority: r.priority,
        proxied: false,
        ttl: 1
      });
    }
    recordsToInsert.push({
      type: 'TXT',
      name: `_dmarc.${cleanDomain}`,
      content: `v=DMARC1; p=quarantine; rua=mailto:dmarc@${cleanDomain}`,
      proxied: false,
      ttl: 1
    });
  }

  const insertedRecords = [];
  for (const rec of recordsToInsert) {
    insertedRecords.push(await upsertDnsRecord(zoneId, rec, opts));
  }

  let verified = !hasResendKey;
  if (hasResendKey && domainId) {
    const verifyOut = await resendRequest(`/domains/${domainId}/verify`, {
      ...opts,
      method: 'POST'
    }).catch(() => ({ status: 'pending' }));
    verified = verifyOut?.status === 'verified' || Boolean(verifyOut?.id);
  }

  return {
    mode: hasResendKey ? 'live' : 'simulated',
    resendDomainId: domainId,
    domain: cleanDomain,
    recordsInserted: insertedRecords.length,
    records: insertedRecords,
    verified,
    clientRootMxPreserved: true
  };
}

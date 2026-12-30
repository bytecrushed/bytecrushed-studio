import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

function sha256Hex(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmac(key, data) {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function getSignatureKey(secretKey, dateStamp, region, service) {
  const kDate = hmac(`AWS4${secretKey}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  return hmac(kService, 'aws4_request');
}

export function isR2LiveConfigured(env = process.env) {
  return Boolean(
    env.R2_ACCOUNT_ID?.trim() &&
      env.R2_ACCESS_KEY_ID?.trim() &&
      env.R2_SECRET_ACCESS_KEY?.trim() &&
      (env.R2_PUBLIC_BUCKET?.trim() || env.R2_PRIVATE_BUCKET?.trim())
  );
}

function resolveLocalR2MirrorRoot(env = process.env) {
  if (env.R2_LOCAL_MIRROR_DIR) return path.resolve(env.R2_LOCAL_MIRROR_DIR);
  if (env.PLATFORM_DB_PATH) return path.join(path.dirname(path.resolve(env.PLATFORM_DB_PATH)), 'r2-mirror');
  const cwd = process.cwd();
  const base = path.basename(cwd) === 'platform' ? path.resolve(cwd, '..') : cwd;
  return path.join(base, 'data', 'r2-mirror');
}

function buildR2Host(accountId, bucket) {
  return `${bucket}.${accountId}.r2.cloudflarestorage.com`;
}

/**
 * Generates an authentic AWS Signature V4 presigned GET URL for private Cloudflare R2 objects
 * (digital downloads, off-site backups). Falls back cleanly to an HMAC-signed local URL when R2 isn't configured.
 */
export function createPresignedR2DownloadUrl({
  key,
  bucket = null,
  expiresInSeconds = 900,
  env = process.env
}) {
  const cleanKey = String(key || '').replace(/^\/+/, '');
  const ttl = Math.max(60, Math.min(7 * 86400, Number(expiresInSeconds || 900)));

  if (!isR2LiveConfigured(env)) {
    const secret = env.PLATFORM_MASTER_KEY?.trim() || env.BETTER_AUTH_SECRET?.trim() || 'dev-r2-signing-secret';
    const expiresAt = Math.floor(Date.now() / 1000) + ttl;
    const sig = crypto
      .createHmac('sha256', secret)
      .update(`${cleanKey}:${expiresAt}`)
      .digest('base64url');
    const baseUrl = env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3000';
    return {
      mode: 'simulated',
      url: `${baseUrl}/api/r2/signed?key=${encodeURIComponent(cleanKey)}&exp=${expiresAt}&sig=${sig}`,
      expiresAt: new Date(expiresAt * 1000).toISOString(),
      expiresInSeconds: ttl
    };
  }

  const accountId = env.R2_ACCOUNT_ID.trim();
  const accessKeyId = env.R2_ACCESS_KEY_ID.trim();
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY.trim();
  const targetBucket = bucket || env.R2_PRIVATE_BUCKET?.trim() || env.R2_PUBLIC_BUCKET?.trim();

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const region = 'auto';
  const service = 's3';
  const host = buildR2Host(accountId, targetBucket);
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const encodedPath = '/' + cleanKey.split('/').map(encodeURIComponent).join('/');

  const params = new URLSearchParams({
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${accessKeyId}/${credentialScope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(ttl),
    'X-Amz-SignedHeaders': 'host'
  });
  params.sort();
  const canonicalQuery = params.toString();
  const canonicalRequest = [
    'GET',
    encodedPath,
    canonicalQuery,
    `host:${host}\n`,
    'host',
    'UNSIGNED-PAYLOAD'
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest)
  ].join('\n');

  const signingKey = getSignatureKey(secretAccessKey, dateStamp, region, service);
  const signature = crypto.createHmac('sha256', signingKey).update(stringToSign).digest('hex');

  return {
    mode: 'live',
    url: `https://${host}${encodedPath}?${canonicalQuery}&X-Amz-Signature=${signature}`,
    expiresAt: new Date(now.getTime() + ttl * 1000).toISOString(),
    expiresInSeconds: ttl
  };
}

export function verifySimulatedR2SignedUrl({ key, exp, sig, env = process.env }) {
  const expiresAt = Number(exp);
  if (!key || !Number.isFinite(expiresAt) || expiresAt < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const secret = env.PLATFORM_MASTER_KEY?.trim() || env.BETTER_AUTH_SECRET?.trim() || 'dev-r2-signing-secret';
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${String(key).replace(/^\/+/, '')}:${expiresAt}`)
    .digest('base64url');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(sig || ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function r2SignedFetch({ method, bucket, key, body = null, contentType = 'application/octet-stream', env = process.env, fetchImpl = fetch }) {
  const accountId = env.R2_ACCOUNT_ID.trim();
  const accessKeyId = env.R2_ACCESS_KEY_ID.trim();
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY.trim();
  const host = buildR2Host(accountId, bucket);
  const cleanKey = String(key).replace(/^\/+/, '');
  const encodedPath = '/' + cleanKey.split('/').map(encodeURIComponent).join('/');

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const region = 'auto';
  const service = 's3';
  const payloadHash = sha256Hex(body || '');

  const canonicalHeaders = `host:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';
  const canonicalRequest = [method, encodedPath, '', canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, sha256Hex(canonicalRequest)].join('\n');
  const signingKey = getSignatureKey(secretAccessKey, dateStamp, region, service);
  const signature = crypto.createHmac('sha256', signingKey).update(stringToSign).digest('hex');

  const headers = {
    'x-amz-date': amzDate,
    'x-amz-content-sha256': payloadHash,
    Authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
  };
  if (body) headers['Content-Type'] = contentType;

  const res = await fetchImpl(`https://${host}${encodedPath}`, {
    method,
    headers,
    body: body || undefined
  });
  if (!res.ok) {
    throw new Error(`R2 ${method} ${cleanKey} failed with HTTP ${res.status}`);
  }
  return res;
}

export async function uploadObjectToR2({
  key,
  body,
  contentType = 'application/octet-stream',
  isPrivate = false,
  cdnDomain = null,
  env = process.env,
  fetchImpl = fetch
}) {
  const cleanKey = String(key).replace(/^\/+/, '');
  const buffer = Buffer.isBuffer(body) ? body : Buffer.from(body);

  if (!isR2LiveConfigured(env)) {
    const mirrorRoot = resolveLocalR2MirrorRoot(env);
    const bucketDir = isPrivate ? 'private' : 'public';
    const targetPath = path.join(mirrorRoot, bucketDir, cleanKey);
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, buffer);
    return {
      mode: 'simulated',
      key: cleanKey,
      sizeBytes: buffer.length,
      localMirrorPath: targetPath,
      publicUrl: isPrivate
        ? null
        : cdnDomain
          ? `https://cdn.${cdnDomain}/${cleanKey}`
          : `/r2/${cleanKey}`
    };
  }

  const bucket = isPrivate
    ? env.R2_PRIVATE_BUCKET?.trim() || env.R2_PUBLIC_BUCKET?.trim()
    : env.R2_PUBLIC_BUCKET?.trim();

  await r2SignedFetch({ method: 'PUT', bucket, key: cleanKey, body: buffer, contentType, env, fetchImpl });

  const publicBase = cdnDomain
    ? `https://cdn.${cdnDomain}`
    : env.R2_PUBLIC_BASE_URL?.trim()?.replace(/\/$/, '') || `https://${buildR2Host(env.R2_ACCOUNT_ID.trim(), bucket)}`;

  return {
    mode: 'live',
    key: cleanKey,
    sizeBytes: buffer.length,
    publicUrl: isPrivate ? null : `${publicBase}/${cleanKey}`
  };
}

export async function downloadObjectFromR2({
  key,
  isPrivate = true,
  env = process.env,
  fetchImpl = fetch
}) {
  const cleanKey = String(key).replace(/^\/+/, '');
  if (!isR2LiveConfigured(env)) {
    const mirrorRoot = resolveLocalR2MirrorRoot(env);
    const targetPath = path.join(mirrorRoot, isPrivate ? 'private' : 'public', cleanKey);
    if (!fs.existsSync(targetPath)) {
      throw new Error(`R2 object not found: ${cleanKey}`);
    }
    return fs.readFileSync(targetPath);
  }

  const bucket = isPrivate
    ? env.R2_PRIVATE_BUCKET?.trim() || env.R2_PUBLIC_BUCKET?.trim()
    : env.R2_PUBLIC_BUCKET?.trim();

  const res = await r2SignedFetch({ method: 'GET', bucket, key: cleanKey, env, fetchImpl });
  return Buffer.from(await res.arrayBuffer());
}

/**
 * Uploads a site's SQLite database snapshot to off-site R2 private storage
 * with a 30-day retention policy.
 */
export async function uploadOffsiteSiteBackup({
  slug,
  dbPath,
  source = 'scheduled',
  retentionDays = 30,
  env = process.env,
  fetchImpl = fetch
}) {
  if (!fs.existsSync(dbPath)) {
    throw new Error(`Site database not found: ${dbPath}`);
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `${slug}-${stamp}-${source}.db`;
  const key = `backups/${slug}/${filename}`;
  const buffer = fs.readFileSync(dbPath);

  const uploaded = await uploadObjectToR2({
    key,
    body: buffer,
    contentType: 'application/x-sqlite3',
    isPrivate: true,
    env,
    fetchImpl
  });

  // Prune expired local mirror backups older than retentionDays
  let pruned = 0;
  if (!isR2LiveConfigured(env)) {
    const siteBackupDir = path.join(resolveLocalR2MirrorRoot(env), 'private', 'backups', slug);
    if (fs.existsSync(siteBackupDir)) {
      const cutoff = Date.now() - retentionDays * 86400 * 1000;
      for (const file of fs.readdirSync(siteBackupDir)) {
        const full = path.join(siteBackupDir, file);
        const stat = fs.statSync(full);
        if (stat.mtimeMs < cutoff) {
          fs.rmSync(full, { force: true });
          pruned += 1;
        }
      }
    }
  }

  return {
    ...uploaded,
    filename,
    retentionDays,
    pruned
  };
}

export async function testR2Connection(opts = {}) {
  const env = opts.env || process.env;
  if (!isR2LiveConfigured(env)) {
    return {
      mode: 'simulated',
      ok: true,
      bucket: null,
      localMirrorDir: resolveLocalR2MirrorRoot(env)
    };
  }
  const accountId = env.R2_ACCOUNT_ID.trim();
  const accessKeyId = env.R2_ACCESS_KEY_ID.trim();
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY.trim();
  const bucket = env.R2_PRIVATE_BUCKET?.trim() || env.R2_PUBLIC_BUCKET?.trim();
  const host = buildR2Host(accountId, bucket);
  const fetchImpl = opts.fetchImpl || fetch;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const region = 'auto';
  const service = 's3';
  const payloadHash = sha256Hex('');
  const query = 'list-type=2&max-keys=1';
  const canonicalHeaders = `host:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';
  const canonicalRequest = ['GET', '/', query, canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, sha256Hex(canonicalRequest)].join('\n');
  const signingKey = getSignatureKey(secretAccessKey, dateStamp, region, service);
  const signature = crypto.createHmac('sha256', signingKey).update(stringToSign).digest('hex');

  const res = await fetchImpl(`https://${host}/?${query}`, {
    method: 'GET',
    headers: {
      'x-amz-date': amzDate,
      'x-amz-content-sha256': payloadHash,
      Authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
    }
  });
  if (!res.ok) {
    throw new Error(`R2 bucket check failed with HTTP ${res.status}`);
  }
  return { mode: 'live', ok: true, bucket };
}


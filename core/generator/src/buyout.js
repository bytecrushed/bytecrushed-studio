import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { openSiteDb } from '@bytecrushed/site-db';

// Standard IEEE 802.3 CRC32 table for PKZIP archives
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i += 1) {
  let c = i;
  for (let k = 0; k < 8; k += 1) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Pure zero-dependency standard PKZIP archive builder (Deflate + CRC32).
 * Compatible with unzip, macOS Finder, Windows Explorer, and Node/Python zip tools.
 */
export function buildZipBuffer(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf8');
    const rawData = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data);
    const compressed = zlib.deflateRawSync(rawData, { level: 6 });
    const checksum = crc32(rawData);

    // Local file header (30 bytes + name)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0, 6); // flags
    localHeader.writeUInt16LE(8, 8); // method: deflate
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0, 12); // mod date
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(rawData.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra length

    localParts.push(localHeader, nameBuf, compressed);

    // Central directory header (46 bytes + name)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // signature
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0, 8); // flags
    centralHeader.writeUInt16LE(8, 10); // method: deflate
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(rawData.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42); // relative offset of local header

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // EOCD signature
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function copyFilteredDir(srcDir, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (['node_modules', '.next', '.git'].includes(entry.name)) continue;
    if (entry.name.endsWith('.db-wal') || entry.name.endsWith('.db-shm')) continue;
    const src = path.join(srcDir, entry.name);
    const dst = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyFilteredDir(src, dst);
    } else if (entry.isFile()) {
      fs.copyFileSync(src, dst);
    }
  }
}

function collectFilesRecursive(dir, base = dir, prefix = '') {
  const entries = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(base, full).replace(/\\/g, '/');
    if (entry.isDirectory()) {
      entries.push(...collectFilesRecursive(full, base, prefix));
    } else if (entry.isFile()) {
      entries.push({
        name: prefix ? `${prefix}/${rel}` : rel,
        data: fs.readFileSync(full)
      });
    }
  }
  return entries;
}

function isLocalizableRemoteImage(url) {
  if (!url || typeof url !== 'string') return false;
  return (
    url.startsWith('/r2/') ||
    /^https?:\/\/cdn\.[^/]+\//i.test(url) ||
    url.includes('.r2.dev/') ||
    url.includes('.r2.cloudflarestorage.com/')
  );
}

function buildHandoverReadme(businessName, slug) {
  return `# ${businessName} — Standalone Next.js Website

This archive contains your complete, independent **Next.js App Router** website (Plain JavaScript + Tailwind CSS + SQLite \`data/site.db\`) with all media assets localised under \`public/uploads/\`.

## Requirements
- **Node.js 22.5 or newer**

## Quick Start (Any VPS, Railway, Render, Fly.io, or Local Machine)

\`\`\`bash
# 1. Copy environment template and fill in your own keys
cp .env.example .env

# 2. Install dependencies
npm install

# 3. Build for production
npm run build

# 4. Start the web server
PORT=3000 npm start
\`\`\`

## Switching Payments to Standard Stripe Keys

Your site uses standard Stripe Checkout & signed webhooks with zero proprietary dependencies:
1. Open [Stripe Dashboard → Developers → API Keys](https://dashboard.stripe.com/apikeys) and paste your \`STRIPE_SECRET_KEY\` into \`.env\`.
2. Add a Stripe webhook endpoint pointing to \`https://yourdomain.co.uk/api/public/store/webhook\` for \`checkout.session.completed\` and \`charge.refunded\`, and paste the signing secret into \`STRIPE_WEBHOOK_SECRET\`.
3. Set \`NEXT_PUBLIC_SITE_URL=https://yourdomain.co.uk\` so automatic \`/sitemap.xml\`, \`/robots.txt\`, and Schema.org JSON-LD use your live domain.

## Database & Media Backups
- All pages, copy, products, orders, bookings, and enquiries live in \`data/site.db\`.
- All uploaded website images live in \`public/uploads/\`.
- Back up both \`data/site.db\` and \`public/uploads/\` regularly.

*(Exported package: \`${slug}\`)*
`;
}

function buildHandoverEnvExample() {
  return `# Server & Site URL
PORT=3000
NEXT_PUBLIC_SITE_URL=https://yourdomain.co.uk
SITE_DB_PATH=./data/site.db
REVALIDATE_SECRET=change-this-to-a-random-string

# Standard Stripe Keys (only required if E-Commerce is enabled)
STRIPE_SECRET_KEY=sk_live_replace_me
STRIPE_WEBHOOK_SECRET=whsec_replace_me

# Optional Email & Newsletter (Resend)
RESEND_API_KEY=
RESEND_AUDIENCE_ID=

# Optional Anti-Spam (Cloudflare Turnstile)
CLOUDFLARE_TURNSTILE_SECRET_KEY=

# Optional Analytics (Cloudflare Web Analytics, Plausible, or Umami)
NEXT_PUBLIC_CF_ANALYTICS_TOKEN=
NEXT_PUBLIC_PLAUSIBLE_DOMAIN=
NEXT_PUBLIC_UMAMI_WEBSITE_ID=
`;
}

/**
 * Exports a clean, standalone One-Click Buyout ZIP containing:
 * - Standalone plain-JS Next.js App Router site (zero Owner Portal / admin code)
 * - Checkpointed SQLite data/site.db
 * - Localised R2/CDN images downloaded into public/uploads/ with URLs rewritten in site.db
 * - Handover README.md and standard .env.example
 */
export async function exportBuyoutZip({
  slug,
  businessName,
  projectDir,
  outputZipPath,
  downloadMedia = null
}) {
  const absProject = path.resolve(projectDir);
  if (!fs.existsSync(absProject)) {
    throw new Error(`Project directory not found: ${absProject}`);
  }

  // Checkpoint WAL on live site.db so main db file is 100% consistent
  const liveDbPath = path.join(absProject, 'data', 'site.db');
  if (fs.existsSync(liveDbPath)) {
    const h = openSiteDb(liveDbPath);
    try {
      h.sqlite.pragma('wal_checkpoint(TRUNCATE)');
    } finally {
      h.close();
    }
  }

  const stageDir = fs.mkdtempSync(path.join(os.tmpdir(), `bc-buyout-${slug}-`));
  try {
    copyFilteredDir(absProject, stageDir);

    // Download & localise any R2/CDN images referenced inside staged data/site.db
    const stagedDbPath = path.join(stageDir, 'data', 'site.db');
    const uploadsDir = path.join(stageDir, 'public', 'uploads');
    let rewrittenMediaCount = 0;

    if (fs.existsSync(stagedDbPath)) {
      const handle = openSiteDb(stagedDbPath);
      try {
        const { sqlite } = handle;
        const candidateUrls = new Set();

        for (const r of sqlite.prepare('SELECT url FROM media_assets').all()) {
          if (isLocalizableRemoteImage(r.url)) candidateUrls.add(r.url);
        }
        for (const r of sqlite.prepare('SELECT image_url FROM products').all()) {
          if (isLocalizableRemoteImage(r.image_url)) candidateUrls.add(r.image_url);
        }
        for (const r of sqlite.prepare('SELECT cover_image FROM blog_posts').all()) {
          if (isLocalizableRemoteImage(r.cover_image)) candidateUrls.add(r.cover_image);
        }
        for (const r of sqlite.prepare('SELECT image_url FROM gallery_items').all()) {
          if (isLocalizableRemoteImage(r.image_url)) candidateUrls.add(r.image_url);
        }
        for (const r of sqlite.prepare('SELECT data_json FROM page_sections').all()) {
          const matches = String(r.data_json || '').match(/(?:https?:\/\/cdn\.[^"'\s]+|\/r2\/[^"'\s]+)/gi) || [];
          for (const m of matches) {
            if (isLocalizableRemoteImage(m)) candidateUrls.add(m);
          }
        }

        const urlMap = new Map();
        for (const remoteUrl of candidateUrls) {
          let bytes = null;
          if (downloadMedia) {
            bytes = await downloadMedia(remoteUrl).catch(() => null);
          } else if (remoteUrl.startsWith('http://') || remoteUrl.startsWith('https://')) {
            const res = await fetch(remoteUrl, { signal: AbortSignal.timeout(5000) }).catch(() => null);
            if (res?.ok) bytes = Buffer.from(await res.arrayBuffer());
          }
          if (!bytes) continue;

          fs.mkdirSync(uploadsDir, { recursive: true });
          const rawName = path.basename(remoteUrl.split('?')[0]) || 'asset.jpg';
          const safeExt = path.extname(rawName) || '.jpg';
          const safeFile = `local-${crypto.createHash('sha256').update(remoteUrl).digest('hex').slice(0, 10)}${safeExt}`;
          fs.writeFileSync(path.join(uploadsDir, safeFile), bytes);
          urlMap.set(remoteUrl, `/uploads/${safeFile}`);
        }

        if (urlMap.size > 0) {
          const tx = sqlite.transaction(() => {
            for (const [oldUrl, localUrl] of urlMap.entries()) {
              sqlite.prepare('UPDATE media_assets SET url = ? WHERE url = ?').run(localUrl, oldUrl);
              sqlite.prepare('UPDATE products SET image_url = ? WHERE image_url = ?').run(localUrl, oldUrl);
              sqlite.prepare('UPDATE blog_posts SET cover_image = ? WHERE cover_image = ?').run(localUrl, oldUrl);
              sqlite.prepare('UPDATE gallery_items SET image_url = ? WHERE image_url = ?').run(localUrl, oldUrl);

              const sections = sqlite.prepare('SELECT id, data_json FROM page_sections').all();
              for (const sec of sections) {
                if (String(sec.data_json || '').includes(oldUrl)) {
                  sqlite
                    .prepare('UPDATE page_sections SET data_json = ? WHERE id = ?')
                    .run(String(sec.data_json).split(oldUrl).join(localUrl), sec.id);
                }
              }
              rewrittenMediaCount += 1;
            }
          });
          tx();
          sqlite.pragma('wal_checkpoint(TRUNCATE)');
        }
      } finally {
        handle.close();
      }
      // Remove WAL/SHM after checkpointing staged DB
      for (const suffix of ['-wal', '-shm']) {
        if (fs.existsSync(stagedDbPath + suffix)) fs.rmSync(stagedDbPath + suffix, { force: true });
      }
    }

    // Write clean handover README.md and standard .env.example
    fs.writeFileSync(path.join(stageDir, 'README.md'), buildHandoverReadme(businessName || slug, slug), 'utf8');
    fs.writeFileSync(path.join(stageDir, '.env.example'), buildHandoverEnvExample(), 'utf8');

    const entries = collectFilesRecursive(stageDir, stageDir, slug);
    const zipBuffer = buildZipBuffer(entries);

    const absOut = path.resolve(outputZipPath);
    fs.mkdirSync(path.dirname(absOut), { recursive: true });
    fs.writeFileSync(absOut, zipBuffer);

    return {
      zipPath: absOut,
      sizeBytes: zipBuffer.length,
      filesCount: entries.length,
      rewrittenMediaCount
    };
  } finally {
    fs.rmSync(stageDir, { recursive: true, force: true });
  }
}

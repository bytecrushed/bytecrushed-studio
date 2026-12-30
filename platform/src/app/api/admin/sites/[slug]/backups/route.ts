import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { and, desc, eq } from 'drizzle-orm';
import { openSiteDb } from '@bytecrushed/site-db';
import { backups, getDb, resolvePlatformDbPath, sites } from '@/db';
import { recordAuditLog } from '@/lib/audit';
import { checkSuperAdminAccess } from '@/lib/guards';
import { ensureSiteDbReady, revalidateHostedClientSite } from '@/lib/site-access';
import { getNumberSetting } from '@/lib/platform-settings';

function resolveBackupsRoot(slug: string): string {
  const dataDir = path.dirname(resolvePlatformDbPath());
  return path.join(dataDir, 'backups', slug);
}

function createSiteBackupFile(
  site: { id: string; slug: string; name: string; industry: string },
  source: 'manual' | 'scheduled' | 'pre_restore',
  actorUserId: string
) {
  const { dbPath } = ensureSiteDbReady(site);
  const handle = openSiteDb(dbPath);
  try {
    handle.sqlite.pragma('wal_checkpoint(TRUNCATE)');
  } finally {
    handle.close();
  }

  const backupDir = resolveBackupsRoot(site.slug);
  fs.mkdirSync(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `${site.slug}-${stamp}-${source}.db`;
  const targetPath = path.join(backupDir, filename);
  fs.copyFileSync(dbPath, targetPath);
  const sizeBytes = fs.statSync(targetPath).size;

  const db = getDb();
  const record = {
    id: `bkp_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
    siteId: site.id,
    filename,
    filePath: targetPath,
    sizeBytes,
    source,
    createdByUserId: actorUserId,
    createdAt: new Date()
  };
  db.insert(backups).values(record).run();
  return record;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  const { slug } = await context.params;
  const db = getDb();
  const site = db.select().from(sites).where(eq(sites.slug, slug)).get();
  if (!site) {
    return NextResponse.json({ error: 'Site not found' }, { status: 404 });
  }

  const list = db
    .select()
    .from(backups)
    .where(eq(backups.siteId, site.id))
    .orderBy(desc(backups.createdAt))
    .all()
    .map((b) => ({
      id: b.id,
      filename: b.filename,
      sizeBytes: b.sizeBytes,
      source: b.source,
      existsOnDisk: fs.existsSync(b.filePath),
      createdAt: b.createdAt.toISOString()
    }));

  return NextResponse.json({ ok: true, backups: list });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok || !guard.user) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  const { slug } = await context.params;
  const db = getDb();
  const site = db.select().from(sites).where(eq(sites.slug, slug)).get();
  if (!site) {
    return NextResponse.json({ error: 'Site not found' }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  const action = String(body?.action || 'create');

  if (action === 'restore') {
    const backupId = String(body?.backupId || '').trim();
    if (!backupId) {
      return NextResponse.json({ error: 'backupId is required to restore' }, { status: 400 });
    }
    const targetBackup = db
      .select()
      .from(backups)
      .where(and(eq(backups.id, backupId), eq(backups.siteId, site.id)))
      .get();
    if (!targetBackup || !fs.existsSync(targetBackup.filePath)) {
      return NextResponse.json({ error: 'Backup file not found' }, { status: 404 });
    }

    // Automatically snapshot current live DB before overwriting
    const safetySnapshot = createSiteBackupFile(site, 'pre_restore', guard.user.id);
    const { dbPath } = ensureSiteDbReady(site);
    for (const suffix of ['-wal', '-shm']) {
      if (fs.existsSync(dbPath + suffix)) fs.rmSync(dbPath + suffix, { force: true });
    }
    fs.copyFileSync(targetBackup.filePath, dbPath);
    await revalidateHostedClientSite(site.slug);

    recordAuditLog({
      actorUserId: guard.user.id,
      siteId: site.id,
      action: 'admin.database.restored',
      metadata: { restoredBackupId: backupId, safetySnapshotId: safetySnapshot.id }
    });

    return NextResponse.json({
      ok: true,
      restoredFrom: targetBackup.filename,
      safetySnapshot: safetySnapshot.filename
    });
  }

  const created = createSiteBackupFile(site, 'manual', guard.user.id);
  const maxSnapshots = Math.max(1, Math.round(getNumberSetting('backups.maxSnapshotsPerSite', 30)));
  const maxAgeDays = Math.max(1, Math.round(getNumberSetting('backups.maxAgeDays', 30)));
  const cutoffMs = Date.now() - maxAgeDays * 86400 * 1000;
  const siteBackups = db
    .select()
    .from(backups)
    .where(eq(backups.siteId, site.id))
    .orderBy(desc(backups.createdAt))
    .all()
    .filter((b) => !b.source.startsWith('r2'));
  siteBackups.forEach((b, idx) => {
    if (idx >= maxSnapshots || b.createdAt.getTime() < cutoffMs) {
      if (fs.existsSync(b.filePath)) {
        try {
          fs.rmSync(b.filePath, { force: true });
        } catch {
          // ignore
        }
      }
      db.delete(backups).where(eq(backups.id, b.id)).run();
    }
  });
  recordAuditLog({
    actorUserId: guard.user.id,
    siteId: site.id,
    action: 'admin.database.backup_created',
    metadata: { backupId: created.id, filename: created.filename, sizeBytes: created.sizeBytes }
  });

  return NextResponse.json(
    {
      ok: true,
      backup: {
        id: created.id,
        filename: created.filename,
        sizeBytes: created.sizeBytes,
        source: created.source,
        createdAt: created.createdAt.toISOString()
      }
    },
    { status: 201 }
  );
}

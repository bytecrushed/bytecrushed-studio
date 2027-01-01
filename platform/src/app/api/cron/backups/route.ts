import { NextResponse } from 'next/server';
import { backupAllCustomApps, backupsConfigured } from '@/lib/backups';
import { checkSuperAdminAccess } from '@/lib/guards';

/** Call from a scheduler (e.g. a daily systemd timer) with `Authorization: Bearer $CRON_SECRET`. */
export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authorized =
    (cronSecret && request.headers.get('authorization') === `Bearer ${cronSecret}`) || (await checkSuperAdminAccess()).ok;
  if (!authorized) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  if (!backupsConfigured()) {
    return NextResponse.json({ ok: false, error: 'Backups are not configured yet (R2 keys and restic password).' }, { status: 503 });
  }
  const results = await backupAllCustomApps();
  return NextResponse.json({ ok: results.every((r) => r.ok), results });
}

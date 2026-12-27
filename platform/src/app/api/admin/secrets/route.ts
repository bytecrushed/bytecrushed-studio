import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkSuperAdminAccess } from '@/lib/guards';
import { deleteSiteSecret, listSiteSecretKeys, setSiteSecret } from '@/lib/vault';
import { recordAuditLog } from '@/lib/audit';

const upsertSecretSchema = z.object({
  siteId: z.string().min(1),
  keyName: z
    .string()
    .trim()
    .regex(/^[A-Z0-9_]{2,64}$/, 'Key name must be uppercase letters, numbers, and underscores'),
  value: z.string().min(1, 'Secret value is required')
});

export async function GET(request: Request) {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const siteId = searchParams.get('siteId') || '';
  if (!siteId) {
    return NextResponse.json({ error: 'siteId query parameter is required' }, { status: 400 });
  }

  const keys = listSiteSecretKeys(siteId);
  return NextResponse.json({ ok: true, keys });
}

export async function POST(request: Request) {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok || !guard.user) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  const body = await request.json();
  const parsed = upsertSecretSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid secret payload' },
      { status: 400 }
    );
  }

  const saved = await setSiteSecret(
    parsed.data.siteId,
    parsed.data.keyName,
    parsed.data.value,
    guard.user.id
  );

  recordAuditLog({
    actorUserId: guard.user.id,
    siteId: parsed.data.siteId,
    action: 'admin.secret.updated',
    metadata: { keyName: parsed.data.keyName }
  });

  return NextResponse.json({ ok: true, secret: saved }, { status: 201 });
}

export async function DELETE(request: Request) {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok || !guard.user) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const siteId = searchParams.get('siteId') || '';
  const keyName = searchParams.get('keyName') || '';
  if (!siteId || !keyName) {
    return NextResponse.json({ error: 'siteId and keyName are required' }, { status: 400 });
  }

  deleteSiteSecret(siteId, keyName);
  recordAuditLog({
    actorUserId: guard.user.id,
    siteId,
    action: 'admin.secret.deleted',
    metadata: { keyName }
  });

  return NextResponse.json({ ok: true });
}

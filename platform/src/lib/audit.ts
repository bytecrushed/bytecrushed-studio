import crypto from 'node:crypto';
import { auditLogs, getDb } from '@/db';

export function recordAuditLog({
  actorUserId = null,
  siteId = null,
  action,
  metadata = {},
  ipAddress = ''
}: {
  actorUserId?: string | null;
  siteId?: string | null;
  action: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}) {
  const db = getDb();
  db.insert(auditLogs)
    .values({
      id: `aud_${crypto.randomUUID()}`,
      actorUserId,
      siteId,
      action,
      metadataJson: JSON.stringify(metadata),
      ipAddress,
      createdAt: new Date()
    })
    .run();
}

import crypto from 'node:crypto';
import { and, asc, eq, isNull, or } from 'drizzle-orm';
import { getDb, projectOrders, siteMemberships, sites, studioMessages } from '@/db';

export interface ThreadRef {
  siteId: string | null;
  orderId: string | null;
}

/** Resolve a thread from a site slug and/or order id, linking site <-> order when possible. */
export function resolveThread(input: { siteSlug?: string | null; orderId?: string | null }) {
  const db = getDb();
  let site = input.siteSlug
    ? db.select().from(sites).where(eq(sites.slug, input.siteSlug)).get() || null
    : null;
  let order = input.orderId
    ? db.select().from(projectOrders).where(eq(projectOrders.id, input.orderId)).get() || null
    : null;
  if (!order && site) {
    order = db.select().from(projectOrders).where(eq(projectOrders.siteId, site.id)).get() || null;
  }
  if (!site && order?.siteId) {
    site = db.select().from(sites).where(eq(sites.id, order.siteId)).get() || null;
  }
  return { site, order, ref: { siteId: site?.id ?? null, orderId: order?.id ?? null } as ThreadRef };
}

function threadWhere(ref: ThreadRef) {
  const conds = [];
  if (ref.orderId) conds.push(eq(studioMessages.orderId, ref.orderId));
  if (ref.siteId) conds.push(eq(studioMessages.siteId, ref.siteId));
  return conds.length > 1 ? or(...conds) : conds[0];
}

export function listMessages(ref: ThreadRef) {
  const where = threadWhere(ref);
  if (!where) return [];
  return getDb()
    .select()
    .from(studioMessages)
    .where(where)
    .orderBy(asc(studioMessages.createdAt))
    .all()
    .map((m) => ({
      id: m.id,
      senderRole: m.senderRole as 'admin' | 'client',
      senderName: m.senderName,
      body: m.body,
      createdAt: m.createdAt.toISOString()
    }));
}

export function postMessage(
  ref: ThreadRef,
  sender: { userId: string | null; role: 'admin' | 'client'; name: string },
  body: string
) {
  const now = new Date();
  const id = `msg_${crypto.randomUUID()}`;
  getDb()
    .insert(studioMessages)
    .values({
      id,
      siteId: ref.siteId,
      orderId: ref.orderId,
      senderUserId: sender.userId,
      senderRole: sender.role,
      senderName: sender.name.slice(0, 100) || (sender.role === 'admin' ? 'bytecrushed' : 'Client'),
      body: body.trim().slice(0, 4000),
      readByAdminAt: sender.role === 'admin' ? now : null,
      readByClientAt: sender.role === 'client' ? now : null,
      createdAt: now
    })
    .run();
  return id;
}

/** Mark messages from the other party as read for the viewer. */
export function markThreadRead(ref: ThreadRef, viewer: 'admin' | 'client') {
  const where = threadWhere(ref);
  if (!where) return;
  const now = new Date();
  if (viewer === 'admin') {
    getDb()
      .update(studioMessages)
      .set({ readByAdminAt: now })
      .where(and(where, eq(studioMessages.senderRole, 'client'), isNull(studioMessages.readByAdminAt)))
      .run();
  } else {
    getDb()
      .update(studioMessages)
      .set({ readByClientAt: now })
      .where(and(where, eq(studioMessages.senderRole, 'admin'), isNull(studioMessages.readByClientAt)))
      .run();
  }
}

export function userCanAccessThread(
  userId: string,
  ref: { site: { id: string } | null; order: { userId: string | null } | null }
): boolean {
  if (ref.order?.userId === userId) return true;
  if (!ref.site) return false;
  const m = getDb()
    .select({ id: siteMemberships.id })
    .from(siteMemberships)
    .where(and(eq(siteMemberships.siteId, ref.site.id), eq(siteMemberships.userId, userId)))
    .get();
  return Boolean(m);
}

import { desc, eq, isNull, and } from 'drizzle-orm';
import { enquiries, getDb, projectOrders, sites, studioMessages } from '@/db';

export type TaskKind =
  | 'reply'
  | 'go_live'
  | 'quote'
  | 'confirm_payment'
  | 'start_build'
  | 'send_preview'
  | 'past_due'
  | 'enquiry';

export interface WorkTask {
  id: string;
  kind: TaskKind;
  priority: number;
  title: string;
  detail: string;
  orderId: string | null;
  siteSlug: string | null;
  enquiryId?: string | null;
  customerName?: string;
  createdAt: string;
}

export interface WaitingItem {
  id: string;
  title: string;
  detail: string;
  siteSlug: string | null;
  orderId: string | null;
}

const PRIORITY: Record<TaskKind, number> = {
  reply: 1,
  go_live: 2,
  quote: 3,
  confirm_payment: 4,
  start_build: 5,
  send_preview: 6,
  past_due: 7,
  enquiry: 8
};

/** Works out what the admin should do next, ordered by priority. */
export function computeWorkQueue() {
  const db = getDb();
  const siteRows = db.select().from(sites).all();
  const siteById = new Map(siteRows.map((s) => [s.id, s]));
  const orders = db
    .select()
    .from(projectOrders)
    .orderBy(desc(projectOrders.createdAt))
    .all()
    .filter((o) => o.paymentStatus !== 'cancelled');

  const tasks: WorkTask[] = [];
  const waiting: WaitingItem[] = [];

  // Unread client messages, grouped per conversation
  const unread = db
    .select()
    .from(studioMessages)
    .where(and(eq(studioMessages.senderRole, 'client'), isNull(studioMessages.readByAdminAt)))
    .orderBy(desc(studioMessages.createdAt))
    .all();
  const seenThreads = new Set<string>();
  const orderBySite = new Map(orders.filter((o) => o.siteId).map((o) => [o.siteId as string, o]));
  for (const m of unread) {
    const order = m.orderId
      ? orders.find((o) => o.id === m.orderId)
      : m.siteId
        ? orderBySite.get(m.siteId)
        : undefined;
    const site = m.siteId ? siteById.get(m.siteId) : order?.siteId ? siteById.get(order.siteId) : undefined;
    const key = order?.id || site?.id || m.id;
    if (seenThreads.has(key)) continue;
    seenThreads.add(key);
    const count = unread.filter((u) => (u.orderId && u.orderId === order?.id) || (u.siteId && u.siteId === site?.id)).length;
    tasks.push({
      id: `reply:${key}`,
      kind: 'reply',
      priority: PRIORITY.reply,
      title: `Reply to ${m.senderName}`,
      detail: `${count} unread · “${m.body.slice(0, 90)}${m.body.length > 90 ? '…' : ''}”`,
      orderId: order?.id ?? null,
      siteSlug: site?.slug ?? order?.siteSlug ?? null,
      customerName: order?.businessName || site?.name,
      createdAt: m.createdAt.toISOString()
    });
  }

  for (const o of orders) {
    const site = o.siteId ? siteById.get(o.siteId) : undefined;
    const base = {
      orderId: o.id,
      siteSlug: site?.slug ?? o.siteSlug ?? null,
      customerName: o.businessName,
      createdAt: o.createdAt.toISOString()
    };

    if (!site) {
      if (o.paymentStatus === 'pending_quote') {
        tasks.push({
          ...base,
          id: `quote:${o.id}`,
          kind: 'quote',
          priority: PRIORITY.quote,
          title: `Quote ${o.businessName}`,
          detail: o.customRequest ? `Custom request: ${o.customRequest.slice(0, 110)}` : 'Custom quote requested'
        });
      } else if (o.paymentStatus === 'reserved') {
        tasks.push({
          ...base,
          id: `pay:${o.id}`,
          kind: 'confirm_payment',
          priority: PRIORITY.confirm_payment,
          title: `Confirm payment from ${o.customerName}`,
          detail: `£${o.dueTodayGbp} due · ${o.businessName} reserved a slot`
        });
      } else if (o.paymentStatus === 'paid') {
        tasks.push({
          ...base,
          id: `build:${o.id}`,
          kind: 'start_build',
          priority: PRIORITY.start_build,
          title: `Start building ${o.businessName}`,
          detail: `Paid £${o.dueTodayGbp} · ${o.industry} · ${o.presetId}`
        });
      }
      continue;
    }

    if (site.status === 'draft') {
      tasks.push({
        ...base,
        id: `preview:${o.id}`,
        kind: 'send_preview',
        priority: PRIORITY.send_preview,
        title: `Send ${o.businessName} a preview`,
        detail: 'Draft is hidden from the client. Polish it, then send it with a message.'
      });
    } else if (site.status === 'staging') {
      if (site.approvedForLaunchAt) {
        tasks.push({
          ...base,
          id: `live:${o.id}`,
          kind: 'go_live',
          priority: PRIORITY.go_live,
          title: `Take ${o.businessName} live`,
          detail: `Client approved on ${site.approvedForLaunchAt.toLocaleDateString('en-GB')}. Connect the domain and go live.`
        });
      } else {
        waiting.push({
          id: `wait:${o.id}`,
          title: o.businessName,
          detail: 'Preview shared — chatting through changes until it is ready to go public',
          siteSlug: site.slug,
          orderId: o.id
        });
      }
    }
  }

  for (const s of siteRows) {
    if (s.status === 'past_due') {
      tasks.push({
        id: `due:${s.id}`,
        kind: 'past_due',
        priority: PRIORITY.past_due,
        title: `${s.name} is past due`,
        detail: s.pastDueSince ? `Since ${s.pastDueSince.toLocaleDateString('en-GB')}` : 'Payment overdue',
        orderId: null,
        siteSlug: s.slug,
        customerName: s.name,
        createdAt: (s.pastDueSince || s.updatedAt).toISOString()
      });
    }
  }

  const newEnquiries = db.select().from(enquiries).where(eq(enquiries.status, 'new')).orderBy(desc(enquiries.createdAt)).all();
  const orderIdsInEnquiries = new Set(orders.map((o) => o.id));
  for (const e of newEnquiries) {
    // Order-mirrored enquiries are already handled by the order tasks above
    const mirrored = [...orderIdsInEnquiries].some((id) => e.message.includes(id));
    if (mirrored) continue;
    tasks.push({
      id: `enq:${e.id}`,
      kind: 'enquiry',
      priority: PRIORITY.enquiry,
      title: `Reply to enquiry from ${e.businessName || e.name}`,
      detail: e.message.slice(0, 120),
      orderId: null,
      siteSlug: null,
      enquiryId: e.id,
      customerName: e.businessName || e.name,
      createdAt: e.createdAt.toISOString()
    });
  }

  tasks.sort((a, b) => a.priority - b.priority || a.createdAt.localeCompare(b.createdAt));
  return { tasks, waiting };
}

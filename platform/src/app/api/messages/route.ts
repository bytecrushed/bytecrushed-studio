import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkSuperAdminAccess, getServerAuthContext } from '@/lib/guards';
import {
  listMessages,
  markThreadRead,
  postMessage,
  resolveThread,
  userCanAccessThread
} from '@/lib/messages';
import { sendPlatformEmail } from '@/lib/email';
import { stagingCookieName, verifyStagingToken } from '@/lib/staging';

const postSchema = z.object({
  body: z.string().trim().min(1, 'Write a message first').max(4000),
  siteSlug: z.string().trim().optional(),
  orderId: z.string().trim().optional(),
  name: z.string().trim().max(100).optional()
});

async function authorize(siteSlug?: string | null, orderId?: string | null) {
  const thread = resolveThread({ siteSlug, orderId });
  if (!thread.site && !thread.order) {
    return { error: NextResponse.json({ error: 'Conversation not found' }, { status: 404 }) };
  }

  const admin = await checkSuperAdminAccess();
  if (admin.ok && admin.user) {
    return { thread, role: 'admin' as const, user: admin.user };
  }

  const { user } = await getServerAuthContext();
  if (user && userCanAccessThread(user.id, thread)) {
    // Clients never see conversations for sites still hidden as internal drafts
    if (thread.site?.status === 'draft' && !thread.order) {
      return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
    }
    return { thread, role: 'client' as const, user };
  }

  if (thread.site) {
    const cookieStore = await cookies();
    const token = cookieStore.get(stagingCookieName(thread.site.slug))?.value;
    if (verifyStagingToken(token, thread.site.slug, thread.site.stagingPasscodeHash)) {
      return { thread, role: 'client' as const, user: null };
    }
  }

  return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const auth = await authorize(url.searchParams.get('siteSlug'), url.searchParams.get('orderId'));
  if ('error' in auth && auth.error) return auth.error;
  const { thread, role } = auth as Exclude<typeof auth, { error: any }>;
  markThreadRead(thread.ref, role);
  return NextResponse.json({ messages: listMessages(thread.ref), viewerRole: role });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = postSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid message' }, { status: 400 });
  }
  const auth = await authorize(parsed.data.siteSlug, parsed.data.orderId);
  if ('error' in auth && auth.error) return auth.error;
  const { thread, role, user } = auth as Exclude<typeof auth, { error: any }>;

  const name =
    role === 'admin'
      ? 'bytecrushed'
      : user?.name || parsed.data.name || thread.order?.customerName || 'Client';
  postMessage(thread.ref, { userId: user?.id ?? null, role, name }, parsed.data.body);

  // Light-touch email nudge so replies are not missed (best effort)
  const label = thread.site?.name || thread.order?.businessName || 'your project';
  const to =
    role === 'admin'
      ? thread.order?.customerEmail
      : process.env.ADMIN_EMAIL?.trim() || 'hello@bytecrushed.com';
  if (to) {
    void sendPlatformEmail({
      to,
      subject: `New message about ${label}`,
      text: `${name}: ${parsed.data.body}\n\nReply on bytecrushed workspace.`,
      html: `<p><strong>${name.replace(/</g, '&lt;')}</strong> sent a message about ${label.replace(/</g, '&lt;')}.</p><p>Reply on bytecrushed workspace.</p>`
    }).catch(() => {});
  }

  markThreadRead(thread.ref, role);
  return NextResponse.json({ ok: true, messages: listMessages(thread.ref) }, { status: 201 });
}

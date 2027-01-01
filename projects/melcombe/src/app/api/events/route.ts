import { cookies } from 'next/headers';
import { getDb, SESSION_COOKIE } from '@/lib/server';
import { getSessionUser } from '@/lib/auth/sessions';

export const dynamic = 'force-dynamic';

// Cheap change digest per user; the client refetches when it changes. Polling the DB keeps this correct across restarts.
function digest(userId: string, role: string): string {
  const db = getDb();
  const n = db.prepare('SELECT COUNT(*) c, COALESCE(MAX(created_at), \'\') m FROM notifications WHERE user_id = ?').get(userId) as { c: number; m: string };
  const s = role === 'admin'
    ? db.prepare('SELECT (SELECT COUNT(*) FROM shifts) a, (SELECT COUNT(*) FROM attendance) b, (SELECT COUNT(*) FROM users) c, (SELECT COALESCE(SUM(clock_out_at IS NOT NULL),0) FROM attendance) d, (SELECT COUNT(*) FROM shift_assignments) e').get()
    : db.prepare('SELECT COUNT(*) a, COALESCE(SUM(response = \'accepted\'),0) b FROM shift_assignments WHERE user_id = ?').get(userId);
  return JSON.stringify([n, s]);
}

export async function GET(req: Request) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const user = getSessionUser(getDb(), token);
  if (!user) return new Response('Unauthorised', { status: 401 });
  const enc = new TextEncoder();
  let timer: ReturnType<typeof setInterval>;
  const stream = new ReadableStream({
    start(c) {
      let last = '';
      const tick = () => {
        try {
          if (!getSessionUser(getDb(), token)) { c.close(); clearInterval(timer); return; }
          const d = digest(user.id, user.role);
          c.enqueue(enc.encode(d !== last ? `event: change\ndata: ${Date.now()}\n\n` : ': keepalive\n\n'));
          last = d;
        } catch { clearInterval(timer); }
      };
      tick();
      timer = setInterval(tick, 4000);
      req.signal.addEventListener('abort', () => { clearInterval(timer); try { c.close(); } catch {} });
    },
    cancel() { clearInterval(timer); }
  });
  return new Response(stream, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' } });
}

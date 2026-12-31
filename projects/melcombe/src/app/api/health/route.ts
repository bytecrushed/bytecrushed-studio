import { inspectInstallation } from '@/lib/data-dir';

export const dynamic = 'force-dynamic';

export function GET() {
  const state = inspectInstallation();
  return Response.json({ ok: state.status !== 'invalid', installation: state.status });
}

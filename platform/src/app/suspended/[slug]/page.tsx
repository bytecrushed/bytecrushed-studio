import Link from 'next/link';
import { eq } from 'drizzle-orm';
import { Clock } from 'lucide-react';
import { getDb, sites } from '@/db';

export const dynamic = 'force-dynamic';

export default async function SuspendedSitePage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const db = getDb();
  const site = db.select({ name: sites.name, slug: sites.slug }).from(sites).where(eq(sites.slug, slug)).get();
  const displayName = site?.name || slug;

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-5">
      <div className="bc-surface max-w-md rounded-2xl p-8 text-center">
        <Clock className="mx-auto h-8 w-8 text-[var(--accent)]" />
        <p className="font-mono-label mt-4 text-[11px] uppercase tracking-[0.14em] text-[var(--accent)]">
          Temporarily Unavailable
        </p>
        <h1 className="font-display mt-2 text-3xl text-[var(--ink)]">{displayName}</h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--ink-muted)]">
          This website is temporarily paused while hosting maintenance or billing is being updated.
          Please check back shortly.
        </p>
        <div className="mt-7 border-t border-[var(--border)] pt-5">
          <p className="text-xs text-[var(--ink-subtle)]">Are you the website owner?</p>
          <Link href="/portal" className="bc-btn-outline mt-3 inline-flex !text-xs">
            Sign in to ByteCrushed Portal to Restore
          </Link>
        </div>
      </div>
    </div>
  );
}

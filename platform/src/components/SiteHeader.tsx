import Link from 'next/link';
import { ArrowUpRight, Lock } from 'lucide-react';
import { getServerAuthContext } from '@/lib/guards';
import { BrandLockup } from '@/components/BrandMark';

export async function SiteHeader() {
  const { user } = await getServerAuthContext();

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--header-bg)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <BrandLockup href="/" />

        <nav className="hidden items-center gap-7 text-sm font-medium text-[var(--ink-muted)] md:flex" aria-label="Main navigation">
          <Link href="/#work" className="transition-colors hover:text-[var(--accent-text)]">
            Selected Work
          </Link>
          <Link href="/#process" className="transition-colors hover:text-[var(--accent-text)]">
            How It Works
          </Link>
          <Link href="/#pricing" className="transition-colors hover:text-[var(--accent-text)]">
            Pricing
          </Link>
          <Link href="/start" className="transition-colors hover:text-[var(--accent-text)]">
            Start a Project
          </Link>
        </nav>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              {user.role === 'super_admin' ? (
                <Link
                  href="/admin"
                  className="hidden items-center gap-1.5 rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-soft-hover)] sm:inline-flex"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Admin Studio
                </Link>
              ) : null}
              <Link href="/portal" className="bc-btn-primary !px-3.5 !py-2 !text-xs">
                Client Portal
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/sign-in"
                className="text-sm font-medium text-[var(--ink-muted)] transition-colors hover:text-[var(--accent-text)]"
              >
                Sign in
              </Link>
              <Link href="/start" className="bc-btn-primary !px-3.5 !py-2 !text-xs">
                Start a Project
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

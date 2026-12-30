import Link from 'next/link';
import { ArrowUpRight, Lock } from 'lucide-react';
import { getServerAuthContext } from '@/lib/guards';
import { BrandLockup } from '@/components/BrandMark';

export async function SiteHeader() {
  const { user } = await getServerAuthContext();

  return (
    <header className="sticky top-0 z-40 w-full bg-[var(--header-bg)] backdrop-blur-xl">
      <div className="flex h-16 w-full items-center justify-between px-6 sm:px-10 lg:px-16">
        <BrandLockup href="/" />

        <nav
          className="hidden items-center gap-8 text-sm font-medium text-[var(--ink-muted)] md:flex"
          aria-label="Main navigation"
        >
          <Link href="/#portal" className="transition-colors hover:text-[var(--accent-text)]">
            Owner Portal
          </Link>
          <Link href="/#work" className="transition-colors hover:text-[var(--accent-text)]">
            Client Work
          </Link>
          <Link href="/#how-it-works" className="transition-colors hover:text-[var(--accent-text)]">
            How It Works
          </Link>
          <Link href="/#pricing" className="transition-colors hover:text-[var(--accent-text)]">
            Pricing
          </Link>
        </nav>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              {user.role === 'super_admin' ? (
                <Link
                  href="/admin"
                  className="hidden items-center gap-1.5 rounded-lg bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-soft-hover)] sm:inline-flex"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Admin Studio
                </Link>
              ) : null}
              <Link href="/portal" className="bc-btn-primary !px-4 !py-2 !text-xs">
                Owner Portal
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
              <Link href="/start" className="bc-btn-primary !px-4 !py-2 !text-xs">
                Build Your Quote
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

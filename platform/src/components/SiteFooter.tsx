import Link from 'next/link';
import { BrandLockup } from '@/components/BrandMark';

export function SiteFooter() {
  return (
    <footer className="border-t border-[var(--border)] bg-[var(--footer-bg)]">
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <BrandLockup href={null} />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[var(--ink-muted)]">
              Independent UK web and e-commerce studio building fast Next.js websites and online
              shops on a simple monthly care plan — with full code buyout anytime.
            </p>
          </div>

          <div>
            <p className="font-mono-label text-xs text-[var(--ink)]">Studio</p>
            <ul className="mt-3 space-y-2 text-sm text-[var(--ink-muted)]">
              <li>
                <Link href="/#work" className="transition-colors hover:text-[var(--accent-text)]">
                  Selected Work
                </Link>
              </li>
              <li>
                <Link href="/#pricing" className="transition-colors hover:text-[var(--accent-text)]">
                  Pricing
                </Link>
              </li>
              <li>
                <Link href="/start" className="transition-colors hover:text-[var(--accent-text)]">
                  Start a Project
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="font-mono-label text-xs text-[var(--ink)]">Clients</p>
            <ul className="mt-3 space-y-2 text-sm text-[var(--ink-muted)]">
              <li>
                <Link href="/portal" className="transition-colors hover:text-[var(--accent-text)]">
                  Client Portal
                </Link>
              </li>
              <li>
                <Link href="/sign-in" className="transition-colors hover:text-[var(--accent-text)]">
                  Sign In
                </Link>
              </li>
              <li>
                <Link href="/sign-up" className="transition-colors hover:text-[var(--accent-text)]">
                  Create Account
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col justify-between gap-3 border-t border-[var(--border)] pt-6 text-xs text-[var(--ink-subtle)] sm:flex-row">
          <p>© {new Date().getFullYear()} bytecrushed studios. Built in the United Kingdom.</p>
          <p className="font-mono-label text-[var(--ink-muted)]">
            Next.js · Cloudflare Edge · Stripe · Shippo
          </p>
        </div>
      </div>
    </footer>
  );
}

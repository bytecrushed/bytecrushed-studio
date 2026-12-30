import Link from 'next/link';
import { BrandLockup } from '@/components/BrandMark';

export function SiteFooter() {
  return (
    <footer className="w-full bg-[var(--footer-bg)]">
      <div className="w-full px-6 py-16 sm:px-10 lg:px-16">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-4">
            <BrandLockup href={null} />
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[var(--ink-muted)]">
              Independent UK web design, online shop, and managed hosting studio helping small
              businesses get online fast — with bytecrushed workspace, plain-English support, and
              full ownership anytime.
            </p>
          </div>

          <div className="md:col-span-3">
            <p className="text-xs font-semibold text-[var(--ink)]">Studio</p>
            <ul className="mt-3 space-y-2.5 text-sm text-[var(--ink-muted)]">
              <li>
                <Link href="/hosting" className="transition-colors hover:text-[var(--accent-text)]">
                  Managed Hosting &amp; Care
                </Link>
              </li>
              <li>
                <Link href="/workspace" className="transition-colors hover:text-[var(--accent-text)]">
                  bytecrushed workspace
                </Link>
              </li>
              <li>
                <Link href="/work" className="transition-colors hover:text-[var(--accent-text)]">
                  Client Work
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="transition-colors hover:text-[var(--accent-text)]">
                  Pricing
                </Link>
              </li>
              <li>
                <Link href="/about" className="transition-colors hover:text-[var(--accent-text)]">
                  About bytecrushed studios
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <p className="text-xs font-semibold text-[var(--ink)]">Get Started</p>
            <ul className="mt-3 space-y-2.5 text-sm text-[var(--ink-muted)]">
              <li>
                <Link href="/start" className="transition-colors hover:text-[var(--accent-text)]">
                  Build Your Quote
                </Link>
              </li>
              <li>
                <Link href="/portal" className="transition-colors hover:text-[var(--accent-text)]">
                  Open Workspace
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

          <div className="md:col-span-3">
            <p className="text-xs font-semibold text-[var(--ink)]">Mobile Apps</p>
            <ul className="mt-3 space-y-2.5 text-sm text-[var(--ink-muted)]">
              <li className="flex items-center justify-between gap-2">
                <span>iOS App Store</span>
                <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--accent-text)]">
                  Coming soon
                </span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span>Google Play (Android)</span>
                <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--accent-text)]">
                  Coming soon
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col justify-between gap-3 pt-4 text-xs text-[var(--ink-subtle)] sm:flex-row">
          <p>© {new Date().getFullYear()} bytecrushed studios. Made in the United Kingdom.</p>
          <p className="text-[var(--ink-muted)]">
            Fixed upfront pricing · Managed UK hosting · Zero sales commission · You own your website
          </p>
        </div>
      </div>
    </footer>
  );
}

import Link from 'next/link';
import { BrandIcon, BrandLockup } from '@/components/BrandMark';
import { getPublicWebsiteConfig } from '@/lib/platform-settings';

export function SiteFooter() {
  const cfg = getPublicWebsiteConfig();
  const socials = [
    { label: 'Instagram', href: cfg.socialLinks?.instagram },
    { label: 'Facebook', href: cfg.socialLinks?.facebook },
    { label: 'LinkedIn', href: cfg.socialLinks?.linkedin },
    { label: 'X', href: cfg.socialLinks?.x }
  ].filter((s) => Boolean(s.href?.trim()));

  return (
    <footer className="w-full bg-[var(--footer-bg)]">
      <div className="w-full px-6 py-16 sm:px-10 lg:px-16">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <BrandLockup href={null} />
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[var(--ink-muted)]">
              Independent UK web design, online shop, and managed hosting studio helping small
              businesses get online fast — with bytecrushed workspace, plain-English support, and
              full ownership anytime.
            </p>
            {cfg.contactEmail || cfg.contactPhone || socials.length > 0 ? (
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--ink-muted)]">
                {cfg.contactEmail ? (
                  <a href={`mailto:${cfg.contactEmail}`} className="transition-colors hover:text-[var(--accent-text)]">
                    {cfg.contactEmail}
                  </a>
                ) : null}
                {cfg.contactPhone ? (
                  <a href={`tel:${cfg.contactPhone.replace(/\s+/g, '')}`} className="transition-colors hover:text-[var(--accent-text)]">
                    {cfg.contactPhone}
                  </a>
                ) : null}
                {socials.map((s) => (
                  <a
                    key={s.label}
                    href={s.href}
                    target="_blank"
                    rel="noreferrer"
                    className="transition-colors hover:text-[var(--accent-text)]"
                  >
                    {s.label}
                  </a>
                ))}
              </div>
            ) : null}
          </div>

          <div className="md:col-span-2">
            <p className="text-xs font-semibold text-[var(--ink)]">Explore</p>
            <ul className="mt-3 space-y-2.5 text-sm text-[var(--ink-muted)]">
              <li>
                <Link href="/" className="transition-colors hover:text-[var(--accent-text)]">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/#hosting" className="transition-colors hover:text-[var(--accent-text)]">
                  Hosting &amp; Care
                </Link>
              </li>
              <li>
                <Link href="/#workspace" className="transition-colors hover:text-[var(--accent-text)]">
                  Workspace
                </Link>
              </li>
              <li>
                <Link href="/work" className="transition-colors hover:text-[var(--accent-text)]">
                  Work
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="transition-colors hover:text-[var(--accent-text)]">
                  Pricing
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
                <Link href="/workspace" className="transition-colors hover:text-[var(--accent-text)]">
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

        <div
          aria-hidden="true"
          className="mt-12 overflow-hidden border-t border-[var(--border)] pt-8 select-none"
        >
          <div className="flex items-center justify-between gap-6">
            <span className="font-display text-[clamp(3.2rem,12.5vw,11rem)] font-medium leading-[0.82] tracking-[-0.045em] text-[var(--ink)]/[0.06] dark:text-white/[0.06]">
              byte<span className="text-[var(--accent-text)]/[0.22]">crushed</span>
            </span>
            <BrandIcon size={110} className="hidden opacity-20 sm:block" />
          </div>
        </div>
      </div>
    </footer>
  );
}

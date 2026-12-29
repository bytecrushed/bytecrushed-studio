import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="border-t border-[var(--border)] bg-[var(--bg)]">
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5 text-sm font-semibold tracking-tight">
              <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--accent)]" aria-hidden="true" />
              <span>bytecrushed studios</span>
            </div>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[var(--ink-muted)]">
              Independent UK web studio crafting fast Next.js websites, Stripe-powered e-commerce,
              and managed Cloudflare edge hosting with zero agency lock-in.
            </p>
          </div>

          <div>
            <p className="font-mono-label text-[11px] uppercase tracking-[0.14em] text-[var(--ink-subtle)]">
              Studio
            </p>
            <ul className="mt-3 space-y-2 text-sm text-[var(--ink-muted)]">
              <li><Link href="/#work" className="hover:text-[var(--ink)]">Selected Work</Link></li>
              <li><Link href="/#pricing" className="hover:text-[var(--ink)]">Pricing</Link></li>
              <li><Link href="/start" className="hover:text-[var(--ink)]">Start a Project</Link></li>
            </ul>
          </div>

          <div>
            <p className="font-mono-label text-[11px] uppercase tracking-[0.14em] text-[var(--ink-subtle)]">
              Clients
            </p>
            <ul className="mt-3 space-y-2 text-sm text-[var(--ink-muted)]">
              <li><Link href="/portal" className="hover:text-[var(--ink)]">Client Portal</Link></li>
              <li><Link href="/sign-in" className="hover:text-[var(--ink)]">Sign In</Link></li>
              <li><Link href="/sign-up" className="hover:text-[var(--ink)]">Create Account</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col justify-between gap-3 border-t border-[var(--border)] pt-6 text-xs text-[var(--ink-subtle)] sm:flex-row">
          <p>© {new Date().getFullYear()} bytecrushed studios. Built in the United Kingdom.</p>
          <p className="font-mono-label">NEXT.JS · CLOUDFLARE EDGE · STRIPE · SHIPPO</p>
        </div>
      </div>
    </footer>
  );
}

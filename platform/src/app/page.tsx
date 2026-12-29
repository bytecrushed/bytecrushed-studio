import Link from 'next/link';
import { ArrowRight, Check, ShieldCheck, Smartphone, Sparkles, Zap } from 'lucide-react';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { OnboardingSection } from '@/components/OnboardingSection';

const SHOWCASE_ITEMS = [
  {
    name: 'Alder & Bean',
    sector: 'Specialty Coffee Roastery · Yorkshire',
    preset: 'Warm Organic · E-Commerce & Subscriptions',
    image: '/showcase/alder-and-bean.jpg',
    summary:
      'Next.js storefront with Stripe Checkout, Royal Mail shipping labels via Shippo, UK VAT-inclusive pricing, and customer order tracking.'
  },
  {
    name: 'Mercer & Hart',
    sector: 'Architectural Practice · London',
    preset: 'Luxury Editorial · Multi-Page Portfolio',
    image: '/showcase/mercer-and-hart.jpg',
    summary:
      'Asymmetric editorial monographs, R2-delivered high-resolution photography, and instant client content updates through the bytecrushed Portal.'
  },
  {
    name: 'Northgate Timber',
    sector: 'Bespoke Kitchens & Joinery · North Yorkshire',
    preset: 'Dark Studio · Consultation Booking',
    image: '/showcase/northgate-timber.jpg',
    summary:
      'High-craft dark showcase paired with calendar-synced consultation booking, automated enquiry routing, and Cloudflare edge security.'
  }
];

const STEPS = [
  {
    index: '01',
    title: 'Design & Private Staging Sign-Off',
    body: 'We craft your multi-page Next.js website on a passcode-protected staging link so you can test every page on your phone and approve before launch.'
  },
  {
    index: '02',
    title: 'Two Nameservers, Zero DNS Headaches',
    body: 'Point your domain to Cloudflare once. bytecrushed automatically configures HTTPS, edge security, branded sending email, media CDN, and analytics.'
  },
  {
    index: '03',
    title: 'Calm Mobile Portal — Or Full Code Buyout',
    body: 'Run orders, bookings, and content from your phone via the bytecrushed Portal. Want to self-host later? Buy out a clean standalone zip in one click.'
  }
];

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-5 pb-20 pt-16 sm:px-8 sm:pt-24">
          <div className="max-w-3xl">
            <p className="bc-eyebrow">UK web &amp; commerce studio</p>
            <h1 className="font-display mt-5 text-5xl leading-[1.03] tracking-[-0.03em] text-[var(--ink)] sm:text-7xl">
              Websites engineered like <span className="text-[var(--accent-text)]">software</span>,
              managed without the stress.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg">
              We build fast, standalone Next.js websites and UK e-commerce stores backed by
              Cloudflare edge hosting, Stripe, and Shippo — paired with a calm mobile client portal
              and honest full-code ownership.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3.5">
              <Link href="/#start" className="bc-btn-primary">
                Start a Project
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/#work" className="bc-btn-outline">
                View Selected Work
              </Link>
            </div>
          </div>

          <div className="bc-surface mt-16 grid gap-px overflow-hidden rounded-xl bg-[var(--border)] sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Zap, label: 'Stack', value: 'Next.js + SQLite' },
              { icon: ShieldCheck, label: 'Edge & Security', value: 'Cloudflare Zero-Config' },
              { icon: Smartphone, label: 'Client Portal', value: 'Installable Phone PWA' },
              { icon: Sparkles, label: 'No Lock-In', value: '1-Click Code Buyout' }
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="bg-[var(--surface)] px-5 py-5">
                  <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[var(--accent-soft)] text-[var(--accent-text)]">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="font-mono-label">{item.label}</span>
                  </div>
                  <p className="mt-3 text-sm font-semibold text-[var(--ink)]">{item.value}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Selected Work */}
        <section id="work" className="border-t border-[var(--border)] py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="bc-eyebrow">Selected work</p>
                <h2 className="font-display mt-3 text-4xl tracking-[-0.025em] text-[var(--ink)] sm:text-5xl">
                  One unified system, unmistakably distinct brands.
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-[var(--ink-muted)]">
                No WordPress bloat or fragile page builders — every build ships with crisp
                typography, bespoke pacing, and instant page transitions.
              </p>
            </div>

            <div className="mt-12 grid gap-8">
              {SHOWCASE_ITEMS.map((item, idx) => (
                <article
                  key={item.name}
                  className="bc-surface group grid overflow-hidden rounded-xl lg:grid-cols-12"
                >
                  <div className={`overflow-hidden bg-[var(--surface-elevated)] lg:col-span-7 ${idx % 2 === 1 ? 'lg:order-2' : ''}`}>
                    <img
                      src={item.image}
                      alt={`${item.name} — ${item.sector}`}
                      className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.02]"
                    />
                  </div>
                  <div className="flex flex-col justify-between p-7 sm:p-9 lg:col-span-5">
                    <div>
                      <p className="font-mono-label text-xs text-[var(--ink-subtle)]">
                        {item.sector}
                      </p>
                      <h3 className="font-display mt-2 text-3xl tracking-[-0.02em] text-[var(--ink)]">
                        {item.name}
                      </h3>
                      <p className="mt-3 text-sm leading-relaxed text-[var(--ink-muted)]">
                        {item.summary}
                      </p>
                    </div>
                    <div className="mt-8 border-t border-[var(--border)] pt-4">
                      <span className="font-mono-label inline-flex rounded-md bg-[var(--accent-soft)] px-2.5 py-1 text-xs text-[var(--accent-text)]">
                        {item.preset}
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Process */}
        <section id="process" className="border-t border-[var(--border)] py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <p className="bc-eyebrow">How it works</p>
            <h2 className="font-display mt-3 max-w-2xl text-4xl tracking-[-0.025em] text-[var(--ink)] sm:text-5xl">
              From brief to live UK domain in days, not quarters.
            </h2>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {STEPS.map((step) => (
                <div key={step.index} className="bc-surface rounded-xl p-7">
                  <span className="font-mono-label inline-flex h-7 w-7 items-center justify-center rounded-md bg-[var(--accent-soft)] text-xs text-[var(--accent-text)]">
                    {step.index}
                  </span>
                  <h3 className="mt-4 text-lg font-semibold tracking-[-0.015em] text-[var(--ink)]">
                    {step.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-muted)]">
                    {step.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="border-t border-[var(--border)] py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="bc-eyebrow">Transparent UK pricing</p>
              <h2 className="font-display mt-3 text-4xl tracking-[-0.025em] text-[var(--ink)] sm:text-5xl">
                Fixed build prices, calm monthly care, clean buyouts.
              </h2>
            </div>

            <div className="mt-12 grid gap-6 lg:grid-cols-3">
              {/* Starter */}
              <div className="bc-surface flex flex-col justify-between rounded-xl p-7">
                <div>
                  <p className="font-mono-label text-xs text-[var(--ink-subtle)]">
                    Fixed Starter Build
                  </p>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="font-display text-5xl tracking-[-0.03em] text-[var(--ink)]">£199</span>
                    <span className="text-xs text-[var(--ink-muted)]">one-off build</span>
                  </div>
                  <p className="mt-2 text-xs font-medium text-[var(--accent-text)]">
                    + £49/mo Essential Hosting &amp; Portal
                  </p>
                  <p className="mt-4 text-sm leading-relaxed text-[var(--ink-muted)]">
                    Everything a UK service business or studio needs to look sharp, rank cleanly,
                    and capture leads.
                  </p>
                  <ul className="mt-6 space-y-2.5 text-sm text-[var(--ink-muted)]">
                    {[
                      'Up to 6 bespoke multi-section pages',
                      'UK Legal & GDPR compliance templates',
                      'Private staging link for sign-off',
                      'Cloudflare edge SSL, CDN & Turnstile',
                      'Mobile-first Client Portal + live preview'
                    ].map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-8">
                  <Link href="/#start" className="bc-btn-primary w-full">
                    Order Starter Package
                  </Link>
                </div>
              </div>

              {/* Commerce — Signature Electric Cobalt Card */}
              <div className="bc-surface-cobalt flex flex-col justify-between rounded-xl p-7">
                <div>
                  <p className="font-mono-label text-xs text-white/80">
                    E-Commerce &amp; Accounts
                  </p>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="font-display text-5xl tracking-[-0.03em] text-white">£499</span>
                    <span className="text-xs text-white/75">starting scope</span>
                  </div>
                  <p className="mt-2 text-xs font-medium text-[#cfc5ff]">
                    + £99/mo Commerce &amp; Accounts Care
                  </p>
                  <p className="mt-4 text-sm leading-relaxed text-white/85">
                    Zero Shopify platform fees. Direct Stripe payouts, UK VAT modes, Royal Mail &amp;
                    DPD labels, and customer accounts.
                  </p>
                  <ul className="mt-6 space-y-2.5 text-sm text-white/90">
                    {[
                      '1-click Stripe Connect Standard + mobile app',
                      'UK VAT Inclusive, Non-VAT, or Stripe Tax',
                      'Simple Shipping, Click & Collect + Shippo labels',
                      'Guest checkout + Customer /account order tracking',
                      'Private R2 digital downloads + push order alerts'
                    ].map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#cfc5ff]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-8">
                  <Link href="/start?tab=custom" className="bc-btn-inverted w-full">
                    Request Commerce Quote
                  </Link>
                </div>
              </div>

              {/* Ownership / Buyout */}
              <div className="bc-surface flex flex-col justify-between rounded-xl p-7">
                <div>
                  <p className="font-mono-label text-xs text-[var(--ink-subtle)]">
                    Zero Lock-In Guarantee
                  </p>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="font-display text-5xl tracking-[-0.03em] text-[var(--ink)]">100%</span>
                    <span className="text-xs text-[var(--ink-muted)]">portable codebase</span>
                  </div>
                  <p className="mt-2 text-xs text-[var(--ink-muted)]">One-click Zip Buyout anytime</p>
                  <p className="mt-4 text-sm leading-relaxed text-[var(--ink-muted)]">
                    Stay on our monthly care plan for the mobile portal, daily off-site backups, and
                    Cloudflare management — or buy out and self-host whenever you choose.
                  </p>
                  <ul className="mt-6 space-y-2.5 text-sm text-[var(--ink-muted)]">
                    {[
                      'Clean standalone Next.js App Router zip',
                      'Single-file SQLite database included',
                      'All R2 images bundled locally into uploads/',
                      '14-day live hosting grace for smooth DNS move',
                      'Clear README & .env.example for any developer'
                    ].map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-8">
                  <Link href="/sign-up" className="bc-btn-outline w-full">
                    Create Client Account
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Hybrid Onboarding */}
        <section id="start" className="border-t border-[var(--border)] py-20 sm:py-24">
          <div className="mx-auto max-w-4xl px-5 sm:px-8">
            <OnboardingSection defaultTab="starter" />
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

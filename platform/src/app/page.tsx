import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Compass,
  CreditCard,
  LayoutDashboard,
  Palette,
  Server,
  Sparkles
} from 'lucide-react';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { BASE_BUILD_GBP, BASE_MONTHLY_GBP } from '@/lib/pricing';

const PAGE_LINKS = [
  {
    href: '/hosting',
    icon: Server,
    eyebrow: 'Managed UK Hosting',
    title: 'Hosting, security & daily backups',
    body: 'Fast loading, automatic security padlock, domain setup, daily backups, and full zero-lock-in ownership — handled quietly for you.',
    cta: 'Explore Hosting & Care',
    span: 'lg:col-span-4'
  },
  {
    href: '/workspace',
    icon: LayoutDashboard,
    eyebrow: 'Everyday Control',
    title: 'bytecrushed workspace & apps',
    body: 'Update wording, swap photos, manage shop orders, and approve bookings anytime in seconds — with iOS & Android apps coming soon.',
    cta: 'Tour bytecrushed workspace',
    span: 'lg:col-span-4'
  },
  {
    href: '/pricing',
    icon: CreditCard,
    eyebrow: 'Transparent Plans',
    title: `From £${BASE_BUILD_GBP} + £${BASE_MONTHLY_GBP}/mo`,
    body: 'Start with an Essential Website and only add the features you need — online shop, bookings, events, blog, or careers — with 0% sales commission.',
    cta: 'Compare Plans & Pricing',
    span: 'lg:col-span-4'
  },
  {
    href: '/work',
    icon: Palette,
    eyebrow: 'Portfolio',
    title: 'Client work & real examples',
    body: 'See custom websites and zero-commission online shops tailored for trades, roasteries, salons, and independent UK studios.',
    cta: 'View Client Work',
    span: 'lg:col-span-6',
    thumbs: [
      { src: '/showcase/alder-and-bean.jpg', alt: 'Alder & Bean' },
      { src: '/showcase/mercer-and-hart.jpg', alt: 'Mercer & Hart' },
      { src: '/showcase/northgate-timber.jpg', alt: 'Northgate Timber' }
    ]
  },
  {
    href: '/about',
    icon: Compass,
    eyebrow: 'Our Studio',
    title: 'About bytecrushed studios',
    body: 'Why we built a calmer UK alternative to £5,000 agency retainers and stressful DIY builders — plus the four promises behind every site.',
    cta: 'Read Our Story',
    span: 'lg:col-span-6'
  }
];

export default function HomePage() {
  return (
    <div className="min-h-screen w-full flex flex-col">
      <SiteHeader />

      <main className="w-full flex-1">
        {/* Compact Hero */}
        <section className="w-full px-6 pb-12 pt-14 sm:px-10 sm:pb-16 sm:pt-20 lg:px-16">
          <div className="mx-auto max-w-4xl text-center">
            <p className="bc-eyebrow justify-center">
              UK website design, online shops &amp; managed hosting
            </p>
            <h1 className="font-display mt-4 text-5xl leading-[1.03] tracking-[-0.03em] text-[var(--ink)] sm:text-7xl">
              Websites designed, hosted, and{' '}
              <span className="text-[var(--accent-text)]">looked after for you</span>.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg">
              bytecrushed studios builds custom websites and zero-commission online shops for UK
              businesses — backed by fast managed hosting, plain-English support, and{' '}
              <strong className="font-semibold text-[var(--ink)]">bytecrushed workspace</strong>.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Link href="/start" className="bc-btn-primary !px-7 !py-3.5 !text-sm">
                Build Your Instant Quote
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/pricing" className="bc-btn-outline !px-7 !py-3.5 !text-sm">
                See Pricing
              </Link>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-x-7 gap-y-2 text-xs text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                {`From £${BASE_BUILD_GBP} build + £${BASE_MONTHLY_GBP}/mo all-inclusive`}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                Private preview before launch
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                No lock-in — full ownership anytime
              </span>
            </div>
          </div>
        </section>

        {/* Page Hub — Direct Clickable Cards to Every Dedicated Page */}
        <section className="w-full bg-[var(--surface-elevated)]/60 py-14 sm:py-20">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <p className="bc-eyebrow">Explore bytecrushed studios</p>
                <h2 className="font-display mt-2 text-3xl tracking-[-0.025em] text-[var(--ink)] sm:text-4xl">
                  Everything your business needs, one click away.
                </h2>
              </div>
              <p className="text-sm text-[var(--ink-muted)]">
                Pick any section below to dive straight in.
              </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              {PAGE_LINKS.map((card) => {
                const Icon = card.icon;
                return (
                  <Link
                    key={card.href}
                    href={card.href}
                    className={`bc-surface group flex flex-col justify-between rounded-3xl p-8 transition-all duration-300 hover:-translate-y-0.5 ${card.span}`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-subtle)]">
                          {card.eyebrow}
                          <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent-text)]" />
                        </span>
                      </div>

                      <h3 className="font-display mt-5 text-2xl tracking-[-0.02em] text-[var(--ink)] transition-colors group-hover:text-[var(--accent-text)]">
                        {card.title}
                      </h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-muted)]">
                        {card.body}
                      </p>

                      {card.thumbs ? (
                        <div className="mt-6 grid grid-cols-3 gap-3">
                          {card.thumbs.map((thumb) => (
                            <div
                              key={thumb.alt}
                              className="aspect-[16/10] overflow-hidden rounded-xl bg-[var(--surface-elevated)]"
                            >
                              <img
                                src={thumb.src}
                                alt={thumb.alt}
                                className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
                              />
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    <div className="mt-7 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-text)]">
                      <span>{card.cta}</span>
                      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                    </div>
                  </Link>
                );
              })}

              {/* Full-Width Signature Action Card -> /start */}
              <Link
                href="/start"
                className="bc-surface-cobalt group flex flex-col justify-between gap-6 rounded-3xl p-8 transition-transform duration-300 hover:-translate-y-0.5 sm:flex-row sm:items-center sm:p-10 lg:col-span-12"
              >
                <div className="max-w-2xl">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-white">
                    <Sparkles className="h-3.5 w-3.5" />
                    Interactive 2-minute specification
                  </span>
                  <h3 className="font-display mt-3 text-3xl tracking-[-0.025em] text-white sm:text-4xl">
                    Ready to see your exact website quote?
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/85 sm:text-base">
                    Pick your business type, visual style, and any optional features — see your
                    exact upfront build and monthly hosting total straight away.
                  </p>
                </div>

                <span className="bc-btn-inverted shrink-0">
                  Start Your Specification
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Check,
  CreditCard,
  HeartHandshake,
  Layers,
  MessageSquareHeart,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { BASE_BUILD_GBP, BASE_MONTHLY_GBP } from '@/lib/pricing';

const EXPLORE_PAGES = [
  {
    href: '/services',
    icon: Layers,
    eyebrow: 'Hosting & Workspace',
    title: 'Managed UK hosting & bytecrushed workspace',
    body: 'Fast UK hosting, automatic security padlock, daily backups, domain setup, and your own workspace to update wording, photos, orders & bookings anytime.',
    cta: 'Explore Services'
  },
  {
    href: '/work',
    icon: Briefcase,
    eyebrow: 'Portfolio',
    title: 'Client work & real UK examples',
    body: 'Tailored websites and zero-commission online shops built for trades, specialty coffee roasteries, salons, and independent local studios.',
    cta: 'View Client Work',
    thumbs: [
      { src: '/showcase/alder-and-bean.jpg', alt: 'Alder & Bean' },
      { src: '/showcase/mercer-and-hart.jpg', alt: 'Mercer & Hart' },
      { src: '/showcase/northgate-timber.jpg', alt: 'Northgate Timber' }
    ]
  },
  {
    href: '/pricing',
    icon: CreditCard,
    eyebrow: 'Transparent Plans',
    title: `From £${BASE_BUILD_GBP} build + £${BASE_MONTHLY_GBP}/mo`,
    body: 'Start with an Essential Website and only add the features you need — online shop, bookings, events, blog, or careers — with 0% sales commission.',
    cta: 'Compare Plans & Pricing'
  }
];

const STUDIO_PROMISES = [
  {
    icon: Sparkles,
    title: 'Genuinely tailored design',
    body: 'Shaped around your business, photography, and local customers — never a cookie-cutter template.'
  },
  {
    icon: MessageSquareHeart,
    title: 'Plain English from day one',
    body: 'Clear upfront pricing, direct UK support, and zero confusing technical jargon.'
  },
  {
    icon: ShieldCheck,
    title: 'Preview before going live',
    body: 'Review every page on a private preview link and request tweaks before anything goes public.'
  },
  {
    icon: HeartHandshake,
    title: 'No lock-in — you own your site',
    body: 'Stay on our stress-free monthly care plan, or buy out your full website outright anytime.'
  }
];

export default function HomePage() {
  return (
    <div className="min-h-screen w-full flex flex-col">
      <SiteHeader />

      <main className="w-full flex-1">
        {/* Hero */}
        <section className="w-full px-6 pb-14 pt-14 sm:px-10 sm:pb-18 sm:pt-20 lg:px-16">
          <div className="mx-auto max-w-4xl text-center">
            <p className="bc-eyebrow justify-center">
              Independent UK website, online shop &amp; hosting studio
            </p>
            <h1 className="font-display mt-4 text-5xl leading-[1.03] tracking-[-0.03em] text-[var(--ink)] sm:text-7xl">
              Websites designed, hosted, and{' '}
              <span className="text-[var(--accent-text)]">looked after for you</span>.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg">
              bytecrushed studios builds custom websites and zero-commission online shops for UK
              businesses — backed by fast managed hosting, daily backups, and{' '}
              <strong className="font-semibold text-[var(--ink)]">bytecrushed workspace</strong>.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Link href="/start" className="bc-btn-primary !px-7 !py-3.5 !text-sm">
                Build Your Instant Quote
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/services" className="bc-btn-outline !px-7 !py-3.5 !text-sm">
                Explore Services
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
                Zero commission on shop sales
              </span>
            </div>
          </div>
        </section>

        {/* Direct Links to Services, Work & Pricing */}
        <section className="w-full bg-[var(--surface-elevated)]/60 py-14 sm:py-20">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="mb-8 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <p className="bc-eyebrow">Explore bytecrushed studios</p>
                <h2 className="font-display mt-2 text-3xl tracking-[-0.025em] text-[var(--ink)] sm:text-4xl">
                  See how we design, host, and price every site.
                </h2>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              {EXPLORE_PAGES.map((card) => {
                const Icon = card.icon;
                return (
                  <Link
                    key={card.href}
                    href={card.href}
                    className="bc-surface group flex flex-col justify-between rounded-3xl p-8 transition-all duration-300 hover:-translate-y-0.5"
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
                        <div className="mt-5 grid grid-cols-3 gap-2.5">
                          {card.thumbs.map((thumb) => (
                            <div
                              key={thumb.alt}
                              className="aspect-[16/10] overflow-hidden rounded-lg bg-[var(--surface-elevated)]"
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
            </div>
          </div>
        </section>

        {/* About bytecrushed studios */}
        <section className="w-full py-16 sm:py-22">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="grid gap-8 lg:grid-cols-12">
              <div className="bc-surface rounded-3xl p-8 sm:p-11 lg:col-span-6">
                <p className="bc-eyebrow">About bytecrushed studios</p>
                <h2 className="font-display mt-3 text-3xl tracking-[-0.025em] text-[var(--ink)] sm:text-4xl">
                  Built for UK businesses tired of overpriced agencies and stressful DIY tools.
                </h2>
                <div className="mt-4 space-y-3.5 text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
                  <p>
                    For years, small business owners were stuck choosing between £3,000+ agency
                    quotes (and paying extra every time a photo changed) or losing weekends fighting
                    clunky drag-and-drop builders.
                  </p>
                  <p>
                    We created bytecrushed studios as a calmer third path: custom UK design from{' '}
                    {`£${BASE_BUILD_GBP}`}, always-on managed hosting and daily backups from{' '}
                    {`£${BASE_MONTHLY_GBP}/month`}, and{' '}
                    <strong className="font-semibold text-[var(--ink)]">
                      bytecrushed workspace
                    </strong>{' '}
                    so everyday edits take seconds.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
                {STUDIO_PROMISES.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="bc-surface rounded-3xl p-6">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                        <Icon className="h-4.5 w-4.5" />
                      </span>
                      <h3 className="mt-4 text-base font-semibold text-[var(--ink)]">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-muted)]">
                        {item.body}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Closing CTA -> /start */}
            <Link
              href="/start"
              className="bc-surface-cobalt group mt-8 flex flex-col justify-between gap-6 rounded-3xl p-8 transition-transform duration-300 hover:-translate-y-0.5 sm:flex-row sm:items-center sm:p-10"
            >
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-white">
                  <Sparkles className="h-3.5 w-3.5" />
                  2-minute specification builder
                </span>
                <h3 className="font-display mt-3 text-3xl tracking-[-0.025em] text-white sm:text-4xl">
                  Tell us what your business needs and see your price straight away.
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-white/85 sm:text-base">
                  No technical knowledge required — pick your style, toggle any add-ons, and see
                  your exact upfront build and monthly hosting total immediately.
                </p>
              </div>
              <span className="bc-btn-inverted shrink-0">
                Start Your Specification
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </span>
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  Compass,
  HeartHandshake,
  MessageSquareHeart,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { BASE_BUILD_GBP, BASE_MONTHLY_GBP } from '@/lib/pricing';

export const metadata: Metadata = {
  title: 'About',
  description:
    'Meet bytecrushed studios — an independent UK website, online shop, and managed hosting studio built for local businesses who want great design without agency prices or DIY stress.'
};

const VALUES = [
  {
    icon: Sparkles,
    title: 'Design that feels genuinely yours',
    body: 'We shape every website around your business, photography, and local customers — never a cluttered template that looks identical to ten competitors.'
  },
  {
    icon: MessageSquareHeart,
    title: 'Plain English from day one',
    body: 'No confusing jargon, surprise extras, or bloated retainers. You see your exact upfront price before we start, and you talk directly to real people in the UK.'
  },
  {
    icon: ShieldCheck,
    title: 'Done-for-you launch & hosting',
    body: 'We build your website, send a private preview link for your approval, connect your domain, and keep your site fast, backed up, and secure every day.'
  },
  {
    icon: HeartHandshake,
    title: 'Freedom & ownership built in',
    body: 'We want clients to stay with us because life is easier with us — never because they are locked in. You can update your site anytime or take it with you whenever you choose.'
  }
];

export default function AboutPage() {
  return (
    <div className="min-h-screen w-full flex flex-col">
      <SiteHeader />

      <main className="w-full flex-1">
        {/* Hero */}
        <section className="w-full px-6 pb-16 pt-16 sm:px-10 sm:pb-24 sm:pt-24 lg:px-16">
          <div className="mx-auto max-w-4xl text-center">
            <p className="bc-eyebrow justify-center">About bytecrushed studios</p>
            <h1 className="font-display mt-4 text-5xl leading-[1.05] tracking-[-0.03em] text-[var(--ink)] sm:text-6xl">
              Built for independent UK businesses tired of{' '}
              <span className="text-[var(--accent-text)]">overpriced agencies</span> and{' '}
              <span className="text-[var(--accent-text)]">stressful DIY tools</span>.
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg">
              bytecrushed studios is an independent UK web design, online shop, and managed hosting
              studio. We help trades, shops, salons, cafés, and growing studios get a website they
              are genuinely proud of — quickly, transparently, and without the usual headaches.
            </p>
          </div>
        </section>

        {/* Story Split */}
        <section className="w-full bg-[var(--surface-elevated)]/60 py-20 sm:py-24">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="grid gap-8 lg:grid-cols-12">
              <div className="bc-surface rounded-3xl p-8 sm:p-11 lg:col-span-7">
                <p className="bc-eyebrow">Why we started</p>
                <h2 className="font-display mt-3 text-3xl tracking-[-0.025em] text-[var(--ink)] sm:text-4xl">
                  Small businesses deserve agency-grade websites at honest prices.
                </h2>
                <div className="mt-5 space-y-4 text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
                  <p>
                    For years, UK business owners were stuck with two frustrating options: spend
                    £3,000+ with a traditional agency and wait months (then pay again every time a
                    phone number changes), or lose weekends fighting clunky drag-and-drop builders
                    that still end up looking homemade.
                  </p>
                  <p>
                    We built bytecrushed studios to offer a calmer third path. You tell us about
                    your business and pick only the features you actually need — from a clean
                    service website to a full zero-commission online shop. We design and build it
                    for you from {`£${BASE_BUILD_GBP}`}, host and look after it from{' '}
                    {`£${BASE_MONTHLY_GBP}/month`}, and hand you{' '}
                    <strong className="font-semibold text-[var(--ink)]">
                      bytecrushed workspace
                    </strong>{' '}
                    so everyday edits take seconds.
                  </p>
                </div>
              </div>

              <div className="bc-surface-cobalt flex flex-col justify-between rounded-3xl p-8 sm:p-11 lg:col-span-5">
                <div>
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 text-white">
                    <Compass className="h-5 w-5" />
                  </span>
                  <h3 className="font-display mt-5 text-2xl text-white sm:text-3xl">
                    How we work with every client
                  </h3>
                  <ul className="mt-5 space-y-3.5 text-sm text-white/85">
                    <li>
                      <strong className="text-white">1. Clear upfront quote:</strong> Pick your
                      features online and see every pound itemised before you commit.
                    </li>
                    <li>
                      <strong className="text-white">2. Private preview first:</strong> Review every
                      page on your private preview link and ask for tweaks before launch.
                    </li>
                    <li>
                      <strong className="text-white">3. Always looked after:</strong> Hosting,
                      backups, security, and bytecrushed workspace stay handled for you.
                    </li>
                  </ul>
                </div>

                <div className="mt-8">
                  <Link href="/start" className="bc-btn-inverted w-full">
                    Start Your Website Specification
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Studio Principles */}
        <section className="w-full py-20 sm:py-24">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="max-w-3xl">
              <p className="bc-eyebrow">What we stand for</p>
              <h2 className="font-display mt-3 text-4xl tracking-[-0.025em] text-[var(--ink)] sm:text-5xl">
                Four promises we keep on every project.
              </h2>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {VALUES.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="bc-surface rounded-3xl p-7">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-5 text-base font-semibold text-[var(--ink)]">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                      {item.body}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mt-14 flex flex-wrap items-center justify-center gap-4">
              <Link href="/work" className="bc-btn-outline !px-7 !py-3.5">
                Explore Client Work
              </Link>
              <Link href="/start" className="bc-btn-primary !px-7 !py-3.5">
                Build Your Instant Quote
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Clock,
  Globe,
  HardDriveDownload,
  HeartHandshake,
  Lock,
  ShieldCheck,
  Zap
} from 'lucide-react';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { BASE_BUYOUT_GBP, BASE_MONTHLY_GBP } from '@/lib/pricing';

export const metadata: Metadata = {
  title: 'Managed Hosting & Care',
  description:
    'Fast, secure UK website hosting, automatic daily backups, domain setup, and ongoing care from £49/month — with zero technical headaches and full ownership anytime.'
};

const HOSTING_PILLARS = [
  {
    icon: Zap,
    title: 'Fast loading for UK customers',
    body: 'Every website is hosted on modern, high-speed servers so your pages, galleries, and online shop load smoothly on both mobile and desktop.'
  },
  {
    icon: Lock,
    title: 'Automatic security padlock & protection',
    body: 'Your secure HTTPS padlock renews automatically and spam protection runs quietly in the background — no warning screens or surprise renewals.'
  },
  {
    icon: Clock,
    title: 'Automatic daily backups',
    body: 'We take fresh daily snapshots of your entire website, pages, and photos so if anything ever needs rolling back, it takes moments.'
  },
  {
    icon: Globe,
    title: 'Domain & launch handled for you',
    body: 'Already own a .co.uk or .com domain, or need a brand-new one? We guide you step by step and handle the switch-over cleanly with zero downtime.'
  },
  {
    icon: ShieldCheck,
    title: 'UK privacy & legal pages built in',
    body: 'Every website launches with clear UK privacy, terms, and cookie notice pages ready to go, plus automatic search-engine readiness.'
  },
  {
    icon: HardDriveDownload,
    title: 'No lock-in — full ownership anytime',
    body: `Stay on our simple monthly care plan for as long as you like, or buy out your complete website from £${BASE_BUYOUT_GBP} and host it wherever you choose.`
  }
];

const HOSTING_FAQS = [
  {
    q: 'Do I have to arrange separate hosting or security certificates?',
    a: `No. Everything your website needs to stay fast, online, and secure is bundled into your simple monthly care plan (from £${BASE_MONTHLY_GBP}/month), alongside bytecrushed workspace and friendly UK support.`
  },
  {
    q: 'Can I keep my existing domain name and business email?',
    a: 'Yes. If you already own your domain or have business email set up, we connect your new bytecrushed website without interrupting your existing inbox.'
  },
  {
    q: 'What happens if I ever want to move my website elsewhere?',
    a: `You are never trapped. You can complete a one-off buyout (starting at £${BASE_BUYOUT_GBP} for an Essential website) to receive your complete standalone website and photos, with a 14-day live handover window so your site never goes dark while you move.`
  },
  {
    q: 'What if something breaks or I need a quick hand?',
    a: 'We monitor your website around the clock, handle software and security updates behind the scenes, and offer plain-English UK support whenever you need help.'
  }
];

export default function HostingPage() {
  return (
    <div className="min-h-screen w-full flex flex-col">
      <SiteHeader />

      <main className="w-full flex-1">
        {/* Hero */}
        <section className="w-full px-6 pb-16 pt-16 sm:px-10 sm:pb-24 sm:pt-24 lg:px-16">
          <div className="mx-auto max-w-4xl text-center">
            <p className="bc-eyebrow justify-center">Managed hosting &amp; ongoing care</p>
            <h1 className="font-display mt-4 text-5xl leading-[1.05] tracking-[-0.03em] text-[var(--ink)] sm:text-6xl">
              Fast, reliable hosting —{' '}
              <span className="text-[var(--accent-text)]">completely handled for you</span>.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg">
              You shouldn&apos;t have to juggle separate hosting bills, broken plugins, or confusing
              domain settings. Every bytecrushed website comes with always-on UK hosting, automatic
              backups, security, and bytecrushed workspace in one predictable monthly plan.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
              <Link href="/start" className="bc-btn-primary !px-7 !py-3.5 !text-sm">
                Build Your Instant Quote
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/pricing" className="bc-btn-outline !px-7 !py-3.5 !text-sm">
                View Care Plan Pricing
              </Link>
            </div>
          </div>
        </section>

        {/* Hosting Pillars Grid */}
        <section className="w-full bg-[var(--surface-elevated)]/60 py-20 sm:py-24">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="max-w-3xl">
              <p className="bc-eyebrow">Included as standard</p>
              <h2 className="font-display mt-3 text-4xl tracking-[-0.025em] text-[var(--ink)] sm:text-5xl">
                Everything quietly taken care of behind the scenes.
              </h2>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {HOSTING_PILLARS.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="bc-surface rounded-3xl p-8">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-5 text-lg font-semibold text-[var(--ink)]">{item.title}</h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-muted)]">
                      {item.body}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Ownership & Peace of Mind Highlight */}
        <section className="w-full py-20 sm:py-24">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="bc-surface-cobalt grid gap-10 rounded-3xl p-8 sm:p-12 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-white">
                  <HeartHandshake className="h-3.5 w-3.5" />
                  <span>Zero lock-in promise</span>
                </div>
                <h2 className="font-display mt-4 text-3xl tracking-[-0.025em] text-white sm:text-4xl">
                  Simple monthly care while you want it. Full ownership whenever you want it.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-white/85 sm:text-base">
                  Most monthly website plans rent you a site you can never leave with. At
                  bytecrushed studios, our care plan keeps everything effortless for £
                  {BASE_MONTHLY_GBP}/month — and if you ever choose to self-host in the future, you
                  can buy out your complete website outright with a smooth 14-day handover period.
                </p>
              </div>
              <div className="space-y-3 rounded-2xl bg-white/10 p-6 lg:col-span-5">
                {[
                  `From £${BASE_MONTHLY_GBP}/month all-inclusive hosting & care`,
                  'Automatic daily backups & security updates',
                  'Domain setup & seamless launch included',
                  'bytecrushed workspace included at no extra charge',
                  `Full standalone website buyout available from £${BASE_BUYOUT_GBP}`
                ].map((line) => (
                  <div key={line} className="flex items-start gap-2.5 text-sm text-white">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#cfc5ff]" />
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Plain-English Hosting FAQs */}
        <section className="w-full bg-[var(--surface-elevated)]/50 py-20 sm:py-24">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="max-w-3xl">
              <p className="bc-eyebrow">Common questions</p>
              <h2 className="font-display mt-3 text-4xl tracking-[-0.025em] text-[var(--ink)]">
                Hosting &amp; domains in plain English.
              </h2>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-2">
              {HOSTING_FAQS.map((faq) => (
                <div key={faq.q} className="bc-surface rounded-3xl p-8">
                  <h3 className="text-base font-semibold text-[var(--ink)]">{faq.q}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-muted)]">{faq.a}</p>
                </div>
              ))}
            </div>

            <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[var(--surface)] p-8">
              <div>
                <h3 className="text-lg font-semibold text-[var(--ink)]">
                  Ready for a website you never have to worry about?
                </h3>
                <p className="mt-1 text-sm text-[var(--ink-muted)]">
                  See your exact build and monthly hosting total in under 2 minutes.
                </p>
              </div>
              <Link href="/start" className="bc-btn-primary shrink-0">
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

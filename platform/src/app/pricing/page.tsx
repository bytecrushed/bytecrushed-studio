import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Check, Mail, Sparkles } from 'lucide-react';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import {
  Reveal,
  StaggerGrid,
  StaggerItem
} from '@/components/motion/MotionPrimitives';
import {
  ADDON_MODULES,
  BASE_BUILD_GBP,
  BASE_BUYOUT_GBP,
  BASE_MONTHLY_GBP,
  EMAIL_PRO_MONTHLY_GBP,
  EMAIL_STANDARD_MONTHLY_GBP,
  INCLUDED_ESSENTIALS
} from '@/lib/pricing';
import { MaintenanceScreen } from '@/components/MaintenanceScreen';
import { PublicAnnouncementBar } from '@/components/PublicAnnouncementBar';
import { getPublicWebsiteConfig } from '@/lib/platform-settings';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Pricing',
  description:
    'Honest, upfront UK website pricing from bytecrushed studios. Add only the business features you need.'
};

export default function PricingPage() {
  const siteConfig = getPublicWebsiteConfig();
  if (siteConfig.maintenanceMode) {
    return (
      <MaintenanceScreen
        message={siteConfig.maintenanceMessage}
        contactEmail={siteConfig.contactEmail}
      />
    );
  }

  const {
    baseBuildGbp: BASE_BUILD_GBP,
    baseMonthlyGbp: BASE_MONTHLY_GBP,
    baseBuyoutGbp: BASE_BUYOUT_GBP,
    addons: ADDON_MODULES
  } = siteConfig.pricing;

  const PRICING_FAQS = [
    {
      q: 'Why is Month 1 care billed alongside the website build?',
      a: 'Including your first month of hosting, care, and bytecrushed workspace in your initial order means everything is set up and ready for launch with zero surprise invoices the day you go live.'
    },
    {
      q: 'Do you take a percentage of my online shop sales?',
      a: 'Never. We charge 0% commission on your shop orders. Customer payments go directly into your own bank account (standard card processing fees apply).'
    },
    {
      q: 'Can I add extra features like a shop or booking calendar later?',
      a: 'Yes! You can start with an Essential Website today and switch on extra modules whenever your business grows.'
    },
    {
      q: 'What if I want to own my website outright?',
      a: `There is zero lock-in. You can buy out your complete standalone website anytime (starting from £${BASE_BUYOUT_GBP} for an Essential Website) and move it to any host you choose.`
    }
  ];

  const essentialDueToday = BASE_BUILD_GBP + BASE_MONTHLY_GBP;

  return (
    <div className="min-h-screen w-full flex flex-col">
      {siteConfig.announcementEnabled && siteConfig.announcementText ? (
        <PublicAnnouncementBar
          text={siteConfig.announcementText}
          href={siteConfig.announcementHref}
        />
      ) : null}
      <SiteHeader />

      <main className="w-full flex-1">
        {/* Hero */}
        <section className="w-full px-6 pb-14 pt-16 sm:px-10 sm:pb-20 sm:pt-24 lg:px-16">
          <StaggerGrid immediate stagger={0.075} className="mx-auto max-w-4xl text-center">
            <StaggerItem y={12}>
              <p className="bc-eyebrow justify-center">Simple, honest pricing</p>
            </StaggerItem>
            <StaggerItem y={18}>
              <h1 className="font-display mt-4 text-5xl leading-[1.05] tracking-[-0.03em] text-[var(--ink)] sm:text-6xl">
                Start with Essential, add{' '}
                <span className="text-[var(--accent-text)]">only what you need</span>.
              </h1>
            </StaggerItem>
            <StaggerItem y={14}>
              <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg">
                Every website includes custom design, managed UK hosting, daily backups, security,
                and bytecrushed workspace. No agency retainers and zero sales commission.
              </p>
            </StaggerItem>
          </StaggerGrid>
        </section>

        {/* Plans */}
        <section className="w-full bg-[var(--surface-elevated)]/55 py-16 sm:py-24">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <StaggerGrid className="grid gap-6 lg:grid-cols-12">
              {/* Essential Card */}
              <StaggerItem className="lg:col-span-5">
                <div className="bc-surface flex h-full flex-col justify-between rounded-3xl p-8 sm:p-10">
                  <div>
                    <span className="inline-flex rounded-full bg-[var(--accent-soft)] px-3.5 py-1 text-xs font-semibold text-[var(--accent-text)]">
                      Essential Website
                    </span>

                    <div className="mt-6 flex items-baseline gap-2">
                      <span className="font-display text-5xl tracking-[-0.03em] text-[var(--ink)] tabular-nums sm:text-6xl">
                        {`£${BASE_BUILD_GBP}`}
                      </span>
                      <span className="text-sm text-[var(--ink-muted)]">one-off build</span>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-[var(--accent-text)]">
                      {`+ £${BASE_MONTHLY_GBP}/month hosting, care & workspace`}
                    </p>
                    <p className="mt-1 text-xs text-[var(--ink-subtle)]">
                      {`£${essentialDueToday} today (build + Month 1), then £${BASE_MONTHLY_GBP}/mo`}
                    </p>

                    <p className="mt-5 text-sm leading-relaxed text-[var(--ink-muted)]">
                      Everything a local business, trade, or studio needs to look credible, capture
                      enquiries, and stay effortlessly online.
                    </p>

                    <ul className="mt-6 space-y-3 text-sm text-[var(--ink-muted)]">
                      {INCLUDED_ESSENTIALS.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-8">
                    <Link href="/start" className="bc-btn-primary w-full">
                      Order Essential Website
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </StaggerItem>

              {/* Professional Modular Card */}
              <StaggerItem className="lg:col-span-7">
                <div className="bc-surface-cobalt flex h-full flex-col justify-between rounded-3xl p-8 sm:p-10">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-white">
                        <Sparkles className="h-3.5 w-3.5" />
                        Professional · Modular Add-Ons
                      </span>
                      <span className="text-xs font-medium text-white/80">
                        Zero sales commissions
                      </span>
                    </div>

                    <div className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="font-display text-5xl tracking-[-0.03em] text-white tabular-nums sm:text-6xl">
                        {`£${BASE_BUILD_GBP}`}
                      </span>
                      <span className="text-sm text-white/80">
                        {`base build + £${BASE_MONTHLY_GBP}/mo + only the modules you choose`}
                      </span>
                    </div>

                    <p className="mt-4 text-sm leading-relaxed text-white/85">
                      Pick only the features your business uses today — an online shop, appointment
                      bookings, events, blog, careers, or a custom feature request.
                    </p>

                    <div className="mt-7 grid gap-3 sm:grid-cols-2">
                      {ADDON_MODULES.map((mod) => (
                        <div
                          key={mod.id}
                          className="flex flex-col justify-between gap-2 rounded-2xl bg-white/10 p-4 transition-colors duration-200 hover:bg-white/15"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-sm font-semibold text-white">{mod.shortName}</p>
                            <div className="shrink-0 text-right tabular-nums">
                              <p className="text-xs font-semibold text-white">{`+£${mod.buildGbp}`}</p>
                              <p className="text-[11px] text-white/80">{`+£${mod.monthlyGbp}/mo`}</p>
                            </div>
                          </div>
                          <p className="text-xs leading-relaxed text-white/75">{mod.description}</p>
                        </div>
                      ))}
                      <div className="flex flex-col justify-between gap-2 rounded-2xl bg-white/15 p-4 transition-colors duration-200 hover:bg-white/20">
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm font-semibold text-white">Custom Requests</p>
                          <span className="shrink-0 text-xs font-semibold text-white/80">
                            Fixed quote
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-white/80">
                          Need a bespoke calculator, trade quote builder, or custom integration?
                          Describe it in the specification wizard for a clear fixed-price quote.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-9 flex flex-wrap items-center justify-between gap-4 pt-4">
                    <p className="text-xs text-white/80">
                      See your exact live total in under 2 minutes — no obligation.
                    </p>
                    <Link href="/start?plan=professional" className="bc-btn-inverted">
                      Open Interactive Quote Builder
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </StaggerItem>
            </StaggerGrid>

            {/* Business Email Add-on Strip */}
            <Reveal delay={0.05}>
              <div className="bc-surface mt-6 rounded-3xl p-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="max-w-2xl">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-text)]">
                      <Mail className="h-4 w-4" />
                      <span>Business Email Hosting</span>
                    </div>
                    <h2 className="mt-2 text-xl font-semibold text-[var(--ink)]">
                      Professional mailboxes on your domain — with zero-downtime switch-over.
                    </h2>
                    <p className="mt-1 text-sm text-[var(--ink-muted)]">
                      Full IMAP/SMTP mailboxes, branded webmail at <code>webmail.bytecrushed.com</code>, free aliases
                      &amp; forwarders, Apple/Outlook setup profiles, and automated IMAP migration from Google Workspace,
                      Microsoft 365, or cPanel.
                    </p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-5 py-4 text-center">
                      <p className="text-xs font-semibold text-[var(--ink)]">Standard (10 GB)</p>
                      <p className="font-display mt-1 text-3xl text-[var(--ink)] tabular-nums">
                        {`£${EMAIL_STANDARD_MONTHLY_GBP}`}
                      </p>
                      <p className="text-[11px] text-[var(--ink-subtle)]">per mailbox / month</p>
                    </div>
                    <div className="rounded-2xl border border-[var(--accent-text)]/30 bg-[var(--accent-soft)]/50 px-5 py-4 text-center">
                      <p className="text-xs font-semibold text-[var(--ink)]">Pro (50 GB)</p>
                      <p className="font-display mt-1 text-3xl text-[var(--ink)] tabular-nums">
                        {`£${EMAIL_PRO_MONTHLY_GBP}`}
                      </p>
                      <p className="text-[11px] text-[var(--ink-subtle)]">per mailbox / month</p>
                    </div>
                  </div>
                </div>
              </div>
            </Reveal>

            {/* Ownership Strip */}
            <Reveal delay={0.08}>
              <div className="bc-surface mt-6 flex flex-col items-start justify-between gap-4 rounded-3xl p-8 sm:flex-row sm:items-center">
                <div className="max-w-3xl">
                  <h2 className="text-base font-semibold text-[var(--ink)]">
                    {`No lock-in — full website buyout available anytime from £${BASE_BUYOUT_GBP}.`}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--ink-muted)]">
                    Stay on our care plan for stress-free UK hosting, backups, and bytecrushed
                    workspace — or purchase your full website outright anytime with a 14-day live
                    handover window.
                  </p>
                </div>
                <Link href="/#hosting" className="bc-btn-outline shrink-0">
                  Learn About Hosting &amp; Buyout
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Pricing FAQs */}
        <section className="w-full py-20 sm:py-24">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <Reveal className="max-w-3xl">
              <p className="bc-eyebrow">Pricing questions</p>
              <h2 className="font-display mt-3 text-4xl tracking-[-0.025em] text-[var(--ink)]">
                Clear answers, no small print.
              </h2>
            </Reveal>

            <StaggerGrid className="mt-10 grid gap-6 md:grid-cols-2">
              {PRICING_FAQS.map((faq) => (
                <StaggerItem key={faq.q} className="h-full">
                  <div className="bc-surface h-full rounded-3xl p-8">
                    <h3 className="text-base font-semibold text-[var(--ink)]">{faq.q}</h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-muted)]">
                      {faq.a}
                    </p>
                  </div>
                </StaggerItem>
              ))}
            </StaggerGrid>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

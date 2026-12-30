import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { ProjectOrderWizard } from '@/components/ProjectOrderWizard';
import { getServerAuthContext } from '@/lib/guards';
import type { AddonModuleId, IndustryId } from '@/lib/pricing';
import { MaintenanceScreen } from '@/components/MaintenanceScreen';
import { PublicAnnouncementBar } from '@/components/PublicAnnouncementBar';
import { getPublicWebsiteConfig } from '@/lib/platform-settings';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Build Your Website Quote',
  description:
    'Pick your features, choose your visual style, and see your instant fixed price from bytecrushed studios.'
};

export default async function StartPage({
  searchParams
}: {
  searchParams: Promise<{
    plan?: string;
    industry?: string;
    checkout?: string;
    ref?: string;
    slug?: string;
  }>;
}) {
  const siteConfig = getPublicWebsiteConfig();
  if (siteConfig.maintenanceMode) {
    return (
      <MaintenanceScreen
        message={siteConfig.maintenanceMessage}
        contactEmail={siteConfig.contactEmail}
      />
    );
  }

  const params = await searchParams;
  const { user } = await getServerAuthContext();

  const validIndustries: IndustryId[] = ['trade', 'shop', 'salon', 'cafe', 'agency'];
  const initialIndustry: IndustryId = validIndustries.includes(params.industry as IndustryId)
    ? (params.industry as IndustryId)
    : params.plan === 'professional'
      ? 'shop'
      : 'trade';

  const initialModules: AddonModuleId[] = params.plan === 'professional' ? ['store'] : [];
  const stripeConfigured = siteConfig.stripeConfigured;

  return (
    <div className="min-h-screen w-full flex flex-col">
      {siteConfig.announcementEnabled && siteConfig.announcementText ? (
        <PublicAnnouncementBar
          text={siteConfig.announcementText}
          href={siteConfig.announcementHref}
        />
      ) : null}
      <SiteHeader />

      <main className="w-full flex-1 px-6 py-12 sm:px-10 sm:py-16 lg:px-16">
        {params.checkout === 'success' ? (
          <div className="bc-surface mb-8 flex flex-col items-start gap-4 rounded-2xl p-7 sm:flex-row">
            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[var(--success)]" />
            <div>
              <h1 className="font-display text-3xl text-[var(--ink)]">
                Payment confirmed — welcome aboard.
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[var(--ink-muted)]">
                Your website specification is locked in{params.ref ? ` (ref ${params.ref})` : ''},
                and our UK studio has started working on your build. We&apos;ll email your private
                preview link as soon as it&apos;s ready to review.
                {user
                  ? ' Open bytecrushed workspace to follow progress.'
                  : ' Create your bytecrushed account now so your website links straight to you once ready.'}
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link href={user ? '/workspace' : '/sign-up'} className="bc-btn-primary">
                  {user ? 'Open bytecrushed workspace' : 'Create bytecrushed Account'}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        ) : params.checkout === 'cancelled' ? (
          <div className="bc-surface mb-8 flex items-start gap-4 rounded-2xl p-6">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-text)]" />
            <div>
              <h1 className="text-base font-semibold text-[var(--ink)]">Checkout cancelled</h1>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">
                No charge was made. You can adjust your options below or reserve your slot to pay by
                invoice instead.
              </p>
            </div>
          </div>
        ) : (
          <div className="mb-10 max-w-3xl">
            <p className="bc-eyebrow">Interactive specification &amp; quote builder</p>
            <h1 className="font-display mt-3 text-4xl tracking-[-0.025em] text-[var(--ink)] sm:text-5xl">
              Build your website specification in 5 easy steps.
            </h1>
            <p className="mt-3 text-base text-[var(--ink-muted)]">
              See your exact upfront build price and monthly care plan live as you pick your
              features — zero jargon, zero obligation.
            </p>
          </div>
        )}

        {!siteConfig.ordersOpen ? (
          <div className="bc-surface mb-8 flex items-start gap-4 rounded-2xl p-6">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-text)]" />
            <div>
              <h2 className="text-base font-semibold text-[var(--ink)]">
                New website orders are temporarily paused
              </h2>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">
                Our studio is currently booked up. Please check back shortly
                {siteConfig.contactEmail ? ` or email ${siteConfig.contactEmail}` : ''}.
              </p>
            </div>
          </div>
        ) : (
          <ProjectOrderWizard
            mode="public"
            initialUser={user}
            initialIndustry={initialIndustry}
            initialModules={initialModules}
            stripeConfigured={stripeConfigured}
            pricingConfig={siteConfig.pricing}
          />
        )}
      </main>

      <SiteFooter />
    </div>
  );
}

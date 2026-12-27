import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { OnboardingSection } from '@/components/OnboardingSection';

export const metadata: Metadata = {
  title: 'Start a Project',
  description: 'Book a fixed-price Starter Website or send a custom e-commerce brief to ByteCrushed.'
};

export default async function StartPage({
  searchParams
}: {
  searchParams: Promise<{ tab?: string; checkout?: string; ref?: string }>;
}) {
  const params = await searchParams;
  const defaultTab = params.tab === 'custom' ? 'custom' : 'starter';

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-16 sm:px-8 sm:py-20">
        {params.checkout === 'success' ? (
          <div className="bc-surface mb-8 flex items-start gap-4 rounded-xl p-6">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--success)]" />
            <div>
              <h1 className="font-display text-3xl text-[var(--ink)]">Payment confirmed — welcome aboard.</h1>
              <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
                Your Starter Website build is booked{params.ref ? ` (ref ${params.ref})` : ''}.
                Create your ByteCrushed account now so your staging preview and client portal link
                directly to your account.
              </p>
              <div className="mt-4">
                <Link href="/sign-up" className="bc-btn-primary">
                  Create ByteCrushed Account
                </Link>
              </div>
            </div>
          </div>
        ) : params.checkout === 'cancelled' ? (
          <div className="bc-surface mb-8 flex items-start gap-4 rounded-xl p-6">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" />
            <div>
              <h1 className="text-base font-semibold text-[var(--ink)]">Checkout cancelled</h1>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">
                No charge was made. You can resume below or switch to a custom quote if you have questions first.
              </p>
            </div>
          </div>
        ) : (
          <div className="mb-10">
            <p className="font-mono-label text-xs uppercase tracking-[0.16em] text-[var(--accent)]">
              Start a Project
            </p>
            <h1 className="font-display mt-3 text-4xl tracking-[-0.015em] text-[var(--ink)] sm:text-5xl">
              Let&apos;s build something lasting.
            </h1>
          </div>
        )}

        <OnboardingSection defaultTab={defaultTab} />
      </main>
      <SiteFooter />
    </div>
  );
}

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { requireUser } from '@/lib/guards';
import { ProjectOrderWizard } from '@/components/ProjectOrderWizard';
import { getPublicWebsiteConfig } from '@/lib/platform-settings';

export default async function PortalNewSitePage() {
  const user = await requireUser('/sign-in?next=/workspace/new');
  const siteConfig = getPublicWebsiteConfig();

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/workspace"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] transition-colors hover:text-[var(--accent-text)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Your Websites
        </Link>
        <p className="bc-eyebrow mt-4">Order another website</p>
        <h1 className="font-display mt-2 text-4xl text-[var(--ink)]">
          Specify &amp; launch a new website
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--ink-muted)]">
          Your details are prefilled from your bytecrushed account. Your new site will link
          straight into bytecrushed workspace automatically.
        </p>
      </div>

      <ProjectOrderWizard
        mode="portal"
        initialUser={user}
        stripeConfigured={siteConfig.stripeConfigured}
        pricingConfig={siteConfig.pricing}
      />
    </div>
  );
}

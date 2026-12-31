import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import { checkPortalSiteAccess } from '@/lib/site-access';
import { PortalWorkspace } from '@/components/portal/PortalWorkspace';
import { listUserSites } from '@/lib/guards';
import { loadPortalSiteOverview, serializeClientOrders } from '@/lib/portal-overview';

export const dynamic = 'force-dynamic';

export default async function PortalSitePage({
  params,
  searchParams
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tab?: string; order?: string }>;
}) {
  const { slug } = await params;
  const { tab, order } = await searchParams;
  const access = await checkPortalSiteAccess(slug);

  if (!access.ok) {
    if (access.status === 401) {
      redirect(`/sign-in?next=/workspace/${encodeURIComponent(slug)}`);
    }
    if (access.status === 404) {
      notFound();
    }
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <div className="bc-surface rounded-xl p-8">
          <ShieldAlert className="mx-auto h-8 w-8 text-[var(--danger)]" />
          <h1 className="font-display mt-3 text-3xl text-[var(--ink)]">Access Restricted</h1>
          <p className="mt-2 text-sm text-[var(--ink-muted)]">{access.error}</p>
          <Link href="/workspace" className="bc-btn-primary mt-6 inline-flex">
            Back to Workspace
          </Link>
        </div>
      </div>
    );
  }

  const initialOverview = loadPortalSiteOverview(access);
  const orders = serializeClientOrders(access.user.id, access.user.email);
  const sites = listUserSites(access.user.id, false).map(({ slug: siteSlug, name }) => ({
    slug: siteSlug,
    name
  }));

  return (
    <PortalWorkspace
      key={access.site.slug}
      slug={access.site.slug}
      sites={sites}
      initialOverview={initialOverview}
      orders={orders}
      accountUser={{
        name: access.user.name,
        email: access.user.email,
        emailVerified: Boolean(access.user.emailVerified),
        role: access.user.role,
        twoFactorEnabled: Boolean(access.user.twoFactorEnabled)
      }}
      initialTab={tab === 'account' ? 'account' : 'overview'}
      initialOrderId={order || null}
    />
  );
}

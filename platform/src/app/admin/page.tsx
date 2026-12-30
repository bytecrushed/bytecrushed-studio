import fs from 'node:fs';
import path from 'node:path';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { desc } from 'drizzle-orm';
import { Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { resolveSiteDir } from '@bytecrushed/generator';
import { getHostedSiteStatus } from '@bytecrushed/hosting';
import { enquiries, getDb, projectOrders, sites } from '@/db';
import { checkSuperAdminAccess } from '@/lib/guards';
import { BrandLockup } from '@/components/BrandMark';
import { AdminWorkspace } from '@/components/AdminWorkspace';
import { SignOutButton } from '@/components/SignOutButton';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const guard = await checkSuperAdminAccess();

  if (guard.reason === 'unauthenticated') {
    redirect('/sign-in?next=/admin');
  }

  if (guard.reason === 'two-factor-required') {
    redirect('/admin/security-setup');
  }

  if (!guard.ok || !guard.user) {
    return (
      <div className="flex min-h-screen items-center justify-center px-5">
        <div className="bc-surface max-w-md rounded-2xl p-8 text-center">
          <ShieldAlert className="mx-auto h-8 w-8 text-[var(--danger)]" />
          <h1 className="font-display mt-3 text-3xl text-[var(--ink)]">
            {guard.reason === 'zero-trust-denied'
              ? 'Cloudflare Zero Trust Required'
              : 'Admin Access Restricted'}
          </h1>
          <p className="mt-2 text-sm text-[var(--ink-muted)]">
            {guard.detail || 'You do not have permission to access bytecrushed studios Admin.'}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/workspace" className="bc-btn-primary">
              Workspace
            </Link>
            <Link href="/" className="bc-btn-outline">
              Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const db = getDb();
  const rawSites = db.select().from(sites).orderBy(desc(sites.createdAt)).all();
  const siteRows = rawSites.map((s) => {
    const projectDir = resolveSiteDir(s.slug);
    return {
      ...s,
      runtime: getHostedSiteStatus(s.slug),
      hasBuild: fs.existsSync(path.join(projectDir, '.next')),
      hasProject: fs.existsSync(path.join(projectDir, 'package.json'))
    };
  });

  const enquiryRows = db
    .select()
    .from(enquiries)
    .orderBy(desc(enquiries.createdAt))
    .all()
    .map((e) => ({
      ...e,
      createdAt: e.createdAt.toISOString()
    }));

  const siteStatusById = new Map(siteRows.map((s) => [s.id, s.status]));

  const orderRows = db
    .select()
    .from(projectOrders)
    .orderBy(desc(projectOrders.createdAt))
    .all()
    .map((ord) => {
      let selectedModules: string[] = [];
      try {
        selectedModules = JSON.parse(ord.selectedModulesJson || '[]');
      } catch {
        selectedModules = [];
      }
      return {
        id: ord.id,
        userId: ord.userId,
        siteId: ord.siteId,
        siteSlug: ord.siteSlug,
        siteStatus: ord.siteId ? siteStatusById.get(ord.siteId) || null : null,
        customerName: ord.customerName,
        customerEmail: ord.customerEmail,
        customerPhone: ord.customerPhone,
        businessName: ord.businessName,
        industry: ord.industry,
        presetId: ord.presetId,
        brandColor: ord.brandColor,
        domainPreference: ord.domainPreference,
        businessSummary: ord.businessSummary,
        selectedModules,
        customRequest: ord.customRequest,
        planTier: ord.planTier,
        buildPriceGbp: ord.buildPriceGbp,
        monthlyPriceGbp: ord.monthlyPriceGbp,
        dueTodayGbp: ord.dueTodayGbp,
        paymentStatus: ord.paymentStatus,
        paymentMode: ord.paymentMode,
        claimUrl: ord.claimUrl,
        notes: ord.notes,
        createdAt: ord.createdAt.toISOString()
      };
    });

  const hasMasterKey = Boolean(process.env.PLATFORM_MASTER_KEY?.trim());

  return (
    <div className="min-h-screen w-full flex flex-col">
      <header className="sticky top-0 z-40 w-full bg-[var(--header-bg)] backdrop-blur-xl">
        <div className="flex h-16 w-full items-center justify-between px-6 sm:px-10 lg:px-12">
          <div className="flex items-center gap-3">
            <BrandLockup href="/admin" compact />
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-text)]">
              <Lock className="h-3 w-3" />
              Admin Studio
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 rounded-full bg-[var(--surface)] px-3 py-1 text-[11px] font-medium text-[var(--success)] sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5" />
              2FA · {guard.zeroTrust.enforced ? 'Zero Trust' : 'Dev'} ·{' '}
              {hasMasterKey ? 'Vault Key' : 'Dev Key'}
            </span>
            <Link
              href="/workspace"
              className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
            >
              Workspace
            </Link>
            <SignOutButton />
          </div>
        </div>
      </header>

      <main className="w-full flex-1 space-y-6 px-6 py-6 sm:px-10 lg:px-12">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="bc-eyebrow">Multi-site hosting &amp; studio control</p>
            <h1 className="font-display mt-1 text-3xl text-[var(--ink)] sm:text-4xl">
              bytecrushed studios Admin
            </h1>
          </div>
          <p className="text-xs text-[var(--ink-muted)]">
            Signed in as {guard.user.email} (Super-Admin)
          </p>
        </div>

        <AdminWorkspace
          initialSites={siteRows}
          initialEnquiries={enquiryRows}
          initialOrders={orderRows}
        />
      </main>
    </div>
  );
}

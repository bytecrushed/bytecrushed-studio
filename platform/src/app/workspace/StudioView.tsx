import fs from 'node:fs';
import path from 'node:path';
import { desc } from 'drizzle-orm';
import { resolveSiteDir } from '@bytecrushed/generator';
import { getHostedSiteStatus } from '@bytecrushed/hosting';
import { enquiries, getDb, projectOrders, sites } from '@/db';
import { AdminWorkspace } from '@/components/AdminWorkspace';

/** Staff-only studio tools, rendered inside the shared workspace shell. */
export function StudioView() {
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

  return (
    <AdminWorkspace
      initialSites={siteRows}
      initialEnquiries={enquiryRows}
      initialOrders={orderRows}
    />
  );
}

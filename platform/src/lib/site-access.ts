import fs from 'node:fs';
import path from 'node:path';
import { and, eq } from 'drizzle-orm';
import { generateClientSite, resolveSiteDir } from '@bytecrushed/generator';
import { getHostedSiteStatus } from '@bytecrushed/hosting';
import { openSiteDb } from '@bytecrushed/site-db';
import { getDb, siteMemberships, sites } from '@/db';
import { isCapabilityId } from '@/lib/capabilities';
import { getSiteCapabilities } from '@/lib/site-capabilities';
import { getServerAuthContext, hasModulePermission, parsePermissions, type PlatformUser } from '@/lib/guards';

export { PORTAL_PERMISSION_OPTIONS } from './portal-permissions';

export interface SiteAccessContext {
  ok: true;
  user: PlatformUser;
  site: typeof sites.$inferSelect;
  role: 'super_admin' | 'owner' | 'staff';
  permissions: string[];
  /** Capabilities enabled for this project (see lib/capabilities.ts). */
  capabilities: string[];
  can: (moduleId: string) => boolean;
}

export interface SiteAccessDenied {
  ok: false;
  status: 401 | 403 | 404;
  error: string;
}

export async function checkPortalSiteAccess(
  slug: string,
  requiredPermission?: string,
  options?: { requireWrite?: boolean; ownerOnly?: boolean }
): Promise<SiteAccessContext | SiteAccessDenied> {
  const { user } = await getServerAuthContext();
  if (!user) {
    return { ok: false, status: 401, error: 'Authentication required' };
  }

  const db = getDb();
  const site = db.select().from(sites).where(eq(sites.slug, slug)).get();
  if (!site) {
    return { ok: false, status: 404, error: 'Website not found' };
  }

  if (options?.requireWrite && site.status === 'suspended' && user.role !== 'super_admin') {
    return {
      ok: false,
      status: 403,
      error: 'Edits are temporarily paused while this subscription is suspended.'
    };
  }

  if (user.role === 'super_admin') {
    return {
      ok: true,
      user,
      site,
      role: 'super_admin',
      permissions: ['*'],
      capabilities: getSiteCapabilities(site).enabled,
      can: () => true
    };
  }

  const membership = db
    .select()
    .from(siteMemberships)
    .where(and(eq(siteMemberships.siteId, site.id), eq(siteMemberships.userId, user.id)))
    .get();

  if (!membership) {
    return { ok: false, status: 403, error: 'You do not have access to this website.' };
  }

  if (options?.ownerOnly && membership.role !== 'owner') {
    return { ok: false, status: 403, error: 'Only the website owner can perform this action.' };
  }

  const capabilities = getSiteCapabilities(site).enabled as string[];
  if (requiredPermission && isCapabilityId(requiredPermission) && !capabilities.includes(requiredPermission)) {
    return { ok: false, status: 403, error: 'This feature is not enabled for this website.' };
  }

  if (requiredPermission && !hasModulePermission(membership, requiredPermission)) {
    return {
      ok: false,
      status: 403,
      error: `Missing "${requiredPermission}" permission for this website.`
    };
  }

  const perms = parsePermissions(membership.permissionsJson);
  return {
    ok: true,
    user,
    site,
    role: membership.role === 'owner' ? 'owner' : 'staff',
    permissions: membership.role === 'owner' ? ['*'] : perms,
    capabilities,
    can: (moduleId: string) =>
      (!isCapabilityId(moduleId) || capabilities.includes(moduleId)) && hasModulePermission(membership, moduleId)
  };
}

export function ensureSiteDbReady(site: { slug: string; name: string; industry: string }) {
  const siteDir = resolveSiteDir(site.slug);
  const dbPath = path.join(siteDir, 'data', 'site.db');
  if (!fs.existsSync(dbPath)) {
    generateClientSite({
      slug: site.slug,
      name: site.name,
      industry: site.industry === 'general' ? 'trade' : site.industry
    });
  }
  return { siteDir, dbPath };
}

export function withPortalSiteDb<T>(
  site: { slug: string; name: string; industry: string },
  fn: (handle: { sqlite: any; db: any; close: () => void }, siteDir: string) => T
): T {
  const { siteDir, dbPath } = ensureSiteDbReady(site);
  const handle = openSiteDb(dbPath);
  try {
    return fn(handle, siteDir);
  } finally {
    handle.close();
  }
}

export async function revalidateHostedClientSite(slug: string) {
  const runtime = getHostedSiteStatus(slug);
  if (runtime?.state === 'running' && runtime.port) {
    try {
      await fetch(`http://127.0.0.1:${runtime.port}/api/revalidate`, { method: 'POST' });
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

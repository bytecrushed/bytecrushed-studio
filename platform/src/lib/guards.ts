import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { auth } from './auth';
import { verifyCloudflareAccessHeaders, type ZeroTrustResult } from './zero-trust';
import { getDb, siteMemberships, sites, user as userTable } from '@/db';
import { getBoolSetting } from '@/lib/platform-settings';

export interface PlatformUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: 'client' | 'super_admin';
  twoFactorEnabled: boolean;
}

export async function getServerAuthContext() {
  const reqHeaders = await headers();
  const sessionResult = await auth.api.getSession({ headers: reqHeaders });
  if (!sessionResult?.user) {
    return { session: null, user: null, headers: reqHeaders };
  }

  const db = getDb();
  const dbUser = db
    .select({
      id: userTable.id,
      name: userTable.name,
      email: userTable.email,
      emailVerified: userTable.emailVerified,
      role: userTable.role,
      twoFactorEnabled: userTable.twoFactorEnabled
    })
    .from(userTable)
    .where(eq(userTable.id, sessionResult.user.id))
    .get();

  const currentUser: PlatformUser | null = dbUser
    ? {
        id: dbUser.id,
        name: dbUser.name,
        email: dbUser.email,
        emailVerified: Boolean(dbUser.emailVerified),
        role: dbUser.role === 'super_admin' ? 'super_admin' : 'client',
        twoFactorEnabled: Boolean(dbUser.twoFactorEnabled)
      }
    : null;

  return { session: sessionResult.session, user: currentUser, headers: reqHeaders };
}

export async function requireUser(redirectPath = '/sign-in'): Promise<PlatformUser> {
  const { user } = await getServerAuthContext();
  if (!user) {
    redirect(redirectPath);
  }
  return user;
}

export interface AdminGuardOutcome {
  ok: boolean;
  reason?: 'zero-trust-denied' | 'unauthenticated' | 'forbidden' | 'two-factor-required';
  detail?: string;
  user?: PlatformUser;
  zeroTrust: ZeroTrustResult;
}

export async function checkSuperAdminAccess(options?: {
  allowWithout2FA?: boolean;
}): Promise<AdminGuardOutcome> {
  const { user, headers: reqHeaders } = await getServerAuthContext();
  const zeroTrust = await verifyCloudflareAccessHeaders(reqHeaders);

  if (!zeroTrust.allowed) {
    return {
      ok: false,
      reason: 'zero-trust-denied',
      detail: zeroTrust.reason,
      zeroTrust
    };
  }

  if (!user) {
    return { ok: false, reason: 'unauthenticated', zeroTrust };
  }

  if (user.role !== 'super_admin') {
    return {
      ok: false,
      reason: 'forbidden',
      detail: 'Super-Admin privileges are required to access bytecrushed studios Admin.',
      user,
      zeroTrust
    };
  }

  if (
    !options?.allowWithout2FA &&
    getBoolSetting('security.requireAdmin2fa') &&
    !user.twoFactorEnabled
  ) {
    return {
      ok: false,
      reason: 'two-factor-required',
      detail: 'Two-factor authentication is mandatory for Super-Admin accounts.',
      user,
      zeroTrust
    };
  }

  return { ok: true, user, zeroTrust };
}

export function parsePermissions(permissionsJson: string): string[] {
  try {
    const parsed = JSON.parse(permissionsJson);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function hasModulePermission(
  membership: { role: string; permissionsJson: string },
  moduleId: string
): boolean {
  if (membership.role === 'owner') return true;
  const perms = parsePermissions(membership.permissionsJson);
  return perms.includes('*') || perms.includes(moduleId);
}

export function listUserSites(userId: string, isSuperAdmin = false) {
  const db = getDb();
  if (isSuperAdmin) {
    return db
      .select({
        site: sites
      })
      .from(sites)
      .all()
      .map((row) => ({
        ...row.site,
        membershipRole: 'super_admin' as const,
        permissions: ['*']
      }));
  }

  return db
    .select({
      site: sites,
      membershipRole: siteMemberships.role,
      permissionsJson: siteMemberships.permissionsJson
    })
    .from(siteMemberships)
    .innerJoin(sites, eq(siteMemberships.siteId, sites.id))
    .where(eq(siteMemberships.userId, userId))
    .all()
    .map((row) => ({
      ...row.site,
      membershipRole: row.membershipRole as 'owner' | 'staff',
      permissions: parsePermissions(row.permissionsJson)
    }));
}

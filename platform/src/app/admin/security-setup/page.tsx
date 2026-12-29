import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import { checkSuperAdminAccess } from '@/lib/guards';
import { TwoFactorSetupCard } from '@/components/TwoFactorSetupCard';
import { SignOutButton } from '@/components/SignOutButton';

export default async function AdminSecuritySetupPage() {
  const guard = await checkSuperAdminAccess({ allowWithout2FA: true });

  if (guard.reason === 'unauthenticated') {
    redirect('/sign-in?next=/admin/security-setup');
  }

  if (!guard.ok || !guard.user) {
    return (
      <div className="flex min-h-screen items-center justify-center px-5">
        <div className="bc-surface max-w-md rounded-xl p-8 text-center">
          <ShieldAlert className="mx-auto h-8 w-8 text-[var(--danger)]" />
          <h1 className="font-display mt-3 text-3xl">Access Denied</h1>
          <p className="mt-2 text-sm text-[var(--ink-muted)]">{guard.detail}</p>
          <div className="mt-6">
            <Link href="/portal" className="bc-btn-outline">
              Return to Client Portal
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (guard.user.twoFactorEnabled) {
    redirect('/admin');
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5 py-14">
      <div className="mb-6 flex w-full max-w-md items-center justify-between">
        <span className="font-mono-label text-xs uppercase tracking-[0.14em] text-[var(--accent)]">
          Mandatory Super-Admin 2FA
        </span>
        <SignOutButton />
      </div>
      <div className="w-full max-w-md space-y-4">
        <div className="rounded-xl border border-[var(--accent)]/40 bg-[var(--accent)]/10 p-4 text-xs leading-relaxed text-[var(--ink)]">
          bytecrushed studios Admin protects client databases, Cloudflare zones, and encrypted API
          secrets. You must enrol an authenticator app before entering <code>/admin</code>.
        </div>
        <TwoFactorSetupCard alreadyEnabled={false} redirectAfterEnable="/admin" />
      </div>
    </div>
  );
}

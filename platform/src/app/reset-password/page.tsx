'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { resetPassword } from '@/lib/auth-client';

function ResetForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      toast.error('Reset token is missing from this link.');
      return;
    }
    setBusy(true);
    try {
      const res = await resetPassword({ newPassword: password, token });
      if (res.error) {
        toast.error(res.error.message || 'Could not reset password');
        return;
      }
      toast.success('Password updated — please sign in.');
      router.push('/sign-in');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Reset failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5 py-14">
      <Link href="/" className="mb-8 flex items-center gap-2.5 text-sm font-semibold tracking-tight">
        <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--accent)]" aria-hidden="true" />
        <span>bytecrushed studios</span>
      </Link>

      <div className="bc-surface w-full max-w-md rounded-xl p-7 sm:p-8">
        <h1 className="font-display text-3xl text-[var(--ink)]">Choose a new password</h1>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--ink-muted)]">New Password (min 8 chars)</span>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="bc-input"
            />
          </label>
          <button type="submit" disabled={busy} className="bc-btn-primary w-full">
            {busy ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <ResetForm />
    </Suspense>
  );
}

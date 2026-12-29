'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { signIn } from '@/lib/auth-client';

function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next') || '/portal';
  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await signIn.email({ email: email.trim(), password });
      if (res.error) {
        toast.error(res.error.message || 'Invalid email or password');
        return;
      }
      if ((res.data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) {
        router.push(`/two-factor?next=${encodeURIComponent(nextPath)}`);
        return;
      }
      toast.success('Signed in');
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Sign in failed');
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
        <h1 className="font-display text-3xl text-[var(--ink)]">Sign in to bytecrushed</h1>
        <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
          Access your client portal, live previews, and billing.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--ink-muted)]">Email Address</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.co.uk"
              className="bc-input"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--ink-muted)]">Password</span>
              <Link href="/forgot-password" className="text-xs text-[var(--accent)] hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="bc-input"
            />
          </label>

          <button type="submit" disabled={busy} className="bc-btn-primary mt-2 w-full">
            {busy ? 'Signing in...' : 'Sign In'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-6 border-t border-[var(--border)] pt-5 text-center text-xs text-[var(--ink-muted)]">
          New to bytecrushed?{' '}
          <Link
            href={`/sign-up${nextPath !== '/portal' ? `?next=${encodeURIComponent(nextPath)}` : ''}`}
            className="font-medium text-[var(--ink)] hover:text-[var(--accent)]"
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <SignInForm />
    </Suspense>
  );
}

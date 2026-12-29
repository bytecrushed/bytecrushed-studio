'use client';

import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { requestPasswordReset } from '@/lib/auth-client';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await requestPasswordReset({
        email: email.trim(),
        redirectTo: '/reset-password'
      });
      if (res.error) {
        toast.error(res.error.message || 'Could not send reset email');
        return;
      }
      setSent(true);
      toast.success('Reset link sent if an account exists for that email.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Request failed');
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
        <h1 className="font-display text-3xl text-[var(--ink)]">Reset your password</h1>
        <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
          Enter your email and we&apos;ll send a secure reset link.
        </p>

        {sent ? (
          <div className="mt-6 rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] p-4 text-sm text-[var(--ink-muted)]">
            Check your inbox for a password reset link. You can close this page or return to{' '}
            <Link href="/sign-in" className="text-[var(--ink)] underline">
              sign in
            </Link>
            .
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[var(--ink-muted)]">Email Address</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.co.uk"
                className="bc-input"
              />
            </label>
            <button type="submit" disabled={busy} className="bc-btn-primary w-full">
              {busy ? 'Sending...' : 'Send Reset Link'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { signUp } from '@/lib/auth-client';

function SignUpForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next') || '/portal';
  const [name, setName] = useState('');
  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await signUp.email({
        name: name.trim(),
        email: email.trim(),
        password
      });
      if (res.error) {
        toast.error(res.error.message || 'Could not create account');
        return;
      }
      toast.success('Account created! Check your email to verify your address.');
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Registration failed');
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
        <h1 className="font-display text-3xl text-[var(--ink)]">Create your bytecrushed account</h1>
        <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
          Manage your websites, claim new builds, and invite your team.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--ink-muted)]">Full Name</span>
            <input
              type="text"
              required
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Hannah Reid"
              className="bc-input"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--ink-muted)]">Email Address</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="hannah@company.co.uk"
              className="bc-input"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--ink-muted)]">Password (min 8 characters)</span>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong password"
              className="bc-input"
            />
          </label>

          <button type="submit" disabled={busy} className="bc-btn-primary mt-2 w-full">
            {busy ? 'Creating account...' : 'Create Account'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-6 border-t border-[var(--border)] pt-5 text-center text-xs text-[var(--ink-muted)]">
          Already have an account?{' '}
          <Link
            href={`/sign-in${nextPath !== '/portal' ? `?next=${encodeURIComponent(nextPath)}` : ''}`}
            className="font-medium text-[var(--ink)] hover:text-[var(--accent)]"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function SignUpPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <SignUpForm />
    </Suspense>
  );
}

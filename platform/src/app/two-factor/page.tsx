'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { twoFactor } from '@/lib/auth-client';

function TwoFactorForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next') || '/portal';
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await twoFactor.verifyTotp({ code: code.trim() });
      if (res.error) {
        toast.error(res.error.message || 'Invalid authenticator code');
        return;
      }
      toast.success('Two-factor verified');
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Verification failed');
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
        <div className="flex items-center gap-2 text-xs text-[var(--accent)]">
          <ShieldCheck className="h-4 w-4" />
          <span className="font-mono-label uppercase tracking-[0.12em]">Two-Factor Check</span>
        </div>
        <h1 className="font-display mt-2 text-3xl text-[var(--ink)]">Enter your 6-digit code</h1>
        <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
          Open your authenticator app and enter the current 6-digit code for bytecrushed studios.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="000000"
            className="bc-input text-center font-mono text-2xl tracking-[0.35em]"
          />
          <button type="submit" disabled={busy || code.length !== 6} className="bc-btn-primary w-full">
            {busy ? 'Verifying...' : 'Verify & Continue'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function TwoFactorPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <TwoFactorForm />
    </Suspense>
  );
}

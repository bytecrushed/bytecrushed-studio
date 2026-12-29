'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, CheckCircle2, Globe } from 'lucide-react';
import { toast } from 'sonner';

interface ClaimProps {
  token: string;
  signedInEmail: string | null;
  claim: {
    invitedEmail: string;
    role: string;
    planTier: string;
    site: { id: string; slug: string; name: string; industry: string; status: string };
  };
}

export function ClaimClient({ token, signedInEmail, claim }: ClaimProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function handleClaim() {
    setBusy(true);
    try {
      const res = await fetch(`/api/claim/${encodeURIComponent(token)}`, { method: 'POST' });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not claim site');
      setDone(true);
      toast.success(`${claim.site.name} is now connected to your account!`);
      setTimeout(() => {
        router.push('/portal');
        router.refresh();
      }, 900);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Claim failed');
    } finally {
      setBusy(false);
    }
  }

  const nextUrl = `/claim/${encodeURIComponent(token)}`;

  return (
    <div className="bc-surface w-full max-w-lg rounded-xl p-7 sm:p-9">
      <div className="flex items-center gap-2 text-xs text-[var(--accent)]">
        <Globe className="h-4 w-4" />
        <span className="font-mono-label uppercase tracking-[0.14em]">Site Claim &amp; Activate</span>
      </div>

      <h1 className="font-display mt-3 text-4xl text-[var(--ink)]">{claim.site.name}</h1>
      <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
        You&apos;ve been invited as <strong className="text-[var(--ink)]">{claim.role}</strong> on
        the <strong className="text-[var(--ink)]">{claim.planTier}</strong> plan.
      </p>

      <div className="mt-6 space-y-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4 text-xs text-[var(--ink-muted)]">
        <div className="flex justify-between">
          <span>Project Slug</span>
          <span className="font-mono-label text-[var(--ink)]">{claim.site.slug}</span>
        </div>
        <div className="flex justify-between">
          <span>Invited Email</span>
          <span className="text-[var(--ink)]">{claim.invitedEmail}</span>
        </div>
        <div className="flex justify-between">
          <span>Current Status</span>
          <span className="font-mono-label uppercase text-[var(--accent)]">{claim.site.status}</span>
        </div>
      </div>

      {done ? (
        <div className="mt-6 flex items-center gap-2.5 text-sm text-[var(--success)]">
          <CheckCircle2 className="h-5 w-5" />
          <span>Activated! Opening your Client Portal...</span>
        </div>
      ) : signedInEmail ? (
        <div className="mt-6 space-y-3">
          <p className="text-xs text-[var(--ink-muted)]">
            Signed in as <strong className="text-[var(--ink)]">{signedInEmail}</strong>
          </p>
          <button type="button" onClick={handleClaim} disabled={busy} className="bc-btn-accent w-full">
            {busy ? 'Activating...' : `Claim & Activate ${claim.site.name}`}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          <p className="text-xs text-[var(--ink-muted)]">
            Create your bytecrushed account or sign in to connect this site to your portal.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Link
              href={`/sign-up?email=${encodeURIComponent(claim.invitedEmail)}&next=${encodeURIComponent(nextUrl)}`}
              className="bc-btn-primary w-full"
            >
              Create Account
            </Link>
            <Link
              href={`/sign-in?email=${encodeURIComponent(claim.invitedEmail)}&next=${encodeURIComponent(nextUrl)}`}
              className="bc-btn-outline w-full"
            >
              Sign In
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

'use client';

import { useMemo, useState } from 'react';
import { CheckCircle2, Lock, Rocket } from 'lucide-react';
import { toast } from 'sonner';
import { resolveTheme } from '@bytecrushed/design-system';
import { SitePageRenderer } from '@bytecrushed/blocks';

export function StagingPasscodeGate({ slug, siteName }: { slug: string; siteName: string }) {
  const [passcode, setPasscode] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/preview/${encodeURIComponent(slug)}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Incorrect passcode');
      toast.success('Preview unlocked');
      window.location.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unlock failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-5">
      <div className="bc-surface w-full max-w-md rounded-2xl p-8">
        <div className="flex items-center gap-2 text-xs text-[var(--accent)]">
          <Lock className="h-4 w-4" />
          <span className="font-mono-label uppercase tracking-[0.14em]">Private Client Staging</span>
        </div>
        <h1 className="font-display mt-3 text-3xl text-[var(--ink)]">{siteName}</h1>
        <p className="mt-2 text-sm text-[var(--ink-muted)]">
          Enter the private preview passcode shared by ByteCrushed to review your website before launch.
        </p>

        <form onSubmit={handleUnlock} className="mt-6 space-y-4">
          <input
            type="password"
            required
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Enter staging passcode"
            className="bc-input"
          />
          <button type="submit" disabled={busy} className="bc-btn-accent w-full">
            {busy ? 'Verifying...' : 'Unlock Staging Preview'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function StagingReviewShell({
  slug,
  siteName,
  initialApprovedAt,
  state
}: {
  slug: string;
  siteName: string;
  initialApprovedAt: string | null;
  state: any;
}) {
  const [activeSlug, setActiveSlug] = useState<string>(state.pages?.[0]?.slug || '/');
  const [approvedAt, setApprovedAt] = useState<string | null>(initialApprovedAt);
  const [approving, setApproving] = useState(false);

  const resolvedTheme = useMemo(() => resolveTheme(state.theme), [state.theme]);
  const activePage = useMemo(() => {
    const clean = activeSlug === '/' ? '/' : activeSlug.replace(/^\/+/, '');
    return (
      (state.pages || []).find(
        (p: any) => (p.slug === '/' ? '/' : String(p.slug).replace(/^\/+/, '')) === clean
      ) || state.pages?.[0]
    );
  }, [state.pages, activeSlug]);

  async function handleApprove() {
    const approverName = window.prompt('Your name for launch sign-off:', 'Site Owner') || 'Client';
    setApproving(true);
    try {
      const res = await fetch(`/api/preview/${encodeURIComponent(slug)}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approverName })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Approval failed');
      setApprovedAt(out.approvedForLaunchAt);
      toast.success('Approved for launch! ByteCrushed has been notified.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not approve');
    } finally {
      setApproving(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Floating ByteCrushed Client Staging Bar */}
      <div className="sticky top-0 z-50 border-b border-[var(--border-strong)] bg-[#090a0c]/95 px-4 py-2.5 text-[#f4f2ee] backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs">
            <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#d9a05b]" />
            <strong>{siteName}</strong>
            <span className="font-mono-label rounded border border-white/15 px-2 py-0.5 text-[10px] uppercase text-[#d9a05b]">
              Private Staging Preview
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activePage?.slug || '/'}
              onChange={(e) => setActiveSlug(e.target.value)}
              className="rounded-md border border-white/15 bg-[#121418] px-2.5 py-1.5 text-xs text-white"
            >
              {(state.pages || []).map((p: any) => (
                <option key={p.slug} value={p.slug}>
                  Page: {p.title} ({p.slug === '/' ? '/' : `/${p.slug}`})
                </option>
              ))}
            </select>

            {approvedAt ? (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Approved for Launch ({new Date(approvedAt).toLocaleDateString('en-GB')})
              </span>
            ) : (
              <button
                type="button"
                onClick={handleApprove}
                disabled={approving}
                className="bc-btn-accent !px-3.5 !py-1.5 !text-xs"
              >
                <Rocket className="h-3.5 w-3.5" />
                {approving ? 'Approving...' : 'Approve for Launch'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Live Interactive Site Preview */}
      <div className="flex-1">
        <SitePageRenderer
          site={state.settings}
          pages={state.pages}
          sections={activePage?.sections || []}
          dbData={{ ...(state.dbData || {}), legalDocs: state.legalDocs }}
          resolvedTheme={resolvedTheme}
          headerLayout={state.settings?.headerLayout}
          footerLayout={state.settings?.footerLayout}
          previewMode={false}
          onNavigate={(targetSlug: string) => setActiveSlug(targetSlug)}
        />
      </div>
    </div>
  );
}

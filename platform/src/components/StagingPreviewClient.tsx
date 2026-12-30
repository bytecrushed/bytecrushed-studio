'use client';

import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Lock, MessageCircle, Rocket, X } from 'lucide-react';
import { toast } from 'sonner';
import { resolveTheme } from '@bytecrushed/design-system';
import { SitePageRenderer } from '@bytecrushed/blocks';
import { ChatThread } from '@/components/ChatThread';
import { BrandBadge, BrandLockup, BrandWatermark } from '@/components/BrandMark';
import {
  ScaledViewportIframe,
  ViewportSwitcher,
  type ViewportDevice
} from '@/components/ScaledViewportIframe';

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
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[var(--bg)] px-5">
      <BrandWatermark size={480} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
      <div className="bc-surface relative z-10 w-full max-w-md rounded-2xl p-8">
        <div className="mb-6 flex items-center justify-between border-b border-[var(--border)] pb-4">
          <BrandLockup href={null} compact />
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--accent-text)]">
            <Lock className="h-3 w-3" />
            Private Client Staging
          </span>
        </div>
        <h1 className="font-display text-3xl text-[var(--ink)]">{siteName}</h1>
        <p className="mt-2 text-sm text-[var(--ink-muted)]">
          Enter the private preview passcode shared by bytecrushed studios to review your website
          before launch.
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
  const [viewport, setViewport] = useState<ViewportDevice>('desktop');
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 640) {
      setViewport('mobile');
    }
  }, []);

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
      toast.success('Approved for launch! bytecrushed has been notified.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not approve');
    } finally {
      setApproving(false);
    }
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--stage-bg)]">
      {/* Floating bytecrushed Client Staging Bar */}
      <div className="shrink-0 border-b border-[var(--border-strong)] bg-[#090a0c]/95 px-4 py-2.5 text-[#f4f2ee] backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs">
            <BrandBadge size={26} />
            <div>
              <strong className="block leading-tight">{siteName}</strong>
              <span className="text-[10px] text-white/60">bytecrushed studios preview</span>
            </div>
          </div>

          <ViewportSwitcher value={viewport} onChange={setViewport} dark />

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

            <button
              type="button"
              onClick={() => setChatOpen((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Chat
            </button>

            {approvedAt ? (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Approved ({new Date(approvedAt).toLocaleDateString('en-GB')})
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

      {/* Scaled Virtual-Monitor Interactive Site Preview */}
      <div className="flex-1 overflow-hidden p-4 sm:p-6">
        <ScaledViewportIframe
          viewport={viewport}
          mode="monitor"
          fitHeight
          googleFontsUrl={resolvedTheme?.fonts?.googleFontsUrl || null}
          title={`${siteName} — ${activePage?.title || 'Staging Preview'}`}
        >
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
        </ScaledViewportIframe>
      </div>

      {chatOpen ? (
        <aside className="fixed bottom-4 right-4 z-50 flex h-[480px] max-h-[80vh] w-[360px] max-w-[calc(100vw-2rem)] flex-col rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-4 text-[var(--ink)] shadow-2xl">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Chat with bytecrushed</h2>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              aria-label="Close chat"
              className="cursor-pointer text-[var(--ink-subtle)] hover:text-[var(--ink)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <ChatThread
            siteSlug={slug}
            viewer="client"
            className="flex-1"
            emptyHint="Spotted something to change? Tell us here."
          />
        </aside>
      ) : null}
    </div>
  );
}

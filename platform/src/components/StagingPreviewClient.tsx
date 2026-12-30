'use client';

import { useEffect, useMemo, useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { resolveTheme } from '@bytecrushed/design-system';
import { SitePageRenderer } from '@bytecrushed/blocks';
import { ChatThread } from '@/components/ChatThread';
import { BrandBadge } from '@/components/BrandMark';
import {
  ScaledViewportIframe,
  ViewportSwitcher,
  type ViewportDevice
} from '@/components/ScaledViewportIframe';

export function StagingReviewShell({
  slug,
  siteName,
  state
}: {
  slug: string;
  siteName: string;
  state: any;
}) {
  const [activeSlug, setActiveSlug] = useState<string>(state.pages?.[0]?.slug || '/');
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

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--stage-bg)]">
      {/* Floating bytecrushed Client Preview Bar */}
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
          title={`${siteName} — ${activePage?.title || 'Preview'}`}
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

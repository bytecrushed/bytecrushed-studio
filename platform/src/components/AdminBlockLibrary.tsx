'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  Copy,
  Maximize2,
  Search,
  X
} from 'lucide-react';
import { toast } from 'sonner';
import {
  MODULE_CATALOG,
  SiteFooterBlock,
  SiteHeaderBlock,
  renderBlock
} from '@bytecrushed/blocks';
import { STYLE_PRESET_LIST, resolveTheme } from '@bytecrushed/design-system';
import { BrandLockup } from '@/components/BrandMark';
import {
  ScaledViewportIframe,
  ViewportSwitcher
} from '@/components/ScaledViewportIframe';

type LayoutEntry = {
  kind: 'header' | 'footer' | 'section';
  moduleId: string;
  moduleName: string;
  category: string;
  layoutId: string;
  layoutName: string;
  description: string;
  data: Record<string, any>;
};

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'shell', label: 'Shell' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'content', label: 'Content' },
  { id: 'commerce', label: 'Commerce' },
  { id: 'operations', label: 'Operations' },
  { id: 'compliance', label: 'Compliance' }
];

const DEMO_SITE = {
  name: 'Alder & Bean',
  businessName: 'Alder & Bean Roasters',
  tagline: 'Small-batch speciality coffee & bakery in Bristol',
  email: 'hello@alderandbean.co.uk',
  phone: '+44 117 496 0412',
  address: '24 North Street, Bedminster, Bristol BS3 1HW',
  city: 'Bristol',
  headerCtaLabel: 'Order Online',
  headerCtaHref: '/shop',
  headerLayout: 'header-classic',
  footerLayout: 'footer-columns'
};

const DEMO_PAGES = [
  { slug: 'home', title: 'Home', showInNav: true },
  { slug: 'about', title: 'Our Story', showInNav: true },
  { slug: 'shop', title: 'Shop', showInNav: true },
  { slug: 'journal', title: 'Journal', showInNav: true },
  { slug: 'contact', title: 'Contact', showInNav: true }
];

function enrichSampleData(moduleId: string, rawData: Record<string, any> = {}) {
  const data = structuredClone(rawData || {});
  const imgs = [
    '/showcase/alder-and-bean.jpg',
    '/showcase/mercer-and-hart.jpg',
    '/showcase/northgate-timber.jpg'
  ];
  if (moduleId === 'hero' && !data.imageUrl) {
    data.imageUrl = imgs[0];
  }
  if (moduleId === 'about' && !data.imageUrl) {
    data.imageUrl = imgs[1];
  }
  if (moduleId === 'gallery' && Array.isArray(data.items)) {
    data.items = data.items.map((item: any, idx: number) => ({
      ...item,
      imageUrl: item.imageUrl || imgs[idx % imgs.length]
    }));
  }
  if (moduleId === 'store' && Array.isArray(data.products)) {
    data.products = data.products.map((product: any, idx: number) => ({
      ...product,
      imageUrl: product.imageUrl || imgs[idx % imgs.length]
    }));
  }
  if (moduleId === 'blog' && Array.isArray(data.posts)) {
    data.posts = data.posts.map((post: any, idx: number) => ({
      ...post,
      coverImage: post.coverImage || imgs[idx % imgs.length]
    }));
  }
  return data;
}

function buildAllLayouts(): LayoutEntry[] {
  const entries: LayoutEntry[] = [];
  for (const mod of MODULE_CATALOG as any[]) {
    if (mod.id === 'base') {
      for (const layout of mod.layouts || []) {
        entries.push({
          kind: 'header',
          moduleId: 'base',
          moduleName: 'Header Shell',
          category: 'shell',
          layoutId: layout.id,
          layoutName: layout.name,
          description: layout.description || '',
          data: {}
        });
      }
      for (const layout of mod.footerLayouts || []) {
        entries.push({
          kind: 'footer',
          moduleId: 'base',
          moduleName: 'Footer Shell',
          category: 'shell',
          layoutId: layout.id,
          layoutName: layout.name,
          description: layout.description || '',
          data: {}
        });
      }
      continue;
    }

    const sampleData = enrichSampleData(mod.id, mod.defaultData || {});
    for (const layout of mod.layouts || []) {
      entries.push({
        kind: 'section',
        moduleId: mod.id,
        moduleName: mod.name,
        category: mod.category || 'marketing',
        layoutId: layout.id,
        layoutName: layout.name,
        description: layout.description || '',
        data: sampleData
      });
    }
  }
  return entries;
}

function BlockPreviewCanvas({
  entry,
  resolvedTheme
}: {
  entry: LayoutEntry;
  resolvedTheme: ReturnType<typeof resolveTheme>;
}) {
  const cssVars = resolvedTheme?.cssVars || {};

  return (
    <div
      style={{
        ...cssVars,
        backgroundColor: 'var(--bc-bg, #ffffff)',
        color: 'var(--bc-fg, #111214)',
        fontFamily: 'var(--bc-font-body, system-ui, sans-serif)'
      }}
      className="w-full antialiased"
    >
      {entry.kind === 'header' ? (
        <SiteHeaderBlock
          layout={entry.layoutId}
          site={DEMO_SITE}
          pages={DEMO_PAGES}
          onNavigate={() => {}}
        />
      ) : entry.kind === 'footer' ? (
        <SiteFooterBlock
          layout={entry.layoutId}
          site={DEMO_SITE}
          pages={DEMO_PAGES}
          onNavigate={() => {}}
        />
      ) : (
        renderBlock(
          {
            id: `preview-${entry.moduleId}-${entry.layoutId}`,
            moduleId: entry.moduleId,
            layoutId: entry.layoutId,
            data: entry.data
          },
          {
            site: DEMO_SITE,
            dbData: {},
            previewMode: true
          }
        )
      )}
    </div>
  );
}

export function AdminBlockLibrary({
  sites,
  embedded = false,
  onOpenBuilder
}: {
  sites: { slug: string; name: string }[];
  embedded?: boolean;
  onOpenBuilder?: (slug: string) => void;
}) {
  const allLayouts = useMemo(() => buildAllLayouts(), []);

  const [category, setCategory] = useState('all');
  const [selectedModule, setSelectedModule] = useState<string>('hero');
  const [search, setSearch] = useState('');
  const [presetId, setPresetId] = useState<string>(STYLE_PRESET_LIST[0]?.id || 'editorial-light');
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<LayoutEntry | null>(null);

  const resolvedTheme = useMemo(() => resolveTheme({ presetId }), [presetId]);
  const googleFontsUrl = resolvedTheme?.fonts?.googleFontsUrl || null;

  const moduleSidebarList = useMemo(() => {
    const map = new Map<string, { id: string; name: string; category: string; count: number }>();
    for (const item of allLayouts) {
      const key = item.kind === 'header' ? 'base-header' : item.kind === 'footer' ? 'base-footer' : item.moduleId;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, {
          id: key,
          name: item.moduleName,
          category: item.category,
          count: 1
        });
      }
    }
    return Array.from(map.values()).filter((m) => category === 'all' || m.category === category);
  }, [allLayouts, category]);

  const filteredLayouts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allLayouts.filter((entry) => {
      if (category !== 'all' && entry.category !== category) return false;
      const key = entry.kind === 'header' ? 'base-header' : entry.kind === 'footer' ? 'base-footer' : entry.moduleId;
      if (!q && selectedModule !== 'all' && key !== selectedModule) return false;
      if (q) {
        const hay = `${entry.moduleName} ${entry.moduleId} ${entry.layoutName} ${entry.layoutId} ${entry.description} ${entry.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allLayouts, category, selectedModule, search]);

  async function handleCopyId(entry: LayoutEntry) {
    const text = `${entry.moduleId}:${entry.layoutId}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(text);
      toast.success(`Copied ${text}`);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      toast.error('Could not copy to clipboard');
    }
  }

  return (
    <div className={embedded ? 'flex flex-col' : 'min-h-screen flex flex-col'}>
      {googleFontsUrl ? <link rel="stylesheet" href={googleFontsUrl} /> : null}

      {/* Top Studio Header (standalone only) */}
      {!embedded ? (
        <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--header-bg)] backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-4 px-5 sm:px-8">
            <div className="flex items-center gap-2.5">
              <Link
                href="/workspace"
                className="bc-btn-outline !px-2.5 !py-1.5 !text-xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Admin
              </Link>
              <BrandLockup href="/workspace" compact />
            </div>

            <div className="flex items-center gap-2">
              <ViewportSwitcher value={viewport} onChange={setViewport} />
              {sites.length > 0 ? (
                <Link
                  href={`/admin/builder/${encodeURIComponent(sites[0].slug)}`}
                  className="bc-btn-primary !px-3 !py-1.5 !text-xs"
                >
                  Builder
                </Link>
              ) : null}
            </div>
          </div>
        </header>
      ) : null}

      {/* Unified Preset, Search & Viewport Toolbar */}
      <div className={embedded ? 'bc-surface mb-4 rounded-2xl px-4 py-3' : 'border-b border-[var(--border)] bg-[var(--surface)]'}>
        <div className={embedded ? 'flex flex-wrap items-center justify-between gap-2.5' : 'mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2.5 px-5 py-3 sm:px-8'}>
          <div className="flex flex-wrap items-center gap-1.5">
            {STYLE_PRESET_LIST.map((preset: any) => {
              const active = preset.id === presetId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setPresetId(preset.id)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  <span
                    className="inline-block h-2 w-2 rounded-full border border-black/15"
                    style={{ backgroundColor: preset.palette?.accent || '#3404d1' }}
                  />
                  {preset.name}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-44 sm:w-56">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-subtle)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${allLayouts.length}...`}
                className="bc-input !py-1 !pl-8 !text-xs"
              />
            </div>
            {embedded ? <ViewportSwitcher value={viewport} onChange={setViewport} /> : null}
          </div>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className={embedded ? 'bc-surface grid w-full flex-1 overflow-hidden rounded-2xl lg:grid-cols-[230px_1fr]' : 'mx-auto grid w-full max-w-[1600px] flex-1 lg:grid-cols-[240px_1fr]'}>
        {/* Left Module Sidebar */}
        <aside className="border-b border-[var(--border)] bg-[var(--surface)] p-3.5 lg:sticky lg:top-16 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto lg:border-b-0 lg:border-r">
          <div className="flex flex-wrap gap-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategory(cat.id);
                  setSelectedModule('all');
                }}
                className={`cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                  category === cat.id
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="mt-3 space-y-0.5">
            <button
              type="button"
              onClick={() => setSelectedModule('all')}
              className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                selectedModule === 'all' && !search
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'text-[var(--ink-muted)] hover:bg-[var(--bg)] hover:text-[var(--ink)]'
              }`}
            >
              <span>All</span>
              <span className="font-mono-label text-[10px] opacity-75">
                {moduleSidebarList.reduce((acc, m) => acc + m.count, 0)}
              </span>
            </button>

            {moduleSidebarList.map((mod) => {
              const active = selectedModule === mod.id && !search;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setSelectedModule(mod.id);
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'text-[var(--ink-muted)] hover:bg-[var(--bg)] hover:text-[var(--ink)]'
                  }`}
                >
                  <span className="truncate">{mod.name}</span>
                  <span className="font-mono-label text-[10px] opacity-70">{mod.count}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Live Block Gallery */}
        <main className="bg-[var(--stage-bg)] p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              {search
                ? `"${search}"`
                : selectedModule === 'all'
                  ? `${CATEGORIES.find((c) => c.id === category)?.label || 'All'}`
                  : moduleSidebarList.find((m) => m.id === selectedModule)?.name || 'Blocks'}
              <span className="ml-2 font-mono-label text-xs font-normal text-[var(--ink-subtle)]">
                {filteredLayouts.length}
              </span>
            </h2>
          </div>

          {filteredLayouts.length === 0 ? (
            <div className="bc-surface rounded-xl p-10 text-center">
              <p className="text-xs text-[var(--ink-muted)]">No matching layouts.</p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategory('all');
                  setSelectedModule('all');
                }}
                className="bc-btn-outline mt-3 !py-1 !text-xs"
              >
                Reset
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {filteredLayouts.map((entry) => {
                const key = `${entry.moduleId}:${entry.layoutId}`;
                return (
                  <section
                    key={key}
                    className="bc-surface overflow-hidden rounded-xl"
                  >
                    {/* Card Metadata Bar */}
                    <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3.5 py-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="font-mono-label rounded bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] text-[var(--accent-text)]">
                          {entry.moduleName}
                        </span>
                        <span className="truncate text-xs font-semibold text-[var(--ink)]">
                          {entry.layoutName}
                        </span>
                        <code className="font-mono-label hidden rounded bg-[var(--bg)] px-1.5 py-0.5 text-[10px] text-[var(--ink-subtle)] sm:inline">
                          {entry.layoutId}
                        </code>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleCopyId(entry)}
                          title="Copy ID"
                          className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-[var(--bg)] px-2 py-1 text-[11px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
                        >
                          {copiedKey === key ? (
                            <Check className="h-3 w-3 text-[var(--success)]" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpanded(entry)}
                          title="Inspect fullscreen"
                          className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-[var(--bg)] px-2 py-1 text-[11px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
                        >
                          <Maximize2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    {/* Live Scaled Virtual-Monitor Block Stage */}
                    <div className="bg-[var(--stage-bg)] p-3 sm:p-5">
                      <ScaledViewportIframe
                        viewport={viewport}
                        mode="auto-height"
                        googleFontsUrl={googleFontsUrl}
                        title={`${entry.moduleName} — ${entry.layoutName}`}
                        minAutoHeight={entry.kind === 'header' ? 88 : 160}
                        maxAutoHeight={1400}
                      >
                        <BlockPreviewCanvas entry={entry} resolvedTheme={resolvedTheme} />
                      </ScaledViewportIframe>
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {/* Fullscreen Focus Inspector Modal */}
      {expanded ? (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`${expanded.moduleName} — ${expanded.layoutName}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-5 py-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono-label rounded bg-[var(--accent-soft)] px-2 py-0.5 text-xs text-[var(--accent-text)]">
                {expanded.moduleName}
              </span>
              <span className="text-sm font-semibold text-[var(--ink)]">{expanded.layoutName}</span>
              <code className="font-mono-label rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-[11px] text-[var(--ink-subtle)]">
                {expanded.moduleId}:{expanded.layoutId}
              </code>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <ViewportSwitcher value={viewport} onChange={setViewport} />
              <button
                type="button"
                onClick={() => handleCopyId(expanded)}
                className="bc-btn-outline !px-3 !py-1.5 !text-xs"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy ID
              </button>
              <button
                type="button"
                onClick={() => setExpanded(null)}
                className="bc-btn-primary !px-3 !py-1.5 !text-xs"
              >
                <X className="h-3.5 w-3.5" />
                Close
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-hidden bg-[var(--stage-bg)] p-4 sm:p-6">
            <ScaledViewportIframe
              viewport={viewport}
              mode="monitor"
              fitHeight
              googleFontsUrl={googleFontsUrl}
              title={`${expanded.moduleName} — ${expanded.layoutName}`}
            >
              <BlockPreviewCanvas entry={expanded} resolvedTheme={resolvedTheme} />
            </ScaledViewportIframe>
          </div>
        </div>
      ) : null}
    </div>
  );
}

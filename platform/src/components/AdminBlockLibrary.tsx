'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  Copy,
  Layers,
  Lock,
  Maximize2,
  Monitor,
  Palette,
  Search,
  Smartphone,
  Tablet,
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
  ViewportSwitcher,
  type ViewportDevice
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

      {/* Top Studio Header */}
      {!embedded ? (
        <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--header-bg)] backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4 px-5 sm:px-8">
            <div className="flex items-center gap-3">
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent-text)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Admin
              </Link>
              <BrandLockup href="/admin" compact />
              <span className="font-mono-label hidden items-center gap-1 rounded border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] text-[var(--accent-text)] sm:inline-flex">
                <Layers className="h-3 w-3" />
                Block Library
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              {/* Viewport Switcher */}
              <div className="hidden items-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] p-0.5 sm:inline-flex">
                {(
                  [
                    { id: 'desktop', icon: Monitor, label: 'Desktop' },
                    { id: 'tablet', icon: Tablet, label: 'Tablet' },
                    { id: 'mobile', icon: Smartphone, label: 'Mobile' }
                  ] as const
                ).map((vp) => {
                  const Icon = vp.icon;
                  return (
                    <button
                      key={vp.id}
                      type="button"
                      onClick={() => setViewport(vp.id)}
                      title={vp.label}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        viewport === vp.id
                          ? 'bg-[var(--accent)] text-white'
                          : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span className="hidden md:inline">{vp.label}</span>
                    </button>
                  );
                })}
              </div>

              {sites.length > 0 ? (
                <Link
                  href={`/admin/builder/${encodeURIComponent(sites[0].slug)}`}
                  className="bc-btn-primary !px-3 !py-1.5 !text-xs"
                >
                  Open Builder
                </Link>
              ) : null}
            </div>
          </div>
        </header>
      ) : (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--surface)] px-5 py-3.5 shadow-xs">
          <div>
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              Block &amp; Section Library ({allLayouts.length} layouts)
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Preview every header, footer, and module variant across all style presets.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="inline-flex items-center rounded-lg bg-[var(--surface-elevated)] p-0.5">
              {(
                [
                  { id: 'desktop', icon: Monitor, label: 'Desktop' },
                  { id: 'tablet', icon: Tablet, label: 'Tablet' },
                  { id: 'mobile', icon: Smartphone, label: 'Mobile' }
                ] as const
              ).map((vp) => {
                const Icon = vp.icon;
                return (
                  <button
                    key={vp.id}
                    type="button"
                    onClick={() => setViewport(vp.id)}
                    title={vp.label}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      viewport === vp.id
                        ? 'bg-[var(--accent)] text-white'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">{vp.label}</span>
                  </button>
                );
              })}
            </div>
            {sites.length > 0 && onOpenBuilder ? (
              <button
                type="button"
                onClick={() => onOpenBuilder(sites[0].slug)}
                className="bc-btn-primary !px-3 !py-1.5 !text-xs"
              >
                Open Builder
              </button>
            ) : null}
          </div>
        </div>
      )}

      {/* Preset & Search Toolbar */}
      <div className="border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-3 px-5 py-3.5 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-label inline-flex items-center gap-1.5 text-xs text-[var(--ink-muted)]">
              <Palette className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              Style Preset:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {STYLE_PRESET_LIST.map((preset: any) => {
                const active = preset.id === presetId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setPresetId(preset.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                        : 'border-[var(--border-strong)] bg-[var(--bg)] text-[var(--ink-muted)] hover:border-[var(--accent-border)] hover:text-[var(--ink)]'
                    }`}
                  >
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full border border-black/15"
                      style={{ backgroundColor: preset.palette?.accent || '#3404d1' }}
                    />
                    {preset.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-subtle)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${allLayouts.length} layouts...`}
              className="bc-input !py-1.5 !pl-8 !text-xs"
            />
          </div>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="mx-auto grid w-full max-w-[1600px] flex-1 lg:grid-cols-[260px_1fr]">
        {/* Left Module Sidebar */}
        <aside className="border-b border-[var(--border)] bg-[var(--surface)] p-4 lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)] lg:overflow-y-auto lg:border-b-0 lg:border-r">
          <div className="flex flex-wrap gap-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategory(cat.id);
                  setSelectedModule('all');
                }}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  category === cat.id
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="mt-4 space-y-1">
            <button
              type="button"
              onClick={() => setSelectedModule('all')}
              className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                selectedModule === 'all' && !search
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'text-[var(--ink-muted)] hover:bg-[var(--bg)] hover:text-[var(--ink)]'
              }`}
            >
              <span>All in view</span>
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
                  className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'text-[var(--ink-muted)] hover:bg-[var(--bg)] hover:text-[var(--ink)]'
                  }`}
                >
                  <span className="truncate">{mod.name}</span>
                  <span className="font-mono-label rounded bg-[var(--bg)] px-1.5 py-0.5 text-[10px] text-[var(--ink-subtle)]">
                    {mod.count}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Live Block Gallery */}
        <main className="bg-[var(--stage-bg)] p-5 sm:p-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="bc-eyebrow">Section &amp; block library</p>
              <h1 className="font-display mt-2 text-3xl tracking-[-0.02em] text-[var(--ink)]">
                {search
                  ? `Search results for "${search}"`
                  : selectedModule === 'all'
                    ? `${CATEGORIES.find((c) => c.id === category)?.label || 'All'} blocks`
                    : moduleSidebarList.find((m) => m.id === selectedModule)?.name || 'Blocks'}
              </h1>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                Showing {filteredLayouts.length} of {allLayouts.length} live-rendered layouts · Preset:{' '}
                <strong className="text-[var(--ink)]">{resolvedTheme.preset.name}</strong>
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[11px] text-[var(--ink-muted)]">
              <Lock className="h-3 w-3 text-[var(--accent-text)]" />
              Admin preview · Sample UK brand data
            </div>
          </div>

          {filteredLayouts.length === 0 ? (
            <div className="bc-surface rounded-xl p-12 text-center">
              <p className="text-sm font-medium text-[var(--ink)]">No matching layouts found.</p>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                Try clearing your search or switching category.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategory('all');
                  setSelectedModule('all');
                }}
                className="bc-btn-outline mt-4 !py-1.5 !text-xs"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="space-y-8">
              {filteredLayouts.map((entry) => {
                const key = `${entry.moduleId}:${entry.layoutId}`;
                return (
                  <section
                    key={key}
                    className="bc-surface overflow-hidden rounded-xl"
                  >
                    {/* Card Metadata Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-label rounded bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] text-[var(--accent-text)]">
                          {entry.moduleName}
                        </span>
                        <h2 className="text-sm font-semibold text-[var(--ink)]">
                          {entry.layoutName}
                        </h2>
                        <code className="font-mono-label rounded border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.5 text-[10px] text-[var(--ink-subtle)]">
                          {entry.layoutId}
                        </code>
                        {entry.description ? (
                          <span className="hidden text-xs text-[var(--ink-muted)] md:inline">
                            — {entry.description}
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyId(entry)}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-muted)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent-text)] cursor-pointer"
                        >
                          {copiedKey === key ? (
                            <>
                              <Check className="h-3 w-3 text-[var(--success)]" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copy ID
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpanded(entry)}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-muted)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent-text)] cursor-pointer"
                        >
                          <Maximize2 className="h-3 w-3" />
                          Inspect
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

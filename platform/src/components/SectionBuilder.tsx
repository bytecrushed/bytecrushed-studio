'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookmarkPlus,
  Copy,
  Eye,
  EyeOff,
  FilePlus2,
  Layers,
  Palette,
  Plus,
  Rocket,
  Save,
  Square,
  Trash2
} from 'lucide-react';
import { toast } from 'sonner';
import {
  FONT_PAIRINGS,
  STYLE_PRESET_LIST,
  resolveTheme
} from '@bytecrushed/design-system';
import {
  MODULE_CATALOG,
  SitePageRenderer,
  getDefaultLayoutId,
  getDefaultSectionData,
  getModuleMeta
} from '@bytecrushed/blocks';
import {
  ScaledViewportIframe,
  ViewportSwitcher,
  type ViewportDevice
} from '@/components/ScaledViewportIframe';

export interface BuilderBridgeControls {
  save: () => Promise<boolean>;
  saving: boolean;
  dirty: boolean;
}

interface SectionItem {
  id: string;
  moduleId: string;
  layoutId: string;
  sortOrder: number;
  visible: boolean;
  data: Record<string, any>;
}

interface PageItem {
  id: string;
  slug: string;
  title: string;
  seoTitle?: string;
  seoDescription?: string;
  navOrder: number;
  visible: boolean;
  sections: SectionItem[];
}

interface BuilderState {
  settings: Record<string, any>;
  theme: Record<string, any>;
  pages: PageItem[];
  legalDocs: Array<{ id?: string; docType: string; title: string; content: string }>;
  dbData: Record<string, any>;
}

const HEADER_LAYOUTS = getModuleMeta('base')?.layouts || [];
const FOOTER_LAYOUTS = getModuleMeta('base')?.footerLayouts || [];
const BLOCK_MODULES = MODULE_CATALOG.filter((m: any) => m.id !== 'base');

function makeLocalId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function SectionBuilder({
  site,
  initialState,
  initialRuntime,
  embedded = false,
  viewport: controlledViewport,
  onViewportChange,
  onRegisterControls,
  onOpenBlocks,
  onRuntimeChange
}: {
  site: {
    id: string;
    slug: string;
    name: string;
    industry: string;
    status: string;
    planTier: string;
    isTemplate: boolean;
  };
  initialState: BuilderState;
  initialRuntime: any;
  embedded?: boolean;
  viewport?: ViewportDevice;
  onViewportChange?: (next: ViewportDevice) => void;
  onRegisterControls?: (controls: BuilderBridgeControls | null) => void;
  onOpenBlocks?: () => void;
  onRuntimeChange?: (runtime: any) => void;
}) {
  const [settings, setSettings] = useState<Record<string, any>>(initialState.settings);
  const [theme, setTheme] = useState<Record<string, any>>(initialState.theme);
  const [pages, setPages] = useState<PageItem[]>(initialState.pages);
  const [activePageSlug, setActivePageSlug] = useState<string>(initialState.pages[0]?.slug || '/');
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    initialState.pages[0]?.sections?.[0]?.id || null
  );
  const [leftTab, setLeftTab] = useState<'pages' | 'style'>('pages');
  const [internalViewport, setInternalViewport] = useState<ViewportDevice>('desktop');
  const viewport = controlledViewport ?? internalViewport;
  const setViewport = onViewportChange ?? setInternalViewport;
  const [newPageTitle, setNewPageTitle] = useState('');
  const [addModuleId, setAddModuleId] = useState('hero');
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [runtime, setRuntime] = useState<any>(initialRuntime);
  const [jsonError, setJsonError] = useState<string>('');

  const resolvedTheme = useMemo(() => resolveTheme(theme), [theme]);

  const activePage = useMemo(
    () => pages.find((p) => p.slug === activePageSlug) || pages[0] || null,
    [pages, activePageSlug]
  );

  const selectedSection = useMemo(
    () => activePage?.sections.find((s) => s.id === selectedSectionId) || null,
    [activePage, selectedSectionId]
  );

  const selectedModuleMeta = selectedSection ? getModuleMeta(selectedSection.moduleId) : null;

  function updateTheme(next: Record<string, any>) {
    setDirty(true);
    setTheme(next);
  }

  function updateSettings(next: Record<string, any>) {
    setDirty(true);
    setSettings(next);
  }

  function updateActivePage(updater: (page: PageItem) => PageItem) {
    if (!activePage) return;
    setDirty(true);
    setPages((prev) =>
      prev.map((p) => (p.slug === activePage.slug ? updater(p) : p))
    );
  }

  function handleSelectPage(slug: string) {
    const clean = slug === '/' ? '/' : slug.replace(/^\/+/, '');
    const target = pages.find((p) => (p.slug === '/' ? '/' : p.slug.replace(/^\/+/, '')) === clean);
    if (!target) return;
    setActivePageSlug(target.slug);
    setSelectedSectionId(target.sections[0]?.id || null);
  }

  function handleAddPage(e: React.FormEvent) {
    e.preventDefault();
    const title = newPageTitle.trim();
    if (!title) return;
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (!slug) return;
    if (pages.some((p) => p.slug === slug)) {
      toast.error(`Page "/${slug}" already exists`);
      return;
    }
    const secId = makeLocalId('sec');
    const newPage: PageItem = {
      id: makeLocalId('pg'),
      slug,
      title,
      seoTitle: title,
      seoDescription: '',
      navOrder: pages.length,
      visible: true,
      sections: [
        {
          id: secId,
          moduleId: 'hero',
          layoutId: 'hero-centered',
          sortOrder: 0,
          visible: true,
          data: {
            ...getDefaultSectionData('hero'),
            eyebrow: settings.businessName || site.name,
            heading: title
          }
        }
      ]
    };
    setDirty(true);
    setPages((prev) => [...prev, newPage]);
    setActivePageSlug(slug);
    setSelectedSectionId(secId);
    setNewPageTitle('');
    toast.success(`Added page "${title}"`);
  }

  function handleDeletePage(slug: string) {
    if (slug === '/') {
      toast.error('Cannot delete the Home page');
      return;
    }
    setDirty(true);
    setPages((prev) => {
      const next = prev.filter((p) => p.slug !== slug);
      if (activePageSlug === slug) {
        setActivePageSlug(next[0]?.slug || '/');
        setSelectedSectionId(next[0]?.sections?.[0]?.id || null);
      }
      return next;
    });
  }

  function handleAddSection() {
    if (!activePage) return;
    const secId = makeLocalId('sec');
    const nextSec: SectionItem = {
      id: secId,
      moduleId: addModuleId,
      layoutId: getDefaultLayoutId(addModuleId),
      sortOrder: activePage.sections.length,
      visible: true,
      data: getDefaultSectionData(addModuleId)
    };
    updateActivePage((page) => ({
      ...page,
      sections: [...page.sections, nextSec]
    }));
    setSelectedSectionId(secId);
    toast.success(`Added ${getModuleMeta(addModuleId)?.name || addModuleId} block`);
  }

  function handleMoveSection(sectionId: string, dir: -1 | 1) {
    updateActivePage((page) => {
      const idx = page.sections.findIndex((s) => s.id === sectionId);
      const nextIdx = idx + dir;
      if (idx < 0 || nextIdx < 0 || nextIdx >= page.sections.length) return page;
      const copy = [...page.sections];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return {
        ...page,
        sections: copy.map((s, i) => ({ ...s, sortOrder: i }))
      };
    });
  }

  function handleDeleteSection(sectionId: string) {
    updateActivePage((page) => ({
      ...page,
      sections: page.sections.filter((s) => s.id !== sectionId).map((s, i) => ({ ...s, sortOrder: i }))
    }));
    if (selectedSectionId === sectionId) {
      setSelectedSectionId(null);
    }
  }

  function updateSelectedSection(patch: Partial<SectionItem>) {
    if (!selectedSectionId) return;
    updateActivePage((page) => ({
      ...page,
      sections: page.sections.map((s) => (s.id === selectedSectionId ? { ...s, ...patch } : s))
    }));
  }

  function updateSectionDataField(key: string, value: any) {
    if (!selectedSection) return;
    updateSelectedSection({
      data: {
        ...selectedSection.data,
        [key]: value
      }
    });
  }

  async function handleSave(): Promise<boolean> {
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/sites/${encodeURIComponent(site.slug)}/builder`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          settings,
          theme,
          pages: pages.map((p, pIdx) => ({
            ...p,
            navOrder: pIdx,
            sections: p.sections.map((s, sIdx) => ({ ...s, sortOrder: sIdx }))
          })),
          legalDocs: initialState.legalDocs
        })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not save site');
      setDirty(false);
      toast.success('Saved');
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed');
      return false;
    } finally {
      setSaving(false);
    }
  }

  const saveRef = useRef(handleSave);
  saveRef.current = handleSave;
  const registerRef = useRef(onRegisterControls);
  registerRef.current = onRegisterControls;

  useEffect(() => {
    registerRef.current?.({
      save: () => saveRef.current(),
      saving,
      dirty
    });
  }, [saving, dirty]);

  useEffect(() => {
    return () => {
      registerRef.current?.(null);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saveRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  async function handleClone(isTemplate: boolean) {
    const label = isTemplate ? 'agency template' : 'duplicate site';
    const targetName = window.prompt(
      isTemplate ? 'Name for this Agency Template:' : 'Name for the duplicated site:',
      isTemplate ? `${settings.businessName || site.name} Template` : `${settings.businessName || site.name} Copy`
    );
    if (!targetName || !targetName.trim()) return;
    try {
      const res = await fetch(`/api/admin/sites/${encodeURIComponent(site.slug)}/clone`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetName: targetName.trim(), isTemplate })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || `Could not create ${label}`);
      toast.success(
        isTemplate
          ? `Saved sanitized Agency Template "/${out.site.slug}"`
          : `Duplicated clean site "/${out.site.slug}" (all client PII stripped)`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Clone failed');
    }
  }

  async function handleBuildAndLaunch() {
    setLaunching(true);
    try {
      const saved = await handleSave();
      if (!saved) return;
      toast.info('Building standalone Next.js site in the background...');
      const res = await fetch(`/api/admin/sites/${encodeURIComponent(site.slug)}/runtime`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'build-and-launch' })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Build & Launch failed');
      setRuntime(out.runtime);
      onRuntimeChange?.(out.runtime);
      toast.success(
        `Live on port ${out.runtime.port} (${(out.buildDurationMs / 1000).toFixed(1)}s build)`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Launch failed');
    } finally {
      setLaunching(false);
    }
  }

  async function handleStopRuntime() {
    const res = await fetch(`/api/admin/sites/${encodeURIComponent(site.slug)}/runtime`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'stop' })
    });
    const out = await res.json();
    if (res.ok) {
      setRuntime(out.runtime);
      onRuntimeChange?.(out.runtime);
      toast.success('Stopped site process');
    }
  }

  const scalarEntries = selectedSection
    ? Object.entries(selectedSection.data || {}).filter(([, val]) => typeof val === 'string' || typeof val === 'number')
    : [];

  const structuredEntries = selectedSection
    ? Object.entries(selectedSection.data || {}).filter(([, val]) => Array.isArray(val) || (val && typeof val === 'object'))
    : [];

  return (
    <div
      className={
        embedded
          ? 'text-[var(--ink)]'
          : 'flex h-screen flex-col overflow-hidden bg-[var(--bg)] text-[var(--ink)]'
      }
    >
      {/* Standalone Top Bar (omitted when integrated inside Admin) */}
      {!embedded ? (
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[var(--border)] bg-[var(--surface)] px-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/admin" className="bc-btn-outline !px-2.5 !py-1.5 !text-xs">
              <ArrowLeft className="h-3.5 w-3.5" />
              Admin
            </Link>
            <div className="truncate">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold">{settings.businessName || site.name}</span>
                <span className="font-mono-label text-[11px] text-[var(--ink-subtle)]">/{site.slug}</span>
              </div>
            </div>
          </div>

          <div className="hidden md:flex">
            <ViewportSwitcher value={viewport} onChange={setViewport} />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleClone(false)}
              className="bc-btn-outline hidden !px-2.5 !py-1.5 !text-xs xl:inline-flex"
              title="Duplicate site with automatic PII sanitization"
            >
              <Copy className="h-3.5 w-3.5" />
              Duplicate
            </button>
            <button
              type="button"
              onClick={() => handleClone(true)}
              className="bc-btn-outline hidden !px-2.5 !py-1.5 !text-xs xl:inline-flex"
              title="Save as clean reusable Agency Template"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              Save Template
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="bc-btn-outline !px-3 !py-1.5 !text-xs"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save'}
            </button>
            {runtime?.state === 'running' ? (
              <button
                type="button"
                onClick={handleStopRuntime}
                className="bc-btn-outline !px-3 !py-1.5 !text-xs text-[var(--danger)]"
                title={`Running on port ${runtime.port}`}
              >
                <Square className="h-3 w-3" />
                Stop (:{runtime.port})
              </button>
            ) : null}
            <button
              type="button"
              onClick={handleBuildAndLaunch}
              disabled={launching}
              className="bc-btn-accent !px-3.5 !py-1.5 !text-xs"
            >
              <Rocket className="h-3.5 w-3.5" />
              {launching ? 'Building...' : 'Build & Launch'}
            </button>
          </div>
        </header>
      ) : null}

      {/* Main 3-Pane Studio Workspace */}
      <div
        className={
          embedded
            ? 'flex flex-col gap-4 lg:h-[calc(100dvh-15.5rem)] lg:min-h-[520px] lg:flex-row'
            : 'flex flex-1 overflow-hidden'
        }
      >
        {/* Left Sidebar: Pages & Blocks OR Style & Brand */}
        <aside
          className={
            embedded
              ? 'bc-surface flex max-h-[60vh] w-full flex-col overflow-hidden rounded-2xl lg:max-h-none lg:w-72 lg:shrink-0'
              : 'flex w-80 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)]'
          }
        >
          <div className={embedded ? 'p-2.5 pb-0' : 'border-b border-[var(--border)] p-1.5'}>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg)] p-1">
              <button
                type="button"
                onClick={() => setLeftTab('pages')}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                  leftTab === 'pages'
                    ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                Pages
              </button>
              <button
                type="button"
                onClick={() => setLeftTab('style')}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                  leftTab === 'style'
                    ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <Palette className="h-3.5 w-3.5" />
                Style
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-3.5">
            {leftTab === 'pages' ? (
              <>
                {/* Pages List */}
                <div>
                  <p className="font-mono-label text-[10px] text-[var(--ink-subtle)]">
                    Pages ({pages.length})
                  </p>
                  <div className="mt-2 space-y-1">
                    {pages.map((p) => {
                      const active = activePage?.slug === p.slug;
                      return (
                        <div
                          key={p.slug}
                          className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs ${
                            active
                              ? 'border-[var(--accent)]/60 bg-[var(--bg)] text-[var(--ink)]'
                              : 'border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg)]/60'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectPage(p.slug)}
                            className="flex-1 cursor-pointer truncate text-left font-medium"
                          >
                            {p.title}{' '}
                            <span className="font-mono-label text-[10px] text-[var(--ink-subtle)]">
                              {p.slug === '/' ? '/' : `/${p.slug}`}
                            </span>
                          </button>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setDirty(true);
                                setPages((prev) =>
                                  prev.map((item) =>
                                    item.slug === p.slug ? { ...item, visible: !item.visible } : item
                                  )
                                );
                              }}
                              title="Toggle in navigation"
                              className="cursor-pointer p-1 text-[var(--ink-subtle)] hover:text-[var(--ink)]"
                            >
                              {p.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                            </button>
                            {p.slug !== '/' ? (
                              <button
                                type="button"
                                onClick={() => handleDeletePage(p.slug)}
                                title="Delete page"
                                className="p-1 text-[var(--ink-subtle)] hover:text-[var(--danger)] cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <form onSubmit={handleAddPage} className="mt-2.5 flex gap-1.5">
                    <input
                      type="text"
                      value={newPageTitle}
                      onChange={(e) => setNewPageTitle(e.target.value)}
                      placeholder="New page title..."
                      className="bc-input !py-1.5 !text-xs flex-1"
                    />
                    <button type="submit" className="bc-btn-outline !px-2.5 !py-1.5 !text-xs" title="Add page">
                      <FilePlus2 className="h-3.5 w-3.5" />
                    </button>
                  </form>
                </div>

                {/* Sections on Active Page */}
                <div className="border-t border-[var(--border)] pt-5">
                  <p className="font-mono-label text-[10px] text-[var(--ink-subtle)]">
                    Sections on {activePage?.title} ({activePage?.sections.length || 0})
                  </p>
                  <div className="mt-2 space-y-1.5">
                    {(activePage?.sections || []).map((sec, idx) => {
                      const meta = getModuleMeta(sec.moduleId);
                      const isSel = selectedSectionId === sec.id;
                      return (
                        <div
                          key={sec.id}
                          className={`flex items-center justify-between gap-1 rounded-md border px-2.5 py-2 text-xs ${
                            isSel
                              ? 'border-[var(--accent)] bg-[var(--bg)] text-[var(--ink)]'
                              : 'border-[var(--border)] bg-[var(--bg)]/50 text-[var(--ink-muted)]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedSectionId(sec.id)}
                            className="min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <div className="truncate font-medium">{meta?.name || sec.moduleId}</div>
                            <div className="font-mono-label truncate text-[10px] text-[var(--ink-subtle)]">
                              {sec.layoutId}
                            </div>
                          </button>
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => handleMoveSection(sec.id, -1)}
                              disabled={idx === 0}
                              className="p-1 text-[var(--ink-subtle)] hover:text-[var(--ink)] disabled:opacity-30 cursor-pointer"
                              aria-label="Move up"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveSection(sec.id, 1)}
                              disabled={idx === (activePage?.sections.length || 1) - 1}
                              className="p-1 text-[var(--ink-subtle)] hover:text-[var(--ink)] disabled:opacity-30 cursor-pointer"
                              aria-label="Move down"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSection(sec.id)}
                              className="p-1 text-[var(--ink-subtle)] hover:text-[var(--danger)] cursor-pointer"
                              aria-label="Remove section"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Add Section Picker */}
                  <div className="mt-3 space-y-1.5 rounded-xl bg-[var(--bg)] p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-[10px] font-medium text-[var(--ink-muted)]">Add block</label>
                      {onOpenBlocks ? (
                        <button
                          type="button"
                          onClick={onOpenBlocks}
                          className="cursor-pointer text-[10px] font-medium text-[var(--accent-text)] hover:underline"
                        >
                          Blocks
                        </button>
                      ) : (
                        <Link
                          href="/admin/blocks"
                          className="text-[10px] font-medium text-[var(--accent-text)] hover:underline"
                        >
                          Blocks
                        </Link>
                      )}
                    </div>
                    <div className="flex gap-1.5">
                      <select
                        value={addModuleId}
                        onChange={(e) => setAddModuleId(e.target.value)}
                        className="bc-input !py-1.5 !text-xs flex-1"
                      >
                        {BLOCK_MODULES.map((m: any) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleAddSection}
                        className="bc-btn-primary !px-2.5 !py-1.5 !text-xs"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              /* Style Presets & Fine-Tune Knobs */
              <div className="space-y-4">
                <div>
                  <p className="font-mono-label text-[10px] text-[var(--ink-subtle)]">
                    Presets
                  </p>
                  <div className="mt-2 grid gap-1.5">
                    {STYLE_PRESET_LIST.map((preset: any) => {
                      const active = theme.presetId === preset.id;
                      const swatch = preset.palettes[preset.defaultMode];
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            updateTheme({
                              ...theme,
                              presetId: preset.id,
                              mode: preset.defaultMode,
                              fontPairing: null,
                              radiusScale: null,
                              borderWeight: null,
                              shadowDepth: null,
                              motionLevel: null,
                              paletteOverrides: {}
                            })
                          }
                          className={`cursor-pointer rounded-lg border px-2.5 py-2 text-left transition-colors ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--bg)]'
                              : 'border-[var(--border)] bg-[var(--bg)]/40 hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[var(--ink)]">{preset.name}</span>
                            <div className="flex items-center gap-1">
                              {[swatch.background, swatch.primary, swatch.accent].map((hex, i) => (
                                <span
                                  key={i}
                                  style={{ backgroundColor: hex }}
                                  className="h-3 w-3 rounded-full border border-[var(--border-strong)]"
                                />
                              ))}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Theme Controls */}
                <div className="space-y-2.5 border-t border-[var(--border)] pt-3.5">
                  <p className="font-mono-label text-[10px] text-[var(--ink-subtle)]">Theme</p>

                  <label className="block space-y-1 text-xs">
                    <span className="text-[var(--ink-muted)]">Mode</span>
                    <select
                      value={theme.mode || resolvedTheme.mode}
                      onChange={(e) => updateTheme({ ...theme, mode: e.target.value })}
                      className="bc-input !py-1.5 !text-xs"
                    >
                      <option value="light">Light</option>
                      <option value="dark">Dark</option>
                    </select>
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="text-[var(--ink-muted)]">Fonts</span>
                    <select
                      value={theme.fontPairing || ''}
                      onChange={(e) => updateTheme({ ...theme, fontPairing: e.target.value || null })}
                      className="bc-input !py-1.5 !text-xs"
                    >
                      <option value="">Default ({resolvedTheme.fonts.name})</option>
                      {Object.values(FONT_PAIRINGS).map((fp: any) => (
                        <option key={fp.id} value={fp.id}>
                          {fp.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block space-y-1 text-xs">
                      <span className="text-[var(--ink-muted)]">Corners</span>
                      <select
                        value={theme.radiusScale || ''}
                        onChange={(e) => updateTheme({ ...theme, radiusScale: e.target.value || null })}
                        className="bc-input !py-1.5 !text-xs"
                      >
                        <option value="">Default</option>
                        <option value="none">Sharp</option>
                        <option value="subtle">Subtle</option>
                        <option value="rounded">Rounded</option>
                        <option value="pill">Pill</option>
                      </select>
                    </label>
                    <label className="block space-y-1 text-xs">
                      <span className="text-[var(--ink-muted)]">Shadows</span>
                      <select
                        value={theme.shadowDepth || ''}
                        onChange={(e) => updateTheme({ ...theme, shadowDepth: e.target.value || null })}
                        className="bc-input !py-1.5 !text-xs"
                      >
                        <option value="">Default</option>
                        <option value="none">Flat</option>
                        <option value="soft">Soft</option>
                        <option value="elevated">Elevated</option>
                        <option value="hard">Hard</option>
                      </select>
                    </label>
                  </div>

                  <label className="block space-y-1 text-xs">
                    <span className="text-[var(--ink-muted)]">Accent</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={theme.paletteOverrides?.accent || resolvedTheme.palette.accent}
                        onChange={(e) =>
                          updateTheme({
                            ...theme,
                            paletteOverrides: { ...(theme.paletteOverrides || {}), accent: e.target.value }
                          })
                        }
                        className="h-8 w-10 cursor-pointer rounded border border-[var(--border)] bg-transparent"
                      />
                      <button
                        type="button"
                        onClick={() => updateTheme({ ...theme, paletteOverrides: {} })}
                        className="bc-btn-outline !px-2 !py-1 !text-[11px]"
                      >
                        Reset
                      </button>
                    </div>
                  </label>
                </div>

                {/* Shell & Business Identity */}
                <div className="space-y-2.5 border-t border-[var(--border)] pt-3.5">
                  <p className="font-mono-label text-[10px] text-[var(--ink-subtle)]">Brand</p>
                  <label className="block space-y-1 text-xs">
                    <span className="text-[var(--ink-muted)]">Header</span>
                    <select
                      value={settings.headerLayout || 'header-classic'}
                      onChange={(e) => updateSettings({ ...settings, headerLayout: e.target.value })}
                      className="bc-input !py-1.5 !text-xs"
                    >
                      {HEADER_LAYOUTS.map((l: any) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1 text-xs">
                    <span className="text-[var(--ink-muted)]">Footer</span>
                    <select
                      value={settings.footerLayout || 'footer-columns'}
                      onChange={(e) => updateSettings({ ...settings, footerLayout: e.target.value })}
                      className="bc-input !py-1.5 !text-xs"
                    >
                      {FOOTER_LAYOUTS.map((l: any) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1 text-xs">
                    <span className="text-[var(--ink-muted)]">Name</span>
                    <input
                      type="text"
                      value={settings.businessName || ''}
                      onChange={(e) => updateSettings({ ...settings, businessName: e.target.value })}
                      className="bc-input !py-1.5 !text-xs"
                    />
                  </label>
                  <label className="block space-y-1 text-xs">
                    <span className="text-[var(--ink-muted)]">Email</span>
                    <input
                      type="email"
                      value={settings.contactEmail || ''}
                      onChange={(e) => updateSettings({ ...settings, contactEmail: e.target.value })}
                      className="bc-input !py-1.5 !text-xs"
                    />
                  </label>
                  <label className="block space-y-1 text-xs">
                    <span className="text-[var(--ink-muted)]">Phone</span>
                    <input
                      type="text"
                      value={settings.contactPhone || ''}
                      onChange={(e) => updateSettings({ ...settings, contactPhone: e.target.value })}
                      className="bc-input !py-1.5 !text-xs"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Center: Instant Live React Virtual Monitor Preview */}
        <div
          className={
            embedded
              ? 'flex min-h-[440px] min-w-0 flex-1 flex-col overflow-hidden px-1.5 py-0.5 lg:min-h-0'
              : 'flex flex-1 flex-col overflow-hidden bg-[var(--stage-bg)] p-4 sm:p-5'
          }
        >
          {embedded ? (
            <div className="mb-2 flex justify-center sm:hidden">
              <ViewportSwitcher value={viewport} onChange={setViewport} compact />
            </div>
          ) : null}
          <ScaledViewportIframe
            viewport={viewport}
            mode="monitor"
            fitHeight
            googleFontsUrl={resolvedTheme?.fonts?.googleFontsUrl || null}
            title={`${settings.businessName || site.name} — ${activePage?.title || 'Preview'}`}
          >
            <SitePageRenderer
              site={settings}
              pages={pages}
              sections={activePage?.sections || []}
              dbData={{ ...initialState.dbData, legalDocs: initialState.legalDocs }}
              resolvedTheme={resolvedTheme}
              headerLayout={settings.headerLayout}
              footerLayout={settings.footerLayout}
              previewMode
              selectedSectionId={selectedSectionId}
              onSelectSection={(id: string) => setSelectedSectionId(id)}
              onNavigate={(slug: string) => handleSelectPage(slug)}
            />
          </ScaledViewportIframe>
        </div>

        {/* Right Inspector: Selected Section Layout & Content */}
        <aside
          className={
            embedded
              ? 'bc-surface flex max-h-[60vh] w-full flex-col overflow-hidden rounded-2xl lg:max-h-none lg:w-72 lg:shrink-0'
              : 'hidden w-72 shrink-0 flex-col border-l border-[var(--border)] bg-[var(--surface)] lg:flex'
          }
        >
          <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-3.5">
            <h2 className="truncate text-xs font-semibold text-[var(--ink)]">
              {selectedModuleMeta?.name || 'Inspector'}
            </h2>
            {selectedSection ? (
              <span className="font-mono-label truncate text-[10px] text-[var(--ink-subtle)]">
                {selectedSection.layoutId}
              </span>
            ) : null}
          </div>

          <div className="flex-1 space-y-3.5 overflow-y-auto px-4 pb-4 pt-1.5">
            {!selectedSection ? (
              <p className="text-xs text-[var(--ink-subtle)]">Select a block to edit.</p>
            ) : (
              <>
                <label className="block space-y-1 text-xs">
                  <span className="text-[var(--ink-muted)]">Layout</span>
                  <select
                    value={selectedSection.layoutId}
                    onChange={(e) => updateSelectedSection({ layoutId: e.target.value })}
                    className="bc-input !py-1.5 !text-xs"
                  >
                    {(selectedModuleMeta?.layouts || []).map((l: any) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                  <input
                    type="checkbox"
                    checked={selectedSection.visible !== false}
                    onChange={(e) => updateSelectedSection({ visible: e.target.checked })}
                  />
                  Visible
                </label>

                <div className="space-y-2.5 border-t border-[var(--border)] pt-3">
                  {scalarEntries.map(([key, val]) => {
                    const isLong = String(val).length > 75 || key === 'body' || key === 'description' || key === 'subheading' || key === 'intro';
                    return (
                      <label key={key} className="block space-y-1 text-xs">
                        <span className="font-mono-label text-[10px] text-[var(--ink-subtle)]">
                          {key}
                        </span>
                        {isLong ? (
                          <textarea
                            rows={3}
                            value={String(val)}
                            onChange={(e) => updateSectionDataField(key, e.target.value)}
                            className="bc-input !py-1.5 !text-xs"
                          />
                        ) : (
                          <input
                            type="text"
                            value={String(val)}
                            onChange={(e) => updateSectionDataField(key, e.target.value)}
                            className="bc-input !py-1.5 !text-xs"
                          />
                        )}
                      </label>
                    );
                  })}
                </div>

                {structuredEntries.length > 0 ? (
                  <div className="space-y-2.5 border-t border-[var(--border)] pt-3">
                    <p className="font-mono-label text-[10px] text-[var(--ink-subtle)]">JSON</p>
                    {structuredEntries.map(([key, val]) => (
                      <label key={key} className="block space-y-1 text-xs">
                        <span className="font-mono-label text-[10px] text-[var(--ink-subtle)]">
                          {key}
                        </span>
                        <textarea
                          rows={6}
                          defaultValue={JSON.stringify(val, null, 2)}
                          key={`${selectedSection.id}-${key}`}
                          onBlur={(e) => {
                            try {
                              const parsed = JSON.parse(e.target.value);
                              setJsonError('');
                              updateSectionDataField(key, parsed);
                            } catch {
                              setJsonError(`Invalid JSON in "${key}"`);
                            }
                          }}
                          className="bc-input font-mono !py-1.5 !text-[11px]"
                        />
                      </label>
                    ))}
                    {jsonError ? <p className="text-xs text-[var(--danger)]">{jsonError}</p> : null}
                  </div>
                ) : null}
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

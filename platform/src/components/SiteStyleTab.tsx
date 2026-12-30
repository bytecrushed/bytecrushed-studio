'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  FONT_PAIRINGS,
  STYLE_PRESET_LIST,
  resolveTheme
} from '@bytecrushed/design-system';
import {
  SitePageRenderer,
  getModuleMeta
} from '@bytecrushed/blocks';
import {
  ScaledViewportIframe,
  ViewportSwitcher,
  type ViewportDevice
} from '@/components/ScaledViewportIframe';
import type { BuilderBridgeControls } from '@/components/SectionBuilder';

const HEADER_LAYOUTS = getModuleMeta('base')?.layouts || [];
const FOOTER_LAYOUTS = getModuleMeta('base')?.footerLayouts || [];

export function SiteStyleTab({
  siteSlug,
  siteName,
  viewport,
  onViewportChange,
  onRegisterControls,
  onSiteNameChange
}: {
  siteSlug: string;
  siteName: string;
  viewport: ViewportDevice;
  onViewportChange: (next: ViewportDevice) => void;
  onRegisterControls: (controls: BuilderBridgeControls | null) => void;
  onSiteNameChange?: (nextName: string) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<Record<string, any>>({});
  const [theme, setTheme] = useState<Record<string, any>>({});
  const [pages, setPages] = useState<any[]>([]);
  const [dbData, setDbData] = useState<Record<string, any>>({});
  const [legalDocs, setLegalDocs] = useState<any[]>([]);
  const [activePageSlug, setActivePageSlug] = useState<string>('/');
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setDirty(false);
    fetch(`/api/admin/sites/${encodeURIComponent(siteSlug)}/builder`)
      .then(async (res) => {
        const out = await res.json();
        if (!res.ok) throw new Error(out.error || 'Could not load style settings');
        if (!cancelled) {
          setSettings(out.state.settings || {});
          setTheme(out.state.theme || {});
          setPages(out.state.pages || []);
          setDbData(out.state.dbData || {});
          setLegalDocs(out.state.legalDocs || []);
          setActivePageSlug(out.state.pages?.[0]?.slug || '/');
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load style settings');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [siteSlug]);

  const resolvedTheme = useMemo(() => resolveTheme(theme), [theme]);
  const activePage = useMemo(
    () => pages.find((p) => p.slug === activePageSlug) || pages[0] || null,
    [pages, activePageSlug]
  );

  function updateTheme(next: Record<string, any>) {
    setDirty(true);
    setTheme(next);
  }

  function updateSettings(next: Record<string, any>) {
    setDirty(true);
    setSettings(next);
  }

  function handleSelectPage(slug: string) {
    const clean = slug === '/' ? '/' : slug.replace(/^\/+/, '');
    const target = pages.find((p) => (p.slug === '/' ? '/' : p.slug.replace(/^\/+/, '')) === clean);
    if (target) setActivePageSlug(target.slug);
  }

  async function handleSave(): Promise<boolean> {
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/sites/${encodeURIComponent(siteSlug)}/builder`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          settings,
          theme
        })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not save style');
      setDirty(false);
      const trimmedName = settings.businessName?.trim();
      if (trimmedName) onSiteNameChange?.(trimmedName);
      toast.success('Style saved');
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
    if (loading || error) {
      registerRef.current?.(null);
      return;
    }
    registerRef.current?.({
      save: () => saveRef.current(),
      saving,
      dirty
    });
  }, [loading, error, saving, dirty]);

  useEffect(() => {
    return () => {
      registerRef.current?.(null);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!loading && !error) void saveRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loading, error]);

  if (loading) {
    return (
      <div className="flex flex-col gap-4 lg:h-[calc(100dvh-15.5rem)] lg:min-h-[520px] lg:flex-row">
        <div className="bc-surface hidden w-88 shrink-0 animate-pulse rounded-2xl lg:block" />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-text)]" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bc-surface rounded-2xl p-8 text-center text-sm text-[var(--danger)]">
        {error}
      </div>
    );
  }

  const accentValue = theme.paletteOverrides?.accent || resolvedTheme.palette.accent;

  return (
    <div className="flex flex-col gap-4 text-[var(--ink)] lg:h-[calc(100dvh-15.5rem)] lg:min-h-[520px] lg:flex-row">
      {/* Left: Presets, Theme & Shell Controls */}
      <aside className="bc-surface flex max-h-[65vh] w-full flex-col overflow-hidden rounded-2xl lg:max-h-none lg:w-88 lg:shrink-0">
        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          {/* Presets */}
          <div>
            <p className="font-mono-label text-[10px] text-[var(--ink-subtle)]">Presets</p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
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
                    className={`cursor-pointer rounded-xl border px-2.5 py-2 text-left transition-colors ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--bg)]'
                        : 'border-[var(--border)] bg-[var(--bg)]/40 hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="truncate text-xs font-semibold text-[var(--ink)]">
                        {preset.name}
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        {[swatch.background, swatch.primary, swatch.accent].map((hex, i) => (
                          <span
                            key={i}
                            style={{ backgroundColor: hex }}
                            className="h-2.5 w-2.5 rounded-full border border-[var(--border-strong)]"
                          />
                        ))}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Theme Tokens */}
          <div className="space-y-3 border-t border-[var(--border)] pt-4">
            <p className="font-mono-label text-[10px] text-[var(--ink-subtle)]">Theme</p>

            <div className="grid grid-cols-2 gap-2.5">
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
                <span className="text-[var(--ink-muted)]">Accent</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={accentValue}
                    onChange={(e) =>
                      updateTheme({
                        ...theme,
                        paletteOverrides: { ...(theme.paletteOverrides || {}), accent: e.target.value }
                      })
                    }
                    className="h-8 w-10 shrink-0 cursor-pointer rounded-lg border border-[var(--border)] bg-transparent"
                  />
                  {theme.paletteOverrides?.accent ? (
                    <button
                      type="button"
                      onClick={() => updateTheme({ ...theme, paletteOverrides: {} })}
                      className="bc-btn-outline !px-2 !py-1 !text-[11px]"
                    >
                      Reset
                    </button>
                  ) : (
                    <span className="font-mono-label truncate text-[10px] text-[var(--ink-subtle)]">
                      {accentValue}
                    </span>
                  )}
                </div>
              </label>
            </div>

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

            <div className="grid grid-cols-2 gap-2.5">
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
          </div>

          {/* Shell & Brand Identity */}
          <div className="space-y-2.5 border-t border-[var(--border)] pt-4">
            <p className="font-mono-label text-[10px] text-[var(--ink-subtle)]">Shell &amp; Brand</p>
            <div className="grid grid-cols-2 gap-2.5">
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
            </div>
            <label className="block space-y-1 text-xs">
              <span className="text-[var(--ink-muted)]">Name</span>
              <input
                type="text"
                value={settings.businessName || ''}
                onChange={(e) => updateSettings({ ...settings, businessName: e.target.value })}
                className="bc-input !py-1.5 !text-xs"
              />
            </label>
            <div className="grid grid-cols-2 gap-2.5">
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
        </div>
      </aside>

      {/* Right: Live Virtual Monitor Preview */}
      <div className="flex min-h-[440px] min-w-0 flex-1 flex-col overflow-hidden px-1.5 py-0.5 lg:min-h-0">
        <div className="mb-2 flex justify-center sm:hidden">
          <ViewportSwitcher value={viewport} onChange={onViewportChange} compact />
        </div>
        <ScaledViewportIframe
          viewport={viewport}
          mode="monitor"
          fitHeight
          googleFontsUrl={resolvedTheme?.fonts?.googleFontsUrl || null}
          title={`${settings.businessName || siteName} — Style Preview`}
        >
          <SitePageRenderer
            site={settings}
            pages={pages}
            sections={activePage?.sections || []}
            dbData={{ ...dbData, legalDocs }}
            resolvedTheme={resolvedTheme}
            headerLayout={settings.headerLayout}
            footerLayout={settings.footerLayout}
            previewMode
            onNavigate={(slug: string) => handleSelectPage(slug)}
          />
        </ScaledViewportIframe>
      </div>
    </div>
  );
}

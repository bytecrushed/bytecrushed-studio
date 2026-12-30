'use client';

import { useMemo, useState } from 'react';
import { ImagePlus, Lock, Save } from 'lucide-react';
import { toast } from 'sonner';
import { resolveTheme } from '@bytecrushed/design-system';
import { SitePageRenderer, getModuleMeta } from '@bytecrushed/blocks';
import {
  ScaledViewportIframe,
  ViewportSwitcher,
  type ViewportDevice
} from '@/components/ScaledViewportIframe';
import { MediaPickerModal } from './MediaPickerModal';

interface ContentEditorProps {
  slug: string;
  initialState: any;
  onSaved: () => void;
}

export function ContentEditorTab({ slug, initialState, onSaved }: ContentEditorProps) {
  const [settings, setSettings] = useState<Record<string, any>>(initialState.settings || {});
  const [pages, setPages] = useState<Array<any>>(initialState.pages || []);
  const [legalDocs, setLegalDocs] = useState<Array<any>>(initialState.legalDocs || []);
  const [activeSubTab, setActiveSubTab] = useState<'pages' | 'business' | 'legal'>('pages');
  const [activePageSlug, setActivePageSlug] = useState<string>(initialState.pages?.[0]?.slug || '/');
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    initialState.pages?.[0]?.sections?.[0]?.id || null
  );
  const [viewport, setViewport] = useState<ViewportDevice>('desktop');
  const [saving, setSaving] = useState(false);
  const [mediaTarget, setMediaTarget] = useState<{ sectionId: string; fieldKey: string } | null>(null);

  const resolvedTheme = useMemo(() => resolveTheme(initialState.theme), [initialState.theme]);
  const activePage = useMemo(
    () => pages.find((p) => p.slug === activePageSlug) || pages[0] || null,
    [pages, activePageSlug]
  );
  const selectedSection = useMemo(
    () => activePage?.sections?.find((s: any) => s.id === selectedSectionId) || activePage?.sections?.[0] || null,
    [activePage, selectedSectionId]
  );

  function handleSelectPage(targetSlug: string) {
    const clean = targetSlug === '/' ? '/' : targetSlug.replace(/^\/+/, '');
    const page = pages.find((p) => (p.slug === '/' ? '/' : p.slug.replace(/^\/+/, '')) === clean);
    if (!page) return;
    setActivePageSlug(page.slug);
    setSelectedSectionId(page.sections?.[0]?.id || null);
  }

  function updateSectionField(sectionId: string, key: string, value: any) {
    setPages((prev) =>
      prev.map((p) => ({
        ...p,
        sections: (p.sections || []).map((s: any) =>
          s.id === sectionId ? { ...s, data: { ...(s.data || {}), [key]: value } } : s
        )
      }))
    );
  }

  async function handleSaveLive() {
    setSaving(true);
    try {
      const sectionUpdates = pages.flatMap((p) =>
        (p.sections || []).map((s: any) => ({ id: s.id, data: s.data || {} }))
      );
      const pageMetaUpdates = pages.map((p) => ({
        id: p.id,
        seoTitle: p.seoTitle || p.title,
        seoDescription: p.seoDescription || ''
      }));

      const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/content`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          settings,
          sectionUpdates,
          pageMetaUpdates,
          legalDocs
        })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not update live content');
      toast.success('Saved & updated live website!');
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  const scalarFields = selectedSection
    ? Object.entries(selectedSection.data || {}).filter(
        ([, val]) => typeof val === 'string' || typeof val === 'number'
      )
    : [];

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'pages', label: 'Page Copy' },
            { id: 'business', label: 'Business Info' },
            { id: 'legal', label: 'UK Legal & GDPR' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id as any)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                activeSubTab === tab.id
                  ? 'bg-[var(--bg)] text-[var(--ink)] border border-[var(--border-strong)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
          <span className="hidden items-center gap-1 text-[11px] text-[var(--ink-subtle)] sm:inline-flex">
            <Lock className="h-3 w-3 text-[var(--accent-text)]" />
            Layout &amp; Design Protected
          </span>
        </div>

        <button type="button" onClick={handleSaveLive} disabled={saving} className="bc-btn-accent !px-4 !py-2 !text-xs">
          <Save className="h-3.5 w-3.5" />
          {saving ? 'Updating Live...' : 'Save & Update Live'}
        </button>
      </div>

      {/* Side-by-Side Form + Instant Live Preview */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* Left: Structured Content Form */}
        <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 xl:col-span-5">
          {activeSubTab === 'pages' ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-xs">
                  <span className="text-[var(--ink-muted)]">Select Page</span>
                  <select
                    value={activePage?.slug || '/'}
                    onChange={(e) => handleSelectPage(e.target.value)}
                    className="bc-input !py-1.5 !text-xs"
                  >
                    {pages.map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {p.title} ({p.slug === '/' ? '/' : `/${p.slug}`})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="text-[var(--ink-muted)]">Select Section</span>
                  <select
                    value={selectedSection?.id || ''}
                    onChange={(e) => setSelectedSectionId(e.target.value)}
                    className="bc-input !py-1.5 !text-xs"
                  >
                    {(activePage?.sections || []).map((s: any, idx: number) => (
                      <option key={s.id} value={s.id}>
                        {idx + 1}. {getModuleMeta(s.moduleId)?.name || s.moduleId}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {selectedSection ? (
                <div className="space-y-3 border-t border-[var(--border)] pt-4">
                  <p className="font-mono-label text-[10px] text-[var(--accent-text)]">
                    Editing: {getModuleMeta(selectedSection.moduleId)?.name || selectedSection.moduleId}
                  </p>
                  {scalarFields.length === 0 ? (
                    <p className="text-xs text-[var(--ink-muted)]">
                      This section pulls live items from its dedicated module tab (e.g. Store, Blog, Bookings, or Events).
                    </p>
                  ) : (
                    scalarFields.map(([key, val]) => {
                      const isImageField = key.toLowerCase().includes('imageurl');
                      const isLong =
                        String(val).length > 75 ||
                        ['body', 'description', 'subheading', 'intro', 'disclaimer'].includes(key);
                      return (
                        <div key={key} className="space-y-1">
                          <div className="flex items-center justify-between">
                            <label className="font-mono-label text-[10px] text-[var(--ink-subtle)]">
                              {key}
                            </label>
                            {isImageField ? (
                              <button
                                type="button"
                                onClick={() => setMediaTarget({ sectionId: selectedSection.id, fieldKey: key })}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
                              >
                                <ImagePlus className="h-3 w-3" />
                                Choose Image
                              </button>
                            ) : null}
                          </div>
                          {isLong ? (
                            <textarea
                              rows={3}
                              value={String(val)}
                              onChange={(e) => updateSectionField(selectedSection.id, key, e.target.value)}
                              className="bc-input !py-1.5 !text-xs"
                            />
                          ) : (
                            <input
                              type="text"
                              value={String(val)}
                              onChange={(e) => updateSectionField(selectedSection.id, key, e.target.value)}
                              className="bc-input !py-1.5 !text-xs"
                            />
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              ) : null}
            </>
          ) : activeSubTab === 'business' ? (
            <div className="space-y-3">
              <p className="font-mono-label text-[10px] text-[var(--accent-text)]">
                Business Details &amp; Contact Info
              </p>
              {[
                { key: 'businessName', label: 'Business Name' },
                { key: 'tagline', label: 'Short Tagline' },
                { key: 'contactEmail', label: 'Public Contact Email' },
                { key: 'contactPhone', label: 'Telephone Number' },
                { key: 'address', label: 'UK Business Address' },
                { key: 'openingHours', label: 'Opening Hours' },
                { key: 'copyrightText', label: 'Footer Copyright Text' }
              ].map((f) => (
                <label key={f.key} className="block space-y-1 text-xs">
                  <span className="text-[var(--ink-muted)]">{f.label}</span>
                  <input
                    type="text"
                    value={String(settings[f.key] || '')}
                    onChange={(e) => setSettings({ ...settings, [f.key]: e.target.value })}
                    className="bc-input !py-1.5 !text-xs"
                  />
                </label>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              <p className="font-mono-label text-[10px] text-[var(--accent-text)]">
                UK Legal &amp; GDPR Policies
              </p>
              {legalDocs.map((doc, idx) => (
                <div key={doc.docType} className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3.5">
                  <input
                    type="text"
                    value={doc.title}
                    onChange={(e) =>
                      setLegalDocs((prev) =>
                        prev.map((d, i) => (i === idx ? { ...d, title: e.target.value } : d))
                      )
                    }
                    className="bc-input !py-1.5 !text-xs font-semibold"
                  />
                  <textarea
                    rows={5}
                    value={doc.content}
                    onChange={(e) =>
                      setLegalDocs((prev) =>
                        prev.map((d, i) => (i === idx ? { ...d, content: e.target.value } : d))
                      )
                    }
                    className="bc-input !py-1.5 !text-xs leading-relaxed"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Instant Side-by-Side Virtual Monitor Preview */}
        <div className="flex flex-col overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--stage-bg)] xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs">
            <span className="font-mono-label text-[11px] text-[var(--ink-muted)]">
              Live Preview · {activePage?.title}
            </span>
            <div className="flex items-center gap-2.5">
              <ViewportSwitcher value={viewport} onChange={setViewport} compact />
              <span className="hidden text-[11px] text-[var(--ink-subtle)] sm:inline">
                Click any section to edit
              </span>
            </div>
          </div>
          <div className="flex-1 p-4">
            <ScaledViewportIframe
              viewport={viewport}
              mode="monitor"
              maxStageHeight={620}
              googleFontsUrl={resolvedTheme?.fonts?.googleFontsUrl || null}
              title={`Live Preview — ${activePage?.title || 'Page'}`}
            >
              <SitePageRenderer
                site={settings}
                pages={pages}
                sections={activePage?.sections || []}
                dbData={{ ...(initialState.dbData || {}), legalDocs }}
                resolvedTheme={resolvedTheme}
                headerLayout={settings.headerLayout}
                footerLayout={settings.footerLayout}
                previewMode
                selectedSectionId={selectedSection?.id || null}
                onSelectSection={(id: string) => {
                  setSelectedSectionId(id);
                  setActiveSubTab('pages');
                }}
                onNavigate={(targetSlug: string) => handleSelectPage(targetSlug)}
              />
            </ScaledViewportIframe>
          </div>
        </div>
      </div>

      <MediaPickerModal
        slug={slug}
        open={Boolean(mediaTarget)}
        onClose={() => setMediaTarget(null)}
        onSelect={(url) => {
          if (mediaTarget) {
            updateSectionField(mediaTarget.sectionId, mediaTarget.fieldKey, url);
          }
        }}
      />
    </div>
  );
}

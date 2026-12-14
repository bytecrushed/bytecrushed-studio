import React, { useEffect, useState } from 'react';
import { Check, Home, Navigation, PanelBottom, PanelTop } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { getModuleIcon } from '@/lib/moduleIcons';
import {
  NAV_DISPLAY_OPTIONS,
  getHeaderNavDisplayFallback,
  getHomeNavDisplay,
  getHomeNavLabel,
  getModuleNavDisplay,
  isHomeNavVisible,
  isModuleNavVisible
} from '@/lib/moduleNavigation';
import { MODULE_PAGE_ROUTES, isPageCapableModule } from '@/lib/pageRoutes';

function StylePillGroup({ value, disabled, onChange }) {
  return (
    <div className="grid grid-cols-3 gap-0.5 rounded-lg border bg-muted/35 p-0.5">
      {NAV_DISPLAY_OPTIONS.map((opt) => {
        const shortLabel =
          opt.value === 'both' ? 'Icon + Text' : opt.value === 'icon' ? 'Icon' : 'Text';
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            disabled={disabled}
            onClick={() => value !== opt.value && onChange(opt.value)}
            className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
              active
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {shortLabel}
          </button>
        );
      })}
    </div>
  );
}

function EditableNavLabel({ value, placeholder, disabled, onCommit }) {
  const [draft, setDraft] = useState(value || '');

  useEffect(() => {
    setDraft(value || '');
  }, [value]);

  const commit = () => {
    const trimmed = draft.trim();
    if (trimmed !== (value || '')) {
      onCommit(trimmed);
    }
  };

  return (
    <Input
      value={draft}
      disabled={disabled}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
      className="h-7 max-w-[165px] px-2 text-xs font-medium"
    />
  );
}

export function NavigationStylesDialog({
  open,
  onClose,
  project,
  orderedSiteModules = [],
  separatePages = [],
  hasHomeContent = true,
  activeHeaderLayoutId = 'header-classic',
  busy = false,
  onUpdateBaseConfig,
  onUpdateModuleNav,
  onApplyToAll
}) {
  const baseConfig = project?.modules?.base?.config || {};
  const defaultHeaderStyle = getHeaderNavDisplayFallback(activeHeaderLayoutId);

  const [bulkHeaderStyle, setBulkHeaderStyle] = useState(defaultHeaderStyle);
  const [bulkFooterStyle, setBulkFooterStyle] = useState('text');

  useEffect(() => {
    if (!open) return;
    setBulkHeaderStyle(getHomeNavDisplay(baseConfig, 'header', activeHeaderLayoutId));
    setBulkFooterStyle(getHomeNavDisplay(baseConfig, 'footer', activeHeaderLayoutId));
  }, [open, activeHeaderLayoutId]);

  const navCapableModules = orderedSiteModules.filter(
    (mod) => mod.id !== 'login' && isPageCapableModule(mod.id)
  );

  const homeVisible = isHomeNavVisible(baseConfig);
  const homeRawLabel = String(baseConfig.homeNavLabel || '').trim();
  const homeHeaderDisplay = getHomeNavDisplay(baseConfig, 'header', activeHeaderLayoutId);
  const homeFooterDisplay = getHomeNavDisplay(baseConfig, 'footer', activeHeaderLayoutId);

  // Check if all entries already share the selected bulk style
  const allHeaderMatch =
    (!hasHomeContent || homeHeaderDisplay === bulkHeaderStyle) &&
    navCapableModules.every((mod) => {
      const cfg = project?.modules?.[mod.id]?.config || {};
      return getModuleNavDisplay(cfg, 'header', activeHeaderLayoutId) === bulkHeaderStyle;
    });

  const allFooterMatch =
    (!hasHomeContent || homeFooterDisplay === bulkFooterStyle) &&
    navCapableModules.every((mod) => {
      const cfg = project?.modules?.[mod.id]?.config || {};
      return getModuleNavDisplay(cfg, 'footer', activeHeaderLayoutId) === bulkFooterStyle;
    });

  return (
    <Dialog open={open} onOpenChange={(next) => (!next ? onClose() : null)}>
      <DialogContent className="flex max-h-[88vh] w-[calc(100vw-24px)] max-w-[820px] flex-col gap-0 overflow-hidden p-0">
        <div className="border-b px-6 pb-4 pt-6 pr-12">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <Navigation className="h-5 w-5 text-primary" />
              Navigation &amp; Menu Link Styles
            </DialogTitle>
            <DialogDescription>
              Choose Icon, Text, or Icon + Text for <strong>Home</strong> and every Header &amp;
              Footer link — or apply a style across all entries at once.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-4">
          {/* Bulk Apply to All Cards */}
          <div className="rounded-2xl border bg-primary/[0.03] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold">Quick Apply to All Entries</div>
                <div className="text-xs text-muted-foreground">
                  Set a uniform display style for Home and all module links in one click.
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                disabled={busy || (allHeaderMatch && allFooterMatch)}
                onClick={() =>
                  onApplyToAll({ headerDisplay: bulkHeaderStyle, footerDisplay: bulkFooterStyle })
                }
              >
                <Check className="h-3.5 w-3.5" />
                Apply Both to Header &amp; Footer
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {/* Header Bulk Card */}
              <div className="space-y-2.5 rounded-xl border bg-background p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold">
                    <PanelTop className="h-3.5 w-3.5 text-primary" />
                    Header Menu Style
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    className="h-7 gap-1 px-2.5 text-xs"
                    disabled={busy}
                    onClick={() => onApplyToAll({ headerDisplay: bulkHeaderStyle })}
                  >
                    {allHeaderMatch && <Check className="h-3 w-3" />}
                    Apply to All Header
                  </Button>
                </div>
                <StylePillGroup
                  value={bulkHeaderStyle}
                  disabled={busy}
                  onChange={setBulkHeaderStyle}
                />
              </div>

              {/* Footer Bulk Card */}
              <div className="space-y-2.5 rounded-xl border bg-background p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold">
                    <PanelBottom className="h-3.5 w-3.5 text-primary" />
                    Footer Menu Style
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    className="h-7 gap-1 px-2.5 text-xs"
                    disabled={busy}
                    onClick={() => onApplyToAll({ footerDisplay: bulkFooterStyle })}
                  >
                    {allFooterMatch && <Check className="h-3 w-3" />}
                    Apply to All Footer
                  </Button>
                </div>
                <StylePillGroup
                  value={bulkFooterStyle}
                  disabled={busy}
                  onChange={setBulkFooterStyle}
                />
              </div>
            </div>
          </div>

          {/* Individual Entries Table (Home + All Navigable Modules) */}
          <div className="space-y-2">
            <div className="hidden grid-cols-[1fr_210px_210px] items-center gap-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground md:grid">
              <span>Menu Entry &amp; Visibility</span>
              <span>Header Style</span>
              <span>Footer Style</span>
            </div>

            {/* HOME ENTRY */}
            {hasHomeContent && (
              <div className="grid items-center gap-3 rounded-xl border bg-card p-3 md:grid-cols-[1fr_210px_210px]">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Switch
                    checked={homeVisible}
                    disabled={busy}
                    onCheckedChange={(checked) =>
                      onUpdateBaseConfig({ homeShowInNav: checked })
                    }
                    aria-label="Show Home in navigation"
                  />
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Home className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <EditableNavLabel
                        value={homeRawLabel}
                        placeholder="Home"
                        disabled={busy}
                        onCommit={(next) => onUpdateBaseConfig({ homeNavLabel: next })}
                      />
                      <Badge variant="secondary" className="font-mono text-[10px] font-normal">
                        /
                      </Badge>
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] font-semibold uppercase text-muted-foreground md:hidden">
                    Header Style
                  </span>
                  <StylePillGroup
                    value={homeHeaderDisplay}
                    disabled={busy || !homeVisible}
                    onChange={(val) => onUpdateBaseConfig({ homeHeaderDisplay: val })}
                  />
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] font-semibold uppercase text-muted-foreground md:hidden">
                    Footer Style
                  </span>
                  <StylePillGroup
                    value={homeFooterDisplay}
                    disabled={busy || !homeVisible}
                    onChange={(val) => onUpdateBaseConfig({ homeFooterDisplay: val })}
                  />
                </div>
              </div>
            )}

            {/* MODULE ENTRIES */}
            {navCapableModules.map((mod) => {
              const cfg = project?.modules?.[mod.id]?.config || {};
              const Icon = getModuleIcon(mod.id);
              const visible = isModuleNavVisible(cfg);
              const rawLabel = String(cfg.navLabel || '').trim();
              const defaultLabel = MODULE_PAGE_ROUTES[mod.id]?.label || mod.name;
              const isSep = separatePages.includes(mod.id);
              const href = isSep ? MODULE_PAGE_ROUTES[mod.id]?.path : `/#section-${mod.id}`;
              const headerDisp = getModuleNavDisplay(cfg, 'header', activeHeaderLayoutId);
              const footerDisp = getModuleNavDisplay(cfg, 'footer', activeHeaderLayoutId);

              return (
                <div
                  key={mod.id}
                  className="grid items-center gap-3 rounded-xl border bg-card p-3 md:grid-cols-[1fr_210px_210px]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Switch
                      checked={visible}
                      disabled={busy}
                      onCheckedChange={(checked) =>
                        onUpdateModuleNav(mod.id, { showInNav: checked })
                      }
                      aria-label={`Show ${defaultLabel} in navigation`}
                    />
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <EditableNavLabel
                          value={rawLabel}
                          placeholder={defaultLabel}
                          disabled={busy}
                          onCommit={(next) => onUpdateModuleNav(mod.id, { navLabel: next })}
                        />
                        <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                          {href}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[10px] font-semibold uppercase text-muted-foreground md:hidden">
                      Header Style
                    </span>
                    <StylePillGroup
                      value={headerDisp}
                      disabled={busy || !visible}
                      onChange={(val) => onUpdateModuleNav(mod.id, { headerDisplay: val })}
                    />
                  </div>

                  <div className="space-y-1">
                    <span className="text-[10px] font-semibold uppercase text-muted-foreground md:hidden">
                      Footer Style
                    </span>
                    <StylePillGroup
                      value={footerDisp}
                      disabled={busy || !visible}
                      onChange={(val) => onUpdateModuleNav(mod.id, { footerDisplay: val })}
                    />
                  </div>
                </div>
              );
            })}

            {!hasHomeContent && navCapableModules.length === 0 && (
              <div className="rounded-xl border border-dashed py-8 text-center text-xs text-muted-foreground">
                Add sections or standalone pages to configure navigation links.
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between border-t bg-muted/20 px-6 py-3">
          <span className="text-xs text-muted-foreground">
            {hasHomeContent ? getHomeNavLabel(baseConfig) : 'Landing'} + {navCapableModules.length}{' '}
            menu link{navCapableModules.length === 1 ? '' : 's'}
          </span>
          <Button type="button" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

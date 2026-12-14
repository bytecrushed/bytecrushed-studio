import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  FileText,
  Home,
  LayoutTemplate,
  Navigation,
  Trash2
} from 'lucide-react';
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
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { getModuleIcon } from '@/lib/moduleIcons';
import {
  NAV_DISPLAY_OPTIONS,
  getModuleNavDisplay,
  isModuleNavVisible
} from '@/lib/moduleNavigation';
import { MODULE_PAGE_ROUTES, getModuleDisplayName, isPageCapableModule } from '@/lib/pageRoutes';

export function ModuleSettingsDialog({
  open,
  onClose,
  mod,
  moduleConfig = {},
  isSeparate = false,
  activeHeaderLayoutId = 'header-classic',
  requiredBy = [],
  canMoveUp = false,
  canMoveDown = false,
  busy = false,
  ownerPortalUrl = '',
  onChangePlacement,
  onUpdateNav,
  onApplyNavToAll,
  onOpenLayoutPicker,
  onMoveModule,
  onRemoveModule,
  onOpenOwnerPreview
}) {
  const defaultNavName = mod ? MODULE_PAGE_ROUTES[mod.id]?.label || mod.name : '';
  const savedNavName = String(moduleConfig?.navLabel || '').trim();
  const [navDraft, setNavDraft] = useState(savedNavName);

  useEffect(() => {
    setNavDraft(savedNavName);
  }, [savedNavName, mod?.id, open]);

  if (!mod) return null;

  const Icon = getModuleIcon(mod.id);
  const displayName = getModuleDisplayName(mod.id, mod.name, moduleConfig);
  const isPageModule = isPageCapableModule(mod.id);
  const isLogin = mod.id === 'login';
  const showInNav = isModuleNavVisible(moduleConfig);
  const headerDisplay = getModuleNavDisplay(moduleConfig, 'header', activeHeaderLayoutId);
  const footerDisplay = getModuleNavDisplay(moduleConfig, 'footer', activeHeaderLayoutId);
  const routePath = MODULE_PAGE_ROUTES[mod.id]?.path || '/';
  const activeLayoutId =
    moduleConfig.layout || (mod.layouts || []).find((l) => l.default)?.id || '';
  const activeLayout = (mod.layouts || []).find((l) => l.id === activeLayoutId);
  const cannotRemove = mod.required || requiredBy.length > 0;

  const commitNavLabel = () => {
    const next = navDraft.trim();
    if (next !== savedNavName) {
      onUpdateNav(mod.id, { navLabel: next });
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (!next ? onClose() : null)}>
      <DialogContent className="flex max-h-[88vh] w-[calc(100vw-24px)] max-w-[560px] flex-col gap-4 overflow-hidden p-0">
        <div className="border-b px-6 pb-4 pt-6 pr-12">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <DialogTitle className="flex flex-wrap items-center gap-2 text-lg">
                  <span>{displayName}</span>
                  <Badge variant="outline" className="text-[10px]">
                    {mod.moduleType === 'functional' ? 'Functional App' : 'Content Section'}
                  </Badge>
                </DialogTitle>
                <DialogDescription className="mt-0.5 line-clamp-1">
                  {mod.description || 'Configure placement, menu links, and layout.'}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-3">
          {/* Visual Layout Summary & Trigger */}
          {(mod.layouts || []).length > 0 && (
            <div className="flex items-center justify-between gap-3 rounded-xl border bg-muted/20 p-3.5">
              <div className="min-w-0">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Visual Layout
                </div>
                <div className="mt-0.5 truncate text-sm font-semibold">
                  {activeLayout?.name || 'Default Layout'}
                </div>
                {activeLayout?.description && (
                  <div className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                    {activeLayout.description}
                  </div>
                )}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0 gap-1.5"
                onClick={() => {
                  onClose();
                  onOpenLayoutPicker(mod);
                }}
              >
                <LayoutTemplate className="h-3.5 w-3.5" />
                Change Layout
              </Button>
            </div>
          )}

          {/* Placement Selector */}
          {isPageModule && !isLogin && (
            <div className="space-y-2">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Where This Appears
              </Label>
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => isSeparate && onChangePlacement(mod.id, false)}
                  className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-all ${
                    !isSeparate
                      ? 'border-primary bg-primary/5 ring-1 ring-primary/30'
                      : 'hover:bg-accent/40'
                  }`}
                >
                  <Home className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div>
                    <div className="text-xs font-semibold">Homepage Section</div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground">
                      Stacked inline on <code>/#section-{mod.id}</code>
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => !isSeparate && onChangePlacement(mod.id, true)}
                  className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-all ${
                    isSeparate
                      ? 'border-primary bg-primary/5 ring-1 ring-primary/30'
                      : 'hover:bg-accent/40'
                  }`}
                >
                  <FileText className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div>
                    <div className="text-xs font-semibold">Standalone Page</div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground">
                      Dedicated route at <code>{routePath}</code>
                    </div>
                  </div>
                </button>
              </div>
            </div>
          )}

          {isLogin && (
            <div className="rounded-xl border bg-muted/20 p-3.5 text-xs text-muted-foreground">
              The <strong>Customer Account &amp; Login</strong> module automatically integrates a
              Sign In / Account drawer button directly into your site header.
            </div>
          )}

          {/* Navigation Settings */}
          {isPageModule && !isLogin && (
            <div className="space-y-3.5 rounded-xl border p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Navigation className="h-4 w-4 text-primary" />
                  <div>
                    <div className="text-sm font-semibold">Show in Site Navigation</div>
                    <div className="text-xs text-muted-foreground">
                      Include a link in the auto-generated Header and Footer menus
                    </div>
                  </div>
                </div>
                <Switch
                  checked={showInNav}
                  disabled={busy}
                  onCheckedChange={(checked) => onUpdateNav(mod.id, { showInNav: checked })}
                  aria-label="Show in navigation"
                />
              </div>

              <div className="space-y-1.5 pt-1">
                <Label htmlFor="bc-mod-nav-label" className="text-xs">
                  Display &amp; Menu Label
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="bc-mod-nav-label"
                    value={navDraft}
                    disabled={busy}
                    placeholder={defaultNavName}
                    onChange={(e) => setNavDraft(e.target.value)}
                    onBlur={commitNavLabel}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur();
                    }}
                    className="h-8 text-xs"
                  />
                  {navDraft.trim() !== savedNavName && (
                    <Button
                      type="button"
                      size="sm"
                      className="h-8 px-3 text-xs"
                      disabled={busy}
                      onClick={commitNavLabel}
                    >
                      Save
                    </Button>
                  )}
                </div>
              </div>

              {showInNav && (
                <div className="grid gap-3 border-t pt-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-1">
                      <Label className="text-xs text-muted-foreground">Header Link Style</Label>
                      {onApplyNavToAll && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onApplyNavToAll({ headerDisplay })}
                          className="text-[11px] font-medium text-primary hover:underline"
                        >
                          Apply to all
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-1 rounded-lg border bg-muted/30 p-0.5">
                      {NAV_DISPLAY_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={busy}
                          onClick={() => onUpdateNav(mod.id, { headerDisplay: opt.value })}
                          className={`rounded-md px-1.5 py-1 text-[11px] font-medium transition-colors ${
                            headerDisplay === opt.value
                              ? 'bg-background text-foreground shadow-sm'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {opt.value === 'both' ? 'Both' : opt.value === 'icon' ? 'Icon' : 'Text'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-1">
                      <Label className="text-xs text-muted-foreground">Footer Link Style</Label>
                      {onApplyNavToAll && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onApplyNavToAll({ footerDisplay })}
                          className="text-[11px] font-medium text-primary hover:underline"
                        >
                          Apply to all
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-1 rounded-lg border bg-muted/30 p-0.5">
                      {NAV_DISPLAY_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={busy}
                          onClick={() => onUpdateNav(mod.id, { footerDisplay: opt.value })}
                          className={`rounded-md px-1.5 py-1 text-[11px] font-medium transition-colors ${
                            footerDisplay === opt.value
                              ? 'bg-background text-foreground shadow-sm'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {opt.value === 'both' ? 'Both' : opt.value === 'icon' ? 'Icon' : 'Text'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Reorder & Content Editing Shortcuts */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/15 p-3">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">Position:</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 gap-1 px-2 text-xs"
                disabled={busy || !canMoveUp}
                onClick={() => onMoveModule(mod.id, -1)}
              >
                <ArrowUp className="h-3.5 w-3.5" /> Move Up
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 gap-1 px-2 text-xs"
                disabled={busy || !canMoveDown}
                onClick={() => onMoveModule(mod.id, 1)}
              >
                <ArrowDown className="h-3.5 w-3.5" /> Move Down
              </Button>
            </div>

            {ownerPortalUrl && (
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 gap-1 px-2 text-xs text-primary"
                  onClick={() => {
                    onClose();
                    onOpenOwnerPreview?.();
                  }}
                >
                  Edit Copy &amp; Images
                </Button>
                <a
                  href={ownerPortalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  title="Open Owner Portal in new tab"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/20 px-6 py-3">
          {!mod.required ? (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 gap-1.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                disabled={busy || cannotRemove}
                onClick={async () => {
                  await onRemoveModule(mod.id);
                  onClose();
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove Module
              </Button>
              {requiredBy.length > 0 && (
                <span className="text-[11px] text-muted-foreground">
                  Required by {requiredBy.join(', ')}
                </span>
              )}
            </div>
          ) : (
            <span className="text-xs text-muted-foreground">Core site shell</span>
          )}
          <Button type="button" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

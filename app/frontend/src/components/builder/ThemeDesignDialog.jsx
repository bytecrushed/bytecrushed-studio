import React, { useMemo, useState } from 'react';
import { Check, Moon, Palette, Search, Sparkles, Sun, SunMoon, Type, Zap } from 'lucide-react';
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
import { ColorSeedSwatches, ThemeColorsDialog } from '@/components/ThemeColorEditor';
import { DEFAULT_THEME_SEEDS } from '@/lib/themeDefaults';

const RADIUS_PRESETS = [
  { value: '0rem', label: 'Sharp', previewClass: 'rounded-none' },
  { value: '0.25rem', label: 'Crisp', previewClass: 'rounded-sm' },
  { value: '0.5rem', label: 'Balanced', previewClass: 'rounded-md' },
  { value: '0.75rem', label: 'Soft', previewClass: 'rounded-lg' },
  { value: '1.25rem', label: 'Round', previewClass: 'rounded-2xl' }
];

const MODE_OPTIONS = [
  { id: 'auto', label: 'Auto', icon: SunMoon },
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon }
];

export function ThemeDesignDialog({
  open,
  onClose,
  project,
  foundationStyles = {},
  typeStyles = {},
  effectStyles = {},
  busy = false,
  onSaveThemePatch
}) {
  const [activeTab, setActiveTab] = useState('surface'); // 'surface' | 'typography' | 'effects'
  const [colorsOpen, setColorsOpen] = useState(false);
  const [typeSearch, setTypeSearch] = useState('');
  const [typeCategory, setTypeCategory] = useState('all');
  const [customRadiusDraft, setCustomRadiusDraft] = useState('');

  const themeAccents = project?.themeAccents?.length
    ? project.themeAccents
    : DEFAULT_THEME_SEEDS.accents;
  const themeBackgrounds = project?.themeBackgrounds?.length
    ? project.themeBackgrounds
    : DEFAULT_THEME_SEEDS.backgrounds;
  const foundationStyleId = project?.foundationStyleId || 'minimal';
  const typeStyleId = project?.typeStyleId || 'editorial-contrast';
  const effectsStyleId = project?.effectsStyleId || 'default';
  const themeMode =
    project?.themeMode === 'dark' || project?.themeMode === 'light' ? project.themeMode : 'auto';
  const themeRadius = project?.themeTokens?.radius || '0.5rem';
  const thinLines = project?.themeTokens?.thinLines !== false;

  const foundationsList = useMemo(() => Object.values(foundationStyles || {}), [foundationStyles]);

  const sortedTypeStyles = useMemo(
    () =>
      [...Object.values(typeStyles || {})].sort(
        (a, b) =>
          (a.category || '').localeCompare(b.category || '') ||
          (a.name || '').localeCompare(b.name || '')
      ),
    [typeStyles]
  );

  const typeCategories = useMemo(() => {
    const cats = new Set();
    for (const style of sortedTypeStyles) {
      if (style.category) cats.add(style.category);
    }
    return ['all', ...Array.from(cats)];
  }, [sortedTypeStyles]);

  const filteredTypeStyles = useMemo(() => {
    const q = typeSearch.trim().toLowerCase();
    return sortedTypeStyles.filter((style) => {
      if (typeCategory !== 'all' && style.category !== typeCategory) return false;
      if (!q) return true;
      const displayFont = style.roles?.display?.family || '';
      const bodyFont = style.roles?.body?.family || '';
      return (
        (style.name || '').toLowerCase().includes(q) ||
        (style.description || '').toLowerCase().includes(q) ||
        displayFont.toLowerCase().includes(q) ||
        bodyFont.toLowerCase().includes(q)
      );
    });
  }, [sortedTypeStyles, typeCategory, typeSearch]);

  const updateTokens = (tokenUpdates) => {
    onSaveThemePatch({
      themeTokens: {
        ...(project?.themeTokens || {}),
        radius: themeRadius,
        thinLines,
        ...tokenUpdates
      }
    });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => (!next ? onClose() : null)}>
        <DialogContent className="flex max-h-[88vh] w-[calc(100vw-24px)] max-w-[880px] flex-col gap-4 overflow-hidden p-0">
          <div className="border-b px-6 pb-4 pt-6 pr-12">
            <DialogHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <DialogTitle className="flex items-center gap-2 text-lg">
                    <Palette className="h-5 w-5 text-primary" />
                    Design &amp; Theme Studio
                  </DialogTitle>
                  <DialogDescription className="mt-1">
                    Changes save and update your live website automatically.
                  </DialogDescription>
                </div>
                <div className="flex rounded-lg border bg-muted/40 p-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('surface')}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      activeTab === 'surface'
                        ? 'bg-background text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Colours &amp; Surface
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('typography')}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      activeTab === 'typography'
                        ? 'bg-background text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Type className="h-3.5 w-3.5" />
                    Typography
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('effects')}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      activeTab === 'effects'
                        ? 'bg-background text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Zap className="h-3.5 w-3.5" />
                    Effects
                  </button>
                </div>
              </div>
            </DialogHeader>
          </div>

          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-4">
            {activeTab === 'surface' ? (
              <>
                {/* Colour Palette Card */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-muted/20 p-4">
                  <div className="flex items-center gap-3">
                    <ColorSeedSwatches
                      accents={themeAccents}
                      backgrounds={themeBackgrounds}
                      size="h-7 w-7"
                    />
                    <div>
                      <div className="text-sm font-semibold">Colour Palette Seeds</div>
                      <div className="text-xs text-muted-foreground">
                        {themeAccents.length} accent{themeAccents.length === 1 ? '' : 's'} &middot;{' '}
                        {themeBackgrounds.length} background
                        {themeBackgrounds.length === 1 ? '' : 's'} — full light &amp; dark tokens
                        auto-generated
                      </div>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => setColorsOpen(true)}
                  >
                    <Palette className="h-3.5 w-3.5" />
                    Customize Colours
                  </Button>
                </div>

                {/* Display Mode, Corner Radius & Thin Lines */}
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2 rounded-xl border p-4">
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Display Mode
                    </Label>
                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      {MODE_OPTIONS.map((mode) => {
                        const Icon = mode.icon;
                        const active = themeMode === mode.id;
                        return (
                          <button
                            key={mode.id}
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              themeMode !== mode.id && onSaveThemePatch({ themeMode: mode.id })
                            }
                            className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                              active
                                ? 'border-primary bg-primary/10 text-primary'
                                : 'bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            {mode.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 rounded-xl border p-4">
                    <div className="space-y-1">
                      <Label className="text-sm font-semibold">Architectural Hairlines</Label>
                      <p className="text-xs text-muted-foreground">
                        Show subtle structural borders and section dividers across layouts.
                      </p>
                    </div>
                    <Switch
                      checked={thinLines}
                      disabled={busy}
                      onCheckedChange={(checked) => updateTokens({ thinLines: checked })}
                      aria-label="Toggle thin lines"
                    />
                  </div>
                </div>

                {/* Corner Radius Presets */}
                <div className="space-y-2.5 rounded-xl border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <Label className="text-sm font-semibold">Corner Radius</Label>
                      <p className="text-xs text-muted-foreground">
                        Controls buttons, cards, inputs, and media frames.
                      </p>
                    </div>
                    <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
                      {themeRadius}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {RADIUS_PRESETS.map((preset) => {
                      const active = themeRadius === preset.value;
                      return (
                        <button
                          key={preset.value}
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            themeRadius !== preset.value && updateTokens({ radius: preset.value })
                          }
                          className={`flex flex-col items-center gap-1.5 rounded-lg border p-2.5 text-xs transition-colors ${
                            active
                              ? 'border-primary bg-primary/10 font-semibold text-primary'
                              : 'hover:bg-accent'
                          }`}
                        >
                          <span
                            className={`h-6 w-10 border-2 border-current opacity-75 ${preset.previewClass}`}
                          />
                          <span>{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <Input
                      value={customRadiusDraft || themeRadius}
                      onFocus={() => setCustomRadiusDraft(themeRadius)}
                      onChange={(e) => setCustomRadiusDraft(e.target.value)}
                      onBlur={() => {
                        const trimmed = customRadiusDraft.trim();
                        setCustomRadiusDraft('');
                        if (trimmed && trimmed !== themeRadius) {
                          updateTokens({ radius: trimmed });
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                      }}
                      placeholder="Custom CSS radius (e.g. 0.625rem)"
                      className="h-8 max-w-[220px] font-mono text-xs"
                    />
                    <span className="text-[11px] text-muted-foreground">
                      Or enter any custom CSS length
                    </span>
                  </div>
                </div>

                {/* Foundation Style Visual Cards */}
                <div className="space-y-2.5">
                  <div>
                    <Label className="text-sm font-semibold">Foundation Style</Label>
                    <p className="text-xs text-muted-foreground">
                      Sets surface depth, spacing rhythm, border weight, and motion character.
                    </p>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {foundationsList.map((style) => {
                      const active = foundationStyleId === style.id;
                      return (
                        <button
                          key={style.id}
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            !active && onSaveThemePatch({ foundationStyleId: style.id })
                          }
                          className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all ${
                            active
                              ? 'border-primary bg-primary/5 ring-1 ring-primary/30'
                              : 'hover:border-foreground/25 hover:bg-accent/40'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold">{style.name}</span>
                              <div className="flex items-center gap-1.5">
                                {style.spacing?.density && (
                                  <Badge variant="outline" className="text-[10px] capitalize">
                                    {style.spacing.density}
                                  </Badge>
                                )}
                                {active && (
                                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                    <Check className="h-3 w-3" />
                                  </span>
                                )}
                              </div>
                            </div>
                            {style.description && (
                              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                                {style.description}
                              </p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : activeTab === 'typography' ? (
              /* Typography Pairing Cards */
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="relative min-w-[200px] flex-1">
                    <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      value={typeSearch}
                      onChange={(e) => setTypeSearch(e.target.value)}
                      placeholder="Search font pairings or styles..."
                      className="h-8 pl-8 text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {typeCategories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setTypeCategory(cat)}
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                          typeCategory === cat
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {filteredTypeStyles.map((style) => {
                    const active = typeStyleId === style.id;
                    const displayFamily = style.roles?.display?.family;
                    const bodyFamily = style.roles?.body?.family;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        disabled={busy}
                        onClick={() => !active && onSaveThemePatch({ typeStyleId: style.id })}
                        className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all ${
                          active
                            ? 'border-primary bg-primary/5 ring-1 ring-primary/30'
                            : 'hover:border-foreground/25 hover:bg-accent/40'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold">{style.name}</span>
                            <div className="flex items-center gap-1.5">
                              {style.category && (
                                <Badge variant="secondary" className="text-[10px] capitalize">
                                  {style.category}
                                </Badge>
                              )}
                              {active && (
                                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                  <Check className="h-3 w-3" />
                                </span>
                              )}
                            </div>
                          </div>
                          {(displayFamily || bodyFamily) && (
                            <div className="mt-1 font-mono text-[11px] text-primary/90">
                              {[displayFamily, bodyFamily].filter(Boolean).join(' + ')}
                            </div>
                          )}
                          {style.description && (
                            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                              {style.description}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border bg-muted/20 p-4 text-xs leading-relaxed text-muted-foreground">
                  Effects are independent from the foundation style. Choose the depth and accent flourishes applied to your website.
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {Object.values(effectStyles || {}).map((style) => {
                    const active = effectsStyleId === style.id;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        disabled={busy}
                        onClick={() => !active && onSaveThemePatch({ effectsStyleId: style.id })}
                        className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all ${
                          active
                            ? 'border-primary bg-primary/5 ring-1 ring-primary/30'
                            : 'hover:border-foreground/25 hover:bg-accent/40'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold">{style.name}</span>
                            {active && (
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                <Check className="h-3 w-3" />
                              </span>
                            )}
                          </div>
                          {style.description && (
                            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                              {style.description}
                            </p>
                          )}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {style.depth ? <Badge variant="secondary" className="text-[10px]">Depth</Badge> : null}
                          {style.accent ? <Badge variant="secondary" className="text-[10px]">Accent</Badge> : null}
                          {!style.depth && !style.accent ? <Badge variant="outline" className="text-[10px]">None</Badge> : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between border-t bg-muted/20 px-6 py-3">
            <span className="text-xs text-muted-foreground">
              {busy ? 'Syncing design changes…' : 'Live preview updates automatically'}
            </span>
            <Button type="button" size="sm" onClick={onClose}>
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ThemeColorsDialog
        open={colorsOpen}
        title="Website Colours"
        description="Choose 1–3 accents and 1–2 backgrounds. The foundation generates every other colour."
        foundationName={foundationStyles?.[foundationStyleId]?.name || ''}
        accents={themeAccents}
        backgrounds={themeBackgrounds}
        onClose={() => setColorsOpen(false)}
        onSave={async (colors) => {
          await onSaveThemePatch({
            themeAccents: colors.accents,
            themeBackgrounds: colors.backgrounds
          });
        }}
      />
    </>
  );
}

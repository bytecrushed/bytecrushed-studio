import React, { useEffect, useState } from 'react';
import { Check, Palette, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DEFAULT_THEME_SEEDS } from '@/lib/themeDefaults';

function ColorRow({ label, value, onChange, onRemove, canRemove }) {
  return (
    <div className="flex items-center gap-2">
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-12 cursor-pointer rounded border border-input bg-background p-0.5"
        aria-label={label}
      />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="font-mono text-xs"
        placeholder="#1f1f1f"
      />
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="h-8 w-8 shrink-0"
        onClick={onRemove}
        disabled={!canRemove}
        aria-label={`Remove ${label}`}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

export function ColorSeedSwatches({ accents = [], backgrounds = [], size = 'h-4 w-4' }) {
  const colors = [...backgrounds.slice(0, 2), ...accents.slice(0, 3)];
  return (
    <div className="flex -space-x-1">
      {colors.map((color, index) => (
        <span
          key={`${color}-${index}`}
          className={`inline-block ${size} rounded-full border`}
          style={{ background: color }}
        />
      ))}
    </div>
  );
}

export function ThemeColorsDialog({
  open,
  title = 'Theme colours',
  description = 'Choose 1–3 accents and 1–2 backgrounds. All other colours are generated.',
  foundationName = '',
  accents,
  backgrounds,
  onClose,
  onSave
}) {
  const [draftAccents, setDraftAccents] = useState([]);
  const [draftBackgrounds, setDraftBackgrounds] = useState([]);
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDraftAccents(
      (Array.isArray(accents) && accents.length ? accents : DEFAULT_THEME_SEEDS.accents).slice(0, 3)
    );
    setDraftBackgrounds(
      (Array.isArray(backgrounds) && backgrounds.length
        ? backgrounds
        : DEFAULT_THEME_SEEDS.backgrounds
      ).slice(0, 2)
    );
    setStatus('');
    setSaving(false);
  }, [open, accents, backgrounds]);

  const updateItem = (setter, index, value) =>
    setter((current) => current.map((item, itemIndex) => (itemIndex === index ? value : item)));

  const save = async () => {
    setSaving(true);
    setStatus('');
    try {
      await onSave?.({ accents: draftAccents, backgrounds: draftBackgrounds });
      setStatus('Colours saved.');
      onClose?.();
    } catch (err) {
      setStatus(err.message || 'Could not save colours.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (!next ? onClose() : null)}>
      <DialogContent className="flex max-h-[90vh] w-[calc(100vw-24px)] max-w-[900px] flex-col gap-4 overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Palette className="h-4 w-4" /> {title}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2 rounded-md border bg-muted/20 p-3">
          <ColorSeedSwatches accents={draftAccents} backgrounds={draftBackgrounds} size="h-5 w-5" />
          <span className="text-xs text-muted-foreground">
            {foundationName
              ? `${foundationName} controls how these seeds are mixed into surfaces, borders, and accents.`
              : 'The selected foundation controls how these seeds are mixed.'}
          </span>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-3">
            <div>
              <Label>Accent colours</Label>
              <p className="text-[11px] text-muted-foreground">
                Add 1–3 accents. The first becomes the primary action colour.
              </p>
            </div>
            {draftAccents.map((color, index) => (
              <ColorRow
                key={`accent-${index}`}
                label={`accent ${index + 1}`}
                value={color}
                onChange={(value) => updateItem(setDraftAccents, index, value)}
                onRemove={() =>
                  setDraftAccents((current) => current.filter((_, itemIndex) => itemIndex !== index))
                }
                canRemove={draftAccents.length > 1}
              />
            ))}
            {draftAccents.length < 3 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setDraftAccents((current) => [
                    ...current,
                    current[current.length - 1] || DEFAULT_THEME_SEEDS.accents[0]
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" /> Add accent
              </Button>
            )}
          </div>

          <div className="space-y-3">
            <div>
              <Label>Background colours</Label>
              <p className="text-[11px] text-muted-foreground">
                The first is the light background. Add a second to control dark mode.
              </p>
            </div>
            {draftBackgrounds.map((color, index) => (
              <ColorRow
                key={`background-${index}`}
                label={`background ${index + 1}`}
                value={color}
                onChange={(value) => updateItem(setDraftBackgrounds, index, value)}
                onRemove={() =>
                  setDraftBackgrounds((current) =>
                    current.filter((_, itemIndex) => itemIndex !== index)
                  )
                }
                canRemove={draftBackgrounds.length > 1}
              />
            ))}
            {draftBackgrounds.length < 2 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setDraftBackgrounds((current) => [
                    ...current,
                    current[current.length - 1] || DEFAULT_THEME_SEEDS.backgrounds[0]
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" /> Add background
              </Button>
            )}
          </div>
        </div>

        <div className="rounded-md border bg-muted/20 p-3 text-xs text-muted-foreground">
          The generator creates foreground, card, muted, accent, border, input, ring, and destructive
          colours for both light and dark mode.
        </div>

        {status && <div className="text-xs font-medium text-primary">{status}</div>}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setDraftAccents(DEFAULT_THEME_SEEDS.accents);
              setDraftBackgrounds(DEFAULT_THEME_SEEDS.backgrounds);
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="button" onClick={save} disabled={saving}>
              <Check className="h-4 w-4" /> {saving ? 'Saving...' : 'Save colours'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

import React, { useEffect, useState } from 'react';
import { Download, Plus, Save, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';

const COLOR_KEYS = [
  'background',
  'foreground',
  'card',
  'card-foreground',
  'primary',
  'primary-foreground',
  'secondary',
  'secondary-foreground',
  'muted',
  'muted-foreground',
  'accent',
  'accent-foreground',
  'destructive',
  'border',
  'input',
  'ring'
];

export function ThemeEditorPage({ themesConfig, onSetActiveTheme, onSaveTheme }) {
  const themes = themesConfig?.themes || {};
  const activeId = themesConfig?.activeThemeId || 'bytecrushed-default';
  const activeMode = themesConfig?.activeMode || 'light';

  const [draft, setDraft] = useState(null);
  const [rawJson, setRawJson] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    const current = themes[activeId] || Object.values(themes)[0];
    if (current) {
      setDraft(structuredClone(current));
      setRawJson(JSON.stringify(current, null, 2));
    }
  }, [activeId, themesConfig]);

  if (!draft) return null;

  const updateColor = (mode, key, value) => {
    const next = {
      ...draft,
      [mode]: { ...(draft[mode] || {}), [key]: value }
    };
    setDraft(next);
    setRawJson(JSON.stringify(next, null, 2));
  };

  const updateToken = (key, value) => {
    const next = {
      ...draft,
      tokens: { ...(draft.tokens || {}), [key]: value }
    };
    setDraft(next);
    setRawJson(JSON.stringify(next, null, 2));
  };

  const handleSave = async () => {
    await onSaveTheme(draft);
    setStatus('Saved to configuration/themes.json');
    setTimeout(() => setStatus(''), 2500);
  };

  const handleSaveAsNew = async () => {
    const newId = `${draft.id}-custom-${Date.now().toString().slice(-4)}`;
    const copy = {
      ...draft,
      id: newId,
      name: `${draft.name} (Custom)`,
      builtIn: false
    };
    await onSaveTheme(copy);
    await onSetActiveTheme(newId, activeMode);
    setStatus(`Created custom theme "${copy.name}"`);
  };

  const handleSaveRaw = async () => {
    try {
      const parsed = JSON.parse(rawJson);
      await onSaveTheme(parsed);
      setStatus('Raw theme JSON saved!');
    } catch (err) {
      setStatus(`Invalid JSON: ${err.message}`);
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${draft.id}.theme.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(reader.result);
        parsed.builtIn = false;
        await onSaveTheme(parsed);
        await onSetActiveTheme(parsed.id, activeMode);
        setStatus(`Imported theme "${parsed.name}"`);
      } catch (err) {
        setStatus(`Import error: ${err.message}`);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Central Theme & Design System</h1>
          <p className="text-sm text-muted-foreground">
            Edits <code>configuration/themes.json</code> directly and updates Studio & generated websites.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-3.5 w-3.5" /> Export JSON
          </Button>
          <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-accent">
            <Upload className="h-3.5 w-3.5" /> Import JSON
            <input type="file" accept="application/json" className="hidden" onChange={handleImport} />
          </label>
          <Button variant="outline" size="sm" onClick={handleSaveAsNew}>
            <Plus className="h-3.5 w-3.5" /> Save as New
          </Button>
          <Button size="sm" onClick={handleSave}>
            <Save className="h-3.5 w-3.5" /> Save Theme
          </Button>
        </div>
      </div>

      {status && (
        <div className="rounded-md border border-primary/40 bg-primary/10 px-4 py-2 text-sm font-medium text-primary">
          {status}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4 rounded-lg border bg-card p-4">
        <div className="flex items-center gap-2">
          <Label>Active Theme:</Label>
          <select
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            value={activeId}
            onChange={(e) => onSetActiveTheme(e.target.value, activeMode)}
          >
            {Object.values(themes).map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <Label>Mode:</Label>
          <Button
            size="sm"
            variant={activeMode === 'light' ? 'default' : 'outline'}
            onClick={() => onSetActiveTheme(activeId, 'light')}
          >
            Light
          </Button>
          <Button
            size="sm"
            variant={activeMode === 'dark' ? 'default' : 'outline'}
            onClick={() => onSetActiveTheme(activeId, 'dark')}
          >
            Dark
          </Button>
        </div>
      </div>

      <Tabs defaultValue="tokens">
        <TabsList>
          <TabsTrigger value="tokens">Colors & Tokens ({activeMode})</TabsTrigger>
          <TabsTrigger value="typography">Typography & Radius</TabsTrigger>
          <TabsTrigger value="raw">Raw JSON</TabsTrigger>
        </TabsList>

        <TabsContent value="tokens">
          <Card>
            <CardHeader>
              <CardTitle>HSL Color Tokens ({activeMode} mode)</CardTitle>
              <CardDescription>
                Format: <code>H S% L%</code> (e.g. <code>221.2 83.2% 53.3%</code>) matching shadcn/ui CSS variables.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {COLOR_KEYS.map((key) => {
                const val = draft[activeMode]?.[key] || '';
                return (
                  <div key={key} className="space-y-1.5">
                    <Label className="flex items-center justify-between text-xs">
                      <span>--{key}</span>
                      <span
                        className="inline-block h-4 w-4 rounded border"
                        style={{ backgroundColor: `hsl(${val})` }}
                      />
                    </Label>
                    <Input
                      value={val}
                      onChange={(e) => updateColor(activeMode, key, e.target.value)}
                      className="font-mono text-xs"
                    />
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="typography">
          <Card>
            <CardHeader>
              <CardTitle>Typography, Radius & Shadows</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Border Radius (--radius)</Label>
                <Input
                  value={draft.tokens?.radius || '0.5rem'}
                  onChange={(e) => updateToken('radius', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Sans Font Stack (--font-sans)</Label>
                <Input
                  value={draft.tokens?.fontSans || ''}
                  onChange={(e) => updateToken('fontSans', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Monospace Font Stack (--font-mono)</Label>
                <Input
                  value={draft.tokens?.fontMono || ''}
                  onChange={(e) => updateToken('fontMono', e.target.value)}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="raw">
          <Card>
            <CardHeader>
              <CardTitle>Direct Theme Configuration JSON</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                rows={18}
                value={rawJson}
                onChange={(e) => setRawJson(e.target.value)}
                className="font-mono text-xs"
              />
              <Button onClick={handleSaveRaw}>Apply Raw JSON</Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

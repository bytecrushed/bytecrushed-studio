import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, Hammer, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function WebsiteBuilderPage({
  activeProject,
  modules,
  themes,
  onUpdateProject,
  onInstallModule,
  onRemoveModule,
  onGenerate,
  onNavigate
}) {
  const [siteTitle, setSiteTitle] = useState('');
  const [tagline, setTagline] = useState('');
  const [themeId, setThemeId] = useState('bytecrushed-default');
  const [themeMode, setThemeMode] = useState('light');
  const [genReport, setGenReport] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (activeProject) {
      setSiteTitle(activeProject.siteSettings?.siteTitle || activeProject.name || '');
      setTagline(activeProject.siteSettings?.tagline || '');
      setThemeId(activeProject.themeId || 'bytecrushed-default');
      setThemeMode(activeProject.themeMode || 'light');
    }
  }, [activeProject]);

  if (!activeProject) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-12 text-center">
          <p className="text-sm text-muted-foreground">Select or create a project first to use the Website Builder.</p>
          <Button className="mt-4" onClick={() => onNavigate('projects')}>
            Go to Projects
          </Button>
        </CardContent>
      </Card>
    );
  }

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onUpdateProject(activeProject.slug, {
        themeId,
        themeMode,
        siteSettings: { siteTitle, tagline }
      });
      const res = await onGenerate(activeProject.slug, { syncModules: false });
      setGenReport(res.report);
    } finally {
      setBusy(false);
    }
  };

  const handleBuild = async (syncModules = false) => {
    setBusy(true);
    try {
      const res = await onGenerate(activeProject.slug, { syncModules });
      setGenReport(res.report);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Website Builder — {activeProject.name}</h1>
          <p className="text-sm text-muted-foreground">
            Configure modules, apply themes, and assemble both Public and Owner interfaces.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" disabled={busy} onClick={() => handleBuild(false)}>
            <RefreshCw className="h-4 w-4" /> Rebuild Website
          </Button>
          <Button onClick={() => onNavigate('preview')}>
            <Eye className="h-4 w-4" /> Open Preview
          </Button>
        </div>
      </div>

      {genReport && (
        <Card className="border-primary/40 bg-primary/5">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              Website Generated ({genReport.slug})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-xs">
            <div>Written: {genReport.written.length} files • Unchanged: {genReport.unchanged.length} files</div>
            {genReport.preserved.length > 0 && (
              <div className="flex items-center gap-1 font-medium text-primary">
                <ShieldCheck className="h-3.5 w-3.5" />
                Preserved {genReport.preserved.length} developer-modified file(s): {genReport.preserved.join(', ')}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Site Configuration & Theme</CardTitle>
            <CardDescription>Stored in <code>projects/{activeProject.slug}/project.json</code></CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div className="space-y-1.5">
                <Label>Site Title</Label>
                <Input value={siteTitle} onChange={(e) => setSiteTitle(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Tagline</Label>
                <Input value={tagline} onChange={(e) => setTagline(e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Theme</Label>
                  <select
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={themeId}
                    onChange={(e) => setThemeId(e.target.value)}
                  >
                    {Object.values(themes || {}).map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Default Mode</Label>
                  <select
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={themeMode}
                    onChange={(e) => setThemeMode(e.target.value)}
                  >
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                  </select>
                </div>
              </div>
              <Button type="submit" disabled={busy}>
                <Hammer className="h-4 w-4" /> Save & Regenerate
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Installed & Available Modules</CardTitle>
            <CardDescription>
              Base provides Header & Footer. Other modules integrate into Base automatically.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {modules.map((mod) => {
              const installed = Boolean(activeProject.modules?.[mod.id]);
              return (
                <div key={mod.id} className="flex items-center justify-between rounded-md border p-3">
                  <div>
                    <div className="flex items-center gap-2 font-medium text-sm">
                      <span>{mod.name}</span>
                      {mod.required && <Badge>Required</Badge>}
                      {installed && !mod.required && <Badge variant="secondary">Installed</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground">{mod.description}</p>
                  </div>
                  <div>
                    {mod.required ? (
                      <Badge variant="outline">Core</Badge>
                    ) : installed ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        onClick={() => onRemoveModule(activeProject.slug, mod.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onInstallModule(activeProject.slug, mod.id)}
                      >
                        Install
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

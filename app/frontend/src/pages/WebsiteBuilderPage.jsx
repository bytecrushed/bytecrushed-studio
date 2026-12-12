import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Eye, Hammer, LayoutTemplate, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function WebsiteBuilderPage({
  activeProject,
  modules,
  themes,
  onUpdateProject,
  onInstallModule,
  onRemoveModule,
  onUpdateModuleConfig,
  onGenerate,
  onNavigate
}) {
  const [siteTitle, setSiteTitle] = useState('');
  const [tagline, setTagline] = useState('');
  const [themeId, setThemeId] = useState('bytecrushed-default');
  const [themeMode, setThemeMode] = useState('light');
  const [fromEmail, setFromEmail] = useState('');
  const [resendApiKey, setResendApiKey] = useState('');
  const [genReport, setGenReport] = useState(null);
  const [busy, setBusy] = useState(false);

  // Layout Picker & Live Preview state
  const [layoutModalMod, setLayoutModalMod] = useState(null);
  const [previewLayoutId, setPreviewLayoutId] = useState('');

  useEffect(() => {
    if (activeProject) {
      setSiteTitle(activeProject.siteSettings?.siteTitle || activeProject.name || '');
      setTagline(activeProject.siteSettings?.tagline || '');
      setThemeId(activeProject.themeId || 'bytecrushed-default');
      setThemeMode(activeProject.themeMode || 'light');
      setFromEmail(activeProject.emailSettings?.fromEmail || '');
      setResendApiKey('');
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
        siteSettings: { siteTitle, tagline },
        emailSettings: {
          fromEmail,
          ...(resendApiKey ? { resendApiKey } : {})
        }
      });
      setResendApiKey('');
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

  const openLayoutPicker = (mod) => {
    const installedCfg = activeProject.modules?.[mod.id]?.config || {};
    const defaultLayout = (mod.layouts || []).find((l) => l.default)?.id || mod.layouts?.[0]?.id || '';
    setPreviewLayoutId(installedCfg.layout || defaultLayout);
    setLayoutModalMod(mod);
  };

  const handleApplyLayout = async () => {
    if (!layoutModalMod || !previewLayoutId) return;
    setBusy(true);
    try {
      await onUpdateModuleConfig(activeProject.slug, layoutModalMod.id, { layout: previewLayoutId });
      setLayoutModalMod(null);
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
            Configure modules, preview & switch layouts without losing content, and assemble both Public and Owner interfaces.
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
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Resend From Email</Label>
                  <Input
                    value={fromEmail}
                    onChange={(e) => setFromEmail(e.target.value)}
                    placeholder="noreply@yourdomain.com"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>
                    Resend API Key{' '}
                    {activeProject.emailSettings?.hasResendApiKey && (
                      <span className="text-xs text-primary">(Configured)</span>
                    )}
                  </Label>
                  <Input
                    type="password"
                    value={resendApiKey}
                    onChange={(e) => setResendApiKey(e.target.value)}
                    placeholder={activeProject.emailSettings?.hasResendApiKey ? '•••••••• (leave blank to keep)' : 're_...'}
                  />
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
              const reg = activeProject.modules?.[mod.id];
              const installed = Boolean(reg);
              const activeLayoutId = reg?.config?.layout || (mod.layouts || []).find((l) => l.default)?.id;
              const activeLayoutObj = (mod.layouts || []).find((l) => l.id === activeLayoutId);

              return (
                <div key={mod.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 font-medium text-sm">
                      <span>{mod.name}</span>
                      {mod.required && <Badge>Required</Badge>}
                      <Badge variant={mod.moduleType === 'functional' ? 'default' : 'outline'} className="text-[10px]">
                        {mod.moduleType === 'functional' ? 'Functional' : 'Basic'}
                      </Badge>
                      {installed && !mod.required && <Badge variant="secondary">Installed</Badge>}
                      {installed && activeLayoutObj && (
                        <Badge variant="outline" className="text-[11px]">
                          Layout: {activeLayoutObj.name}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">{mod.description}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {installed && (mod.layouts || []).length > 0 && (
                      <Button size="sm" variant="outline" onClick={() => openLayoutPicker(mod)}>
                        <LayoutTemplate className="h-3.5 w-3.5" /> Layouts
                      </Button>
                    )}
                    {mod.required ? null : installed ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        onClick={() => onRemoveModule(activeProject.slug, mod.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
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

      <Dialog open={Boolean(layoutModalMod)} onOpenChange={() => setLayoutModalMod(null)}>
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle>Choose Layout — {layoutModalMod?.name}</DialogTitle>
            <DialogDescription>
              Preview alternative presentations. Switching layouts preserves all existing text content, image slots, and settings.
            </DialogDescription>
          </DialogHeader>

          {layoutModalMod && (
            <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
              <div className="space-y-2">
                {(layoutModalMod.layouts || []).map((l) => {
                  const isSelected = previewLayoutId === l.id;
                  const isApplied =
                    (activeProject.modules?.[layoutModalMod.id]?.config?.layout ||
                      (layoutModalMod.layouts || []).find((d) => d.default)?.id) === l.id;
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setPreviewLayoutId(l.id)}
                      className={`w-full rounded-md border p-3 text-left transition-colors ${
                        isSelected ? 'border-primary bg-primary/5' : 'hover:bg-accent'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-sm font-medium">
                        <span>{l.name}</span>
                        {isApplied && (
                          <Badge variant="secondary" className="text-[10px]">
                            <Check className="mr-1 h-3 w-3" /> Active
                          </Badge>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">{l.description}</p>
                    </button>
                  );
                })}
                <div className="pt-2">
                  <Button className="w-full" disabled={busy} onClick={handleApplyLayout}>
                    Apply Selected Layout
                  </Button>
                </div>
              </div>

              <div className="h-[460px] overflow-hidden rounded-md border bg-muted/30">
                <iframe
                  key={`${layoutModalMod.id}-${previewLayoutId}`}
                  src={`/api/projects/${encodeURIComponent(activeProject.slug)}/modules/${encodeURIComponent(layoutModalMod.id)}/layout-preview?layout=${encodeURIComponent(previewLayoutId)}`}
                  title="Layout Preview"
                  className="h-full w-full bg-white"
                />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

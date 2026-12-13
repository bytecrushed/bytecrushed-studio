import React, { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  FolderPlus,
  Monitor,
  Moon,
  RefreshCw,
  Smartphone,
  Sun,
  Tablet,
  Wand2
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
import { PREVIEW_VIEWPORTS, ScaledPreviewFrame } from '@/components/ScaledPreviewFrame';
import { MODULE_PAGE_ROUTES, isPageCapableModule } from '@/lib/pageRoutes';

export function TemplatePreviewDialog({
  template,
  targetProject = null,
  onClose,
  onUseTemplate,
  onApplyTemplate
}) {
  const iframeRef = useRef(null);
  const [activePath, setActivePath] = useState('/');
  const [iframePath, setIframePath] = useState('/');
  const [mode, setMode] = useState('light');
  const [homeMode, setHomeMode] = useState('multi-page');
  const [separatePages, setSeparatePages] = useState([]);
  const [viewport, setViewport] = useState('desktop');
  const [reloadKey, setReloadKey] = useState(0);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (!template) return;
    setActivePath('/');
    setIframePath('/');
    setMode(template.themeMode === 'dark' ? 'dark' : 'light');
    setHomeMode(template.homepageConfig?.mode || 'multi-page');
    setSeparatePages(template.homepageConfig?.separatePages || []);
    setViewport('desktop');
    setReloadKey((k) => k + 1);
  }, [template?.id]);

  useEffect(() => {
    if (!template) return;
    const handleMessage = (event) => {
      const data = event.data;
      if (data?.type === 'bc-template-preview-nav' && data.templateId === template.id && data.path) {
        setActivePath(data.path);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [template?.id]);

  if (!template) return null;

  const pageCapableIds = (template.modules || []).filter((id) => isPageCapableModule(id));
  const getRouteInfo = (id) => MODULE_PAGE_ROUTES[id];
  const isSeparate = (id) => {
    if (!isPageCapableModule(id)) return false;
    if (homeMode === 'single-page') return false;
    if (homeMode === 'custom') return separatePages.includes(id);
    return true;
  };

  const routes = [{ label: 'Home', path: '/' }];
  for (const id of pageCapableIds) {
    const info = getRouteInfo(id);
    if (!info) continue;
    routes.push({
      label: info.label,
      path: isSeparate(id) ? info.path : `/#section-${id}`,
      isAnchor: !isSeparate(id),
      sectionId: `section-${id}`
    });
  }

  const buildPreviewUrl = (targetPath) => {
    const isHashRoute = targetPath.startsWith('/#');
    const pathParam = isHashRoute ? '/' : targetPath;
    const hashSuffix = isHashRoute ? `#${targetPath.slice(2)}` : '';
    const sepParam = homeMode === 'custom' && separatePages.length > 0
      ? `&separatePages=${encodeURIComponent(separatePages.join(','))}`
      : '';
    const designParams = new URLSearchParams({
      foundationStyleId: template.foundationStyleId || 'minimal',
      typeStyleId: template.typeStyleId || 'editorial-contrast',
      themeMode: mode,
      homeMode
    });
    if (template.accents) designParams.set('themeAccents', JSON.stringify(template.accents));
    if (template.backgrounds) {
      designParams.set('themeBackgrounds', JSON.stringify(template.backgrounds));
    }
    return `/api/templates/${encodeURIComponent(template.id)}/preview?path=${encodeURIComponent(
      pathParam
    )}&${designParams.toString()}${sepParam}${hashSuffix}`;
  };

  const iframeUrl = buildPreviewUrl(iframePath);
  const openTabUrl = buildPreviewUrl(activePath);

  const handleSelectRoute = (r) => {
    setActivePath(r.path);
    if (r.isAnchor && (iframePath === '/' || iframePath.startsWith('/#'))) {
      try {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'bc-template-preview-scroll', sectionId: r.sectionId },
          '*'
        );
        return;
      } catch {
        // Fallback to iframe navigation
      }
    }
    setIframePath(r.path);
    setReloadKey((k) => k + 1);
  };

  const handleApply = async () => {
    if (!targetProject || !onApplyTemplate) return;
    setApplying(true);
    try {
      await onApplyTemplate(targetProject.slug, {
        templateId: template.id,
        applyTheme: true,
        overwriteData: false
      });
      onClose();
    } finally {
      setApplying(false);
    }
  };

  return (
    <Dialog open={Boolean(template)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex h-[92vh] w-[calc(100vw-24px)] max-w-[1600px] flex-col gap-3 p-4">
        <DialogHeader className="shrink-0 space-y-1 pr-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle className="text-lg">Template Preview — {template.name}</DialogTitle>
              <Badge variant="secondary" className="capitalize">
                {template.category}
              </Badge>
              <Badge variant="outline" className="text-[11px]">
                {template.modules.length} modules
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {targetProject && onApplyTemplate && template.id !== 'blank' && (
                <Button size="sm" variant="outline" disabled={applying} onClick={handleApply}>
                  <Wand2 className="h-3.5 w-3.5" />
                  {applying ? 'Applying...' : `Apply to ${targetProject.name}`}
                </Button>
              )}
              {onUseTemplate && (
                <Button
                  size="sm"
                  onClick={() => {
                    const id = template.id;
                    onClose();
                    onUseTemplate(id);
                  }}
                >
                  <FolderPlus className="h-3.5 w-3.5" /> Use Template
                </Button>
              )}
            </div>
          </div>
          <DialogDescription className="text-xs">
            Live preview rendered with each module&apos;s default layout. You can pick custom module layouts when creating a website.
          </DialogDescription>
        </DialogHeader>

        <div className="flex shrink-0 flex-col gap-2 rounded-lg border bg-card px-3 py-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {routes.map((r) => {
                const active =
                  r.path === '/'
                    ? activePath === '/'
                    : r.isAnchor
                      ? activePath === r.path
                      : activePath === r.path || activePath.startsWith(`${r.path}/`);
                return (
                  <Button
                    key={r.path}
                    size="sm"
                    variant={active ? 'default' : 'outline'}
                    className="h-7 px-2.5 text-xs"
                    onClick={() => handleSelectRoute(r)}
                  >
                    {r.label}
                    {r.isAnchor && <span className="ml-1 opacity-60">#</span>}
                  </Button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {pageCapableIds.length > 0 && (
                <select
                  aria-label="Preview Homepage Mode"
                  className="h-7 rounded-md border border-input bg-background px-2 text-xs"
                  value={homeMode}
                  onChange={(e) => {
                    setHomeMode(e.target.value);
                    setActivePath('/');
                    setIframePath('/');
                    setReloadKey((k) => k + 1);
                  }}
                >
                  <option value="multi-page">Separate Pages</option>
                  <option value="single-page">Scroll All on Home</option>
                  <option value="custom">Choose Per Page</option>
                </select>
              )}

              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs"
                onClick={() => {
                  setMode((m) => (m === 'dark' ? 'light' : 'dark'));
                  setIframePath(activePath);
                  setReloadKey((k) => k + 1);
                }}
                title="Toggle preview light/dark mode"
              >
                {mode === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                <span className="capitalize">{mode}</span>
              </Button>

              <div className="flex items-center gap-0.5 rounded-md border p-0.5">
                <Button
                  size="sm"
                  variant={viewport === 'desktop' ? 'secondary' : 'ghost'}
                  className="h-6 gap-1 px-2 text-[11px]"
                  onClick={() => setViewport('desktop')}
                  title={PREVIEW_VIEWPORTS.desktop.tag}
                >
                  <Monitor className="h-3.5 w-3.5" /> 1080p
                </Button>
                <Button
                  size="sm"
                  variant={viewport === 'tablet' ? 'secondary' : 'ghost'}
                  className="h-6 px-1.5"
                  onClick={() => setViewport('tablet')}
                  title={PREVIEW_VIEWPORTS.tablet.tag}
                >
                  <Tablet className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant={viewport === 'mobile' ? 'secondary' : 'ghost'}
                  className="h-6 gap-1 px-2 text-[11px]"
                  onClick={() => setViewport('mobile')}
                  title={PREVIEW_VIEWPORTS.mobile.tag}
                >
                  <Smartphone className="h-3.5 w-3.5" /> Mobile
                </Button>
              </div>

              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                onClick={() => {
                  setIframePath(activePath);
                  setReloadKey((k) => k + 1);
                }}
                title="Reload preview"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>

              <a
                href={openTabUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 pl-1 text-xs text-primary hover:underline"
              >
                Open Tab <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {homeMode === 'custom' && pageCapableIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-t pt-2 text-[11px]">
              <span className="font-medium text-muted-foreground">Separate pages:</span>
              {pageCapableIds.map((id) => {
                const sep = separatePages.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setSeparatePages((prev) =>
                        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                      );
                      setActivePath('/');
                      setIframePath('/');
                      setReloadKey((k) => k + 1);
                    }}
                    className={`rounded border px-2 py-0.5 font-medium transition-colors ${
                      sep
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'bg-background text-muted-foreground hover:bg-accent/50'
                    }`}
                  >
                    {getRouteInfo(id)?.label || id}: {sep ? 'Separate' : 'On Home'}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="min-h-0 flex-1">
          <ScaledPreviewFrame
            viewport={viewport}
            iframeRef={iframeRef}
            iframeKey={`${template.id}-${mode}-${homeMode}-${separatePages.join(',')}-${reloadKey}`}
            src={iframeUrl}
            title={`Preview of ${template.name}`}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

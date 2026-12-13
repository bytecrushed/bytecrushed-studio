import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Globe, Monitor, RefreshCw, RotateCcw, Smartphone, Tablet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PREVIEW_VIEWPORTS, ScaledPreviewFrame } from '@/components/ScaledPreviewFrame';
import { api } from '@/lib/api';

export function PreviewPage({ project }) {
  const [status, setStatus] = useState({ running: false });
  const [side, setSide] = useState('public'); // 'public' | 'owner'
  const [viewport, setViewport] = useState('desktop'); // 'desktop' | 'tablet' | 'mobile'
  const [iframeKey, setIframeKey] = useState(0);
  const [restarting, setRestarting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!project) return;
    setError('');
    // Unified host automatically ensures the site is running on /<slug>/
    api
      .startPreview(project.slug)
      .then((res) => setStatus(res))
      .catch((err) => setError(err.message));
  }, [project?.slug]);

  if (!project) return null;

  const basePath = `/${encodeURIComponent(project.slug)}`;
  const publicPath = `${basePath}/`;
  const ownerPath = `${basePath}/manage`;
  const previewPath = side === 'owner' ? ownerPath : publicPath;
  const shareableUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${publicPath}` : publicPath;

  const handleCopyUrl = () => {
    navigator.clipboard?.writeText(shareableUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleRestart = async () => {
    setRestarting(true);
    setError('');
    try {
      const res = await api.restartPreview(project.slug);
      setStatus(res);
      setIframeKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setRestarting(false);
    }
  };

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Live Preview — {project.name}</h1>
          <p className="text-xs text-muted-foreground">
            Automatically hosted at <code>{publicPath}</code> — share this link with your client to review before connecting their custom domain.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={status.running ? 'default' : 'secondary'} className="gap-1">
            <Globe className="h-3 w-3" />
            {status.running ? 'Hosted Live' : 'Starting...'}
          </Badge>
          <Button size="sm" variant="outline" onClick={handleCopyUrl}>
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied Client Link' : 'Copy Client Link'}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setIframeKey((k) => k + 1)}>
            <RefreshCw className="h-3.5 w-3.5" /> Reload
          </Button>
          <Button size="sm" variant="outline" disabled={restarting} onClick={handleRestart}>
            <RotateCcw className="h-3.5 w-3.5" /> {restarting ? 'Restarting...' : 'Restart'}
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-md bg-destructive/15 px-4 py-2 text-sm text-destructive">{error}</div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={side === 'public' ? 'default' : 'outline'}
            onClick={() => setSide('public')}
          >
            Public Website ({publicPath})
          </Button>
          <Button
            size="sm"
            variant={side === 'owner' ? 'default' : 'outline'}
            onClick={() => setSide('owner')}
          >
            Owner Portal ({ownerPath})
          </Button>
        </div>

        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant={viewport === 'desktop' ? 'secondary' : 'ghost'}
            className="h-7 gap-1.5 px-2 text-xs"
            onClick={() => setViewport('desktop')}
            title={PREVIEW_VIEWPORTS.desktop.tag}
          >
            <Monitor className="h-3.5 w-3.5" /> 1080p
          </Button>
          <Button
            size="sm"
            variant={viewport === 'tablet' ? 'secondary' : 'ghost'}
            className="h-7 gap-1.5 px-2 text-xs"
            onClick={() => setViewport('tablet')}
            title={PREVIEW_VIEWPORTS.tablet.tag}
          >
            <Tablet className="h-3.5 w-3.5" /> Tablet
          </Button>
          <Button
            size="sm"
            variant={viewport === 'mobile' ? 'secondary' : 'ghost'}
            className="h-7 gap-1.5 px-2 text-xs"
            onClick={() => setViewport('mobile')}
            title={PREVIEW_VIEWPORTS.mobile.tag}
          >
            <Smartphone className="h-3.5 w-3.5" /> Mobile
          </Button>
          <a
            href={previewPath}
            target="_blank"
            rel="noreferrer"
            className="ml-2 inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            Open Tab <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      <div className="min-h-0 flex-1">
        <ScaledPreviewFrame
          viewport={viewport}
          src={previewPath}
          iframeKey={`${project.slug}-${iframeKey}-${side}`}
          title={`${project.name} Live Preview`}
        />
      </div>
    </div>
  );
}

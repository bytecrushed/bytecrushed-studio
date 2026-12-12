import React, { useEffect, useState } from 'react';
import { ExternalLink, Monitor, Play, RefreshCw, Smartphone, Square, Tablet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { api } from '@/lib/api';

export function PreviewPage({ activeProject, onNavigate }) {
  const [status, setStatus] = useState({ running: false });
  const [side, setSide] = useState('public'); // 'public' | 'owner'
  const [viewport, setViewport] = useState('desktop'); // 'desktop' | 'tablet' | 'mobile'
  const [iframeKey, setIframeKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!activeProject) return;
    api.getPreviewStatus(activeProject.slug).then(setStatus).catch(() => {});
  }, [activeProject]);

  if (!activeProject) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-12 text-center">
          <p className="text-sm text-muted-foreground">Select a project to preview its Public and Owner interfaces.</p>
          <Button className="mt-4" onClick={() => onNavigate('projects')}>
            Go to Projects
          </Button>
        </CardContent>
      </Card>
    );
  }

  const handleStart = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.startPreview(activeProject.slug);
      setStatus(res);
      setIframeKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleStop = async () => {
    await api.stopPreview(activeProject.slug);
    setStatus({ running: false });
  };

  const previewUrl = status.running
    ? side === 'owner'
      ? `${status.url}/manage`
      : `${status.url}/`
    : '';

  const widthClass =
    viewport === 'mobile' ? 'w-[390px]' : viewport === 'tablet' ? 'w-[768px]' : 'w-full';

  return (
    <div className="flex h-[calc(100vh-5rem)] flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Live Preview — {activeProject.name}</h1>
          <p className="text-xs text-muted-foreground">
            Runs the generated website as an independent Node.js process. Owner login: <code>{activeProject.ownerEmail}</code>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {status.running ? (
            <>
              <Badge variant="secondary">Running on :{status.port}</Badge>
              <Button size="sm" variant="outline" onClick={() => setIframeKey((k) => k + 1)}>
                <RefreshCw className="h-3.5 w-3.5" /> Reload
              </Button>
              <Button size="sm" variant="destructive" onClick={handleStop}>
                <Square className="h-3.5 w-3.5" /> Stop
              </Button>
            </>
          ) : (
            <Button size="sm" disabled={loading} onClick={handleStart}>
              <Play className="h-3.5 w-3.5" /> {loading ? 'Starting...' : 'Start Preview Server'}
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-md bg-destructive/15 px-4 py-2 text-sm text-destructive">{error}</div>
      )}

      {status.running && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2">
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={side === 'public' ? 'default' : 'outline'}
              onClick={() => setSide('public')}
            >
              Public Website (/)
            </Button>
            <Button
              size="sm"
              variant={side === 'owner' ? 'default' : 'outline'}
              onClick={() => setSide('owner')}
            >
              Owner Interface (/manage)
            </Button>
          </div>

          <div className="flex items-center gap-1">
            <Button
              size="icon"
              variant={viewport === 'desktop' ? 'secondary' : 'ghost'}
              onClick={() => setViewport('desktop')}
              title="Desktop"
            >
              <Monitor className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant={viewport === 'tablet' ? 'secondary' : 'ghost'}
              onClick={() => setViewport('tablet')}
              title="Tablet"
            >
              <Tablet className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant={viewport === 'mobile' ? 'secondary' : 'ghost'}
              onClick={() => setViewport('mobile')}
              title="Mobile"
            >
              <Smartphone className="h-4 w-4" />
            </Button>
            <a
              href={previewUrl}
              target="_blank"
              rel="noreferrer"
              className="ml-2 inline-flex items-center gap-1 text-xs text-primary hover:underline"
            >
              Open Tab <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      )}

      <div className="flex flex-1 justify-center overflow-hidden rounded-lg border bg-muted/40 p-2">
        {status.running ? (
          <iframe
            key={`${iframeKey}-${side}`}
            src={previewUrl}
            title="Website Preview"
            className={`h-full rounded border bg-white transition-all ${widthClass}`}
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-center">
            <p className="text-sm text-muted-foreground">Preview server is stopped.</p>
            <Button className="mt-3" onClick={handleStart} disabled={loading}>
              <Play className="h-4 w-4" /> Launch Independent Preview
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

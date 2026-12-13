import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ExternalLink, Monitor, Pencil, Save, Smartphone, Tablet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { getSitePrefix } from '../lib/api.js';

const VIEWPORTS = [
  { id: 'desktop', label: '1080p', icon: Monitor },
  { id: 'tablet', label: 'Tablet', icon: Tablet },
  { id: 'mobile', label: 'Mobile', icon: Smartphone }
];

export function EditPage({ bootstrap, navigate }) {
  const prefix = getSitePrefix();
  const pages = useMemo(
    () => (bootstrap?.pages?.length ? bootstrap.pages : [{ id: 'home', label: 'Home', path: '/' }]),
    [bootstrap?.pages]
  );
  const [page, setPage] = useState(pages[0]?.path || '/');
  const [viewport, setViewport] = useState('desktop');
  const [status, setStatus] = useState('Loading...');
  const [pending, setPending] = useState(0);
  const [initialised, setInitialised] = useState(false);
  const iframeRef = useRef(null);

  const post = (payload) => {
    const frame = iframeRef.current;
    if (!frame?.contentWindow) return;
    try {
      frame.contentWindow.postMessage({ type: 'bc-edit-cmd', ...payload }, '*');
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const onMessage = (event) => {
      const data = event.data;
      if (!data || data.type !== 'bc-edit-state') return;
      setStatus(data.status || 'Ready');
      setPending(Number(data.pending || 0));
      if (typeof data.page === 'string' && data.page) setPage(data.page);
      if (!initialised) {
        setInitialised(true);
        setTimeout(() => {
          post({ cmd: 'set-page', path: page });
          post({ cmd: 'set-viewport', viewport });
        }, 60);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [initialised, page, viewport]);

  const changePage = (nextPath) => {
    setPage(nextPath);
    post({ cmd: 'set-page', path: nextPath });
  };

  const changeViewport = (nextViewport) => {
    setViewport(nextViewport);
    post({ cmd: 'set-viewport', viewport: nextViewport });
  };

  const save = () => {
    setStatus('Saving...');
    post({ cmd: 'save' });
  };

  const currentPage = pages.find((item) => item.path === page) || pages[0];
  const dirty = pending > 0 || /unsaved/i.test(status);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div className="flex min-w-0 items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => navigate('')} title="Back to overview">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>Website</span>
              <span>/</span>
              <span className="font-medium text-foreground">Edit Website</span>
              <span className="hidden sm:inline">·</span>
              <span className="hidden truncate sm:inline">{currentPage?.label || 'Home'}</span>
              {dirty ? <Badge variant="outline" className="text-[10px]">{pending ? `Unsaved (${pending})` : 'Unsaved'}</Badge> : <Badge variant="secondary" className="text-[10px]">{status === 'Loading...' ? 'Loading' : 'Saved'}</Badge>}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            className="h-8 max-w-[10rem] rounded-md border border-input bg-background px-2 text-xs"
            value={page}
            onChange={(event) => changePage(event.target.value)}
            aria-label="Page to edit"
          >
            {pages.map((item) => <option key={item.path} value={item.path}>{item.label}</option>)}
          </select>
          <div className="flex items-center gap-0.5 rounded-md border bg-muted/40 p-0.5">
            {VIEWPORTS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => changeViewport(item.id)}
                  title={item.label}
                  className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors ${viewport === item.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  <Icon className="h-3.5 w-3.5" /> <span className="hidden sm:inline">{item.label}</span>
                </button>
              );
            })}
          </div>
          <Button variant="outline" size="sm" onClick={() => post({ cmd: 'site-details' })}>
            <Pencil className="h-4 w-4" /> Site Text & Images
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href={`${prefix}${page}`} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" /> Open</a>
          </Button>
          <Button size="sm" onClick={save} disabled={!/unsaved|saving/i.test(status) && pending === 0}>
            <Save className="h-4 w-4" /> Save Changes
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border bg-card">
        <iframe
          ref={iframeRef}
          title="Website visual editor"
          src={`${prefix}/manage/edit?embed=1`}
          className="h-[calc(100dvh-16rem)] min-h-[360px] w-full border-0 sm:h-[calc(100dvh-14rem)] lg:h-[calc(100dvh-12rem)]"
        />
      </div>
    </div>
  );
}

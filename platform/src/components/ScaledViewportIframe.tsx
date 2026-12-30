'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { Monitor, Smartphone, Tablet } from 'lucide-react';

export type ViewportDevice = 'desktop' | 'tablet' | 'mobile';

export interface DeviceViewportSpec {
  id: ViewportDevice;
  label: string;
  width: number;
  height: number;
  resolution: string;
}

export const DEVICE_VIEWPORTS: Record<ViewportDevice, DeviceViewportSpec> = {
  desktop: {
    id: 'desktop',
    label: 'Desktop',
    width: 1920,
    height: 1080,
    resolution: '1920×1080'
  },
  tablet: {
    id: 'tablet',
    label: 'Tablet',
    width: 820,
    height: 1180,
    resolution: '820×1180'
  },
  mobile: {
    id: 'mobile',
    label: 'Mobile',
    width: 390,
    height: 844,
    resolution: '390×844'
  }
};

const IFRAME_SRC_DOC = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body style="margin:0;padding:0;background:transparent;overflow-x:hidden;">
    <div id="bc-iframe-root"></div>
  </body>
</html>`;

const IFRAME_RESET_CSS = `
  html, body {
    margin: 0 !important;
    padding: 0 !important;
    background: transparent !important;
    background-image: none !important;
    min-height: 100%;
    overflow-x: hidden;
    -webkit-font-smoothing: antialiased;
  }
  #bc-iframe-root {
    width: 100%;
    min-height: 100%;
  }
`;

function syncHeadStyles(iframeDoc: Document, googleFontsUrl?: string | null) {
  const head = iframeDoc.head;
  if (!head) return;

  // Remove previously synced nodes so updates never duplicate
  head.querySelectorAll('[data-bc-synced="1"]').forEach((el) => el.remove());

  // Copy compiled stylesheets and style tags from parent document
  const parentNodes = document.head.querySelectorAll('link[rel="stylesheet"], style');
  parentNodes.forEach((node) => {
    const clone = node.cloneNode(true) as HTMLElement;
    clone.setAttribute('data-bc-synced', '1');
    head.appendChild(clone);
  });

  // Inject site theme Google Fonts if provided
  if (googleFontsUrl) {
    const fontLink = iframeDoc.createElement('link');
    fontLink.rel = 'stylesheet';
    fontLink.href = googleFontsUrl;
    fontLink.setAttribute('data-bc-synced', '1');
    head.appendChild(fontLink);
  }

  // Always place clean iframe body reset AFTER parent globals.css so platform dark mode never bleeds in
  const resetStyle = iframeDoc.createElement('style');
  resetStyle.setAttribute('data-bc-synced', '1');
  resetStyle.textContent = IFRAME_RESET_CSS;
  head.appendChild(resetStyle);
}

export function ViewportSwitcher({
  value,
  onChange,
  compact = false,
  dark = false
}: {
  value: ViewportDevice;
  onChange: (next: ViewportDevice) => void;
  compact?: boolean;
  dark?: boolean;
}) {
  const items: Array<{ id: ViewportDevice; icon: any; label: string; res: string }> = [
    { id: 'desktop', icon: Monitor, label: 'Desktop', res: DEVICE_VIEWPORTS.desktop.resolution },
    { id: 'tablet', icon: Tablet, label: 'Tablet', res: DEVICE_VIEWPORTS.tablet.resolution },
    { id: 'mobile', icon: Smartphone, label: 'Mobile', res: DEVICE_VIEWPORTS.mobile.resolution }
  ];

  return (
    <div
      className={`inline-flex items-center gap-0.5 rounded-xl p-1 ${
        dark
          ? 'border border-white/15 bg-white/5'
          : 'border border-[var(--border)] bg-[var(--bg)]'
      }`}
    >
      {items.map(({ id, icon: Icon, label, res }) => {
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            title={`${label} (${res})`}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
              active
                ? 'bg-[var(--accent)] text-white shadow-xs'
                : dark
                  ? 'text-white/70 hover:text-white'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            {!compact ? <span className="hidden sm:inline">{label}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

export function ScaledViewportIframe({
  viewport,
  mode = 'monitor',
  fitHeight = false,
  googleFontsUrl = null,
  title = 'Website Preview',
  maxStageHeight,
  minAutoHeight = 160,
  maxAutoHeight = 1400,
  showMetaBar = true,
  className = '',
  children
}: {
  viewport: ViewportDevice;
  /**
   * - `monitor`: True fixed-aspect virtual device monitor (1920x1080 / 820x1180 / 390x844) with
   *   internal vertical scrolling — ideal for full-page previews (Builder, Content Editor, Staging).
   * - `auto-height`: Virtual device width with measured content height — ideal for single block cards.
   */
  mode?: 'monitor' | 'auto-height';
  /** Fit the virtual monitor inside both container width AND container height (prevents double scrollbars). */
  fitHeight?: boolean;
  googleFontsUrl?: string | null;
  title?: string;
  /** Optional max pixel height of the scaled monitor container in `monitor` mode. */
  maxStageHeight?: number;
  minAutoHeight?: number;
  maxAutoHeight?: number;
  showMetaBar?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const spec = DEVICE_VIEWPORTS[viewport];
  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const iframeRef = React.useRef<HTMLIFrameElement | null>(null);
  const [mountNode, setMountNode] = React.useState<HTMLElement | null>(null);
  const [stageSize, setStageSize] = React.useState<{ width: number; height: number }>({
    width: 0,
    height: 0
  });
  const [measuredHeight, setMeasuredHeight] = React.useState<number>(spec.height);

  // Measure outer stage width & height responsively
  React.useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      setStageSize({ width: rect.width, height: rect.height });
    };
    update();

    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Initialize iframe mount node & sync stylesheets
  const initIframe = React.useCallback(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    const doc = iframe.contentDocument;
    if (!doc || !doc.body) return;

    syncHeadStyles(doc, googleFontsUrl);
    let root = doc.getElementById('bc-iframe-root');
    if (!root) {
      root = doc.createElement('div');
      root.id = 'bc-iframe-root';
      doc.body.appendChild(root);
    }
    setMountNode(root);
  }, [googleFontsUrl]);

  // Fallback mount check if iframe already loaded before React attached onLoad
  React.useEffect(() => {
    const iframe = iframeRef.current;
    if (iframe?.contentDocument?.readyState === 'complete') {
      initIframe();
    }
  }, [initIframe]);

  // Keep synced stylesheets up to date when googleFontsUrl or parent <head> changes (HMR)
  React.useEffect(() => {
    const iframe = iframeRef.current;
    const doc = iframe?.contentDocument;
    if (!doc || !mountNode) return;

    syncHeadStyles(doc, googleFontsUrl);

    const observer = new MutationObserver(() => {
      if (iframeRef.current?.contentDocument) {
        syncHeadStyles(iframeRef.current.contentDocument, googleFontsUrl);
      }
    });
    observer.observe(document.head, { childList: true, subtree: false });
    return () => observer.disconnect();
  }, [googleFontsUrl, mountNode]);

  // Measure rendered content height inside iframe when in `auto-height` mode
  React.useEffect(() => {
    if (mode !== 'auto-height' || !mountNode) {
      setMeasuredHeight(spec.height);
      return;
    }

    const measure = () => {
      const h = Math.max(
        mountNode.scrollHeight,
        mountNode.getBoundingClientRect().height
      );
      if (h > 0) {
        setMeasuredHeight(Math.min(maxAutoHeight, Math.max(minAutoHeight, Math.ceil(h))));
      }
    };

    measure();
    const raf = requestAnimationFrame(measure);
    const timer = setTimeout(measure, 180);

    const win = mountNode.ownerDocument.defaultView;
    let ro: ResizeObserver | null = null;
    if (win && 'ResizeObserver' in win) {
      ro = new win.ResizeObserver(measure);
      ro.observe(mountNode);
    }

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      ro?.disconnect();
    };
  }, [mode, mountNode, spec.width, spec.height, minAutoHeight, maxAutoHeight, children]);

  const virtualWidth = spec.width;
  const virtualHeight = mode === 'monitor' ? spec.height : measuredHeight;
  const hasMeasured = stageSize.width > 0;

  // Compute clean scale factor that fits inside available width (and optional max/container height)
  const availWidth = hasMeasured ? stageSize.width : Math.min(800, virtualWidth);
  const widthScale = availWidth / virtualWidth;

  let effectiveMaxHeight = maxStageHeight;
  if (mode === 'monitor' && fitHeight && stageSize.height > 120) {
    const metaOffset = showMetaBar ? 34 : 0;
    const availH = Math.max(240, stageSize.height - metaOffset);
    effectiveMaxHeight = effectiveMaxHeight ? Math.min(effectiveMaxHeight, availH) : availH;
  }

  const heightScale =
    mode === 'monitor' && effectiveMaxHeight && effectiveMaxHeight > 0
      ? effectiveMaxHeight / virtualHeight
      : 1;
  const scale = Math.max(0.15, Math.min(1, widthScale, heightScale));

  const scaledWidth = Math.round(virtualWidth * scale);
  const scaledHeight = Math.round(virtualHeight * scale);
  const zoomPercent = Math.round(scale * 100);

  const frameRadiusClass =
    viewport === 'mobile'
      ? 'rounded-[2rem] ring-[6px] ring-zinc-900/90 dark:ring-zinc-700/90'
      : viewport === 'tablet'
        ? 'rounded-[1.5rem] ring-[5px] ring-zinc-900/85 dark:ring-zinc-700/85'
        : 'rounded-xl border border-[var(--border-strong)]';

  return (
    <div
      ref={stageRef}
      className={`flex w-full flex-col items-center ${fitHeight ? 'h-full justify-center' : ''} ${className}`}
    >
      {showMetaBar ? (
        <div
          className="mb-2 flex items-center justify-between gap-2 text-[11px] text-[var(--ink-subtle)]"
          style={{ width: hasMeasured ? Math.max(220, scaledWidth) : '100%', maxWidth: '100%' }}
        >
          <span className="font-mono-label truncate">
            {spec.label} · {spec.resolution}
          </span>
          <span className="font-mono-label shrink-0 rounded-md bg-[var(--surface)] px-2 py-0.5 text-[10px] text-[var(--ink-muted)]">
            {zoomPercent}%
          </span>
        </div>
      ) : null}

      <div
        className={`relative overflow-hidden bg-white shadow-2xl transition-[width,height,opacity] duration-200 ${frameRadiusClass} ${
          hasMeasured ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          width: scaledWidth,
          height: scaledHeight
        }}
      >
        <iframe
          ref={iframeRef}
          title={title}
          srcDoc={IFRAME_SRC_DOC}
          onLoad={initIframe}
          scrolling={mode === 'monitor' ? 'yes' : 'no'}
          style={{
            width: virtualWidth,
            height: virtualHeight,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            border: 0,
            display: 'block'
          }}
        />
        {mountNode ? createPortal(children, mountNode) : null}
      </div>
    </div>
  );
}

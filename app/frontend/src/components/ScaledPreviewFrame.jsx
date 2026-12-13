import React, { useEffect, useRef, useState } from 'react';

export const PREVIEW_VIEWPORTS = {
  desktop: {
    id: 'desktop',
    label: 'Desktop 1080p',
    width: 1920,
    height: 1080,
    tag: '1920 × 1080 (16:9)'
  },
  tablet: {
    id: 'tablet',
    label: 'Tablet',
    width: 768,
    height: 1024,
    tag: '768 × 1024'
  },
  mobile: {
    id: 'mobile',
    label: 'Mobile',
    width: 390,
    height: 844,
    tag: '390 × 844'
  }
};

/**
 * Renders an iframe at exact native device pixel dimensions (e.g. 1920x1080 16:9
 * or 390x844 mobile) and uniformly scales it down to fit the available container
 * so CSS media queries, typography, and grids match the real device accurately.
 */
export function ScaledPreviewFrame({
  viewport = 'desktop',
  src,
  title = 'Website Preview',
  iframeRef = null,
  iframeKey = '',
  className = '',
  showBadge = true
}) {
  const containerRef = useRef(null);
  const [boxSize, setBoxSize] = useState({ width: 0, height: 0 });

  const vp = PREVIEW_VIEWPORTS[viewport] || PREVIEW_VIEWPORTS.desktop;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const measure = () => {
      // Measure inner client dimensions (excluding outer border) and reserve
      // padding + inner frame border margin so the scaled frame never clips.
      const pad = 28;
      const nextW = Math.max(0, Math.floor(el.clientWidth - pad));
      const nextH = Math.max(0, Math.floor(el.clientHeight - pad));
      setBoxSize((prev) =>
        prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH }
      );
    };

    measure();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const scale =
    boxSize.width > 0 && boxSize.height > 0
      ? Math.min(boxSize.width / vp.width, boxSize.height / vp.height, 1)
      : 0.4;

  const scaledW = Math.floor(vp.width * scale);
  const scaledH = Math.floor(vp.height * scale);
  const pct = Math.round(scale * 100);

  return (
    <div
      ref={containerRef}
      className={`relative h-full w-full overflow-hidden rounded-lg border bg-muted/40 ${className}`}
    >
      {/* Absolutely positioned so the scaled child never alters containerRef's intrinsic size */}
      <div className="absolute inset-0 flex items-center justify-center p-3">
        <div
          className="relative shrink-0 overflow-hidden rounded-md border bg-white shadow-md"
          style={{ width: `${scaledW}px`, height: `${scaledH}px` }}
        >
          <iframe
            ref={iframeRef}
            key={iframeKey || `${src}-${vp.id}`}
            src={src}
            title={title}
            style={{
              width: `${vp.width}px`,
              height: `${vp.height}px`,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
              border: 0,
              display: 'block'
            }}
          />
        </div>
      </div>

      {showBadge && (
        <div className="pointer-events-none absolute bottom-2 right-2 rounded bg-background/90 px-2 py-0.5 font-mono text-[10px] text-muted-foreground shadow-sm ring-1 ring-border">
          {vp.tag} • {pct}%
        </div>
      )}
    </div>
  );
}

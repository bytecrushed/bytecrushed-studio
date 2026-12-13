import React, { useEffect, useRef, useState } from 'react';
import {
  PREVIEW_VIEWPORTS,
  computeScaledPreviewMetrics
} from '@core/preview-system/scaled-preview.js';

export { PREVIEW_VIEWPORTS };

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
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const measure = () => {
      const nextW = el.clientWidth;
      const nextH = el.clientHeight;
      setContainerSize((prev) =>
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

  const { viewport: vp, scale, scaledWidth, scaledHeight, badgeText } = computeScaledPreviewMetrics(
    containerSize.width,
    containerSize.height,
    viewport
  );

  return (
    <div
      ref={containerRef}
      className={`relative h-full w-full overflow-hidden rounded-lg border bg-muted/40 ${className}`}
    >
      {/* Absolutely positioned so the scaled child never alters containerRef's intrinsic size */}
      <div className="absolute inset-0 flex items-center justify-center p-3">
        <div
          className="relative shrink-0 overflow-hidden rounded-md border bg-white shadow-md"
          style={{ width: `${scaledWidth}px`, height: `${scaledHeight}px` }}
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
          {badgeText}
        </div>
      )}
    </div>
  );
}

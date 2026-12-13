export const PREVIEW_VIEWPORTS = {
  desktop: {
    id: 'desktop',
    label: 'Desktop 1080p',
    shortLabel: '1080p',
    width: 1920,
    height: 1080,
    tag: '1920 × 1080 (16:9)'
  },
  tablet: {
    id: 'tablet',
    label: 'Tablet',
    shortLabel: 'Tablet',
    width: 768,
    height: 1024,
    tag: '768 × 1024'
  },
  mobile: {
    id: 'mobile',
    label: 'Mobile',
    shortLabel: 'Mobile',
    width: 390,
    height: 844,
    tag: '390 × 844'
  }
};

export const DEFAULT_PREVIEW_VIEWPORT = 'desktop';
export const PREVIEW_FRAME_PADDING = 28;
export const PREVIEW_FALLBACK_SCALE = 0.4;

export function getPreviewViewport(viewport) {
  return PREVIEW_VIEWPORTS[viewport] || PREVIEW_VIEWPORTS[DEFAULT_PREVIEW_VIEWPORT];
}

export function computeScaledPreviewMetrics(
  containerWidth,
  containerHeight,
  viewport = DEFAULT_PREVIEW_VIEWPORT,
  padding = PREVIEW_FRAME_PADDING
) {
  const vp = getPreviewViewport(viewport);
  const availWidth = Math.max(0, Math.floor((Number(containerWidth) || 0) - padding));
  const availHeight = Math.max(0, Math.floor((Number(containerHeight) || 0) - padding));
  const scale =
    availWidth > 0 && availHeight > 0
      ? Math.min(availWidth / vp.width, availHeight / vp.height, 1)
      : PREVIEW_FALLBACK_SCALE;
  const scaledWidth = Math.floor(vp.width * scale);
  const scaledHeight = Math.floor(vp.height * scale);
  const percent = Math.round(scale * 100);

  return {
    viewport: vp,
    availWidth,
    availHeight,
    scale,
    scaledWidth,
    scaledHeight,
    percent,
    badgeText: `${vp.tag} • ${percent}%`
  };
}

/**
 * Generates the standalone browser runtime for generated Owner Portal sites so
 * they use the exact same viewport definitions and scaling math as Studio's
 * ScaledPreviewFrame component.
 */
export function buildScaledPreviewClientJs() {
  return `(function(global) {
  var VIEWPORTS = ${JSON.stringify(PREVIEW_VIEWPORTS)};
  var DEFAULT_VIEWPORT = ${JSON.stringify(DEFAULT_PREVIEW_VIEWPORT)};
  var DEFAULT_PADDING = ${PREVIEW_FRAME_PADDING};
  var FALLBACK_SCALE = ${PREVIEW_FALLBACK_SCALE};

  function getViewport(name) {
    return VIEWPORTS[name] || VIEWPORTS[DEFAULT_VIEWPORT];
  }

  function computeMetrics(containerWidth, containerHeight, viewport, padding) {
    var vp = getViewport(viewport);
    var pad = typeof padding === 'number' ? padding : DEFAULT_PADDING;
    var availWidth = Math.max(0, Math.floor((Number(containerWidth) || 0) - pad));
    var availHeight = Math.max(0, Math.floor((Number(containerHeight) || 0) - pad));
    var scale = availWidth > 0 && availHeight > 0
      ? Math.min(availWidth / vp.width, availHeight / vp.height, 1)
      : FALLBACK_SCALE;
    var scaledWidth = Math.floor(vp.width * scale);
    var scaledHeight = Math.floor(vp.height * scale);
    var percent = Math.round(scale * 100);
    return {
      viewport: vp,
      availWidth: availWidth,
      availHeight: availHeight,
      scale: scale,
      scaledWidth: scaledWidth,
      scaledHeight: scaledHeight,
      percent: percent,
      badgeText: vp.tag + ' \\u2022 ' + percent + '%'
    };
  }

  function attach(options) {
    var container = options && options.container;
    var stage = options && options.stage;
    var frame = options && options.frame;
    var badge = options && options.badge;
    var onUpdate = options && options.onUpdate;
    var padding = options && typeof options.padding === 'number' ? options.padding : DEFAULT_PADDING;
    var currentViewport = getViewport(options && options.viewport).id;

    function update() {
      if (!container || !stage || !frame) return null;
      var metrics = computeMetrics(container.clientWidth, container.clientHeight, currentViewport, padding);
      stage.style.width = metrics.scaledWidth + 'px';
      stage.style.height = metrics.scaledHeight + 'px';
      frame.style.width = metrics.viewport.width + 'px';
      frame.style.height = metrics.viewport.height + 'px';
      frame.style.transform = 'scale(' + metrics.scale + ')';
      frame.style.transformOrigin = 'top left';
      if (badge) badge.textContent = metrics.badgeText;
      if (typeof onUpdate === 'function') onUpdate(metrics);
      return metrics;
    }

    var ro = null;
    if (typeof ResizeObserver !== 'undefined' && container) {
      ro = new ResizeObserver(update);
      ro.observe(container);
    } else {
      global.addEventListener('resize', update);
    }

    update();

    return {
      setViewport: function(name) {
        currentViewport = getViewport(name).id;
        return update();
      },
      getViewport: function() {
        return currentViewport;
      },
      update: update,
      destroy: function() {
        if (ro) ro.disconnect();
        else global.removeEventListener('resize', update);
      }
    };
  }

  global.bcScaledPreview = {
    VIEWPORTS: VIEWPORTS,
    DEFAULT_VIEWPORT: DEFAULT_VIEWPORT,
    DEFAULT_PADDING: DEFAULT_PADDING,
    getViewport: getViewport,
    computeMetrics: computeMetrics,
    attach: attach
  };
})(window);`;
}

// Shared Owner Portal Application Runtime & UI Primitive Kit
(function(global) {
  var VIEWPORTS = {"desktop":{"id":"desktop","label":"Desktop 1080p","shortLabel":"1080p","width":1920,"height":1080,"tag":"1920 × 1080 (16:9)"},"tablet":{"id":"tablet","label":"Tablet","shortLabel":"Tablet","width":768,"height":1024,"tag":"768 × 1024"},"mobile":{"id":"mobile","label":"Mobile","shortLabel":"Mobile","width":390,"height":844,"tag":"390 × 844"}};
  var DEFAULT_VIEWPORT = "desktop";
  var DEFAULT_PADDING = 28;
  var FALLBACK_SCALE = 0.4;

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
      badgeText: vp.tag + ' \u2022 ' + percent + '%'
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
})(window);

(function() {
  const ICONS = {
    overview: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    pencil: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>',
    settings: '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    media: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
    gallery: '<rect width="16" height="16" x="6" y="2" rx="2"/><path d="M18 22H4a2 2 0 0 1-2-2V6"/><path d="m22 13-1.296-1.296a2.41 2.41 0 0 0-3.408 0L11 18"/><circle cx="12" cy="8" r="2"/>',
    contact: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    login: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    blog: '<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0V5"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6Z"/>',
    booking: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M16 14h.01"/>',
    store: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    events: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/>',
    jobs: '<rect width="20" height="14" x="2" y="6" rx="2"/><path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    page: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
    crop: '<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    chevronLeft: '<path d="m15 18-6-6 6-6"/>',
    arrowUp: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
    arrowDown: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
    apps: '<rect width="7" height="7" x="3" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="14" rx="1.5"/><rect width="7" height="7" x="3" y="14" rx="1.5"/>',
    sidebar: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
    eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
    inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>'
  };

  window.bcIcon = function(name, className) {
    const paths = ICONS[name] || ICONS.page;
    return '<svg class="' + (className || 'bc-icon') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>';
  };

  window.bcEscapeHtml = function(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function(c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  window.bcOwnerFetch = async function(url, method = 'POST', body = null) {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: body ? JSON.stringify(body) : undefined
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  };

  window.bcSitePrefix = (function() {
    const idx = window.location.pathname.indexOf('/manage');
    return idx > 0 ? window.location.pathname.slice(0, idx) : '';
  })();

  window.bcAssetUrl = function(url) {
    if (!url) return url;
    if (/^(https?:|data:|blob:)/i.test(url)) return url;
    const value = url.charAt(0) === '/' ? url : '/' + url;
    const prefix = window.bcSitePrefix || '';
    if (prefix && value.indexOf(prefix + '/') !== 0) return prefix + value;
    return value;
  };

  // --- Portal Light / Dark Theme Controller (independent from public site theme) ---
  function applyPortalTheme(pref) {
    const root = document.documentElement;
    let isDark = false;
    if (pref === 'dark') isDark = true;
    else if (pref === 'light') isDark = false;
    else isDark = root.dataset.studioMode === 'dark';
    root.classList.toggle('op-dark', isDark);
    root.classList.toggle('dark', isDark);
    root.setAttribute('data-op-theme', isDark ? 'dark' : 'light');
    document.querySelectorAll('[data-op-theme-toggle]').forEach(function(btn) {
      btn.innerHTML = window.bcIcon(isDark ? 'sun' : 'moon') + '<span class="op-foot-label">' + (isDark ? 'Light UI' : 'Dark UI') + '</span>';
      btn.setAttribute('title', isDark ? 'Switch portal to light mode' : 'Switch portal to dark mode');
    });
  }
  window.bcTogglePortalTheme = function() {
    const cur = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    const next = cur === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('bc-op-theme', next); } catch (_) {}
    applyPortalTheme(next);
  };
  try {
    applyPortalTheme(localStorage.getItem('bc-op-theme') || 'auto');
  } catch (_) {
    applyPortalTheme('auto');
  }

  // --- Toast Notification Stack ---
  window.bcToast = function(message, type) {
    if (!message) return;
    let stack = document.getElementById('op-toast-stack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'op-toast-stack';
      stack.className = 'op-toast-stack';
      document.body.appendChild(stack);
    }
    const el = document.createElement('div');
    el.className = 'op-toast' + (type === 'error' ? ' op-toast-error' : '');
    el.innerHTML = window.bcIcon(type === 'error' ? 'x' : 'check') + '<span>' + window.bcEscapeHtml(message) + '</span>';
    stack.appendChild(el);
    setTimeout(function() {
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      el.style.transition = 'opacity 160ms ease, transform 160ms ease';
      setTimeout(function() { if (el.parentNode) el.parentNode.removeChild(el); }, 180);
    }, 2600);
  };
  window.bcToast.success = function(msg) { window.bcToast(msg, 'success'); };
  window.bcToast.error = function(msg) { window.bcToast(msg, 'error'); };

  // --- Promise-based Native Confirmation Dialog ---
  window.bcConfirm = function(opts) {
    if (typeof opts === 'string') opts = { title: 'Confirm Action', message: opts };
    opts = opts || {};
    return new Promise(function(resolve) {
      const wrap = document.createElement('div');
      wrap.className = 'op-confirm-backdrop open';
      wrap.innerHTML =
        '<div class="op-confirm-box" role="alertdialog" aria-modal="true">' +
          '<div class="bc-modal-head"><h2>' + window.bcEscapeHtml(opts.title || 'Are you sure?') + '</h2></div>' +
          '<div class="bc-modal-body"><p style="margin:0; font-size:13.5px; color:var(--op-fg-secondary);">' + window.bcEscapeHtml(opts.message || '') + '</p></div>' +
          '<div class="bc-modal-foot">' +
            '<button type="button" class="bc-btn bc-btn-outline" data-cancel>' + window.bcEscapeHtml(opts.cancelText || 'Cancel') + '</button>' +
            '<button type="button" class="bc-btn ' + (opts.danger !== false ? 'bc-btn-danger' : 'bc-btn-primary') + '" data-ok>' + window.bcEscapeHtml(opts.confirmText || 'Confirm') + '</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(wrap);
      function done(result) {
        document.removeEventListener('keydown', onKey);
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
        resolve(result);
      }
      function onKey(e) { if (e.key === 'Escape') done(false); }
      document.addEventListener('keydown', onKey);
      wrap.addEventListener('click', function(e) { if (e.target === wrap) done(false); });
      wrap.querySelector('[data-cancel]').addEventListener('click', function() { done(false); });
      const okBtn = wrap.querySelector('[data-ok]');
      okBtn.addEventListener('click', function() { done(true); });
      okBtn.focus();
    });
  };

  // --- Adaptive Slide-Over Drawer (Desktop/Tablet) & Swipeable Bottom Sheet (Phone) ---
  let activeDrawerCloseCb = null;
  function ensureDrawerDom() {
    let backdrop = document.getElementById('op-global-drawer-backdrop');
    let drawer = document.getElementById('op-global-drawer');
    if (!drawer) {
      backdrop = document.createElement('div');
      backdrop.id = 'op-global-drawer-backdrop';
      backdrop.className = 'op-drawer-backdrop';
      drawer = document.createElement('aside');
      drawer.id = 'op-global-drawer';
      drawer.className = 'op-drawer';
      drawer.setAttribute('role', 'dialog');
      drawer.setAttribute('aria-modal', 'true');
      drawer.innerHTML =
        '<div class="op-drawer-handle" data-drawer-handle></div>' +
        '<div class="op-drawer-head">' +
          '<div style="min-width:0;"><h2 class="op-drawer-title" id="op-drawer-title"></h2><p class="op-drawer-sub" id="op-drawer-sub"></p></div>' +
          '<button type="button" class="op-icon-btn" data-drawer-close aria-label="Close">' + window.bcIcon('x') + '</button>' +
        '</div>' +
        '<div class="op-drawer-body" id="op-drawer-body"></div>' +
        '<div class="op-drawer-foot" id="op-drawer-foot"></div>';
      document.body.appendChild(backdrop);
      document.body.appendChild(drawer);
      backdrop.addEventListener('click', function() { window.bcDrawer.close(); });
      drawer.querySelector('[data-drawer-close]').addEventListener('click', function() { window.bcDrawer.close(); });

      // Touch drag-down to dismiss on phone handle
      const handle = drawer.querySelector('[data-drawer-handle]');
      let startY = null;
      handle.addEventListener('pointerdown', function(e) {
        startY = e.clientY;
        handle.setPointerCapture(e.pointerId);
      });
      handle.addEventListener('pointermove', function(e) {
        if (startY === null) return;
        const dy = Math.max(0, e.clientY - startY);
        drawer.style.transform = 'translateY(' + dy + 'px)';
      });
      handle.addEventListener('pointerup', function(e) {
        if (startY === null) return;
        const dy = e.clientY - startY;
        startY = null;
        drawer.style.transform = '';
        if (dy > 72) window.bcDrawer.close();
      });
    }
    return { backdrop, drawer };
  }

  window.bcDrawer = {
    open: function(opts) {
      opts = opts || {};
      const dom = ensureDrawerDom();
      activeDrawerCloseCb = typeof opts.onClose === 'function' ? opts.onClose : null;
      dom.drawer.classList.toggle('op-drawer-lg', opts.size === 'lg');
      document.getElementById('op-drawer-title').textContent = opts.title || '';
      const subEl = document.getElementById('op-drawer-sub');
      subEl.textContent = opts.subtitle || '';
      subEl.style.display = opts.subtitle ? '' : 'none';
      const bodyEl = document.getElementById('op-drawer-body');
      const footEl = document.getElementById('op-drawer-foot');
      bodyEl.innerHTML = opts.html || '';
      footEl.innerHTML = opts.footerHtml || '';
      requestAnimationFrame(function() {
        dom.backdrop.classList.add('open');
        dom.drawer.classList.add('open');
      });
      window.bcWireImageSlots(bodyEl);
      if (typeof opts.onMount === 'function') opts.onMount(bodyEl, footEl, dom.drawer);
      return dom.drawer;
    },
    close: function() {
      const backdrop = document.getElementById('op-global-drawer-backdrop');
      const drawer = document.getElementById('op-global-drawer');
      if (backdrop) backdrop.classList.remove('open');
      if (drawer) drawer.classList.remove('open');
      if (activeDrawerCloseCb) {
        const cb = activeDrawerCloseCb;
        activeDrawerCloseCb = null;
        cb();
      }
    }
  };

  // --- Contextual Topbar & Mobile Segmented Tabs Mounter ---
  window.bcMountTopbar = function(cfg) {
    cfg = cfg || {};
    const desktopTabs = document.getElementById('op-topbar-tabs');
    const desktopSep = document.getElementById('op-topbar-sep');
    const mobileTabs = document.getElementById('op-mobile-tabs');
    const desktopActions = document.getElementById('op-topbar-actions');
    const mobileActions = document.getElementById('op-mobile-actions');

    const tabs = Array.isArray(cfg.tabs) ? cfg.tabs : [];
    const params = new URLSearchParams(window.location.search);
    let currentTab = cfg.activeTab || params.get('tab') || (tabs[0] && tabs[0].id) || '';
    if (tabs.length && !tabs.some(function(t) { return t.id === currentTab; })) {
      currentTab = tabs[0].id;
    }

    function renderTabs() {
      const html = tabs.map(function(t) {
        const active = t.id === currentTab ? ' active' : '';
        const countHtml = t.count !== undefined && t.count !== null && t.count !== ''
          ? '<span class="op-seg-count">' + window.bcEscapeHtml(t.count) + '</span>'
          : '';
        return '<button type="button" class="op-seg-tab' + active + '" data-op-tab="' + window.bcEscapeHtml(t.id) + '">' +
          (t.icon ? window.bcIcon(t.icon) : '') +
          '<span>' + window.bcEscapeHtml(t.label) + '</span>' +
          countHtml +
        '</button>';
      }).join('');
      if (desktopTabs) desktopTabs.innerHTML = html;
      if (desktopSep) desktopSep.style.display = tabs.length ? '' : 'none';
      if (mobileTabs) mobileTabs.innerHTML = html;
      document.querySelectorAll('[data-op-tab-panel]').forEach(function(panel) {
        panel.style.display = panel.getAttribute('data-op-tab-panel') === currentTab ? '' : 'none';
      });
    }

    function setTab(nextId, pushUrl) {
      currentTab = nextId;
      if (pushUrl !== false) {
        try {
          const u = new URL(window.location.href);
          u.searchParams.set('tab', nextId);
          window.history.replaceState({}, '', u.toString());
        } catch (_) {}
      }
      renderTabs();
      if (typeof cfg.onTabChange === 'function') cfg.onTabChange(nextId);
    }

    function onTabClick(e) {
      const btn = e.target.closest('[data-op-tab]');
      if (!btn) return;
      setTab(btn.getAttribute('data-op-tab'), true);
    }
    if (desktopTabs) desktopTabs.onclick = onTabClick;
    if (mobileTabs) mobileTabs.onclick = onTabClick;

    if (desktopActions && cfg.actionsHtml !== undefined) desktopActions.innerHTML = cfg.actionsHtml;
    if (mobileActions && (cfg.mobileActionsHtml !== undefined || cfg.actionsHtml !== undefined)) {
      mobileActions.innerHTML = cfg.mobileActionsHtml !== undefined ? cfg.mobileActionsHtml : cfg.actionsHtml;
    }

    if (tabs.length) setTab(currentTab, false);
    return {
      getTab: function() { return currentTab; },
      setTab: setTab,
      updateCount: function(tabId, count) {
        const found = tabs.find(function(t) { return t.id === tabId; });
        if (found) { found.count = count; renderTabs(); }
      }
    };
  };

  // --- Image Compression & Upload ---
  window.bcCompressImage = function(file, maxDim = 1800, quality = 0.85) {
    return new Promise(function(resolve, reject) {
      if (!file || !file.type || file.type.indexOf('image/') !== 0) {
        reject(new Error('Please choose an image file'));
        return;
      }
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      img.onload = function() {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(objectUrl);
        const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        resolve({ dataUrl: canvas.toDataURL(type, quality), name: file.name });
      };
      img.onerror = function() {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Could not read image'));
      };
      img.src = objectUrl;
    });
  };

  window.bcMediaSaveDataUrl = async function(dataUrl, name) {
    const res = await window.bcOwnerFetch('/api/owner/media', 'POST', {
      dataUrl,
      name: name || 'image'
    });
    return res.item;
  };

  window.bcMediaUpload = async function(file, customName) {
    const compressed = await window.bcCompressImage(file);
    return window.bcMediaSaveDataUrl(compressed.dataUrl, customName || compressed.name);
  };

  // --- Touch-Friendly Image Cropper ---
  window.bcOpenImageEditor = function(options) {
    options = options || {};
    const srcUrl = options.url || '';
    const baseName = options.name || 'image';
    if (!srcUrl) return;

    let rotation = 0;
    let flipX = false;
    let flipY = false;
    let crop = { x: 0, y: 0, w: 1, h: 1 };
    let dragStart = null;
    let loaded = false;
    const img = new Image();

    const root = document.createElement('div');
    root.className = 'bc-image-editor';
    root.innerHTML =
      '<div class="bc-image-editor-dialog" role="dialog" aria-modal="true">' +
        '<div class="bc-media-dialog-head"><h3>Crop &amp; Adjust Image</h3><button type="button" class="op-icon-btn" data-close aria-label="Close">' + window.bcIcon('x') + '</button></div>' +
        '<div class="bc-image-editor-body">' +
          '<div class="bc-image-editor-toolbar">' +
            '<button type="button" class="bc-btn bc-btn-outline bc-btn-sm" data-rotate="-90">↺ Rotate Left</button>' +
            '<button type="button" class="bc-btn bc-btn-outline bc-btn-sm" data-rotate="90">↻ Rotate Right</button>' +
            '<button type="button" class="bc-btn bc-btn-outline bc-btn-sm" data-flip="x">⇆ Flip H</button>' +
            '<button type="button" class="bc-btn bc-btn-outline bc-btn-sm" data-flip="y">⇅ Flip V</button>' +
            '<button type="button" class="bc-btn bc-btn-ghost bc-btn-sm" data-reset>Reset Crop</button>' +
            '<span class="bc-muted" style="font-size:12px; margin-left:auto;">Drag across image to crop</span>' +
          '</div>' +
          '<div class="bc-image-editor-stage" data-stage>' +
            '<canvas data-canvas></canvas>' +
            '<div class="bc-image-editor-crop" data-crop></div>' +
          '</div>' +
          '<div class="bc-image-editor-status" data-status></div>' +
        '</div>' +
        '<div class="bc-media-dialog-actions">' +
          '<button type="button" class="bc-btn bc-btn-outline" data-cancel>Cancel</button>' +
          '<button type="button" class="bc-btn bc-btn-primary" data-save>Save Edited Copy</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(root);

    const canvas = root.querySelector('[data-canvas]');
    const cropEl = root.querySelector('[data-crop]');
    const stage = root.querySelector('[data-stage]');
    const statusEl = root.querySelector('[data-status]');
    const saveBtn = root.querySelector('[data-save]');

    function setStatus(text) { statusEl.textContent = text || ''; }
    function close() { if (root.parentNode) root.parentNode.removeChild(root); }
    function orientedSize() {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      return (rotation % 180 === 0) ? { w, h } : { w: h, h: w };
    }
    function positionCrop() {
      cropEl.style.left = (crop.x * canvas.width) + 'px';
      cropEl.style.top = (crop.y * canvas.height) + 'px';
      cropEl.style.width = (crop.w * canvas.width) + 'px';
      cropEl.style.height = (crop.h * canvas.height) + 'px';
    }
    function draw() {
      if (!loaded) return;
      const os = orientedSize();
      const maxW = Math.min(860, Math.max(280, root.clientWidth - 64));
      const maxH = Math.min(500, Math.max(240, window.innerHeight - 250));
      const scale = Math.min(maxW / os.w, maxH / os.h, 1);
      const cw = Math.max(1, Math.round(os.w * scale));
      const ch = Math.max(1, Math.round(os.h * scale));
      canvas.width = cw;
      canvas.height = ch;
      canvas.style.width = cw + 'px';
      canvas.style.height = ch + 'px';
      const ctx = canvas.getContext('2d');
      ctx.save();
      ctx.clearRect(0, 0, cw, ch);
      ctx.translate(cw / 2, ch / 2);
      ctx.rotate(rotation * Math.PI / 180);
      ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
      const dw = (rotation % 180 === 0) ? cw : ch;
      const dh = (rotation % 180 === 0) ? ch : cw;
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
      positionCrop();
    }
    function resetCrop() { crop = { x: 0, y: 0, w: 1, h: 1 }; positionCrop(); }
    function rotate(delta) { rotation = (rotation + delta + 360) % 360; resetCrop(); draw(); }
    function flip(axis) { if (axis === 'x') flipX = !flipX; else flipY = !flipY; draw(); }
    function pointFromEvent(e) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
        y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
      };
    }
    function renderOutput() {
      const os = orientedSize();
      const full = document.createElement('canvas');
      full.width = os.w;
      full.height = os.h;
      const ctx = full.getContext('2d');
      ctx.translate(os.w / 2, os.h / 2);
      ctx.rotate(rotation * Math.PI / 180);
      ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
      const dw = (rotation % 180 === 0) ? os.w : os.h;
      const dh = (rotation % 180 === 0) ? os.h : os.w;
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
      const sx = Math.round(crop.x * os.w);
      const sy = Math.round(crop.y * os.h);
      const sw = Math.max(1, Math.round(crop.w * os.w));
      const sh = Math.max(1, Math.round(crop.h * os.h));
      const out = document.createElement('canvas');
      out.width = sw;
      out.height = sh;
      out.getContext('2d').drawImage(full, sx, sy, sw, sh, 0, 0, sw, sh);
      return out.toDataURL('image/jpeg', 0.9);
    }

    root.querySelector('[data-close]').addEventListener('click', close);
    root.querySelector('[data-cancel]').addEventListener('click', close);
    root.addEventListener('click', function(e) { if (e.target === root) close(); });
    root.querySelectorAll('[data-rotate]').forEach(function(btn) {
      btn.addEventListener('click', function() { rotate(Number(btn.getAttribute('data-rotate'))); });
    });
    root.querySelectorAll('[data-flip]').forEach(function(btn) {
      btn.addEventListener('click', function() { flip(btn.getAttribute('data-flip')); });
    });
    root.querySelector('[data-reset]').addEventListener('click', resetCrop);

    stage.addEventListener('pointerdown', function(e) {
      if (e.target.closest('button, input')) return;
      e.preventDefault();
      dragStart = pointFromEvent(e);
      crop = { x: dragStart.x, y: dragStart.y, w: 0, h: 0 };
      positionCrop();
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', function(e) {
      if (!dragStart) return;
      const p = pointFromEvent(e);
      const x = Math.min(dragStart.x, p.x);
      const y = Math.min(dragStart.y, p.y);
      crop = { x, y, w: Math.abs(p.x - dragStart.x), h: Math.abs(p.y - dragStart.y) };
      positionCrop();
    });
    stage.addEventListener('pointerup', function() {
      if (!dragStart) return;
      dragStart = null;
      if (crop.w < 0.02 || crop.h < 0.02) resetCrop();
    });

    saveBtn.addEventListener('click', async function() {
      if (!loaded) return;
      saveBtn.disabled = true;
      setStatus('Saving...');
      try {
        const dataUrl = renderOutput();
        const name = String(baseName).replace(/\.[^.]+$/, '') + '-edited.jpg';
        const item = await window.bcMediaSaveDataUrl(dataUrl, name);
        window.bcToast('Edited image saved to Media');
        if (typeof options.onSaved === 'function') options.onSaved(item);
        close();
      } catch (err) {
        setStatus(err.message || 'Could not save image');
        saveBtn.disabled = false;
      }
    });

    img.onload = function() { loaded = true; resetCrop(); draw(); };
    img.onerror = function() { setStatus('Could not load image'); };
    img.src = srcUrl;
  };

  // --- Global Media Picker Modal / Sheet (My Media + Upload + Free Stock Photos + Cropper) ---
  window.bcOpenMediaPicker = function(opts) {
    opts = opts || {};
    let selectedUrl = opts.currentUrl || '';
    let selectedName = '';
    let mediaItems = [];
    let stockResults = [];
    let selectedStockIdx = -1;
    let stockImporting = false;
    const esc = window.bcEscapeHtml;

    const modal = document.createElement('div');
    modal.className = 'bc-media-modal';
    modal.innerHTML =
      '<div class="bc-media-dialog" role="dialog" aria-modal="true">' +
        '<div class="bc-media-dialog-head">' +
          '<h3>' + esc(opts.title || 'Choose Image') + '</h3>' +
          '<button type="button" class="op-icon-btn" data-mp-close aria-label="Close">' + window.bcIcon('x') + '</button>' +
        '</div>' +
        '<div class="bc-media-dialog-body">' +
          '<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">' +
            '<div class="bc-media-tabs" role="tablist">' +
              '<button type="button" class="bc-media-tab active" data-mp-tab="library">Media Library</button>' +
              '<button type="button" class="bc-media-tab" data-mp-tab="stock">Free Stock Photos</button>' +
            '</div>' +
            '<label class="bc-btn bc-btn-primary bc-btn-sm" style="cursor:pointer;">' + window.bcIcon('upload') + '<span>Upload Image</span><input type="file" accept="image/*" data-mp-upload style="display:none;" /></label>' +
          '</div>' +
          '<div data-mp-panel="library" style="display:flex; flex-direction:column; gap:10px;">' +
            '<div class="bc-media-toolbar">' +
              '<input class="bc-input" data-mp-search placeholder="Search your media..." />' +
              '<input class="bc-input" data-mp-url placeholder="Or paste external image URL..." value="' + esc(selectedUrl) + '" />' +
            '</div>' +
            '<div class="bc-media-grid" data-mp-grid></div>' +
          '</div>' +
          '<div data-mp-panel="stock" style="display:none; flex-direction:column; gap:10px;">' +
            '<div class="bc-media-toolbar">' +
              '<input class="bc-input" data-mp-stock-q placeholder="Search commercial-ready stock photos (e.g. architecture, studio, cafe)..." />' +
              '<button type="button" class="bc-btn bc-btn-primary" data-mp-stock-go>Search</button>' +
            '</div>' +
            '<p class="bc-media-note">Powered by Openverse (commercial-use &amp; modifiable licences).</p>' +
            '<div class="bc-media-status" data-mp-stock-status></div>' +
            '<div class="bc-media-grid" data-mp-stock-grid></div>' +
          '</div>' +
        '</div>' +
        '<div class="bc-media-dialog-actions">' +
          '<button type="button" class="bc-btn bc-btn-outline" data-mp-crop style="margin-right:auto;" disabled>' + window.bcIcon('crop') + '<span>Crop</span></button>' +
          '<button type="button" class="bc-btn bc-btn-outline" data-mp-cancel>Cancel</button>' +
          '<button type="button" class="bc-btn bc-btn-primary" data-mp-apply disabled>Use Selected Image</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);

    const gridEl = modal.querySelector('[data-mp-grid]');
    const searchEl = modal.querySelector('[data-mp-search]');
    const urlEl = modal.querySelector('[data-mp-url]');
    const applyBtn = modal.querySelector('[data-mp-apply]');
    const cropBtn = modal.querySelector('[data-mp-crop]');
    const stockQ = modal.querySelector('[data-mp-stock-q]');
    const stockGo = modal.querySelector('[data-mp-stock-go]');
    const stockStatus = modal.querySelector('[data-mp-stock-status]');
    const stockGrid = modal.querySelector('[data-mp-stock-grid]');

    function close() { if (modal.parentNode) modal.parentNode.removeChild(modal); }
    function syncButtons() {
      applyBtn.disabled = !selectedUrl || stockImporting;
      cropBtn.disabled = !selectedUrl || /^https?:/i.test(selectedUrl);
    }
    function selectItem(url, name) {
      selectedUrl = String(url || '').trim();
      selectedName = name || selectedName || '';
      urlEl.value = selectedUrl;
      syncButtons();
    }
    function renderLibrary() {
      const q = String(searchEl.value || '').trim().toLowerCase();
      const filtered = mediaItems.filter(function(item) {
        if (!q) return true;
        return (item.name || '').toLowerCase().includes(q) || (item.alt || '').toLowerCase().includes(q);
      });
      if (!filtered.length) {
        gridEl.innerHTML = '<div class="op-empty" style="grid-column:1/-1; padding:24px;"><p>No images found. Upload an image or search Free Stock Photos.</p></div>';
        return;
      }
      gridEl.innerHTML = filtered.map(function(item) {
        const sel = item.url === selectedUrl ? ' selected' : '';
        const meta = item.source === 'placeholder' ? 'Built-in' : (item.source === 'site' ? 'Site asset' : (item.creator || 'Uploaded'));
        return '<button type="button" class="bc-media-pick' + sel + '" data-pick-url="' + esc(item.url) + '" data-pick-name="' + esc(item.name || '') + '">' +
          '<span class="bc-media-pick-thumb"><img src="' + esc(window.bcAssetUrl(item.url)) + '" alt="' + esc(item.alt || '') + '" loading="lazy" /></span>' +
          '<span class="bc-media-pick-name">' + esc(item.name || 'Image') + '</span>' +
          '<span class="bc-stock-meta">' + esc(meta) + '</span>' +
        '</button>';
      }).join('');
    }

    async function loadLibrary() {
      gridEl.innerHTML = '<p class="bc-muted" style="grid-column:1/-1;">Loading media...</p>';
      try {
        const res = await fetch('/api/owner/media');
        const data = await res.json();
        mediaItems = data.media || [];
        renderLibrary();
      } catch (_) {
        gridEl.innerHTML = '<p class="bc-muted" style="grid-column:1/-1;">Could not load media library.</p>';
      }
    }

    function renderStock() {
      stockGrid.innerHTML = stockResults.map(function(item, idx) {
        const thumb = item.thumbnail || item.url || '';
        const sel = idx === selectedStockIdx ? ' selected' : '';
        return '<button type="button" class="bc-media-pick' + sel + '" data-sidx="' + idx + '" ' + (stockImporting ? 'disabled' : '') + '>' +
          '<span class="bc-media-pick-thumb"><img src="' + esc(thumb) + '" alt="' + esc(item.title || '') + '" loading="lazy" /></span>' +
          '<span class="bc-media-pick-name">' + esc(item.title || 'Untitled') + '</span>' +
          '<span class="bc-stock-meta">' + esc(item.creator || 'Creator') + '</span>' +
        '</button>';
      }).join('');
    }

    async function searchStock() {
      const q = String(stockQ.value || '').trim();
      if (!q) { stockQ.focus(); return; }
      stockGo.disabled = true;
      stockStatus.textContent = 'Searching Openverse...';
      stockStatus.setAttribute('data-state', 'loading');
      try {
        const res = await fetch('https://api.openverse.org/v1/images/?q=' + encodeURIComponent(q) + '&page_size=12&license_type=commercial,modification&mature=false');
        const data = await res.json();
        stockResults = (data.results || []).filter(function(i) { return i && (i.thumbnail || i.url); });
        renderStock();
        stockStatus.textContent = stockResults.length ? 'Tap a photo to import it into your site media.' : 'No stock photos matched.';
        stockStatus.setAttribute('data-state', '');
      } catch (_) {
        stockStatus.textContent = 'Could not connect to Openverse.';
        stockStatus.setAttribute('data-state', 'error');
      } finally {
        stockGo.disabled = false;
      }
    }

    modal.querySelectorAll('[data-mp-tab]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        const tab = btn.getAttribute('data-mp-tab');
        modal.querySelectorAll('[data-mp-tab]').forEach(function(b) { b.classList.toggle('active', b === btn); });
        modal.querySelector('[data-mp-panel="library"]').style.display = tab === 'stock' ? 'none' : 'flex';
        modal.querySelector('[data-mp-panel="stock"]').style.display = tab === 'stock' ? 'flex' : 'none';
        if (tab === 'stock') stockQ.focus();
      });
    });

    modal.addEventListener('click', function(e) { if (e.target === modal) close(); });
    modal.querySelector('[data-mp-close]').addEventListener('click', close);
    modal.querySelector('[data-mp-cancel]').addEventListener('click', close);
    searchEl.addEventListener('input', renderLibrary);
    urlEl.addEventListener('input', function() { selectItem(urlEl.value, ''); renderLibrary(); });

    gridEl.addEventListener('click', function(e) {
      const card = e.target.closest('[data-pick-url]');
      if (!card) return;
      selectItem(card.getAttribute('data-pick-url'), card.getAttribute('data-pick-name'));
      renderLibrary();
    });

    modal.querySelector('[data-mp-upload]').addEventListener('change', async function(e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const item = await window.bcMediaUpload(file);
        mediaItems.unshift(item);
        selectItem(item.url, item.name);
        renderLibrary();
        window.bcToast('Image uploaded');
      } catch (err) {
        window.bcToast.error(err.message || 'Upload failed');
      }
      e.target.value = '';
    });

    stockGo.addEventListener('click', searchStock);
    stockQ.addEventListener('keydown', function(e) { if (e.key === 'Enter') { e.preventDefault(); searchStock(); } });
    stockGrid.addEventListener('click', async function(e) {
      const card = e.target.closest('[data-sidx]');
      if (!card || stockImporting) return;
      const idx = Number(card.getAttribute('data-sidx'));
      const item = stockResults[idx];
      if (!item) return;
      selectedStockIdx = idx;
      stockImporting = true;
      syncButtons();
      renderStock();
      stockStatus.textContent = 'Importing photo...';
      stockStatus.setAttribute('data-state', 'loading');
      try {
        const res = await window.bcOwnerFetch('/api/owner/media/import', 'POST', {
          url: item.url,
          name: item.title || 'Stock photo',
          creator: item.creator || '',
          attribution: item.attribution || '',
          sourceUrl: item.foreign_landing_url || '',
          license: [item.license, item.license_version].filter(Boolean).join(' ')
        });
        mediaItems.unshift(res.item);
        selectItem(res.item.url, res.item.name);
        renderLibrary();
        stockStatus.textContent = 'Imported! Click "Use Selected Image" below.';
        stockStatus.setAttribute('data-state', '');
      } catch (err) {
        stockStatus.textContent = err.message || 'Could not import photo.';
        stockStatus.setAttribute('data-state', 'error');
      } finally {
        stockImporting = false;
        syncButtons();
        renderStock();
      }
    });

    cropBtn.addEventListener('click', function() {
      if (!selectedUrl || /^https?:/i.test(selectedUrl)) return;
      window.bcOpenImageEditor({
        url: window.bcAssetUrl(selectedUrl),
        name: selectedName || 'image',
        onSaved: function(item) {
          mediaItems.unshift(item);
          selectItem(item.url, item.name);
          renderLibrary();
        }
      });
    });

    applyBtn.addEventListener('click', function() {
      if (!selectedUrl) return;
      if (typeof opts.onSelect === 'function') {
        opts.onSelect({ url: selectedUrl, name: selectedName || 'Image', alt: selectedName || 'Website image' });
      }
      close();
    });

    syncButtons();
    loadLibrary();
  };

  // --- Declarative Visual Image Slot Component Helper ---
  window.bcRenderImageSlot = function(opts) {
    opts = opts || {};
    const id = opts.id || ('slot-' + Math.random().toString(36).slice(2, 8));
    const url = opts.url || '';
    const label = opts.label || 'Image';
    const ratio = opts.ratio || '16 / 9';
    const inputName = opts.name || '';
    const esc = window.bcEscapeHtml;
    return (
      '<div class="op-img-slot" data-bc-img-slot="' + esc(id) + '">' +
        '<input type="hidden" data-slot-input ' + (inputName ? 'name="' + esc(inputName) + '"' : '') + ' id="' + esc(id) + '" value="' + esc(url) + '" />' +
        '<div class="op-img-slot-preview" data-slot-pick style="aspect-ratio:' + esc(ratio) + ';">' +
          (url
            ? '<img src="' + esc(window.bcAssetUrl(url)) + '" alt="' + esc(label) + '" />'
            : '<div class="op-img-slot-empty">' + window.bcIcon('media') + '<span>Choose or upload ' + esc(label.toLowerCase()) + '</span></div>') +
        '</div>' +
        '<div class="op-img-slot-bar">' +
          '<span class="op-img-slot-label">' + esc(label) + '</span>' +
          '<div class="op-img-slot-actions">' +
            '<button type="button" class="bc-btn bc-btn-outline bc-btn-sm" data-slot-pick>' + (url ? 'Replace' : 'Browse') + '</button>' +
            '<button type="button" class="bc-btn bc-btn-ghost bc-btn-sm" data-slot-crop style="' + (url && !/^https?:/i.test(url) ? '' : 'display:none;') + '">Crop</button>' +
            '<button type="button" class="bc-btn bc-btn-ghost bc-btn-sm" data-slot-clear style="' + (url ? '' : 'display:none;') + '">Remove</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  };

  window.bcWireImageSlots = function(root) {
    const scope = root || document;
    scope.querySelectorAll('[data-bc-img-slot]').forEach(function(slot) {
      if (slot.dataset.wired === '1') return;
      slot.dataset.wired = '1';
      const input = slot.querySelector('[data-slot-input]');
      const preview = slot.querySelector('.op-img-slot-preview');
      const label = (slot.querySelector('.op-img-slot-label') || {}).textContent || 'Image';
      const cropBtn = slot.querySelector('[data-slot-crop]');
      const clearBtn = slot.querySelector('[data-slot-clear]');
      const browseBtn = slot.querySelector('.op-img-slot-bar [data-slot-pick]');

      function setUrl(nextUrl) {
        const val = String(nextUrl || '').trim();
        input.value = val;
        if (val) {
          preview.innerHTML = '<img src="' + window.bcEscapeHtml(window.bcAssetUrl(val)) + '" alt="' + window.bcEscapeHtml(label) + '" />';
          if (browseBtn) browseBtn.textContent = 'Replace';
          if (clearBtn) clearBtn.style.display = '';
          if (cropBtn) cropBtn.style.display = /^https?:/i.test(val) ? 'none' : '';
        } else {
          preview.innerHTML = '<div class="op-img-slot-empty">' + window.bcIcon('media') + '<span>Choose or upload ' + window.bcEscapeHtml(label.toLowerCase()) + '</span></div>';
          if (browseBtn) browseBtn.textContent = 'Browse';
          if (clearBtn) clearBtn.style.display = 'none';
          if (cropBtn) cropBtn.style.display = 'none';
        }
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }

      slot.querySelectorAll('[data-slot-pick]').forEach(function(el) {
        el.addEventListener('click', function() {
          window.bcOpenMediaPicker({
            title: 'Select ' + label,
            currentUrl: input.value,
            onSelect: function(picked) { setUrl(picked.url); }
          });
        });
      });
      if (cropBtn) {
        cropBtn.addEventListener('click', function() {
          if (!input.value) return;
          window.bcOpenImageEditor({
            url: window.bcAssetUrl(input.value),
            name: label,
            onSaved: function(item) { setUrl(item.url); }
          });
        });
      }
      if (clearBtn) {
        clearBtn.addEventListener('click', function() { setUrl(''); });
      }
    });
  };

  // --- App Shell Interactions: Rail Collapse, Tablet Overlay, Launcher Sheet, Command Palette ---
  document.addEventListener('DOMContentLoaded', function() {
    window.bcWireImageSlots(document);

    const app = document.getElementById('op-app');
    if (app) {
      try {
        if (localStorage.getItem('bc-op-rail') === 'collapsed' && window.innerWidth >= 1120) {
          app.classList.add('op-rail-collapsed');
        }
      } catch (_) {}

      document.querySelectorAll('[data-op-rail-toggle]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          if (window.innerWidth >= 768 && window.innerWidth < 1120) {
            app.classList.toggle('op-tablet-drawer-open');
          } else {
            const collapsed = app.classList.toggle('op-rail-collapsed');
            try { localStorage.setItem('bc-op-rail', collapsed ? 'collapsed' : 'expanded'); } catch (_) {}
          }
        });
      });

      const railBackdrop = document.getElementById('op-rail-backdrop');
      if (railBackdrop) {
        railBackdrop.addEventListener('click', function() {
          app.classList.remove('op-tablet-drawer-open');
        });
      }
    }

    document.querySelectorAll('[data-op-theme-toggle]').forEach(function(btn) {
      btn.addEventListener('click', window.bcTogglePortalTheme);
    });

    // Phone "Modules" Squircle App Launcher Sheet
    document.querySelectorAll('[data-op-open-launcher]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        const tpl = document.getElementById('op-launcher-template');
        if (!tpl) return;
        window.bcDrawer.open({
          title: 'Workspace & Modules',
          subtitle: 'Jump to any tool or site module',
          html: tpl.innerHTML,
          onMount: function(body) {
            const themeBtn = body.querySelector('[data-op-launcher-theme]');
            if (themeBtn) themeBtn.addEventListener('click', window.bcTogglePortalTheme);
          }
        });
      });
    });

    // Command Palette (⌘K / Ctrl+K)
    const cmdBackdrop = document.getElementById('op-cmd-backdrop');
    const cmdInput = document.getElementById('op-cmd-input');
    const cmdList = document.getElementById('op-cmd-list');
    const cmdItems = Array.isArray(window.__OP_COMMANDS) ? window.__OP_COMMANDS : [];
    let cmdIdx = 0;

    function filteredCommands() {
      const q = String((cmdInput && cmdInput.value) || '').trim().toLowerCase();
      if (!q) return cmdItems;
      return cmdItems.filter(function(c) {
        return (c.label + ' ' + (c.group || '') + ' ' + (c.keywords || '')).toLowerCase().includes(q);
      });
    }

    function renderCommands() {
      if (!cmdList) return;
      const list = filteredCommands();
      if (cmdIdx >= list.length) cmdIdx = 0;
      if (!list.length) {
        cmdList.innerHTML = '<div class="op-empty" style="padding:20px;"><p>No matching commands</p></div>';
        return;
      }
      cmdList.innerHTML = list.map(function(c, i) {
        return '<button type="button" class="op-cmd-item' + (i === cmdIdx ? ' active' : '') + '" data-cidx="' + i + '">' +
          '<span class="op-cmd-item-left">' + window.bcIcon(c.icon || 'page') + '<span>' + window.bcEscapeHtml(c.label) + '</span></span>' +
          '<span class="op-cmd-item-group">' + window.bcEscapeHtml(c.group || '') + '</span>' +
        '</button>';
      }).join('');
    }

    function runCommand(cmd) {
      if (!cmd) return;
      closeCmd();
      if (cmd.action === 'theme') { window.bcTogglePortalTheme(); return; }
      if (cmd.href) {
        const prefix = window.bcSitePrefix || '';
        const target = cmd.href.startsWith('/') && prefix && !cmd.href.startsWith(prefix + '/') ? prefix + cmd.href : cmd.href;
        if (cmd.external) window.open(target, '_blank', 'noopener');
        else window.location.href = target;
      }
    }

    function openCmd() {
      if (!cmdBackdrop) return;
      cmdBackdrop.classList.add('open');
      cmdInput.value = '';
      cmdIdx = 0;
      renderCommands();
      setTimeout(function() { cmdInput.focus(); }, 20);
    }
    function closeCmd() {
      if (cmdBackdrop) cmdBackdrop.classList.remove('open');
    }

    document.querySelectorAll('[data-op-cmd-open]').forEach(function(btn) {
      btn.addEventListener('click', openCmd);
    });
    if (cmdBackdrop) {
      cmdBackdrop.addEventListener('click', function(e) { if (e.target === cmdBackdrop) closeCmd(); });
      cmdInput.addEventListener('input', function() { cmdIdx = 0; renderCommands(); });
      cmdInput.addEventListener('keydown', function(e) {
        const list = filteredCommands();
        if (e.key === 'ArrowDown') { e.preventDefault(); cmdIdx = (cmdIdx + 1) % Math.max(1, list.length); renderCommands(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); cmdIdx = (cmdIdx - 1 + Math.max(1, list.length)) % Math.max(1, list.length); renderCommands(); }
        else if (e.key === 'Enter') { e.preventDefault(); runCommand(list[cmdIdx]); }
        else if (e.key === 'Escape') { closeCmd(); }
      });
      cmdList.addEventListener('click', function(e) {
        const btn = e.target.closest('[data-cidx]');
        if (!btn) return;
        runCommand(filteredCommands()[Number(btn.getAttribute('data-cidx'))]);
      });
    }

    document.addEventListener('keydown', function(e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (cmdBackdrop && cmdBackdrop.classList.contains('open')) closeCmd();
        else openCmd();
      } else if (e.key === 'Escape') {
        document.querySelectorAll('.bc-menu-pop.open').forEach(function(m) { m.classList.remove('open'); });
        if (cmdBackdrop && cmdBackdrop.classList.contains('open')) closeCmd();
        else window.bcDrawer.close();
      }
    });

    // Global context menu closer
    document.addEventListener('click', function(e) {
      if (!e.target.closest('.bc-menu-wrap')) {
        document.querySelectorAll('.bc-menu-pop.open').forEach(function(m) { m.classList.remove('open'); });
      }
    });
  });
})();

/* ByteCrushed inline content editor */
(function () {
  var PREFIX = window.__bcPrefix || '';

  function sitePath() {
    var path = window.location.pathname || '/';
    if (PREFIX && path.indexOf(PREFIX) === 0) path = path.slice(PREFIX.length);
    if (!path) path = '/';
    if (path.length > 1 && path.charAt(path.length - 1) === '/') path = path.slice(0, -1);
    return path;
  }

  function api(path) {
    return (PREFIX || '') + path;
  }

  function resolveUrl(url) {
    if (!url) return url;
    if (/^(https?:|data:|blob:)/i.test(url)) return url;
    var value = url.charAt(0) === '/' ? url : '/' + url;
    if (PREFIX && value.indexOf(PREFIX + '/') !== 0) return PREFIX + value;
    return value;
  }

  function loadOverrides() {
    try {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', api('/api/public/inline-overrides?path=' + encodeURIComponent(sitePath())), false);
      xhr.send(null);
      if (xhr.status >= 200 && xhr.status < 300) return JSON.parse(xhr.responseText) || {};
    } catch (err) {}
    return {};
  }

  function isButtonElement(el) {
    return !!(el && el.closest && el.closest('button, [role="button"], a.bc-btn, .bc-btn'));
  }

  function applyOverrides() {
    var overrides = loadOverrides();
    Object.keys(overrides).forEach(function (selector) {
      var el;
      try { el = document.querySelector(selector); } catch (err) { return; }
      if (!el) return;
      if (el.closest && el.closest('[data-bc-no-edit]')) return;
      var o = overrides[selector];
      if (!o) return;
      if (o.kind === 'image') {
        var img = el.tagName === 'IMG' ? el : el.querySelector('img');
        if (img) {
          if (o.value && o.value.url) img.src = resolveUrl(o.value.url);
          if (o.value && typeof o.value.alt === 'string') img.alt = o.value.alt;
        }
      } else if (o.kind === 'text') {
        if (isButtonElement(el) || el.querySelector('a.bc-btn, button.bc-btn, button, [role="button"]')) return;
        el.textContent = o.value;
      }
    });
  }

  function cssPath(el) {
    var parts = [];
    var node = el;
    while (node && node.nodeType === 1 && node !== document.body) {
      var tag = node.tagName.toLowerCase();
      var parent = node.parentElement;
      if (!parent) break;
      var siblings = Array.prototype.filter.call(parent.children, function (child) {
        return child.tagName === node.tagName;
      });
      var index = siblings.indexOf(node) + 1;
      parts.unshift(tag + ':nth-of-type(' + index + ')');
      node = parent;
    }
    return 'body > ' + parts.join(' > ');
  }

  function post(message) {
    try { window.parent.postMessage(message, '*'); } catch (err) {}
  }

  function setupEditing() {
    var style = document.createElement('style');
    style.textContent = [
      '[data-bc-editable="1"]{outline:1px dashed rgba(79,70,229,0.32);outline-offset:3px;border-radius:4px;cursor:text;transition:outline-color 140ms ease,background-color 140ms ease;}',
      '[data-bc-editable="1"]:hover{outline:2px dashed rgba(79,70,229,0.8);background:rgba(79,70,229,0.03);}',
      '[data-bc-editable="1"]:focus{outline:2px solid rgba(79,70,229,0.95);background:rgba(79,70,229,0.05);}',
      'img[data-bc-edit-image="1"]{cursor:pointer;transition:outline 140ms ease,filter 140ms ease;}',
      'img[data-bc-edit-image="1"]:hover{outline:2px solid rgba(79,70,229,0.85);outline-offset:2px;}',
      '@media (hover: none), (pointer: coarse) {',
      '  [data-bc-editable="1"]{outline:1.5px dashed rgba(79,70,229,0.48);outline-offset:3px;}',
      '  img[data-bc-edit-image="1"]{outline:2px dashed rgba(79,70,229,0.55);outline-offset:2px;}',
      '}',
      '.bc-inline-touch-pill{position:fixed;z-index:2147483640;display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:999px;background:#18181b;color:#fff;font:600 13px/1 -apple-system,BlinkMacSystemFont,Inter,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.28);border:1px solid rgba(255,255,255,0.16);cursor:pointer;touch-action:manipulation;}'
    ].join('');
    document.head.appendChild(style);

    function requestImageChange(img) {
      post({
        type: 'bc-inline-image-request',
        path: sitePath(),
        selector: cssPath(img),
        value: { url: img.getAttribute('src') || '', alt: img.getAttribute('alt') || '' }
      });
    }

    document.addEventListener('click', function (e) {
      var image = e.target.closest('img[data-bc-edit-image="1"]');
      if (image) {
        e.preventDefault();
        e.stopPropagation();
        requestImageChange(image);
        return;
      }
      var editable = e.target.closest('[contenteditable="true"]');
      var link = e.target.closest('a[href]');
      if (editable) {
        var interactive = e.target.closest('a, button');
        if (interactive) e.preventDefault();
        return;
      }
      if (!link || link.target === '_blank') return;
      var href = link.getAttribute('href') || '';
      if (!href || href.charAt(0) === '#' || href.indexOf('mailto:') === 0 || href.indexOf('tel:') === 0) return;
      e.preventDefault();
      try {
        var url = new URL(link.href, window.location.href);
        url.searchParams.set('bcInline', '1');
        window.location.href = url.toString();
      } catch (err) {
        window.location.href = href;
      }
    }, true);

    document.addEventListener('submit', function (e) { e.preventDefault(); }, true);

    var isHome = sitePath() === '/';
    var isAbout = sitePath() === '/about';
    var selector = isHome
      ? 'main h1, main h2, main h3, main h4, main h5, main h6, main p, main blockquote, main summary, main figcaption, main li, main span.bc-eyebrow'
      : isAbout
        ? 'main .bc-display, main .bc-eyebrow, main .bc-lead, main .bc-prose p, main .bc-card .bc-h2, main .bc-card p.bc-muted, main .bc-split strong, main .bc-split p.bc-muted'
        : 'main .bc-display, main .bc-eyebrow, main .bc-lead, main .bc-h1, main [data-bc-edit="text"]';
    var all = Array.prototype.slice.call(document.querySelectorAll(selector));
    var nodes = all.filter(function (el) {
      if (!el.textContent || !el.textContent.trim()) return false;
      if (el.closest('header, footer, nav, .bc-owner-ui, [data-bc-no-edit]')) return false;
      if (isButtonElement(el)) return false;
      if (el.querySelector('a.bc-btn, button.bc-btn, button, [role="button"]')) return false;
      if (!isHome && !isAbout && el.closest('.bc-card, article, figure, table, .bc-grid, form')) return false;
      if (isAbout && el.closest('form')) return false;
      return !all.some(function (other) { return other !== el && other.contains(el); });
    });

    nodes.forEach(function (el) {
      el.setAttribute('data-bc-editable', '1');
      el.setAttribute('contenteditable', 'true');
      el.setAttribute('spellcheck', 'false');
      el.dataset.bcInitial = el.textContent.replace(/\s+/g, ' ').trim();
      el.addEventListener('focus', function () { el.dataset.bcOriginal = el.textContent; });
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
          el.textContent = el.dataset.bcOriginal || el.textContent;
          el.blur();
        }
      });
      el.addEventListener('input', function () {
        var value = el.textContent.replace(/\s+/g, ' ').trim();
        post({ type: 'bc-inline-save', path: sitePath(), selector: cssPath(el), kind: 'text', value: value });
      });
      el.addEventListener('blur', function () {
        var value = el.textContent.replace(/\s+/g, ' ').trim();
        var original = (el.dataset.bcOriginal || '').replace(/\s+/g, ' ').trim();
        if (value === original) return;
        el.dataset.bcOriginal = value;
        post({ type: 'bc-inline-save', path: sitePath(), selector: cssPath(el), kind: 'text', value: value });
      });
    });

    window.__bcCollectInline = function () {
      var out = [];
      Array.prototype.slice.call(document.querySelectorAll('[data-bc-editable="1"]')).forEach(function (el) {
        var value = el.textContent.replace(/\s+/g, ' ').trim();
        var initial = (el.dataset.bcInitial || '').replace(/\s+/g, ' ').trim();
        if (value === initial) return;
        out.push({ path: sitePath(), selector: cssPath(el), kind: 'text', value: value });
      });
      return out;
    };

    window.addEventListener('message', function (e) {
      if (!e.data) return;
      if (e.data.type === 'bc-inline-image-set') {
        var selector = e.data.selector;
        var value = e.data.value || {};
        var el;
        try { el = document.querySelector(selector); } catch (err) { return; }
        if (!el) return;
        var image = el.tagName === 'IMG' ? el : el.querySelector('img');
        if (!image) return;
        if (value.url) image.src = resolveUrl(value.url);
        image.alt = value.alt || '';
        return;
      }
      if (e.data.type !== 'bc-inline-saved') return;
      Array.prototype.slice.call(document.querySelectorAll('[data-bc-editable="1"]')).forEach(function (el) {
        el.dataset.bcInitial = el.textContent.replace(/\s+/g, ' ').trim();
        el.dataset.bcOriginal = el.dataset.bcInitial;
      });
    });

    Array.prototype.slice.call(document.querySelectorAll('main img')).forEach(function (img) {
      if (img.closest('header, footer, nav, .bc-owner-ui, [data-bc-no-edit]')) return;
      img.setAttribute('data-bc-edit-image', '1');
      if (!img.getAttribute('title')) img.setAttribute('title', 'Click to change image');
    });

    post({ type: 'bc-inline-ready', path: sitePath() });
  }

  function init() {
    applyOverrides();
    var params = new URLSearchParams(window.location.search);
    if (params.get('bcInline') === '1') setupEditing();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

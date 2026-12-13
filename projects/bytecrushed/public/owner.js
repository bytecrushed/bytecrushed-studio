// Shared Owner Portal client helpers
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

window.bcMediaSaveDataUrl = async function(dataUrl, name, alt) {
  const res = await window.bcOwnerFetch('/api/owner/media', 'POST', {
    dataUrl,
    name: name || 'image',
    alt: alt || ''
  });
  return res.item;
};

window.bcMediaUpload = async function(file, alt) {
  const compressed = await window.bcCompressImage(file);
  return window.bcMediaSaveDataUrl(compressed.dataUrl, compressed.name, alt);
};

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
      '<div class="bc-media-dialog-head"><h3>Edit Image</h3><button type="button" class="bc-btn bc-btn-ghost" data-close aria-label="Close">×</button></div>' +
      '<div class="bc-image-editor-body">' +
        '<div class="bc-image-editor-toolbar">' +
          '<button type="button" class="bc-btn bc-btn-outline" data-rotate="-90">Rotate left</button>' +
          '<button type="button" class="bc-btn bc-btn-outline" data-rotate="90">Rotate right</button>' +
          '<button type="button" class="bc-btn bc-btn-outline" data-flip="x">Flip horizontal</button>' +
          '<button type="button" class="bc-btn bc-btn-outline" data-flip="y">Flip vertical</button>' +
          '<button type="button" class="bc-btn bc-btn-outline" data-reset>Reset crop</button>' +
          '<span class="bc-muted" style="font-size:0.8rem;">Drag on the image to crop.</span>' +
        '</div>' +
        '<div class="bc-image-editor-stage" data-stage>' +
          '<canvas data-canvas></canvas>' +
          '<div class="bc-image-editor-crop" data-crop></div>' +
        '</div>' +
        '<label class="bc-label"><span>Alt text</span><input class="bc-input" data-alt placeholder="Describe the image" /></label>' +
        '<div class="bc-image-editor-status" data-status></div>' +
      '</div>' +
      '<div class="bc-media-dialog-actions">' +
        '<button type="button" class="bc-btn bc-btn-outline" data-cancel>Cancel</button>' +
        '<button type="button" class="bc-btn bc-btn-primary" data-save>Save as new image</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(root);

  const canvas = root.querySelector('[data-canvas]');
  const cropEl = root.querySelector('[data-crop]');
  const stage = root.querySelector('[data-stage]');
  const altInput = root.querySelector('[data-alt]');
  const statusEl = root.querySelector('[data-status]');
  const saveBtn = root.querySelector('[data-save]');
  altInput.value = options.alt || '';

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
    const maxW = Math.min(900, Math.max(320, stage.clientWidth - 2));
    const maxH = 520;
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
  stage.addEventListener('pointerup', function(e) {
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
      const item = await window.bcMediaSaveDataUrl(dataUrl, name, altInput.value || '');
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


(function() {
  const sidebar = document.getElementById('bc-owner-sidebar');
  const backdrop = document.querySelector('.bc-owner-backdrop');
  if (!sidebar) return;

  function openMenu() {
    sidebar.classList.add('open');
    if (backdrop) backdrop.classList.add('open');
  }
  function closeMenu() {
    sidebar.classList.remove('open');
    if (backdrop) backdrop.classList.remove('open');
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-bc-owner-menu]')) {
      openMenu();
      return;
    }
    if (e.target.closest('[data-bc-owner-close]') || e.target.closest('.bc-owner-nav-item')) {
      closeMenu();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMenu();
  });
})();

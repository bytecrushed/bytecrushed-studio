const MANAGE_MARKER = '/manage';

export function getSitePrefix() {
  const pathname = window.location.pathname || '/';
  const idx = pathname.indexOf(MANAGE_MARKER);
  return idx > 0 ? pathname.slice(0, idx) : '';
}

function apiUrl(path) {
  const prefix = getSitePrefix();
  return `${prefix}${path}`;
}

export function assetUrl(url) {
  if (!url) return '';
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  const prefix = getSitePrefix();
  const value = url.startsWith('/') ? url : `/${url}`;
  if (prefix && !value.startsWith(`${prefix}/`)) return `${prefix}${value}`;
  return value;
}

async function request(path, options = {}) {
  const res = await fetch(apiUrl(path), {
    credentials: 'same-origin',
    headers: { Accept: 'application/json', ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    const error = new Error(data.error || 'Authentication required');
    error.status = 401;
    throw error;
  }
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const ownerApi = {
  bootstrap: () => request('/api/owner/bootstrap'),
  login: (password) =>
    request('/api/owner/login', { method: 'POST', body: JSON.stringify({ password }) }),
  logout: async () => {
    try {
      await fetch(apiUrl('/api/owner/auth-logout'), {
        method: 'POST',
        credentials: 'same-origin',
        redirect: 'manual'
      });
    } catch {
      // ignore
    }
  },
  saveSettings: (payload) =>
    request('/api/owner/settings', { method: 'POST', body: JSON.stringify(payload) }),
  media: {
    list: () => request('/api/owner/media'),
    upload: (payload) =>
      request('/api/owner/media', { method: 'POST', body: JSON.stringify(payload) }),
    importUrl: (payload) =>
      request('/api/owner/media/import', { method: 'POST', body: JSON.stringify(payload) }),
    rename: (id, payload) =>
      request(`/api/owner/media/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) }),
    remove: (id) => request(`/api/owner/media/${encodeURIComponent(id)}`, { method: 'DELETE' })
  },
  module: {
    get: (id) => request(`/api/owner/${encodeURIComponent(id)}`),
    post: (id, body, suffix = '') =>
      request(`/api/owner/${encodeURIComponent(id)}${suffix}`, { method: 'POST', body: JSON.stringify(body) }),
    del: (id, suffix = '') =>
      request(`/api/owner/${encodeURIComponent(id)}${suffix}`, { method: 'DELETE' })
  }
};

export async function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read that file'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

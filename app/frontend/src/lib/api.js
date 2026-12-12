async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getStudio: () => request('/api/studio'),
  getModules: () => request('/api/modules'),
  getProjects: () => request('/api/projects'),
  createProject: (payload) => request('/api/projects', { method: 'POST', body: JSON.stringify(payload) }),
  getProject: (slug) => request(`/api/projects/${encodeURIComponent(slug)}`),
  updateProject: (slug, payload) => request(`/api/projects/${encodeURIComponent(slug)}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteProject: (slug) => request(`/api/projects/${encodeURIComponent(slug)}`, { method: 'DELETE' }),
  installModule: (slug, moduleId) => request(`/api/projects/${encodeURIComponent(slug)}/modules`, { method: 'POST', body: JSON.stringify({ moduleId }) }),
  removeModule: (slug, moduleId) => request(`/api/projects/${encodeURIComponent(slug)}/modules/${encodeURIComponent(moduleId)}`, { method: 'DELETE' }),
  updateModuleConfig: (slug, moduleId, config) => request(`/api/projects/${encodeURIComponent(slug)}/modules/${encodeURIComponent(moduleId)}`, { method: 'PATCH', body: JSON.stringify(config) }),
  generateWebsite: (slug, opts = {}) => request(`/api/projects/${encodeURIComponent(slug)}/generate`, { method: 'POST', body: JSON.stringify(opts) }),
  listFiles: (slug) => request(`/api/projects/${encodeURIComponent(slug)}/files`),
  readFile: (slug, path) => request(`/api/projects/${encodeURIComponent(slug)}/file?path=${encodeURIComponent(path)}`),
  writeFile: (slug, path, content) => request(`/api/projects/${encodeURIComponent(slug)}/file`, { method: 'PUT', body: JSON.stringify({ path, content }) }),
  startPreview: (slug) => request(`/api/projects/${encodeURIComponent(slug)}/preview/start`, { method: 'POST' }),
  stopPreview: (slug) => request(`/api/projects/${encodeURIComponent(slug)}/preview/stop`, { method: 'POST' }),
  getPreviewStatus: (slug) => request(`/api/projects/${encodeURIComponent(slug)}/preview/status`),
  getThemes: () => request('/api/themes'),
  setActiveTheme: (themeId, mode) => request('/api/themes/active', { method: 'POST', body: JSON.stringify({ themeId, mode }) }),
  saveTheme: (theme) => request('/api/themes', { method: 'POST', body: JSON.stringify(theme) }),
  deleteTheme: (id) => request(`/api/themes/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getServers: () => request('/api/hosting/servers'),
  saveServer: (server) => request('/api/hosting/servers', { method: 'POST', body: JSON.stringify(server) }),
  deleteServer: (id) => request(`/api/hosting/servers/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  testServer: (id) => request(`/api/hosting/servers/${encodeURIComponent(id)}/test`, { method: 'POST' }),
  getHosting: (slug) => request(`/api/projects/${encodeURIComponent(slug)}/hosting`),
  updateHosting: (slug, payload) => request(`/api/projects/${encodeURIComponent(slug)}/hosting`, { method: 'PATCH', body: JSON.stringify(payload) }),
  getHostingConfigs: (slug) => request(`/api/projects/${encodeURIComponent(slug)}/hosting/configs`),
  deployProject: (slug) => request(`/api/projects/${encodeURIComponent(slug)}/hosting/deploy`, { method: 'POST' }),
  rollbackProject: (slug, releaseId) => request(`/api/projects/${encodeURIComponent(slug)}/hosting/rollback`, { method: 'POST', body: JSON.stringify({ releaseId }) }),
  getBackups: (slug) => request(`/api/projects/${encodeURIComponent(slug)}/hosting/backups`),
  createBackup: (slug) => request(`/api/projects/${encodeURIComponent(slug)}/hosting/backups`, { method: 'POST' }),
  restoreBackup: (slug, fileName) => request(`/api/projects/${encodeURIComponent(slug)}/hosting/backups/restore`, { method: 'POST', body: JSON.stringify({ fileName }) }),
  getHostingLogs: (slug) => request(`/api/projects/${encodeURIComponent(slug)}/hosting/logs`)
};

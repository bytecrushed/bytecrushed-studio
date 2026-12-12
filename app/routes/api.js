import express from 'express';
import { getComponentSystemMetadata } from '../../core/component-system/index.js';
import { getStudioConfig } from '../../core/configuration/index.js';
import { discoverModules, getModuleById } from '../../core/module-engine/index.js';
import {
  getPreviewStatus,
  listRunningPreviews,
  startPreview,
  stopPreview
} from '../../core/preview-system/index.js';
import {
  createProject,
  deleteProject,
  getProject,
  installModuleInProject,
  listProjectFiles,
  listProjects,
  readProjectFile,
  removeModuleFromProject,
  updateProject,
  updateProjectModuleConfig,
  writeProjectFile
} from '../../core/project-manager/index.js';
import {
  deleteTheme,
  generateCssFromTheme,
  getTheme,
  getThemesConfig,
  setActiveTheme,
  upsertTheme
} from '../../core/theme-engine/index.js';
import { generateWebsite, renderModuleLayoutPreviewHtml } from '../../core/website-generator/index.js';
import {
  createBackup,
  deleteServer,
  deployProject,
  getGeneratedHostingConfigs,
  getHostingLogs,
  getProjectHosting,
  listBackups,
  listServers,
  restoreBackup,
  rollbackProject,
  saveServer,
  testServerConnection,
  updateProjectHosting
} from '../../core/hosting-manager/index.js';

export function createApiRouter() {
  const router = express.Router();

  // Studio Overview
  router.get('/studio', (_req, res) => {
    res.json({
      studio: getStudioConfig(),
      componentSystem: getComponentSystemMetadata(),
      previews: listRunningPreviews()
    });
  });

  // Module Library
  router.get('/modules', (_req, res) => {
    res.json(discoverModules());
  });

  router.get('/modules/:id', (req, res) => {
    const mod = getModuleById(req.params.id);
    if (!mod) return res.status(404).json({ error: 'Module not found' });
    res.json(mod);
  });

  // Projects
  router.get('/projects', (_req, res) => {
    res.json({ projects: listProjects() });
  });

  router.post('/projects', (req, res) => {
    try {
      const project = createProject(req.body || {});
      const generation = generateWebsite(project.slug);
      res.status(201).json({ project: getProject(project.slug), generation });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/projects/:slug', (req, res) => {
    const project = getProject(req.params.slug);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ project, preview: getPreviewStatus(req.params.slug) });
  });

  router.patch('/projects/:slug', (req, res) => {
    try {
      const project = updateProject(req.params.slug, req.body || {});
      res.json({ project });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/projects/:slug', (req, res) => {
    try {
      stopPreview(req.params.slug);
      res.json(deleteProject(req.params.slug));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Project Modules
  router.post('/projects/:slug/modules', (req, res) => {
    try {
      const { moduleId } = req.body || {};
      const result = installModuleInProject(req.params.slug, moduleId);
      const generation = generateWebsite(req.params.slug);
      res.json({ ...result, generation });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/projects/:slug/modules/:moduleId', (req, res) => {
    try {
      const result = removeModuleFromProject(req.params.slug, req.params.moduleId);
      const generation = generateWebsite(req.params.slug);
      res.json({ ...result, generation });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.patch('/projects/:slug/modules/:moduleId', (req, res) => {
    try {
      const project = updateProjectModuleConfig(req.params.slug, req.params.moduleId, req.body || {});
      res.json({ project });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/projects/:slug/modules/:moduleId/layout-preview', async (req, res) => {
    try {
      const html = await renderModuleLayoutPreviewHtml({
        slug: req.params.slug,
        moduleId: req.params.moduleId,
        layoutId: req.query.layout ? String(req.query.layout) : undefined
      });
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(html);
    } catch (err) {
      res.status(400).send(`<pre>${err.message}</pre>`);
    }
  });

  // Website Generator
  router.post('/projects/:slug/generate', (req, res) => {
    try {
      const { force = false, syncModules = false } = req.body || {};
      const report = generateWebsite(req.params.slug, { force, syncModules });
      res.json({ report, project: getProject(req.params.slug) });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Developer Access: Project Files
  router.get('/projects/:slug/files', (req, res) => {
    try {
      res.json({ files: listProjectFiles(req.params.slug) });
    } catch (err) {
      res.status(404).json({ error: err.message });
    }
  });

  router.get('/projects/:slug/file', (req, res) => {
    try {
      const filePath = String(req.query.path || '');
      res.json(readProjectFile(req.params.slug, filePath));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.put('/projects/:slug/file', (req, res) => {
    try {
      const { path: filePath, content } = req.body || {};
      res.json(writeProjectFile(req.params.slug, filePath, content ?? ''));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Preview System
  router.get('/projects/:slug/preview/status', (req, res) => {
    res.json(getPreviewStatus(req.params.slug));
  });

  router.post('/projects/:slug/preview/start', async (req, res) => {
    try {
      const status = await startPreview(req.params.slug);
      res.json(status);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/projects/:slug/preview/stop', (req, res) => {
    res.json(stopPreview(req.params.slug));
  });

  // Theme Engine
  router.get('/themes', (_req, res) => {
    res.json(getThemesConfig());
  });

  router.post('/themes/active', (req, res) => {
    const { themeId, mode } = req.body || {};
    res.json(setActiveTheme(themeId, mode));
  });

  router.post('/themes', (req, res) => {
    try {
      res.json(upsertTheme(req.body));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/themes/:id', (req, res) => {
    try {
      res.json(deleteTheme(req.params.id));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/themes/css', (req, res) => {
    const config = getThemesConfig();
    const theme = getTheme(req.query.themeId || config.activeThemeId);
    res.setHeader('Content-Type', 'text/css; charset=utf-8');
    res.send(generateCssFromTheme(theme));
  });

  // Hosting & Deployment
  router.get('/hosting/servers', (_req, res) => {
    res.json({ servers: listServers() });
  });

  router.post('/hosting/servers', (req, res) => {
    try {
      res.json({ server: saveServer(req.body) });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/hosting/servers/:id', (req, res) => {
    try {
      res.json(deleteServer(req.params.id));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/hosting/servers/:id/test', async (req, res) => {
    try {
      res.json(await testServerConnection(req.params.id));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/projects/:slug/hosting', (req, res) => {
    try {
      res.json(getProjectHosting(req.params.slug));
    } catch (err) {
      res.status(404).json({ error: err.message });
    }
  });

  router.patch('/projects/:slug/hosting', (req, res) => {
    try {
      res.json(updateProjectHosting(req.params.slug, req.body));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/projects/:slug/hosting/configs', (req, res) => {
    try {
      res.json(getGeneratedHostingConfigs(req.params.slug));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/projects/:slug/hosting/deploy', async (req, res) => {
    try {
      res.json({ deployment: await deployProject(req.params.slug) });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/projects/:slug/hosting/rollback', async (req, res) => {
    try {
      res.json(await rollbackProject(req.params.slug, req.body?.releaseId));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/projects/:slug/hosting/backups', (req, res) => {
    res.json({ backups: listBackups(req.params.slug) });
  });

  router.post('/projects/:slug/hosting/backups', async (req, res) => {
    try {
      res.status(201).json({ backup: await createBackup(req.params.slug) });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/projects/:slug/hosting/backups/restore', async (req, res) => {
    try {
      res.json(await restoreBackup(req.params.slug, req.body?.fileName));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/projects/:slug/hosting/logs', async (req, res) => {
    try {
      res.json(await getHostingLogs(req.params.slug));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  return router;
}

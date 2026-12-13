import express from 'express';
import { getComponentSystemMetadata } from '../../core/component-system/index.js';
import { getStudioConfig } from '../../core/configuration/index.js';
import { discoverModules, getModuleById } from '../../core/module-engine/index.js';
import {
  getPreviewStatus,
  listRunningPreviews,
  restartPreview,
  startPreview,
  stopAllPreviews,
  stopPreview
} from '../../core/preview-system/index.js';
import {
  applyTemplateToProject,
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
  deleteTemplate,
  discoverTemplates,
  getTemplateById,
  upsertTemplate
} from '../../core/template-engine/index.js';
import {
  cleanupPlaceholders,
  deletePlaceholder,
  ensureLayoutPlaceholders,
  getPlaceholderFilePath,
  ingestPlaceholder,
  listPlaceholders,
  restorePlaceholder
} from '../../core/placeholder-gallery/index.js';
import {
  deleteFoundationStyle,
  deleteTheme,
  deleteTypeStyle,
  buildStudioThemeCss,
  generateCssFromTheme,
  generateDesignCss,
  getFoundationStyle,
  getFoundationStylesConfig,
  getPalette,
  getStudioThemeConfig,
  getTheme,
  getThemesConfig,
  getTypeStyle,
  getTypeStylesConfig,
  resolveThemeDesign,
  saveStudioThemeConfig,
  setActiveFoundationStyle,
  setActiveTheme,
  setActiveTypeStyle,
  upsertFoundationStyle,
  upsertTheme,
  upsertTypeStyle
} from '../../core/theme-engine/index.js';
import {
  generateWebsite,
  renderDesignPreviewHtml,
  renderModuleLayoutPreviewHtml,
  renderTemplatePreviewHtml,
  renderVirtualSitePreviewHtml
} from '../../core/website-generator/index.js';
import {
  autoConfigureCloudflareDns,
  checkDnsRecordsStatus,
  checkStudioDnsStatus,
  configureAndConnectCloudflare,
  createBackup,
  deployProject,
  getCloudflareProviderStatus,
  getGeneratedHostingConfigs,
  getHostingLogs,
  getProjectHosting,
  installCloudflaredBinary,
  listBackups,
  provisionCloudflareTunnel,
  restartHostedSite,
  restoreBackup,
  rollbackProject,
  selectCloudflareTunnel,
  sendTestResendEmail,
  startCloudflareTunnel,
  startHostedSite,
  stopCloudflareTunnel,
  stopHostedSite,
  syncCloudflareTunnelIngress,
  updateProjectHosting,
  updateProviderConfig,
  verifyCloudflareCredentials,
  verifyStripeCredentials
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

  router.get('/studio/theme', (_req, res) => {
    const config = getStudioThemeConfig();
    res.json({ studioTheme: config, css: buildStudioThemeCss(config) });
  });

  router.post('/studio/theme', (req, res) => {
    try {
      const config = saveStudioThemeConfig(req.body || {});
      res.json({ studioTheme: config, css: buildStudioThemeCss(config) });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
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

  // Site Templates
  router.get('/templates', (_req, res) => {
    res.json(discoverTemplates());
  });

  router.get('/templates/:id', (req, res) => {
    const tpl = getTemplateById(req.params.id);
    if (!tpl) return res.status(404).json({ error: 'Template not found' });
    res.json(tpl);
  });

  router.get('/wizard/preview', async (req, res) => {
    try {
      let modulesList = null;
      if (req.query.modules) {
        modulesList = String(req.query.modules).split(',').map((s) => s.trim()).filter(Boolean);
      }
      let moduleConfig = {};
      if (req.query.moduleConfig) {
        try {
          moduleConfig = JSON.parse(String(req.query.moduleConfig)) || {};
        } catch {
          moduleConfig = {};
        }
      }
      let themeTokens = null;
      if (req.query.themeTokens) {
        try {
          themeTokens = JSON.parse(String(req.query.themeTokens)) || null;
        } catch {
          themeTokens = null;
        }
      }
      let themeLight = null;
      let themeDark = null;
      let themeAccents = null;
      let themeBackgrounds = null;
      try {
        if (req.query.themeLight) themeLight = JSON.parse(String(req.query.themeLight));
        if (req.query.themeDark) themeDark = JSON.parse(String(req.query.themeDark));
        if (req.query.themeAccents) themeAccents = JSON.parse(String(req.query.themeAccents));
        if (req.query.themeBackgrounds) {
          themeBackgrounds = JSON.parse(String(req.query.themeBackgrounds));
        }
      } catch {
        themeLight = null;
        themeDark = null;
        themeAccents = null;
        themeBackgrounds = null;
      }
      const html = await renderVirtualSitePreviewHtml({
        templateId: req.query.templateId ? String(req.query.templateId) : null,
        modulesList,
        moduleConfig,
        pathname: req.query.path ? String(req.query.path) : '/',
        themeId: req.query.themeId ? String(req.query.themeId) : 'bytecrushed-default',
        themeMode: req.query.mode ? String(req.query.mode) : 'light',
        themeLight,
        themeDark,
        themeAccents,
        themeBackgrounds,
        foundationStyleId: req.query.foundationStyleId ? String(req.query.foundationStyleId) : null,
        typeStyleId: req.query.typeStyleId ? String(req.query.typeStyleId) : null,
        themeTokens,
        homeMode: req.query.homeMode ? String(req.query.homeMode) : 'multi-page',
        separatePages: req.query.separatePages ? String(req.query.separatePages) : '',
        siteName: req.query.name ? String(req.query.name) : '',
        siteTagline: req.query.tagline ? String(req.query.tagline) : '',
        logoUrl: req.query.logoUrl ? String(req.query.logoUrl) : '',
        logoAlt: req.query.logoAlt ? String(req.query.logoAlt) : '',
        logoIncludesBrandName: req.query.logoIncludesBrandName === 'yes',
        focusSection: req.query.focus ? String(req.query.focus) : '',
        onlySection: req.query.onlySection ? String(req.query.onlySection) : ''
      });
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(html);
    } catch (err) {
      res.status(400).send(`<pre>${err.message}</pre>`);
    }
  });

  router.get('/templates/:id/preview', async (req, res) => {
    try {
      let templateThemeTokens = null;
      if (req.query.themeTokens) {
        try {
          templateThemeTokens = JSON.parse(String(req.query.themeTokens)) || null;
        } catch {
          templateThemeTokens = null;
        }
      }
      let templateThemeLight = null;
      let templateThemeDark = null;
      let templateThemeAccents = null;
      let templateThemeBackgrounds = null;
      try {
        if (req.query.themeLight) templateThemeLight = JSON.parse(String(req.query.themeLight));
        if (req.query.themeDark) templateThemeDark = JSON.parse(String(req.query.themeDark));
        if (req.query.themeAccents) {
          templateThemeAccents = JSON.parse(String(req.query.themeAccents));
        }
        if (req.query.themeBackgrounds) {
          templateThemeBackgrounds = JSON.parse(String(req.query.themeBackgrounds));
        }
      } catch {
        templateThemeLight = null;
        templateThemeDark = null;
        templateThemeAccents = null;
        templateThemeBackgrounds = null;
      }
      const html = await renderTemplatePreviewHtml({
        templateId: req.params.id,
        pathname: req.query.path ? String(req.query.path) : '/',
        themeId: req.query.themeId ? String(req.query.themeId) : null,
        themeMode: req.query.mode
          ? String(req.query.mode)
          : req.query.themeMode
            ? String(req.query.themeMode)
            : null,
        themeLight: templateThemeLight,
        themeDark: templateThemeDark,
        themeAccents: templateThemeAccents,
        themeBackgrounds: templateThemeBackgrounds,
        foundationStyleId: req.query.foundationStyleId ? String(req.query.foundationStyleId) : null,
        typeStyleId: req.query.typeStyleId ? String(req.query.typeStyleId) : null,
        themeTokens: templateThemeTokens,
        homeMode: req.query.homeMode ? String(req.query.homeMode) : null,
        separatePages: req.query.separatePages ? String(req.query.separatePages) : null
      });
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(html);
    } catch (err) {
      res.status(404).send(`<pre>${err.message}</pre>`);
    }
  });

  router.post('/templates', (req, res) => {
    try {
      const template = upsertTemplate(req.body || {});
      res.status(201).json({ template });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/templates/:id', (req, res) => {
    try {
      res.json(deleteTemplate(req.params.id));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Projects
  router.get('/projects', (_req, res) => {
    res.json({ projects: listProjects() });
  });

  router.post('/projects', async (req, res) => {
    try {
      await ensureLayoutPlaceholders();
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

  router.post('/projects/:slug/apply-template', async (req, res) => {
    try {
      await ensureLayoutPlaceholders();
      const { templateId, applyTheme = true, overwriteData = false } = req.body || {};
      const result = applyTemplateToProject(req.params.slug, { templateId, applyTheme, overwriteData });
      const generation = generateWebsite(req.params.slug);
      res.json({ ...result, project: getProject(req.params.slug), generation });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Project Modules
  router.post('/projects/:slug/modules', async (req, res) => {
    try {
      await ensureLayoutPlaceholders();
      const { moduleId } = req.body || {};
      const result = installModuleInProject(req.params.slug, moduleId);
      const generation = generateWebsite(req.params.slug);
      res.json({ ...result, generation });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/projects/:slug/modules/:moduleId', async (req, res) => {
    try {
      await ensureLayoutPlaceholders();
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

  const parsePreviewSections = (raw) => {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(String(raw));
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  };

  router.get('/modules/:moduleId/layout-preview', async (req, res) => {
    try {
      const html = await renderModuleLayoutPreviewHtml({
        slug: null,
        moduleId: req.params.moduleId,
        layoutId: req.query.layout ? String(req.query.layout) : undefined,
        layoutScope: req.query.scope ? String(req.query.scope) : null,
        themeId: req.query.themeId ? String(req.query.themeId) : undefined,
        themeMode: req.query.themeMode ? String(req.query.themeMode) : undefined,
        foundationStyleId: req.query.foundationStyleId ? String(req.query.foundationStyleId) : undefined,
        typeStyleId: req.query.typeStyleId ? String(req.query.typeStyleId) : undefined,
        homeSections: parsePreviewSections(req.query.sections),
        onlySection: req.query.onlySection ? String(req.query.onlySection) : null,
        focusSection: req.query.focus ? String(req.query.focus) : null
      });
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(html);
    } catch (err) {
      res.status(400).send(`<pre>${err.message}</pre>`);
    }
  });

  router.get('/projects/:slug/modules/:moduleId/layout-preview', async (req, res) => {
    try {
      const html = await renderModuleLayoutPreviewHtml({
        slug: req.params.slug,
        moduleId: req.params.moduleId,
        layoutId: req.query.layout ? String(req.query.layout) : undefined,
        layoutScope: req.query.scope ? String(req.query.scope) : null,
        foundationStyleId: req.query.foundationStyleId ? String(req.query.foundationStyleId) : undefined,
        typeStyleId: req.query.typeStyleId ? String(req.query.typeStyleId) : undefined,
        homeSections: parsePreviewSections(req.query.sections),
        onlySection: req.query.onlySection ? String(req.query.onlySection) : null,
        focusSection: req.query.focus ? String(req.query.focus) : null
      });
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(html);
    } catch (err) {
      res.status(400).send(`<pre>${err.message}</pre>`);
    }
  });

  // Website Generator
  router.post('/projects/:slug/generate', async (req, res) => {
    try {
      await ensureLayoutPlaceholders();
      const { force = false, syncModules = false } = req.body || {};
      const report = generateWebsite(req.params.slug, { force, syncModules });
      if (report.written.includes('server.js')) {
        stopPreview(req.params.slug);
      }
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

  router.post('/projects/:slug/preview/restart', async (req, res) => {
    try {
      const status = await restartPreview(req.params.slug);
      res.json(status);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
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

  router.get('/design-preview', (req, res) => {
    try {
      const html = renderDesignPreviewHtml({
        foundationStyleId: req.query.foundationStyleId ? String(req.query.foundationStyleId) : null,
        typeStyleId: req.query.typeStyleId ? String(req.query.typeStyleId) : null,
        themeId: req.query.themeId ? String(req.query.themeId) : null,
        themeMode: req.query.themeMode ? String(req.query.themeMode) : null,
        paletteId: req.query.paletteId ? String(req.query.paletteId) : null
      });
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(html);
    } catch (err) {
      res.status(400).send(`<pre>${err.message}</pre>`);
    }
  });

  // Placeholder gallery (grows from Picsum, stored locally)
  router.get('/placeholder-gallery', (_req, res) => {
    res.json({ placeholders: listPlaceholders() });
  });

  router.post('/placeholder-gallery/ingest', async (req, res) => {
    try {
      const item = await ingestPlaceholder(req.body || {});
      res.json(item);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/placeholder-gallery/:id/image', (req, res) => {
    const file = getPlaceholderFilePath(req.params.id);
    if (!file) return res.status(404).json({ error: 'Placeholder image not found' });
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(file);
  });

  router.post('/placeholder-gallery/cleanup', (_req, res) => {
    res.json(cleanupPlaceholders());
  });

  router.post('/placeholder-gallery/:id/restore', (req, res) => {
    try {
      res.json(restorePlaceholder(req.params.id));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/placeholder-gallery/:id', (req, res) => {
    try {
      res.json(deletePlaceholder(req.params.id, { permanent: req.query.permanent === '1' }));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Foundation styles (non-colour, non-typography design system)
  router.get('/foundation-styles', (_req, res) => {
    res.json(getFoundationStylesConfig());
  });

  router.post('/foundation-styles/active', (req, res) => {
    res.json(setActiveFoundationStyle(req.body?.styleId));
  });

  router.post('/foundation-styles', (req, res) => {
    try {
      res.json(upsertFoundationStyle(req.body));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/foundation-styles/:id', (req, res) => {
    try {
      res.json(deleteFoundationStyle(req.params.id));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Type styles (typography roles, font pairings, type spacing)
  router.get('/type-styles', (_req, res) => {
    res.json(getTypeStylesConfig());
  });

  router.post('/type-styles/active', (req, res) => {
    res.json(setActiveTypeStyle(req.body?.styleId));
  });

  router.post('/type-styles', (req, res) => {
    try {
      res.json(upsertTypeStyle(req.body));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/type-styles/:id', (req, res) => {
    try {
      res.json(deleteTypeStyle(req.params.id));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/design-css', (req, res) => {
    const bundle = resolveThemeDesign(req.query.themeId || undefined);
    const foundation = req.query.foundationStyleId
      ? getFoundationStyle(req.query.foundationStyleId)
      : bundle.foundationStyle;
    const type = req.query.typeStyleId ? getTypeStyle(req.query.typeStyleId) : bundle.typeStyle;
    res.setHeader('Content-Type', 'text/css; charset=utf-8');
    res.send(generateDesignCss(foundation, type));
  });

  // Managed Hosting Provider & Cloudflare Tunnel (Global Server Setup)
  router.get('/hosting/provider', async (_req, res) => {
    try {
      res.json(await getCloudflareProviderStatus());
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.patch('/hosting/provider', async (req, res) => {
    try {
      updateProviderConfig(req.body || {});
      if (req.body?.stripe || req.body?.resend) {
        stopAllPreviews();
      }
      res.json(await getCloudflareProviderStatus());
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/hosting/provider/cloudflare/setup', async (req, res) => {
    try {
      res.json(await configureAndConnectCloudflare(req.body || {}));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/hosting/provider/cloudflare/dns-check', async (_req, res) => {
    try {
      res.json(await checkStudioDnsStatus());
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/hosting/provider/verify', async (_req, res) => {
    try {
      const verification = await verifyCloudflareCredentials();
      const status = await getCloudflareProviderStatus();
      res.json({ verification, ...status });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/hosting/provider/install-connector', async (_req, res) => {
    try {
      const connectorBinary = await installCloudflaredBinary();
      const status = await getCloudflareProviderStatus();
      res.json({ connectorBinary, ...status });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/hosting/provider/tunnel/provision', async (req, res) => {
    try {
      const result = await provisionCloudflareTunnel(req.body || {});
      const status = await getCloudflareProviderStatus();
      res.status(201).json({ result, ...status });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/hosting/provider/tunnel/select', async (req, res) => {
    try {
      const result = await selectCloudflareTunnel(req.body?.tunnelId);
      const status = await getCloudflareProviderStatus();
      res.json({ result, ...status });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/hosting/provider/tunnel/sync', async (_req, res) => {
    try {
      const sync = await syncCloudflareTunnelIngress();
      const status = await getCloudflareProviderStatus();
      res.json({ sync, ...status });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/hosting/provider/tunnel/start', async (_req, res) => {
    try {
      const tunnelProcess = await startCloudflareTunnel();
      const status = await getCloudflareProviderStatus();
      res.json({ tunnelProcess, ...status });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/hosting/provider/tunnel/stop', async (_req, res) => {
    try {
      stopCloudflareTunnel();
      res.json(await getCloudflareProviderStatus());
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/hosting/provider/resend/test', async (req, res) => {
    try {
      res.json(await sendTestResendEmail(req.body?.to));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/hosting/provider/stripe/verify', async (_req, res) => {
    try {
      const verification = await verifyStripeCredentials();
      const status = await getCloudflareProviderStatus();
      res.json({ verification, ...status });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Local Hosting & Deployment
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

  router.post('/projects/:slug/hosting/dns/check', async (req, res) => {
    try {
      const { hosting, providerSummary } = getProjectHosting(req.params.slug);
      res.json(await checkDnsRecordsStatus(hosting, providerSummary.tunnelId));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/projects/:slug/hosting/dns/auto-configure', async (req, res) => {
    try {
      const { hosting } = getProjectHosting(req.params.slug);
      res.json(await autoConfigureCloudflareDns(hosting));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/projects/:slug/hosting/tunnel/sync', async (req, res) => {
    try {
      const sync = await syncCloudflareTunnelIngress();
      res.json({ sync, ...getProjectHosting(req.params.slug) });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/projects/:slug/hosting/start', async (req, res) => {
    try {
      res.json({ process: await startHostedSite(req.params.slug) });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/projects/:slug/hosting/stop', (req, res) => {
    res.json({ process: stopHostedSite(req.params.slug) });
  });

  router.post('/projects/:slug/hosting/restart', async (req, res) => {
    try {
      res.json({ process: await restartHostedSite(req.params.slug) });
    } catch (err) {
      res.status(500).json({ error: err.message });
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

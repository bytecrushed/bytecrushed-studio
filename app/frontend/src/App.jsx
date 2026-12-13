import React, { useEffect, useLayoutEffect, useState } from 'react';
import { StudioLayout } from '@/layouts/StudioLayout';
import { DashboardPage } from '@/pages/DashboardPage';
import { DeveloperAccessPage } from '@/pages/DeveloperAccessPage';
import { GlobalSettingsPage } from '@/pages/GlobalSettingsPage';
import { HostingPage } from '@/pages/HostingPage';
import { ModuleLibraryPage } from '@/pages/ModuleLibraryPage';
import { PlaceholderGalleryPage } from '@/pages/PlaceholderGalleryPage';
import { PreviewPage } from '@/pages/PreviewPage';
import { ProjectsPage } from '@/pages/ProjectsPage';
import { TemplatesPage } from '@/pages/TemplatesPage';
import { WebsiteBuilderPage } from '@/pages/WebsiteBuilderPage';
import { api } from '@/lib/api';

const VALID_GLOBAL_TABS = new Set(['dashboard', 'projects', 'templates', 'modules', 'placeholders', 'settings']);
const VALID_PROJECT_TABS = new Set(['builder', 'preview', 'hosting', 'developer']);

function parseLocationHash() {
  const raw = (window.location.hash || '').replace(/^#\/?/, '');
  const parts = raw.split('/').filter(Boolean);
  if (parts[0] === 'site' && parts[1]) {
    const slug = decodeURIComponent(parts[1]);
    const tab = VALID_PROJECT_TABS.has(parts[2]) ? parts[2] : 'builder';
    return { openProjectSlug: slug, projectTab: tab, globalTab: 'projects' };
  }
  const tab = VALID_GLOBAL_TABS.has(parts[0]) ? parts[0] : 'dashboard';
  return { openProjectSlug: null, projectTab: 'builder', globalTab: tab };
}

function writeLocationHash({ openProjectSlug, projectTab, globalTab }) {
  const nextHash = openProjectSlug
    ? `#/site/${encodeURIComponent(openProjectSlug)}/${projectTab || 'builder'}`
    : `#/${globalTab || 'dashboard'}`;
  if (window.location.hash !== nextHash) {
    window.history.pushState(null, '', nextHash);
  }
}

function applyStudioThemeToDocument(payload) {
  if (!payload) return;
  if (typeof payload.css === 'string') {
    let style = document.getElementById('studio-theme-css');
    if (!style) {
      style = document.createElement('style');
      style.id = 'studio-theme-css';
      document.head.appendChild(style);
    }
    style.textContent = payload.css;
  }
  const mode = payload.studioTheme?.mode === 'dark' ? 'dark' : 'light';
  document.documentElement.classList.toggle('dark', mode === 'dark');
  document.documentElement.dataset.studioThinLines =
    payload.studioTheme?.tokens?.thinLines === false ? 'off' : 'on';
}

export function App() {
  const initialRoute = parseLocationHash();
  const [globalTab, setGlobalTab] = useState(initialRoute.globalTab);
  const [openProjectSlug, setOpenProjectSlug] = useState(initialRoute.openProjectSlug);
  const [projectTab, setProjectTab] = useState(initialRoute.projectTab);

  const [projects, setProjects] = useState([]);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [modules, setModules] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [studioTheme, setStudioTheme] = useState(null);
  const [foundationStylesConfig, setFoundationStylesConfig] = useState(null);
  const [typeStylesConfig, setTypeStylesConfig] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createTemplateId, setCreateTemplateId] = useState('');

  // Each page change should start at the top of the new page instead of
  // inheriting the previous page's scroll offset.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [globalTab, openProjectSlug, projectTab]);

  const navigateGlobal = (tab) => {
    const nextTab = VALID_GLOBAL_TABS.has(tab) ? tab : 'dashboard';
    setOpenProjectSlug(null);
    setGlobalTab(nextTab);
    writeLocationHash({ openProjectSlug: null, globalTab: nextTab });
  };

  const openProject = (slug, tab = 'builder') => {
    const nextTab = VALID_PROJECT_TABS.has(tab) ? tab : 'builder';
    setOpenProjectSlug(slug);
    setProjectTab(nextTab);
    writeLocationHash({ openProjectSlug: slug, projectTab: nextTab });
  };

  const changeProjectTab = (tab) => {
    if (!openProjectSlug) return;
    const nextTab = VALID_PROJECT_TABS.has(tab) ? tab : 'builder';
    setProjectTab(nextTab);
    writeLocationHash({ openProjectSlug, projectTab: nextTab });
  };

  useEffect(() => {
    const onPopOrHash = () => {
      const parsed = parseLocationHash();
      setOpenProjectSlug(parsed.openProjectSlug);
      setProjectTab(parsed.projectTab);
      setGlobalTab(parsed.globalTab);
    };
    window.addEventListener('hashchange', onPopOrHash);
    window.addEventListener('popstate', onPopOrHash);
    return () => {
      window.removeEventListener('hashchange', onPopOrHash);
      window.removeEventListener('popstate', onPopOrHash);
    };
  }, []);

  const refreshAll = async () => {
    const [projRes, modRes, tplRes, foundationRes, typeRes, studioThemeRes] =
      await Promise.all([
        api.getProjects(),
        api.getModules(),
        api.getTemplates(),
        api.getFoundationStyles(),
        api.getTypeStyles(),
        api.getStudioTheme()
      ]);
    const list = projRes.projects || [];
    setProjects(list);
    setProjectsLoaded(true);
    setModules(modRes.modules || []);
    setTemplates(tplRes.templates || []);
    setFoundationStylesConfig(foundationRes);
    setTypeStylesConfig(typeRes);
    setStudioTheme(studioThemeRes.studioTheme);
    applyStudioThemeToDocument(studioThemeRes);
  };

  useEffect(() => {
    refreshAll().catch(console.error);
  }, []);

  // If the currently open website was deleted or no longer exists, step back to Websites list
  useEffect(() => {
    if (projectsLoaded && openProjectSlug && !projects.some((p) => p.slug === openProjectSlug)) {
      navigateGlobal('projects');
    }
  }, [projectsLoaded, openProjectSlug, projects]);

  const openProjectObj = openProjectSlug
    ? projects.find((p) => p.slug === openProjectSlug) || null
    : null;

  const handleCreateProject = async (payload) => {
    const res = await api.createProject(payload);
    await refreshAll();
    openProject(res.project.slug, 'builder');
  };

  const handleDeleteProject = async (slug) => {
    await api.deleteProject(slug);
    if (openProjectSlug === slug) {
      navigateGlobal('projects');
    }
    await refreshAll();
  };

  const handleUpdateProject = async (slug, updates) => {
    await api.updateProject(slug, updates);
    await refreshAll();
  };

  const handleInstallModule = async (slug, moduleId) => {
    await api.installModule(slug, moduleId);
    await refreshAll();
  };

  const handleRemoveModule = async (slug, moduleId) => {
    await api.removeModule(slug, moduleId);
    await refreshAll();
  };

  const handleUpdateModuleConfig = async (slug, moduleId, config) => {
    await api.updateModuleConfig(slug, moduleId, config);
    await refreshAll();
  };

  const handleApplyTemplate = async (slug, payload) => {
    const res = await api.applyTemplate(slug, payload);
    await refreshAll();
    return res;
  };

  const handleUseTemplate = (templateId) => {
    setCreateTemplateId(templateId);
    navigateGlobal('projects');
    setCreateOpen(true);
  };

  const handleGenerate = async (slug, opts) => {
    const res = await api.generateWebsite(slug, opts);
    await refreshAll();
    return res;
  };

  const handleSaveStudioTheme = async (updates) => {
    const next = await api.saveStudioTheme(updates);
    setStudioTheme(next.studioTheme);
    applyStudioThemeToDocument(next);
    return next;
  };

  const handleToggleMode = () => {
    if (!studioTheme) return;
    const nextMode = studioTheme.mode === 'dark' ? 'light' : 'dark';
    handleSaveStudioTheme({ mode: nextMode });
  };

  const handleOpenCreate = () => {
    navigateGlobal('projects');
    setCreateOpen(true);
  };

  return (
    <StudioLayout
      globalTab={globalTab}
      onGlobalTabChange={navigateGlobal}
      openProject={openProjectObj}
      projectTab={projectTab}
      onProjectTabChange={changeProjectTab}
      projects={projects}
      onOpenProject={openProject}
      onCloseProject={navigateGlobal}
      onOpenCreate={handleOpenCreate}
      themeMode={studioTheme?.mode || 'light'}
      onToggleMode={handleToggleMode}
    >
      {openProjectObj ? (
        <>
          {projectTab === 'builder' && (
            <WebsiteBuilderPage
              project={openProjectObj}
              modules={modules}
              templates={templates}
              foundationStyles={foundationStylesConfig?.foundationStyles}
              typeStyles={typeStylesConfig?.typeStyles}
              onUpdateProject={handleUpdateProject}
              onInstallModule={handleInstallModule}
              onRemoveModule={handleRemoveModule}
              onUpdateModuleConfig={handleUpdateModuleConfig}
              onApplyTemplate={handleApplyTemplate}
              onGenerate={handleGenerate}
              onOpenProjectTab={changeProjectTab}
            />
          )}

          {projectTab === 'preview' && (
            <PreviewPage project={openProjectObj} />
          )}

          {projectTab === 'hosting' && (
            <HostingPage
              project={openProjectObj}
              onOpenGlobalSettings={() => navigateGlobal('settings')}
            />
          )}

          {projectTab === 'developer' && (
            <DeveloperAccessPage project={openProjectObj} />
          )}
        </>
      ) : (
        <>
          {globalTab === 'dashboard' && (
            <DashboardPage
              projects={projects}
              modules={modules}
              templates={templates}
              onOpenProject={openProject}
              onNavigateGlobal={navigateGlobal}
              onOpenCreate={handleOpenCreate}
            />
          )}

          {globalTab === 'projects' && (
            <ProjectsPage
              projects={projects}
              modules={modules}
              templates={templates}
              foundationStyles={foundationStylesConfig?.foundationStyles}
              typeStyles={typeStylesConfig?.typeStyles}
              onOpenProject={openProject}
              onCreateProject={handleCreateProject}
              onDeleteProject={handleDeleteProject}
              createOpen={createOpen}
              setCreateOpen={setCreateOpen}
              initialTemplateId={createTemplateId}
              onClearInitialTemplate={() => setCreateTemplateId('')}
            />
          )}

          {globalTab === 'templates' && (
            <TemplatesPage
              templates={templates}
              modules={modules}
              onUseTemplate={handleUseTemplate}
            />
          )}

          {globalTab === 'modules' && (
            <ModuleLibraryPage modules={modules} />
          )}

          {globalTab === 'placeholders' && <PlaceholderGalleryPage />}

          {globalTab === 'settings' && (
            <GlobalSettingsPage
              studioTheme={studioTheme}
              foundationStylesConfig={foundationStylesConfig}
              typeStylesConfig={typeStylesConfig}
              onSaveStudioTheme={handleSaveStudioTheme}
            />
          )}
        </>
      )}
    </StudioLayout>
  );
}

export default App;

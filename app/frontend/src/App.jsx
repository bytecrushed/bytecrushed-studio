import React, { useEffect, useLayoutEffect, useState } from 'react';
import { StudioLayout } from '@/layouts/StudioLayout';
import { DashboardPage } from '@/pages/DashboardPage';
import { GlobalSettingsPage } from '@/pages/GlobalSettingsPage';
import { ModuleLibraryPage } from '@/pages/ModuleLibraryPage';
import { PlaceholderGalleryPage } from '@/pages/PlaceholderGalleryPage';
import { ProjectsPage } from '@/pages/ProjectsPage';
import { WebsiteBuilderPage } from '@/pages/WebsiteBuilderPage';
import { api } from '@/lib/api';

const VALID_GLOBAL_TABS = new Set(['dashboard', 'projects', 'modules', 'placeholders', 'settings']);

function parseLocationHash() {
  const raw = (window.location.hash || '').replace(/^#\/?/, '');
  const parts = raw.split('/').filter(Boolean);
  if (parts[0] === 'site' && parts[1]) {
    const slug = decodeURIComponent(parts[1]);
    return { openProjectSlug: slug, globalTab: 'projects' };
  }
  const tab = VALID_GLOBAL_TABS.has(parts[0]) ? parts[0] : 'dashboard';
  return { openProjectSlug: null, globalTab: tab };
}

function writeLocationHash({ openProjectSlug, globalTab }) {
  const nextHash = openProjectSlug
    ? `#/site/${encodeURIComponent(openProjectSlug)}`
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

  const [projects, setProjects] = useState([]);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [modules, setModules] = useState([]);
  const [studioTheme, setStudioTheme] = useState(null);
  const [foundationStylesConfig, setFoundationStylesConfig] = useState(null);
  const [typeStylesConfig, setTypeStylesConfig] = useState(null);
  const [effectStylesConfig, setEffectStylesConfig] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [globalTab, openProjectSlug]);

  const navigateGlobal = (tab) => {
    const nextTab = VALID_GLOBAL_TABS.has(tab) ? tab : 'dashboard';
    setOpenProjectSlug(null);
    setGlobalTab(nextTab);
    writeLocationHash({ openProjectSlug: null, globalTab: nextTab });
  };

  const openProject = (slug) => {
    setOpenProjectSlug(slug);
    writeLocationHash({ openProjectSlug: slug });
  };

  useEffect(() => {
    const onPopOrHash = () => {
      const parsed = parseLocationHash();
      setOpenProjectSlug(parsed.openProjectSlug);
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
    const [projRes, modRes, foundationRes, typeRes, effectRes, studioThemeRes] =
      await Promise.all([
        api.getProjects(),
        api.getModules(),
        api.getFoundationStyles(),
        api.getTypeStyles(),
        api.getEffectStyles().catch(() => ({ effectStyles: {} })),
        api.getStudioTheme()
      ]);
    const list = projRes.projects || [];
    setProjects(list);
    setProjectsLoaded(true);
    setModules(modRes.modules || []);
    setFoundationStylesConfig(foundationRes);
    setTypeStylesConfig(typeRes);
    setEffectStylesConfig(effectRes);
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
    openProject(res.project.slug);
  };

  const handleDeleteProject = async (slug) => {
    await api.deleteProject(slug);
    if (openProjectSlug === slug) {
      navigateGlobal('projects');
    }
    await refreshAll();
  };

  const handleUpdateProject = async (slug, updates) => {
    const res = await api.updateProject(slug, updates);
    await refreshAll();
    return res;
  };

  const handleInstallModule = async (slug, moduleId) => {
    const res = await api.installModule(slug, moduleId);
    await refreshAll();
    return res;
  };

  const handleRemoveModule = async (slug, moduleId) => {
    const res = await api.removeModule(slug, moduleId);
    await refreshAll();
    return res;
  };

  const handleUpdateModuleConfig = async (slug, moduleId, config) => {
    const res = await api.updateModuleConfig(slug, moduleId, config);
    await refreshAll();
    return res;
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
      projects={projects}
      onOpenProject={openProject}
      onCloseProject={navigateGlobal}
      onOpenCreate={handleOpenCreate}
      themeMode={studioTheme?.mode || 'light'}
      onToggleMode={handleToggleMode}
    >
      {openProjectObj ? (
        <WebsiteBuilderPage
          project={openProjectObj}
          modules={modules}
          foundationStyles={foundationStylesConfig?.foundationStyles}
          typeStyles={typeStylesConfig?.typeStyles}
          effectStyles={effectStylesConfig?.effectStyles}
          onUpdateProject={handleUpdateProject}
          onInstallModule={handleInstallModule}
          onRemoveModule={handleRemoveModule}
          onUpdateModuleConfig={handleUpdateModuleConfig}
          onGenerate={handleGenerate}
          onOpenGlobalSettings={() => navigateGlobal('settings')}
        />
      ) : (
        <>
          {globalTab === 'dashboard' && (
            <DashboardPage
              projects={projects}
              modules={modules}
              onOpenProject={openProject}
              onNavigateGlobal={navigateGlobal}
              onOpenCreate={handleOpenCreate}
            />
          )}

          {globalTab === 'projects' && (
            <ProjectsPage
              projects={projects}
              modules={modules}
              foundationStyles={foundationStylesConfig?.foundationStyles}
              typeStyles={typeStylesConfig?.typeStyles}
              onOpenProject={openProject}
              onCreateProject={handleCreateProject}
              onDeleteProject={handleDeleteProject}
              createOpen={createOpen}
              setCreateOpen={setCreateOpen}
            />
          )}

          {globalTab === 'modules' && <ModuleLibraryPage modules={modules} />}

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

import React, { useEffect, useState } from 'react';
import { StudioLayout } from '@/layouts/StudioLayout';
import { DashboardPage } from '@/pages/DashboardPage';
import { DeveloperAccessPage } from '@/pages/DeveloperAccessPage';
import { HostingPage } from '@/pages/HostingPage';
import { ModuleLibraryPage } from '@/pages/ModuleLibraryPage';
import { PreviewPage } from '@/pages/PreviewPage';
import { ProjectsPage } from '@/pages/ProjectsPage';
import { ThemeEditorPage } from '@/pages/ThemeEditorPage';
import { WebsiteBuilderPage } from '@/pages/WebsiteBuilderPage';
import { api } from '@/lib/api';

function applyThemeToDocument(themesConfig) {
  if (!themesConfig) return;
  const activeId = themesConfig.activeThemeId;
  const mode = themesConfig.activeMode === 'dark' ? 'dark' : 'light';
  const theme = themesConfig.themes?.[activeId];
  if (!theme) return;

  const root = document.documentElement;
  root.classList.toggle('dark', mode === 'dark');

  const vars = theme[mode] || {};
  for (const [k, v] of Object.entries(vars)) {
    root.style.setProperty(`--${k}`, v);
  }
  if (theme.tokens?.radius) root.style.setProperty('--radius', theme.tokens.radius);
  if (theme.tokens?.fontSans) root.style.setProperty('--font-sans', theme.tokens.fontSans);
  if (theme.tokens?.fontMono) root.style.setProperty('--font-mono', theme.tokens.fontMono);
}

export function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [projects, setProjects] = useState([]);
  const [modules, setModules] = useState([]);
  const [themesConfig, setThemesConfig] = useState(null);
  const [activeSlug, setActiveSlug] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const refreshAll = async () => {
    const [projRes, modRes, themeRes] = await Promise.all([
      api.getProjects(),
      api.getModules(),
      api.getThemes()
    ]);
    const list = projRes.projects || [];
    setProjects(list);
    setModules(modRes.modules || []);
    setThemesConfig(themeRes);
    applyThemeToDocument(themeRes);

    if (!activeSlug && list.length > 0) {
      setActiveSlug(list[0].slug);
    } else if (activeSlug && !list.some((p) => p.slug === activeSlug)) {
      setActiveSlug(list[0]?.slug || '');
    }
  };

  useEffect(() => {
    refreshAll().catch(console.error);
  }, []);

  const activeProject = projects.find((p) => p.slug === activeSlug) || null;

  const handleCreateProject = async (payload) => {
    const res = await api.createProject(payload);
    await refreshAll();
    setActiveSlug(res.project.slug);
    setActiveTab('builder');
  };

  const handleDeleteProject = async (slug) => {
    await api.deleteProject(slug);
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

  const handleGenerate = async (slug, opts) => {
    const res = await api.generateWebsite(slug, opts);
    await refreshAll();
    return res;
  };

  const handleSetActiveTheme = async (themeId, mode) => {
    const next = await api.setActiveTheme(themeId, mode);
    setThemesConfig(next);
    applyThemeToDocument(next);
  };

  const handleSaveTheme = async (theme) => {
    const next = await api.saveTheme(theme);
    setThemesConfig(next);
    applyThemeToDocument(next);
  };

  const handleToggleMode = () => {
    if (!themesConfig) return;
    const nextMode = themesConfig.activeMode === 'dark' ? 'light' : 'dark';
    handleSetActiveTheme(themesConfig.activeThemeId, nextMode);
  };

  return (
    <StudioLayout
      activeTab={activeTab}
      onTabChange={setActiveTab}
      activeProject={activeProject}
      themeMode={themesConfig?.activeMode || 'light'}
      onToggleMode={handleToggleMode}
    >
      {activeTab === 'dashboard' && (
        <DashboardPage
          projects={projects}
          modules={modules}
          activeProject={activeProject}
          onSelectProject={setActiveSlug}
          onNavigate={setActiveTab}
          onOpenCreate={() => {
            setActiveTab('projects');
            setCreateOpen(true);
          }}
        />
      )}

      {activeTab === 'projects' && (
        <ProjectsPage
          projects={projects}
          modules={modules}
          themes={themesConfig?.themes}
          activeProject={activeProject}
          onSelectProject={setActiveSlug}
          onCreateProject={handleCreateProject}
          onDeleteProject={handleDeleteProject}
          onNavigate={setActiveTab}
          createOpen={createOpen}
          setCreateOpen={setCreateOpen}
        />
      )}

      {activeTab === 'modules' && (
        <ModuleLibraryPage
          modules={modules}
          activeProject={activeProject}
          onInstallModule={handleInstallModule}
        />
      )}

      {activeTab === 'builder' && (
        <WebsiteBuilderPage
          activeProject={activeProject}
          modules={modules}
          themes={themesConfig?.themes}
          onUpdateProject={handleUpdateProject}
          onInstallModule={handleInstallModule}
          onRemoveModule={handleRemoveModule}
          onUpdateModuleConfig={handleUpdateModuleConfig}
          onGenerate={handleGenerate}
          onNavigate={setActiveTab}
        />
      )}

      {activeTab === 'themes' && (
        <ThemeEditorPage
          themesConfig={themesConfig}
          onSetActiveTheme={handleSetActiveTheme}
          onSaveTheme={handleSaveTheme}
        />
      )}

      {activeTab === 'preview' && (
        <PreviewPage activeProject={activeProject} onNavigate={setActiveTab} />
      )}

      {activeTab === 'hosting' && (
        <HostingPage activeProject={activeProject} onNavigate={setActiveTab} />
      )}

      {activeTab === 'developer' && (
        <DeveloperAccessPage activeProject={activeProject} onNavigate={setActiveTab} />
      )}
    </StudioLayout>
  );
}

export default App;

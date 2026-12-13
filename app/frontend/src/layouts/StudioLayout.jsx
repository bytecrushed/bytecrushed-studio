import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Blocks,
  ChevronLeft,
  ChevronRight,
  Code2,
  Eye,
  FolderKanban,
  FolderPlus,
  Globe,
  Hammer,
  Images,
  LayoutDashboard,
  LayoutTemplate,
  Menu,
  Moon,
  Server,
  Settings,
  Sun,
  X
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const GLOBAL_NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'projects', label: 'Websites', icon: FolderKanban },
  { id: 'templates', label: 'Templates', icon: LayoutTemplate },
  { id: 'modules', label: 'Modules', icon: Blocks },
  { id: 'placeholders', label: 'Placeholders', icon: Images },
  { id: 'settings', label: 'Global Settings', icon: Settings }
];

const PROJECT_NAV_ITEMS = [
  { id: 'builder', label: 'Builder & Settings', icon: Hammer },
  { id: 'preview', label: 'Live Preview', icon: Eye },
  { id: 'hosting', label: 'Hosting & Domains', icon: Server },
  { id: 'developer', label: 'Developer Files', icon: Code2 }
];

const SIDEBAR_COLLAPSED_KEY = 'bc-studio-sidebar-collapsed';

function readCollapsedPreference() {
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function StudioLayout({
  globalTab,
  onGlobalTabChange,
  openProject,
  projectTab,
  onProjectTabChange,
  projects = [],
  onOpenProject,
  onCloseProject,
  onOpenCreate,
  themeMode,
  onToggleMode,
  children
}) {
  const inProject = Boolean(openProject);
  const pageKey = openProject ? `site:${openProject.slug}:${projectTab}` : `global:${globalTab}`;
  const [collapsed, setCollapsed] = useState(readCollapsedPreference);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(
    () => window.matchMedia('(min-width: 1024px)').matches
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? '1' : '0');
    } catch {
      // Ignore storage failures (private browsing, etc.)
    }
  }, [collapsed]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const root = document.documentElement;
    const previousHtmlOverflow = root.style.overflow;
    const previousBodyOverflow = document.body.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - root.clientWidth;

    root.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    const onKeyDown = (event) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      root.style.overflow = previousHtmlOverflow;
      document.body.style.overflow = previousBodyOverflow;
      document.body.style.paddingRight = previousPaddingRight;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 1024px)');
    const onChange = (event) => {
      setIsDesktop(event.matches);
      if (event.matches) setMobileOpen(false);
    };
    mediaQuery.addEventListener('change', onChange);
    return () => mediaQuery.removeEventListener('change', onChange);
  }, []);

  const closeMobile = () => setMobileOpen(false);
  const handleGlobalTab = (tab) => {
    onGlobalTabChange(tab);
    closeMobile();
  };
  const handleProjectTab = (tab) => {
    onProjectTabChange(tab);
    closeMobile();
  };
  const handleOpenProject = (slug, tab) => {
    onOpenProject(slug, tab);
    closeMobile();
  };
  const handleCloseProject = (tab) => {
    onCloseProject(tab);
    closeMobile();
  };
  const handleOpenCreate = () => {
    onOpenCreate();
    closeMobile();
  };

  const themeToggle = (className) => (
    <Button
      variant="ghost"
      size="icon"
      className={className}
      onClick={onToggleMode}
      title="Toggle light/dark mode"
      aria-label="Toggle light/dark mode"
    >
      {themeMode === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </Button>
  );

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-card px-3 lg:hidden">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation"
          aria-expanded={mobileOpen}
          aria-controls="bc-studio-sidebar"
        >
          <Menu className="h-5 w-5" />
        </Button>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="min-w-0 flex-1 text-left"
          aria-label="Open navigation"
        >
          <div className="truncate text-sm font-bold tracking-tight">
            {inProject ? openProject.name : 'ByteCrushed Studio'}
          </div>
          <div className="truncate text-[11px] text-muted-foreground">
            {inProject ? 'Website Workspace' : 'Global Platform'}
          </div>
        </button>
        {themeToggle('')}
      </header>

      <div className="flex">
        {mobileOpen && (
          <button
            type="button"
            aria-label="Close navigation"
            className="fixed inset-0 z-40 bg-black/50 lg:hidden"
            onClick={closeMobile}
          />
        )}

        <aside
          id="bc-studio-sidebar"
          aria-label="Studio navigation"
          inert={!mobileOpen && !isDesktop}
          className={cn(
            'fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r bg-card transition-[transform,width] duration-200 lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:max-w-none lg:translate-x-0 lg:overflow-hidden',
            mobileOpen ? 'translate-x-0' : '-translate-x-full',
            collapsed ? 'lg:w-[76px]' : 'lg:w-64'
          )}
        >
          <div
            className={cn(
              'flex items-center justify-between gap-2 border-b px-4 py-4',
              collapsed && 'lg:flex-col lg:gap-2 lg:px-2 lg:py-3'
            )}
          >
            <button
              type="button"
              onClick={() => handleCloseProject('dashboard')}
              title="ByteCrushed Studio"
              className={cn(
                'text-left transition-opacity hover:opacity-80',
                collapsed && 'lg:flex lg:w-full lg:justify-center'
              )}
            >
              <div className={cn('text-sm font-bold tracking-tight', collapsed && 'lg:hidden')}>
                ByteCrushed Studio
              </div>
              <div className={cn('text-xs text-muted-foreground', collapsed && 'lg:hidden')}>
                {inProject ? 'Website Workspace' : 'Global Platform'}
              </div>
              <span
                className={cn(
                  'hidden h-8 w-8 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground',
                  collapsed && 'lg:flex'
                )}
              >
                BC
              </span>
            </button>

            <div className={cn('flex items-center gap-1', collapsed && 'lg:flex-col')}>
              {themeToggle('hidden lg:inline-flex')}
              <Button
                variant="ghost"
                size="icon"
                className="hidden lg:inline-flex"
                onClick={() => setCollapsed((value) => !value)}
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-expanded={!collapsed}
              >
                {collapsed ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronLeft className="h-4 w-4" />
                )}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                onClick={closeMobile}
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {inProject ? (
            <>
              <div
                className={cn(
                  'space-y-2.5 border-b bg-primary/5 px-3 py-3',
                  collapsed && 'lg:hidden'
                )}
              >
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 w-full justify-start gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
                  onClick={() => handleCloseProject('projects')}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to All Websites
                </Button>

                <div className="rounded-md border border-primary/25 bg-background px-2.5 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-primary">
                      Website Scope
                    </span>
                    <Badge variant="secondary" className="text-[10px]">
                      {Object.keys(openProject.modules || {}).length} mods
                    </Badge>
                  </div>
                  <div className="mt-1 truncate text-sm font-semibold">{openProject.name}</div>
                  <div className="truncate font-mono text-[11px] text-muted-foreground">
                    /{openProject.slug}
                  </div>

                  {projects.length > 1 && (
                    <div className="mt-2 border-t pt-2">
                      <label className="sr-only" htmlFor="bc-switch-website">
                        Switch website
                      </label>
                      <select
                        id="bc-switch-website"
                        className="h-7 w-full rounded border border-input bg-muted/40 px-2 text-xs text-foreground"
                        value={openProject.slug}
                        onChange={(e) => handleOpenProject(e.target.value, projectTab)}
                      >
                        {projects.map((p) => (
                          <option key={p.slug} value={p.slug}>
                            Switch: {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>

              {collapsed && (
                <div className="hidden border-b bg-primary/5 px-2 py-3 lg:flex lg:justify-center">
                  <button
                    type="button"
                    onClick={() => handleCloseProject('projects')}
                    title={`${openProject.name} — back to all websites`}
                    aria-label={`${openProject.name} — back to all websites`}
                    className="flex h-9 w-9 items-center justify-center rounded-md border border-primary/25 bg-background text-primary transition-colors hover:bg-accent"
                  >
                    <Globe className="h-4 w-4" />
                  </button>
                </div>
              )}

              <nav
                className={cn(
                  'flex-1 space-y-1 overflow-y-auto p-3',
                  collapsed && 'lg:p-2'
                )}
              >
                <div
                  className={cn(
                    'px-3 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground',
                    collapsed && 'lg:hidden'
                  )}
                >
                  This Website
                </div>
                {PROJECT_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = projectTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleProjectTab(item.id)}
                      title={item.label}
                      aria-label={item.label}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                        collapsed && 'lg:justify-center lg:px-0',
                        isActive
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className={cn(collapsed && 'lg:hidden')}>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </>
          ) : (
            <>
              <nav
                className={cn(
                  'flex-1 space-y-4 overflow-y-auto p-3',
                  collapsed && 'lg:p-2'
                )}
              >
                <div className="space-y-1">
                  <div
                    className={cn(
                      'px-3 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground',
                      collapsed && 'lg:hidden'
                    )}
                  >
                    Global Studio
                  </div>
                  {GLOBAL_NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive = globalTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleGlobalTab(item.id)}
                        title={item.label}
                        aria-label={item.label}
                        aria-current={isActive ? 'page' : undefined}
                        className={cn(
                          'flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                          collapsed && 'lg:justify-center lg:px-0',
                          isActive
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                        )}
                      >
                        <span className="flex items-center gap-3">
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className={cn(collapsed && 'lg:hidden')}>{item.label}</span>
                        </span>
                        {item.id === 'projects' && (
                          <Badge
                            variant={isActive ? 'secondary' : 'outline'}
                            className={cn('h-5 px-1.5 text-[10px]', collapsed && 'lg:hidden')}
                          >
                            {projects.length}
                          </Badge>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className={cn('space-y-1 border-t pt-3', collapsed && 'lg:hidden')}>
                  <div className="flex items-center justify-between px-3 pb-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Websites
                    </span>
                    <button
                      type="button"
                      onClick={handleOpenCreate}
                      title="Create new website"
                      aria-label="Create new website"
                      className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                    >
                      <FolderPlus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {projects.length === 0 ? (
                    <p className="px-3 py-1 text-xs text-muted-foreground">No websites yet.</p>
                  ) : (
                    projects.map((p) => (
                      <button
                        key={p.slug}
                        type="button"
                        onClick={() => handleOpenProject(p.slug, 'builder')}
                        title={p.name}
                        className="flex w-full items-center justify-between gap-2 rounded-md px-3 py-1.5 text-left text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <Globe className="h-3.5 w-3.5 shrink-0 opacity-70" />
                          <span className="truncate">{p.name}</span>
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </nav>

              <div
                className={cn(
                  'border-t p-3 text-[11px] text-muted-foreground',
                  collapsed && 'lg:hidden'
                )}
              >
                Two-Sided Module Architecture • Public + Owner
              </div>
            </>
          )}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <main className="flex-1 p-4 sm:p-6 lg:p-8">
            <div key={pageKey} className="bc-page-enter">
              {children}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

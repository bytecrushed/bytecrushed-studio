import React from 'react';
import {
  ArrowLeft,
  Blocks,
  Code2,
  Eye,
  FolderKanban,
  FolderPlus,
  Globe,
  Hammer,
  Images,
  LayoutDashboard,
  LayoutTemplate,
  Moon,
  Server,
  Settings,
  Sun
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
  return (
    <div className="flex min-h-screen bg-muted/30">
      <aside className="flex w-64 shrink-0 flex-col border-r bg-card">
        <div className="flex items-center justify-between border-b px-4 py-4">
          <button
            type="button"
            onClick={() => onCloseProject('dashboard')}
            className="text-left transition-opacity hover:opacity-80"
          >
            <div className="text-sm font-bold tracking-tight">ByteCrushed Studio</div>
            <div className="text-xs text-muted-foreground">
              {inProject ? 'Website Workspace' : 'Global Platform'}
            </div>
          </button>
          <Button variant="ghost" size="icon" onClick={onToggleMode} title="Toggle light/dark mode">
            {themeMode === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </div>

        {inProject ? (
          <>
            <div className="border-b bg-primary/5 px-3 py-3 space-y-2.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 w-full justify-start gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
                onClick={() => onCloseProject('projects')}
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
                      onChange={(e) => onOpenProject(e.target.value, projectTab)}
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

            <nav className="flex-1 space-y-1 p-3">
              <div className="px-3 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                This Website
              </div>
              {PROJECT_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = projectTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onProjectTabChange(item.id)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

          </>
        ) : (
          <>
            <nav className="flex-1 space-y-4 overflow-y-auto p-3">
              <div className="space-y-1">
                <div className="px-3 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Global Studio
                </div>
                {GLOBAL_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = globalTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onGlobalTabChange(item.id)}
                      className={cn(
                        'flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                      )}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {item.id === 'projects' && (
                        <Badge
                          variant={isActive ? 'secondary' : 'outline'}
                          className="h-5 px-1.5 text-[10px]"
                        >
                          {projects.length}
                        </Badge>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="border-t pt-3 space-y-1">
                <div className="flex items-center justify-between px-3 pb-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Websites
                  </span>
                  <button
                    type="button"
                    onClick={onOpenCreate}
                    title="Create new website"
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
                      onClick={() => onOpenProject(p.slug, 'builder')}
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

            <div className="border-t p-3 text-[11px] text-muted-foreground">
              Two-Sided Module Architecture • Public + Owner
            </div>
          </>
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <main className="flex-1 overflow-auto p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

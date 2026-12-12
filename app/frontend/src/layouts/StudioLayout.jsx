import React from 'react';
import {
  Blocks,
  Code2,
  Eye,
  FolderKanban,
  Hammer,
  LayoutDashboard,
  Moon,
  Palette,
  Server,
  Sun
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'modules', label: 'Module Library', icon: Blocks },
  { id: 'builder', label: 'Website Builder', icon: Hammer },
  { id: 'themes', label: 'Theme Editor', icon: Palette },
  { id: 'preview', label: 'Preview', icon: Eye },
  { id: 'hosting', label: 'Hosting & Deploy', icon: Server },
  { id: 'developer', label: 'Developer Access', icon: Code2 }
];

export function StudioLayout({
  activeTab,
  onTabChange,
  activeProject,
  themeMode,
  onToggleMode,
  children
}) {
  return (
    <div className="flex min-h-screen bg-muted/30">
      <aside className="flex w-64 shrink-0 flex-col border-r bg-card">
        <div className="flex items-center justify-between border-b px-4 py-4">
          <div>
            <div className="text-sm font-bold tracking-tight">ByteCrushed Studio</div>
            <div className="text-xs text-muted-foreground">Internal Platform v1.0</div>
          </div>
          <Button variant="ghost" size="icon" onClick={onToggleMode} title="Toggle light/dark mode">
            {themeMode === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </div>

        {activeProject ? (
          <div className="border-b bg-muted/40 px-4 py-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Active Project
            </div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="truncate text-sm font-semibold">{activeProject.name}</span>
              <Badge variant="secondary" className="text-[10px]">
                {Object.keys(activeProject.modules || {}).length} mods
              </Badge>
            </div>
          </div>
        ) : (
          <div className="border-b bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
            No project selected
          </div>
        )}

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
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

        <div className="border-t p-3 text-[11px] text-muted-foreground">
          Two-Sided Module Architecture • Public + Owner
        </div>
      </aside>

      <main className="flex-1 overflow-auto p-6 lg:p-8">{children}</main>
    </div>
  );
}

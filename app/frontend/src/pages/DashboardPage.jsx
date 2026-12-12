import React from 'react';
import { ArrowRight, Blocks, Eye, FolderPlus, Hammer, Palette } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export function DashboardPage({ projects, modules, activeProject, onSelectProject, onNavigate, onOpenCreate }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Studio Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Create, assemble, preview, and manage independent two-sided client websites.
          </p>
        </div>
        <Button onClick={onOpenCreate}>
          <FolderPlus className="h-4 w-4" />
          New Website Project
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Client Projects</CardDescription>
            <CardTitle className="text-3xl">{projects.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <Button variant="link" className="px-0" onClick={() => onNavigate('projects')}>
              Manage projects <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Discovered Modules</CardDescription>
            <CardTitle className="text-3xl">{modules.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <Button variant="link" className="px-0" onClick={() => onNavigate('modules')}>
              Browse module library <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active Project</CardDescription>
            <CardTitle className="truncate text-xl">
              {activeProject ? activeProject.name : 'None Selected'}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={!activeProject}
              onClick={() => onNavigate('builder')}
            >
              <Hammer className="h-3.5 w-3.5" /> Builder
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!activeProject}
              onClick={() => onNavigate('preview')}
            >
              <Eye className="h-3.5 w-3.5" /> Preview
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent Projects</CardTitle>
            <CardDescription>Select a project to configure modules, theme, or preview.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {projects.length === 0 ? (
              <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                No projects yet. Click "New Website Project" to create your first site.
              </div>
            ) : (
              projects.slice(0, 5).map((p) => (
                <div
                  key={p.slug}
                  className="flex items-center justify-between rounded-md border p-3 hover:bg-accent/50"
                >
                  <div>
                    <div className="font-medium">{p.name}</div>
                    <div className="text-xs text-muted-foreground">
                      /{p.slug} • {Object.keys(p.modules || {}).length} modules
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant={activeProject?.slug === p.slug ? 'default' : 'outline'}
                      onClick={() => {
                        onSelectProject(p.slug);
                        onNavigate('builder');
                      }}
                    >
                      {activeProject?.slug === p.slug ? 'Open' : 'Select'}
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Architecture Overview</CardTitle>
            <CardDescription>How ByteCrushed Studio assembles independent websites.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-start gap-3 rounded-md border p-3">
              <Blocks className="mt-0.5 h-4 w-4 text-primary" />
              <div>
                <div className="font-medium">Unified Base + Integrated Modules</div>
                <p className="text-xs text-muted-foreground">
                  The required Base module provides the Header, Navigation, and Footer shell. Optional modules (Pages, Contact, Blog, Gallery) integrate directly into Base.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-md border p-3">
              <Eye className="mt-0.5 h-4 w-4 text-primary" />
              <div>
                <div className="font-medium">Two-Sided Module Contract</div>
                <p className="text-xs text-muted-foreground">
                  Every module pairs a public visitor interface (/) with an owner management portal (/manage), sharing the same JSON data and services.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-md border p-3">
              <Palette className="mt-0.5 h-4 w-4 text-primary" />
              <div>
                <div className="font-medium">Central Design System</div>
                <p className="text-xs text-muted-foreground">
                  Studio and generated websites share CSS-variable theme tokens configured in Theme Editor.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

import React from 'react';
import { ArrowRight, Blocks, Eye, FolderPlus, Hammer, Palette, Server, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function DashboardPage({ projects, modules, templates, onOpenProject, onNavigateGlobal, onOpenCreate }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Studio Dashboard</h1>
        </div>
        <Button onClick={onOpenCreate}>
          <FolderPlus className="h-4 w-4" />
          New Website
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Client Websites</CardDescription>
            <CardTitle className="text-3xl">{projects.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <Button variant="link" className="px-0" onClick={() => onNavigateGlobal('projects')}>
              View all websites <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Templates</CardDescription>
            <CardTitle className="text-3xl">{(templates || []).length}</CardTitle>
          </CardHeader>
          <CardContent>
            <Button variant="link" className="px-0" onClick={() => onNavigateGlobal('templates')}>
              Browse site templates <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Modules</CardDescription>
            <CardTitle className="text-3xl">{modules.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <Button variant="link" className="px-0" onClick={() => onNavigateGlobal('modules')}>
              Browse modules <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Global Infrastructure</CardDescription>
            <CardTitle className="text-xl">Tunnel, Email &amp; Stripe</CardTitle>
          </CardHeader>
          <CardContent>
            <Button size="sm" variant="outline" onClick={() => onNavigateGlobal('settings')}>
              <Settings className="h-3.5 w-3.5" /> Global Settings
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Your Websites</CardTitle>
            <CardDescription>Open any website directly to edit its settings, modules, preview, or hosting.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {projects.length === 0 ? (
              <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                No websites yet. Click &quot;New Website&quot; to create your first site.
              </div>
            ) : (
              projects.slice(0, 6).map((p) => (
                <div
                  key={p.slug}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 hover:bg-accent/40"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">{p.name}</div>
                    <div className="text-xs text-muted-foreground">
                      /{p.slug} • {Object.keys(p.modules || {}).length} modules
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button size="sm" onClick={() => onOpenProject(p.slug, 'builder')}>
                      <Hammer className="h-3.5 w-3.5" /> Open
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => onOpenProject(p.slug, 'preview')}>
                      <Eye className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => onOpenProject(p.slug, 'hosting')}>
                      <Server className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Global vs Website Scope</CardTitle>
            <CardDescription>How ByteCrushed Studio separates shared platform tools from individual websites.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-start gap-3 rounded-md border p-3">
              <Settings className="mt-0.5 h-4 w-4 text-primary" />
              <div>
                <div className="font-medium">Global Studio</div>
                <p className="text-xs text-muted-foreground">
                  Studio theme, Templates, Modules, Cloudflare Tunnel server connection, and Resend email delivery apply across all websites.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-md border p-3">
              <Blocks className="mt-0.5 h-4 w-4 text-primary" />
              <div>
                <div className="font-medium">Per-Website Workspaces</div>
                <p className="text-xs text-muted-foreground">
                  Each website has its own Builder, Modules, Layouts, Live Preview, Domain/DNS Hosting, and Developer Files inside <code>projects/&lt;slug&gt;/</code>.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-md border p-3">
              <Palette className="mt-0.5 h-4 w-4 text-primary" />
              <div>
                <div className="font-medium">Two-Sided Module Contract</div>
                <p className="text-xs text-muted-foreground">
                  Every generated website pairs a public visitor interface (/) with an owner portal (/manage) backed by shared project data.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

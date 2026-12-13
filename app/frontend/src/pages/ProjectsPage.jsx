import React from 'react';
import { Code2, Eye, FolderPlus, Hammer, Server, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { WebsiteSetupWizard } from '@/components/WebsiteSetupWizard';

export function ProjectsPage({
  projects,
  modules,
  templates,
  foundationStyles,
  typeStyles,
  onOpenProject,
  onCreateProject,
  onDeleteProject,
  createOpen,
  setCreateOpen,
  initialTemplateId,
  onClearInitialTemplate
}) {
  const templatesById = new Map((templates || []).map((t) => [t.id, t]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Websites</h1>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <FolderPlus className="h-4 w-4" />
          New Website
        </Button>
      </div>

      {projects.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm text-muted-foreground">No websites created yet.</p>
            <Button className="mt-4" onClick={() => setCreateOpen(true)}>
              Create Your First Website
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => (
            <Card key={p.slug} className="flex flex-col transition-colors hover:border-primary/40">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-lg">{p.name}</CardTitle>
                  {p.templateId && (
                    <Badge variant="outline" className="text-[10px]">
                      {templatesById.get(p.templateId)?.name || p.templateId}
                    </Badge>
                  )}
                </div>
                <CardDescription>{p.description || 'No description'}</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 space-y-2 text-xs">
                <div className="text-muted-foreground">
                  Directory: <code>projects/{p.slug}/</code>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Object.keys(p.modules || {}).map((m) => (
                    <Badge key={m} variant="secondary">
                      {m}
                    </Badge>
                  ))}
                </div>
              </CardContent>
              <CardFooter className="flex flex-wrap gap-1.5">
                <Button size="sm" onClick={() => onOpenProject(p.slug, 'builder')}>
                  <Hammer className="h-3.5 w-3.5" /> Builder
                </Button>
                <Button size="sm" variant="outline" onClick={() => onOpenProject(p.slug, 'preview')}>
                  <Eye className="h-3.5 w-3.5" /> Preview
                </Button>
                <Button size="sm" variant="outline" onClick={() => onOpenProject(p.slug, 'hosting')}>
                  <Server className="h-3.5 w-3.5" /> Hosting
                </Button>
                <Button size="sm" variant="outline" onClick={() => onOpenProject(p.slug, 'developer')}>
                  <Code2 className="h-3.5 w-3.5" /> Files
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="ml-auto text-destructive"
                  title="Delete website"
                  onClick={() => onDeleteProject(p.slug)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      <WebsiteSetupWizard
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        templates={templates}
        modules={modules}
        foundationStyles={foundationStyles}
        typeStyles={typeStyles}
        initialTemplateId={initialTemplateId}
        onClearInitialTemplate={onClearInitialTemplate}
        onCreateProject={onCreateProject}
      />
    </div>
  );
}

import React, { useState } from 'react';
import { Code2, Eye, FolderPlus, Hammer, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export function ProjectsPage({
  projects,
  modules,
  themes,
  activeProject,
  onSelectProject,
  onCreateProject,
  onDeleteProject,
  onNavigate,
  createOpen,
  setCreateOpen
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedModules, setSelectedModules] = useState(['base']);
  const [themeId, setThemeId] = useState('bytecrushed-default');
  const [ownerEmail, setOwnerEmail] = useState('owner@bytecrushed.local');
  const [ownerPassword, setOwnerPassword] = useState('changeme123');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const toggleModule = (id, required) => {
    if (required) return;
    setSelectedModules((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await onCreateProject({
        name,
        description,
        modules: selectedModules,
        themeId,
        ownerEmail,
        ownerPassword
      });
      setName('');
      setDescription('');
      setCreateOpen(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Website Projects</h1>
          <p className="text-sm text-muted-foreground">
            Independent client websites stored in <code>projects/&lt;slug&gt;/</code>.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <FolderPlus className="h-4 w-4" />
          Create Project
        </Button>
      </div>

      {projects.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm text-muted-foreground">No projects created yet.</p>
            <Button className="mt-4" onClick={() => setCreateOpen(true)}>
              Create Your First Website
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => {
            const isSelected = activeProject?.slug === p.slug;
            return (
              <Card key={p.slug} className={isSelected ? 'border-primary' : ''}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-lg">{p.name}</CardTitle>
                    {isSelected && <Badge>Active</Badge>}
                  </div>
                  <CardDescription>{p.description || 'No description'}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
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
                <CardFooter className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      onSelectProject(p.slug);
                      onNavigate('builder');
                    }}
                  >
                    <Hammer className="h-3.5 w-3.5" /> Build
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      onSelectProject(p.slug);
                      onNavigate('preview');
                    }}
                  >
                    <Eye className="h-3.5 w-3.5" /> Preview
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      onSelectProject(p.slug);
                      onNavigate('developer');
                    }}
                  >
                    <Code2 className="h-3.5 w-3.5" /> Files
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="ml-auto text-destructive"
                    onClick={() => onDeleteProject(p.slug)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Create New Website Project</DialogTitle>
            <DialogDescription>
              Select modules and configure owner portal credentials for the new independent website.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-md bg-destructive/15 px-3 py-2 text-sm text-destructive">
                {error}
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Project / Business Name</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Acme Plumbing & Heating"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short website tagline or project notes"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Modules (Base is required)</Label>
              <div className="grid grid-cols-2 gap-2 pt-1">
                {modules.map((m) => {
                  const checked = m.required || selectedModules.includes(m.id);
                  return (
                    <label
                      key={m.id}
                      className="flex cursor-pointer items-center justify-between rounded-md border p-2.5 text-sm"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={m.required}
                          onChange={() => toggleModule(m.id, m.required)}
                        />
                        <span>{m.name}</span>
                      </span>
                      {m.required ? (
                        <Badge variant="secondary">Required</Badge>
                      ) : (
                        <Badge variant={m.moduleType === 'functional' ? 'default' : 'outline'} className="text-[10px]">
                          {m.moduleType === 'functional' ? 'Functional' : 'Basic'}
                        </Badge>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Theme</Label>
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={themeId}
                  onChange={(e) => setThemeId(e.target.value)}
                >
                  {Object.values(themes || {}).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Owner Email</Label>
                <Input
                  type="email"
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Owner Portal Password</Label>
              <Input
                type="password"
                value={ownerPassword}
                onChange={(e) => setOwnerPassword(e.target.value)}
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Creating...' : 'Create & Generate Website'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

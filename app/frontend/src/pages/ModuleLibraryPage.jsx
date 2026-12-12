import React, { useState } from 'react';
import { Check, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export function ModuleLibraryPage({ modules, activeProject, onInstallModule }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [moduleType, setModuleType] = useState('all');
  const [inspecting, setInspecting] = useState(null);

  const categories = ['all', ...new Set(modules.map((m) => m.category))];
  const filtered = modules.filter((m) => {
    const matchesQuery =
      m.name.toLowerCase().includes(query.toLowerCase()) ||
      m.description.toLowerCase().includes(query.toLowerCase());
    const matchesCat = category === 'all' || m.category === category;
    const matchesType = moduleType === 'all' || (m.moduleType || 'basic') === moduleType;
    return matchesQuery && matchesCat && matchesType;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Module Library</h1>
          <p className="text-sm text-muted-foreground">
            Basic modules are included free; Functional modules provide interactive workflows for client builds.
          </p>
        </div>
        <div className="relative w-64">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search modules..."
            className="pl-8"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <Button
              key={cat}
              size="sm"
              variant={category === cat ? 'default' : 'outline'}
              onClick={() => setCategory(cat)}
              className="capitalize"
            >
              {cat}
            </Button>
          ))}
        </div>
        <div className="flex gap-1.5">
          {[
            { id: 'all', label: 'All Types' },
            { id: 'basic', label: 'Basic (Free)' },
            { id: 'functional', label: 'Functional (Paid)' }
          ].map((t) => (
            <Button
              key={t.id}
              size="sm"
              variant={moduleType === t.id ? 'default' : 'outline'}
              onClick={() => setModuleType(t.id)}
            >
              {t.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((mod) => {
          const isInstalled = Boolean(activeProject?.modules?.[mod.id]);
          const isFunctional = mod.moduleType === 'functional';
          return (
            <Card key={mod.id} className="flex flex-col">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-lg">{mod.name}</CardTitle>
                  <div className="flex flex-wrap justify-end gap-1">
                    {mod.required && <Badge>Required</Badge>}
                    <Badge variant={isFunctional ? 'default' : 'outline'}>
                      {isFunctional ? 'Functional (Paid)' : 'Basic (Free)'}
                    </Badge>
                    <Badge variant="secondary">{mod.category}</Badge>
                  </div>
                </div>
                <CardDescription>{mod.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 space-y-2 text-xs text-muted-foreground">
                <div>Version: {mod.version}</div>
                <div>Public Entry: <code>{mod.entryPoints?.public}</code></div>
                <div>Owner Entry: <code>{mod.entryPoints?.owner}</code></div>
                <div>Shared Data: <code>{mod.shared?.dataFile}</code></div>
                {mod.dependencies?.length > 0 && (
                  <div>Integrates into: {mod.dependencies.join(', ')}</div>
                )}
              </CardContent>
              <CardFooter className="flex justify-between gap-2">
                <Button size="sm" variant="outline" onClick={() => setInspecting(mod)}>
                  Inspect Manifest
                </Button>
                {activeProject && (
                  <Button
                    size="sm"
                    disabled={isInstalled}
                    onClick={() => onInstallModule(activeProject.slug, mod.id)}
                  >
                    {isInstalled ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> Installed
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" /> Add to Project
                      </>
                    )}
                  </Button>
                )}
              </CardFooter>
            </Card>
          );
        })}
      </div>

      <Dialog open={Boolean(inspecting)} onOpenChange={() => setInspecting(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{inspecting?.name} — manifest.json</DialogTitle>
            <DialogDescription>Module contract, files, and editable content definitions.</DialogDescription>
          </DialogHeader>
          <pre className="max-h-[420px] overflow-auto rounded-md bg-muted p-4 font-mono text-xs">
            {JSON.stringify(inspecting, null, 2)}
          </pre>
        </DialogContent>
      </Dialog>
    </div>
  );
}

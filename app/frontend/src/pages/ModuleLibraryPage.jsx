import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getModuleIcon } from '@/lib/moduleIcons';

function formatCategory(value) {
  if (!value) return '';
  if (value === 'hr') return 'HR';
  return value.replace(/-/g, ' ');
}

export function ModuleLibraryPage({ modules }) {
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
          <h1 className="text-2xl font-bold tracking-tight">Modules</h1>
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
              {cat === 'all' ? 'All' : formatCategory(cat)}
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
          const isFunctional = mod.moduleType === 'functional';
          const Icon = getModuleIcon(mod.id);
          return (
            <Card key={mod.id} className="flex flex-col">
              <CardHeader className="pb-2">
                <div className="flex items-start gap-3">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted/60 text-primary">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="text-base leading-tight">{mod.name}</CardTitle>
                      <Badge
                        variant={isFunctional ? 'default' : 'outline'}
                        className="shrink-0 text-[10px]"
                      >
                        {isFunctional ? 'Functional' : 'Basic'}
                      </Badge>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-muted-foreground">
                      <span className="capitalize">{formatCategory(mod.category)}</span>
                      <span className="opacity-40">·</span>
                      <span>v{mod.version}</span>
                      {mod.required && (
                        <>
                          <span className="opacity-40">·</span>
                          <span>Required</span>
                        </>
                      )}
                      {(mod.dependencies || []).filter((d) => d !== 'base').length > 0 && (
                        <>
                          <span className="opacity-40">·</span>
                          <span>{(mod.dependencies || []).filter((d) => d !== 'base').length} dependencies</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <CardDescription className="mt-2 line-clamp-2 text-xs">
                  {mod.description}
                </CardDescription>
              </CardHeader>
              <CardFooter className="mt-auto pt-0">
                <Button size="sm" variant="outline" onClick={() => setInspecting(mod)}>
                  Inspect manifest
                </Button>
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

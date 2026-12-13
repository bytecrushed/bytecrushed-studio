import React, { useEffect, useMemo, useState } from 'react';
import { Check, Layers, Rocket, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { groupModulesByCategory } from '@/lib/moduleCategories';
import { MODULE_PAGE_ROUTES, getModuleDisplayName } from '@/lib/pageRoutes';

function SelectedCheck({ active }) {
  return (
    <span
      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
        active
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-input bg-background text-transparent'
      }`}
    >
      <Check className="h-2.5 w-2.5" />
    </span>
  );
}

const DEFAULT_MODULES = ['base', 'hero', 'features', 'contact'];

export function WebsiteSetupWizard({ open, onClose, modules = [], onCreateProject }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [selectedModules, setSelectedModules] = useState(DEFAULT_MODULES);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const modulesById = useMemo(() => new Map((modules || []).map((m) => [m.id, m])), [modules]);

  useEffect(() => {
    if (!open) return;
    setError('');
    setSelectedModules((current) => (current.length > 0 ? current : DEFAULT_MODULES));
  }, [open]);

  const requiredByMap = useMemo(() => {
    const map = {};
    const addRequired = (targetId, reason) => {
      if (!targetId || targetId === 'base') return;
      if (!map[targetId]) map[targetId] = [];
      if (!map[targetId].includes(reason)) map[targetId].push(reason);
    };
    for (const moduleId of selectedModules) {
      const mod = modulesById.get(moduleId);
      for (const dependency of mod?.dependencies || []) {
        addRequired(dependency, mod?.name || moduleId);
      }
    }
    return map;
  }, [modulesById, selectedModules]);

  const expandWithRequiredModules = (moduleIds) => {
    const next = new Set(['base', ...moduleIds]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const moduleId of Array.from(next)) {
        const mod = modulesById.get(moduleId);
        for (const dependency of mod?.dependencies || []) {
          if (!next.has(dependency)) {
            next.add(dependency);
            changed = true;
          }
        }
      }
    }
    return Array.from(next);
  };

  const toggleModule = (moduleId, locked) => {
    if (locked) return;
    setSelectedModules((current) => {
      if (current.includes(moduleId)) {
        return current.filter((id) => id !== moduleId);
      }
      return expandWithRequiredModules([...current, moduleId]);
    });
    if (error) setError('');
  };

  const handleCreate = async () => {
    if (!name.trim()) {
      setError('Please enter a Business or Project Name.');
      return;
    }
    if (!ownerPassword.trim()) {
      setError('Please type an Owner Portal Password.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onCreateProject({
        name: name.trim(),
        description: description.trim(),
        modules: selectedModules,
        ownerPassword
      });
      setName('');
      setDescription('');
      setOwnerPassword('');
      setSelectedModules(DEFAULT_MODULES);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to create website.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  const groupedModules = groupModulesByCategory(modules || []);

  return (
    <Dialog open={open} onOpenChange={(next) => (!next && !submitting ? onClose() : null)}>
      <DialogContent className="flex max-h-[90vh] w-[calc(100vw-24px)] max-w-5xl flex-col gap-0 overflow-hidden p-0">
        <div className="shrink-0 border-b px-6 py-4 pr-12">
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4" /> New Website
            {name.trim() ? (
              <Badge variant="secondary" className="max-w-[180px] truncate text-[11px] font-medium">
                {name.trim()}
              </Badge>
            ) : null}
          </DialogTitle>
          <DialogDescription>
            Add the basic details and choose the modules to start with. Layouts, colours, page placement, navigation, and owner access can be configured in the Website Builder.
          </DialogDescription>
        </div>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {error ? (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
              {error}
            </div>
          ) : null}

          <section className="space-y-3 rounded-lg border bg-background p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <div>
                <h2 className="text-sm font-semibold">Website details</h2>
                <p className="text-xs text-muted-foreground">The name and description used for this Studio project.</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Business / Website Name *</Label>
                <Input
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Acme Plumbing & Heating"
                  autoFocus
                />
              </div>
              <div className="space-y-1.5">
                <Label>Short Description / Tagline</Label>
                <Input
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Trusted local heating & plumbing specialists"
                />
              </div>
            </div>
            <div className="max-w-md space-y-1.5">
              <Label>Owner Portal Password *</Label>
              <Input
                type="password"
                value={ownerPassword}
                onChange={(event) => {
                  setOwnerPassword(event.target.value);
                  if (error) setError('');
                }}
                placeholder="Choose an owner password"
              />
              <p className="text-[11px] text-muted-foreground">
                Used to sign into <code>/manage</code>. You can change it later in the Website Builder.
              </p>
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-primary" />
                <div>
                  <h2 className="text-sm font-semibold">Choose modules</h2>
                  <p className="text-xs text-muted-foreground">Add the pages and features this website needs.</p>
                </div>
              </div>
              <Badge variant="secondary" className="text-[10px]">
                {selectedModules.length} selected
              </Badge>
            </div>

            <div className="space-y-4">
              {groupedModules.map((group) => (
                <div key={group.id} className="space-y-2">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {group.label}
                    </h3>
                    <p className="text-[11px] text-muted-foreground">{group.description}</p>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {group.modules.map((mod) => {
                      const checked = mod.required || selectedModules.includes(mod.id);
                      const requiredBy = requiredByMap[mod.id] || [];
                      const locked = mod.required || (checked && requiredBy.length > 0);
                      const dependencies = (mod.dependencies || []).filter((id) => id !== 'base');

                      return (
                        <label
                          key={mod.id}
                          className={`flex items-start justify-between gap-3 rounded-lg border p-3 transition-colors ${
                            checked
                              ? 'border-primary/50 bg-primary/5 shadow-sm'
                              : 'bg-background hover:bg-accent/30'
                          } ${locked ? 'opacity-90' : 'cursor-pointer'}`}
                        >
                          <div className="flex min-w-0 items-start gap-2.5">
                            <input
                              type="checkbox"
                              className="sr-only"
                              checked={checked}
                              disabled={locked}
                              onChange={() => toggleModule(mod.id, locked)}
                            />
                            <span className="mt-0.5">
                              <SelectedCheck active={checked} />
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
                                <span>{getModuleDisplayName(mod.id, mod.name)}</span>
                                {MODULE_PAGE_ROUTES[mod.id] ? (
                                  <code className="rounded bg-muted px-1 py-0.5 text-[10px] text-muted-foreground">
                                    {MODULE_PAGE_ROUTES[mod.id].path}
                                  </code>
                                ) : null}
                              </div>
                              <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{mod.description}</p>
                            </div>
                          </div>
                          <div className="shrink-0">
                            {mod.required ? (
                              <Badge variant="secondary" className="text-[10px]">Required</Badge>
                            ) : checked && requiredBy.length > 0 ? (
                              <Badge variant="secondary" className="text-[10px]" title={`Required by ${requiredBy.join(', ')}`}>
                                Required
                              </Badge>
                            ) : dependencies.length > 0 ? (
                              <Badge variant="outline" className="text-[10px]">
                                Needs {dependencies.map((id) => getModuleDisplayName(id, modulesById.get(id)?.name || id)).join(', ')}
                              </Badge>
                            ) : (
                              <Badge
                                variant={mod.moduleType === 'functional' ? 'default' : 'outline'}
                                className="text-[10px]"
                              >
                                {mod.moduleType === 'functional' ? 'Functional' : 'Basic'}
                              </Badge>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 border-t px-6 py-3">
          <Button type="button" variant="ghost" size="sm" disabled={submitting} onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" size="sm" disabled={submitting} onClick={handleCreate}>
            <Rocket className="h-3.5 w-3.5" />
            {submitting ? 'Creating Website...' : 'Create Website'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

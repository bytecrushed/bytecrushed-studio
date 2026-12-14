import React, { useEffect, useMemo, useState } from 'react';
import { Blocks, FileText, Home, Plus, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { groupModulesByCategory } from '@/lib/moduleCategories';
import { getModuleIcon } from '@/lib/moduleIcons';
import { MODULE_PAGE_ROUTES, getModuleDisplayName, isPageCapableModule } from '@/lib/pageRoutes';

export function AddModuleDialog({
  open,
  onClose,
  availableModules = [],
  modulesById,
  initialPlacement = 'home', // 'home' | 'separate'
  busy = false,
  onAddModule
}) {
  const [search, setSearch] = useState('');
  const [tier, setTier] = useState('all'); // 'all' | 'basic' | 'functional'
  const [placement, setPlacement] = useState(initialPlacement);
  const [installingId, setInstallingId] = useState(null);

  useEffect(() => {
    if (open) {
      setPlacement(initialPlacement);
      setInstallingId(null);
    }
  }, [open, initialPlacement]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return availableModules.filter((m) => {
      const matchesSearch =
        !q ||
        getModuleDisplayName(m.id, m.name).toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q) ||
        (m.description || '').toLowerCase().includes(q) ||
        (m.category || '').toLowerCase().includes(q);
      const matchesTier = tier === 'all' || (m.moduleType || 'basic') === tier;
      return matchesSearch && matchesTier;
    });
  }, [availableModules, search, tier]);

  const grouped = useMemo(() => groupModulesByCategory(filtered), [filtered]);

  const handleInstall = async (mod) => {
    setInstallingId(mod.id);
    try {
      await onAddModule(mod.id, placement);
    } finally {
      setInstallingId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (!next ? onClose() : null)}>
      <DialogContent className="flex max-h-[88vh] w-[calc(100vw-24px)] max-w-[860px] flex-col gap-4 overflow-hidden p-0">
        <div className="border-b px-6 pb-4 pt-6 pr-12">
          <DialogHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <DialogTitle className="flex items-center gap-2 text-lg">
                  <Blocks className="h-5 w-5 text-primary" />
                  Add Modules &amp; Sections
                </DialogTitle>
                <DialogDescription className="mt-1">
                  Pick content blocks or functional apps to add directly to your website.
                </DialogDescription>
              </div>

              <div className="flex items-center gap-1.5 rounded-lg border bg-muted/40 p-1">
                <span className="px-2 text-[11px] font-medium text-muted-foreground">Add as:</span>
                <button
                  type="button"
                  onClick={() => setPlacement('home')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    placement === 'home'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Home className="h-3.5 w-3.5" />
                  Homepage Section
                </button>
                <button
                  type="button"
                  onClick={() => setPlacement('separate')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    placement === 'separate'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  Standalone Page
                </button>
              </div>
            </div>
          </DialogHeader>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search hero, gallery, shop, booking, FAQ..."
                className="h-8 pl-8 text-xs"
              />
            </div>
            <div className="flex gap-1">
              {[
                { id: 'all', label: 'All' },
                { id: 'basic', label: 'Content Sections' },
                { id: 'functional', label: 'Functional Apps' }
              ].map((t) => (
                <Button
                  key={t.id}
                  type="button"
                  size="sm"
                  variant={tier === t.id ? 'default' : 'outline'}
                  className="h-8 px-2.5 text-xs"
                  onClick={() => setTier(t.id)}
                >
                  {t.label}
                </Button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {grouped.length === 0 ? (
            <div className="rounded-xl border border-dashed py-12 text-center text-sm text-muted-foreground">
              {availableModules.length === 0
                ? 'Every available module is already installed on this website.'
                : 'No modules match your search filter.'}
            </div>
          ) : (
            <div className="space-y-6">
              {grouped.map((group) => (
                <div key={group.id} className="space-y-2.5">
                  <div className="flex items-center justify-between border-b pb-1.5">
                    <div>
                      <div className="text-sm font-semibold">{group.label}</div>
                      <div className="text-xs text-muted-foreground">{group.description}</div>
                    </div>
                    <Badge variant="secondary" className="text-[10px]">
                      {group.modules.length}
                    </Badge>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {group.modules.map((mod) => {
                      const Icon = getModuleIcon(mod.id);
                      const isInstalling = installingId === mod.id;
                      const deps = (mod.dependencies || []).filter((d) => d !== 'base');
                      return (
                        <div
                          key={mod.id}
                          className="flex flex-col justify-between gap-3 rounded-xl border bg-card p-3.5 transition-colors hover:border-foreground/25"
                        >
                          <div className="flex items-start gap-3">
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                              <Icon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-sm font-semibold">
                                  {getModuleDisplayName(mod.id, mod.name)}
                                </span>
                                <Badge
                                  variant={mod.moduleType === 'functional' ? 'default' : 'outline'}
                                  className="h-5 px-1.5 text-[10px]"
                                >
                                  {mod.moduleType === 'functional' ? 'App' : 'Section'}
                                </Badge>
                                {isPageCapableModule(mod.id) && mod.id !== 'login' && (
                                  <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                                    {placement === 'separate'
                                      ? MODULE_PAGE_ROUTES[mod.id].path
                                      : `/#section-${mod.id}`}
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                                {mod.description}
                              </p>
                              {deps.length > 0 && (
                                <div className="mt-1.5 text-[11px] text-muted-foreground">
                                  Also installs:{' '}
                                  <span className="font-medium text-foreground">
                                    {deps.map((d) => modulesById?.get(d)?.name || d).join(', ')}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between border-t pt-2.5">
                            <span className="text-[11px] text-muted-foreground">
                              {(mod.layouts || []).length} visual layouts
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              className="h-7 gap-1 px-3 text-xs"
                              disabled={busy || isInstalling}
                              onClick={() => handleInstall(mod)}
                            >
                              <Plus className="h-3.5 w-3.5" />
                              {isInstalling ? 'Adding…' : 'Add to Site'}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t bg-muted/20 px-6 py-3">
          <span className="text-xs text-muted-foreground">
            {availableModules.length} module{availableModules.length === 1 ? '' : 's'} remaining
          </span>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

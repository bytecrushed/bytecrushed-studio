import React, { useState } from 'react';
import { Calendar, Eye, FolderPlus, Image, LayoutTemplate, Newspaper, Search, Settings2, ShoppingBag, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { TemplatePreviewDialog } from '@/components/TemplatePreviewDialog';
import { getModuleIcon } from '@/lib/moduleIcons';

const CATEGORY_ICONS = {
  brochure: LayoutTemplate,
  selling: ShoppingBag,
  community: Calendar,
  showcase: Image,
  content: Newspaper,
  custom: Sparkles,
  starter: Sparkles
};

const CATEGORY_LABELS = {
  all: 'All Templates',
  brochure: 'Websites & Portfolios',
  selling: 'Stores, Bookings & Quotes',
  community: 'Content, Events & Portals',
  showcase: 'Portfolios & Showcases',
  content: 'Blogs & Publishing',
  custom: 'Blank',
  starter: 'Blank'
};

export function TemplatesPage({
  templates,
  modules,
  onUseTemplate
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [tierFilter, setTierFilter] = useState('all');
  const [inspecting, setInspecting] = useState(null);
  const [previewing, setPreviewing] = useState(null);

  const modulesById = new Map((modules || []).map((m) => [m.id, m]));
  const categories = ['all', ...new Set((templates || []).map((t) => t.category))];

  const filtered = (templates || []).filter((tpl) => {
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      tpl.name.toLowerCase().includes(q) ||
      (tpl.bestFor || '').toLowerCase().includes(q) ||
      (tpl.description || '').toLowerCase().includes(q) ||
      (tpl.recommendedFor || []).some((r) => r.toLowerCase().includes(q)) ||
      (tpl.modules || []).some((m) => m.toLowerCase().includes(q));
    const matchesCat = category === 'all' || tpl.category === category;
    const matchesTier =
      tierFilter === 'all' ||
      (tierFilter === 'basic' && !tpl.hasFunctionalModules) ||
      (tierFilter === 'functional' && tpl.hasFunctionalModules);
    return matchesQuery && matchesCat && matchesTier;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Templates</h1>
          <p className="text-sm text-muted-foreground">
            Choose a complete website blueprint. Templates can also be applied later from a website’s Builder.
          </p>
        </div>
        <div className="relative w-64">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search templates..."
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
            >
              {CATEGORY_LABELS[cat] || cat}
            </Button>
          ))}
        </div>
        <div className="flex gap-1.5">
          {[
            { id: 'all', label: 'Any type' },
            { id: 'basic', label: 'Basic only' },
            { id: 'functional', label: 'Functional' }
          ].map((t) => (
            <Button
              key={t.id}
              size="sm"
              variant={tierFilter === t.id ? 'default' : 'outline'}
              onClick={() => setTierFilter(t.id)}
            >
              {t.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((tpl) => {
          const TemplateIcon = CATEGORY_ICONS[tpl.category] || getModuleIcon((tpl.modules || []).find((id) => id !== 'base'));
          return (
            <Card key={tpl.id} className="flex flex-col">
              <CardHeader className="pb-2">
                <div className="flex items-start gap-3">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted/60 text-primary">
                    <TemplateIcon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="text-base leading-tight">{tpl.name}</CardTitle>
                      <Badge
                        variant={tpl.hasFunctionalModules ? 'default' : 'outline'}
                        className="shrink-0 text-[10px]"
                      >
                        {tpl.hasFunctionalModules ? 'Functional' : 'Basic'}
                      </Badge>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                      {tpl.bestFor || tpl.description}
                    </p>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="flex-1 space-y-3 px-4 pb-3">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
                  <span>{tpl.modules.length} modules</span>
                  <span className="opacity-40">·</span>
                  <span>{CATEGORY_LABELS[tpl.category] || tpl.category}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {tpl.modules.slice(0, 7).map((modId) => {
                    const mod = modulesById.get(modId);
                    const Icon = getModuleIcon(modId);
                    return (
                      <span
                        key={modId}
                        title={mod?.name || modId}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-muted/55 text-muted-foreground"
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                    );
                  })}
                  {tpl.modules.length > 7 && (
                    <span className="text-[11px] text-muted-foreground">+{tpl.modules.length - 7}</span>
                  )}
                </div>
              </CardContent>

              <CardFooter className="flex flex-wrap gap-2 pt-0">
                <Button size="sm" onClick={() => setPreviewing(tpl)}>
                  <Eye className="h-3.5 w-3.5" /> Preview
                </Button>
                <Button size="sm" variant="outline" onClick={() => onUseTemplate(tpl.id)}>
                  <FolderPlus className="h-3.5 w-3.5" /> Create
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="ml-auto h-8 w-8 p-0"
                  title="Template configuration"
                  onClick={() => setInspecting(tpl)}
                >
                  <Settings2 className="h-4 w-4" />
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>

      <Dialog open={Boolean(inspecting)} onOpenChange={() => setInspecting(null)}>
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              {inspecting?.name} — Module Configuration
            </DialogTitle>
            <DialogDescription>
              Included modules, enabled Home sections, and starter navigation/CTA settings. Module layouts are chosen when creating the website.
            </DialogDescription>
          </DialogHeader>

          {inspecting && (
            <div className="space-y-4">
              <div className="rounded-md border">
                <table className="w-full text-left text-xs">
                  <thead className="border-b bg-muted/50">
                    <tr>
                      <th className="px-3 py-2 font-medium">Order / Module</th>
                      <th className="px-3 py-2 font-medium">Type</th>
                      <th className="px-3 py-2 font-medium">Starter Options</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inspecting.modules.map((modId, idx) => {
                      const mod = modulesById.get(modId);
                      const cfg = inspecting.moduleConfig?.[modId] || {};
                      const extraEntries = Object.entries(cfg).filter(([k]) => k !== 'layout');
                      return (
                        <tr key={modId} className="border-b last:border-0">
                          <td className="px-3 py-2 font-medium">
                            {idx + 1}. {mod?.name || modId}{' '}
                            <span className="font-normal text-muted-foreground">({modId})</span>
                          </td>
                          <td className="px-3 py-2">
                            <Badge
                              variant={mod?.moduleType === 'functional' ? 'default' : 'outline'}
                              className="text-[10px]"
                            >
                              {mod?.moduleType === 'functional' ? 'Functional' : 'Basic'}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 font-mono text-muted-foreground">
                            {extraEntries.length > 0
                              ? extraEntries
                                  .map(([k, v]) => {
                                    if (k === 'sections' && Array.isArray(v)) {
                                      return `sections=[${v
                                        .filter((s) => s.enabled)
                                        .map((s) => s.id)
                                        .join(', ')}]`;
                                    }
                                    return `${k}=${String(v)}`;
                                  })
                                  .join(', ')
                              : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {Object.keys(inspecting.moduleData || {}).length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Starter Module Data Overrides (Navigation, CTAs & Labels)
                  </div>
                  <pre className="max-h-64 overflow-auto rounded-md bg-muted p-3 font-mono text-xs">
                    {JSON.stringify(inspecting.moduleData, null, 2)}
                  </pre>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setInspecting(null)}>
                  Close
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    const tpl = inspecting;
                    setInspecting(null);
                    setPreviewing(tpl);
                  }}
                >
                  <Eye className="h-4 w-4" /> Live Preview
                </Button>
                <Button
                  onClick={() => {
                    const id = inspecting.id;
                    setInspecting(null);
                    onUseTemplate(id);
                  }}
                >
                  <FolderPlus className="h-4 w-4" /> Create Project with Template
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <TemplatePreviewDialog
        template={previewing}
        onClose={() => setPreviewing(null)}
        onUseTemplate={onUseTemplate}
      />
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { Images, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/lib/api';

export function PlaceholderGalleryPage() {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('');

  const load = async () => {
    try {
      const res = await api.getPlaceholders();
      setItems(res.placeholders || []);
    } catch (err) {
      setStatus(err.message);
    }
  };

  useEffect(() => { load(); }, []);

  const remove = async (id) => {
    if (!window.confirm('Move this placeholder to trash?')) return;
    await api.deletePlaceholder(id);
    await load();
    setStatus('Moved to trash.');
  };

  const cleanup = async () => {
    const res = await api.cleanupPlaceholders();
    await load();
    setStatus(`Cleanup complete. Trashed ${res.trashed.length}, removed ${res.removed.length}.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Images className="h-6 w-6 text-primary" /> Placeholders
          </h1>
          <p className="text-sm text-muted-foreground">
            Global placeholder images reused by every website. Placeholders are independent of themes and foundations.
          </p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={cleanup}>
          <RefreshCw className="h-3.5 w-3.5" /> Clean unused
        </Button>
      </div>

      {status && (
        <div className="rounded-md border border-primary/40 bg-primary/10 px-4 py-2 text-sm font-medium text-primary">
          {status}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((item) => (
          <Card key={item.id} className="overflow-hidden">
            <img
              src={`/api/placeholder-gallery/${encodeURIComponent(item.id)}/image`}
              alt={item.alt}
              className="aspect-[4/3] w-full object-cover"
              loading="lazy"
            />
            <CardContent className="space-y-2 p-3">
              <div className="text-xs font-medium">{item.seed}</div>
              <div className="text-[11px] text-muted-foreground">{item.category || 'uncategorised'} • {item.width}×{item.height}</div>
              <Button size="sm" variant="outline" className="w-full" onClick={() => remove(item.id)}>
                <Trash2 className="h-3.5 w-3.5" /> Trash
              </Button>
            </CardContent>
          </Card>
        ))}
        {!items.length && <p className="text-sm text-muted-foreground">No placeholders yet. Images are added automatically as templates and modules request them.</p>}
      </div>
    </div>
  );
}

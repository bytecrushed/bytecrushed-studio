import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader, SectionCard, EmptyState } from '../components/ui.jsx';
import { useModuleData } from '../lib/useModuleData.js';
import { assetUrl, fileToDataUrl, ownerApi } from '../lib/api.js';

export function GalleryPage() {
  const { data, loading, error, reload } = useModuleData('gallery');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);
  const images = data?.images || [];

  const persist = async (nextImages) => {
    setBusy(true);
    try {
      await ownerApi.module.post('gallery', { images: nextImages });
      await reload();
    } catch (err) { window.alert(err.message); }
    finally { setBusy(false); }
  };

  const upload = async (files) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const next = [...images];
      for (const file of Array.from(files)) {
        if (!String(file.type || '').startsWith('image/')) continue;
        const dataUrl = await fileToDataUrl(file);
        const res = await ownerApi.media.upload({ dataUrl, name: file.name });
        next.push({ id: `img-${Date.now()}-${next.length}`, url: res.item.url, caption: res.item.name || '', alt: res.item.alt || file.name, collection: 'General' });
      }
      await ownerApi.module.post('gallery', { images: next });
      if (inputRef.current) inputRef.current.value = '';
      await reload();
    } catch (err) { window.alert(err.message); }
    finally { setBusy(false); }
  };

  const remove = async (image) => {
    if (!window.confirm('Remove this photo from the gallery?')) return;
    await persist(images.filter((item) => item.id !== image.id));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gallery"
        description="Manage the photos shown on the public gallery page. Page headings and descriptions are edited in Edit Website."
        actions={<><input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={(event) => upload(event.target.files)} /><Button onClick={() => inputRef.current?.click()} disabled={busy}><Upload className="h-4 w-4" /> Upload photos</Button></>}
      />
      {error ? <div className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</div> : null}
      <SectionCard title={`${images.length} photo${images.length === 1 ? '' : 's'}`} description="Uploaded gallery images.">
        {loading ? <p className="text-sm text-muted-foreground">Loading gallery...</p> : images.length === 0 ? (
          <EmptyState title="No photos yet" description="Upload photos to populate the gallery." action={<Button onClick={() => inputRef.current?.click()}><ImagePlus className="h-4 w-4" /> Upload photos</Button>} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 min-[2200px]:grid-cols-6">
            {images.map((image) => (
              <div key={image.id} className="overflow-hidden rounded-lg border bg-background">
                <div className="aspect-[4/3] bg-muted">
                  <img src={assetUrl(image.url)} alt={image.alt || image.caption || 'Gallery photo'} className="h-full w-full object-cover" loading="lazy" />
                </div>
                <div className="flex items-center justify-between gap-2 p-2.5">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium">{image.caption || image.alt || 'Gallery photo'}</div>
                    <div className="text-[10px] text-muted-foreground">{image.collection || 'General'}</div>
                  </div>
                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(image)}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}

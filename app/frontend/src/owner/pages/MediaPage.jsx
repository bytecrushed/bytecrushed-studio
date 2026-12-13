import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ImagePlus, Link2, Pencil, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageHeader, SectionCard, EmptyState, Field, TextInput, Modal } from '../components/ui.jsx';
import { assetUrl, fileToDataUrl, ownerApi } from '../lib/api.js';

export function MediaPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [renameItem, setRenameItem] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const inputRef = useRef(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await ownerApi.media.list();
      setItems(data.media || []);
    } catch (err) {
      setError(err.message || 'Could not load media.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const uploadFiles = async (files) => {
    if (!files?.length) return;
    setBusy(true);
    setError('');
    try {
      for (const file of Array.from(files)) {
        if (!String(file.type || '').startsWith('image/')) continue;
        const dataUrl = await fileToDataUrl(file);
        await ownerApi.media.upload({ dataUrl, name: file.name });
      }
      if (inputRef.current) inputRef.current.value = '';
      await load();
    } catch (err) {
      setError(err.message || 'Upload failed.');
    } finally {
      setBusy(false);
    }
  };

  const importImage = async () => {
    setBusy(true);
    setError('');
    try {
      await ownerApi.media.importUrl({ url: importUrl, name: 'Stock photo' });
      setImportOpen(false);
      setImportUrl('');
      await load();
    } catch (err) {
      setError(err.message || 'Import failed.');
    } finally {
      setBusy(false);
    }
  };

  const saveRename = async () => {
    if (!renameItem) return;
    setBusy(true);
    try {
      await ownerApi.media.rename(renameItem.id, { name: renameValue });
      setRenameItem(null);
      await load();
    } catch (err) {
      setError(err.message || 'Rename failed.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (item) => {
    if (!window.confirm(`Delete “${item.name || item.filename}”?`)) return;
    setBusy(true);
    try {
      await ownerApi.media.remove(item.id);
      await load();
    } catch (err) {
      setError(err.message || 'Delete failed.');
    } finally {
      setBusy(false);
    }
  };

  const stats = useMemo(() => ({ total: items.length, uploaded: items.filter((item) => !item.id.startsWith('site:')).length }), [items]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Media Library"
        description="Upload and manage images used across the website."
        actions={
          <>
            <Button variant="outline" onClick={() => setImportOpen(true)}><Link2 className="h-4 w-4" /> Import URL</Button>
            <Button onClick={() => inputRef.current?.click()} disabled={busy}><Upload className="h-4 w-4" /> Upload</Button>
          </>
        }
      />
      <input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={(event) => uploadFiles(event.target.files)} />

      {error ? <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</div> : null}

      <SectionCard title={`${stats.total} image${stats.total === 1 ? '' : 's'}`} description={`${stats.uploaded} uploaded · ${stats.total - stats.uploaded} referenced placeholders`}>
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading media...</p>
        ) : items.length === 0 ? (
          <EmptyState
            title="No media yet"
            description="Upload an image or import one from a URL to get started."
            action={<Button onClick={() => inputRef.current?.click()}><ImagePlus className="h-4 w-4" /> Upload image</Button>}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 min-[2200px]:grid-cols-6">
            {items.map((item) => {
              const builtin = item.id.startsWith('site:');
              return (
                <div key={item.id} className="overflow-hidden rounded-lg border bg-background">
                  <div className="aspect-[4/3] bg-muted">
                    <img src={assetUrl(item.url)} alt={item.alt || item.name || 'Media image'} className="h-full w-full object-cover" loading="lazy" />
                  </div>
                  <div className="space-y-2 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium">{item.name || item.filename}</div>
                        <div className="text-[10px] text-muted-foreground">{item.width ? `${item.width}×${item.height}` : item.mime || 'Image'}</div>
                      </div>
                      {builtin ? <Badge variant="outline" className="text-[10px]">Site</Badge> : null}
                    </div>
                    {!builtin ? (
                      <div className="flex gap-1.5">
                        <Button size="sm" variant="outline" className="h-7 flex-1" onClick={() => { setRenameItem(item); setRenameValue(item.name || ''); }}>
                          <Pencil className="h-3.5 w-3.5" /> Rename
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 text-destructive" onClick={() => remove(item)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ) : (
                      <p className="text-[10px] text-muted-foreground">Built-in site image</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      <Modal
        open={importOpen}
        onOpenChange={setImportOpen}
        title="Import image from URL"
        description="Download a remote image into the website media library."
        footer={<><Button variant="outline" onClick={() => setImportOpen(false)}>Cancel</Button><Button disabled={busy || !importUrl.trim()} onClick={importImage}>Import</Button></>}
      >
        <Field label="Image URL"><TextInput value={importUrl} onChange={(event) => setImportUrl(event.target.value)} placeholder="https://..." /></Field>
      </Modal>

      <Modal
        open={Boolean(renameItem)}
        onOpenChange={(open) => { if (!open) setRenameItem(null); }}
        title="Rename image"
        footer={<><Button variant="outline" onClick={() => setRenameItem(null)}>Cancel</Button><Button disabled={busy || !renameValue.trim()} onClick={saveRename}>Save</Button></>}
      >
        <Field label="Name"><TextInput value={renameValue} onChange={(event) => setRenameValue(event.target.value)} /></Field>
      </Modal>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ImagePlus, Link2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';

export function MediaPickerModal({
  slug,
  open,
  onClose,
  onSelect
}: {
  slug: string;
  open: boolean;
  onClose: () => void;
  onSelect: (url: string) => void;
}) {
  const queryClient = useQueryClient();
  const [urlInput, setUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);

  const { data } = useQuery({
    queryKey: ['portal-media', slug],
    queryFn: async () => {
      const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/media`);
      if (!res.ok) throw new Error('Could not load media library');
      return res.json();
    },
    enabled: open
  });

  if (!open) return null;
  const assets = (data?.assets || []) as Array<{ id: string; filename: string; url: string; alt_text?: string }>;

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('altText', file.name);
      const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/media`, {
        method: 'POST',
        body: formData
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Upload failed');
      await queryClient.invalidateQueries({ queryKey: ['portal-media', slug] });
      toast.success('Image uploaded');
      onSelect(out.asset.url);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function handleUrlAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setUploading(true);
    try {
      const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlInput.trim(), altText: 'External media' })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not save URL');
      await queryClient.invalidateQueries({ queryKey: ['portal-media', slug] });
      setUrlInput('');
      onSelect(out.asset.url);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add image URL');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
            <ImagePlus className="h-4 w-4 text-[var(--accent)]" />
            Shared Media Picker
          </div>
          <button type="button" onClick={onClose} className="text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg)] p-4 text-center hover:border-[var(--accent)]">
              <Upload className="h-5 w-5 text-[var(--accent)]" />
              <span className="text-xs font-medium text-[var(--ink)]">
                {uploading ? 'Uploading...' : 'Upload Image (JPG, PNG, WebP)'}
              </span>
              <span className="text-[11px] text-[var(--ink-subtle)]">Up to 5MB</span>
              <input type="file" accept="image/*" onChange={handleFileUpload} disabled={uploading} className="hidden" />
            </label>

            <form onSubmit={handleUrlAdd} className="flex flex-col justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--ink)]">
                <Link2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                Or Add Image URL
              </div>
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://..."
                className="bc-input !py-1.5 !text-xs"
              />
              <button type="submit" disabled={uploading} className="bc-btn-outline !py-1.5 !text-xs">
                Use Image URL
              </button>
            </form>
          </div>

          <div>
            <p className="font-mono-label text-[10px] uppercase tracking-[0.14em] text-[var(--ink-subtle)]">
              Site Media Library ({assets.length})
            </p>
            {assets.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--ink-muted)]">No uploaded images yet.</p>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {assets.map((asset) => {
                  const previewSrc = asset.url.startsWith('/uploads/')
                    ? `/api/portal/sites/${encodeURIComponent(slug)}/media?file=${encodeURIComponent(asset.filename)}`
                    : asset.url;
                  return (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => {
                        onSelect(asset.url);
                        onClose();
                      }}
                      className="group overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--bg)] text-left hover:border-[var(--accent)] cursor-pointer"
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden bg-black/40">
                        <img src={previewSrc} alt={asset.alt_text || asset.filename} className="h-full w-full object-cover" />
                      </div>
                      <p className="truncate px-2.5 py-2 text-[11px] text-[var(--ink-muted)] group-hover:text-[var(--ink)]">
                        {asset.alt_text || asset.filename}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

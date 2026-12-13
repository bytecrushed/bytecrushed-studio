import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Image as ImageIcon,
  MoreHorizontal,
  Save,
  Send,
  Settings2,
  Trash2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Field, TextInput, TextArea, Modal } from '../components/ui.jsx';
import { ownerApi, getSitePrefix, fileToDataUrl } from '../lib/api.js';

let vendorPromise = null;
function ensureVendor() {
  if (window.bcYooptaEditor) return Promise.resolve(window.bcYooptaEditor);
  if (vendorPromise) return vendorPromise;
  vendorPromise = new Promise((resolve, reject) => {
    const prefix = getSitePrefix();
    const version = window.__BC_VENDOR_VERSION || '1';
    if (!document.getElementById('bc-yoopta-css')) {
      const link = document.createElement('link');
      link.id = 'bc-yoopta-css';
      link.rel = 'stylesheet';
      link.href = `${prefix}/vendor/yoopta-editor.css?v=${version}`;
      document.head.appendChild(link);
    }
    const script = document.createElement('script');
    script.src = `${prefix}/vendor/yoopta-editor.js?v=${version}`;
    script.onload = () => resolve(window.bcYooptaEditor);
    script.onerror = () => reject(new Error('Could not load the document editor.'));
    document.head.appendChild(script);
  });
  return vendorPromise;
}

const EMPTY_POST = {
  id: '',
  title: '',
  slug: '',
  excerpt: '',
  content: '',
  contentJson: null,
  status: 'draft',
  category: '',
  tags: [],
  author: '',
  coverImage: { url: '', alt: '' },
  publishAt: '',
  seoTitle: '',
  seoDescription: '',
  canonical: ''
};

function normalizeTags(value) {
  if (Array.isArray(value)) return value;
  return String(value || '').split(',').map((tag) => tag.trim()).filter(Boolean);
}

export function BlogEditorPage({ postId, navigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState(EMPTY_POST);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState('');
  const [metaOpen, setMetaOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const editorMountRef = useRef(null);
  const editorRef = useRef(null);
  const hydratedKeyRef = useRef('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const next = await ownerApi.module.get('blog');
      setData(next);
      const found = postId ? (next.posts || []).find((post) => post.id === postId) : null;
      const base = found
        ? {
            ...EMPTY_POST,
            ...found,
            tags: normalizeTags(found.tags),
            coverImage: found.coverImage || { url: '', alt: '' }
          }
        : { ...EMPTY_POST };
      setDraft(base);
      setDirty(false);
      setSavedAt(found?.updatedAt || found?.publishedAt || '');
    } catch (err) {
      setError(err.message || 'Could not load the article.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId]);

  useEffect(() => {
    if (loading || error) return undefined;
    const key = postId || 'new';
    if (hydratedKeyRef.current === key) return undefined;
    hydratedKeyRef.current = key;
    let cancelled = false;
    ensureVendor()
      .then((vendor) => {
        if (cancelled || !editorMountRef.current || !vendor) return;
        editorMountRef.current.innerHTML = '';
        editorRef.current = vendor.mount(editorMountRef.current, {
          contentJson: draft.contentJson || null,
          contentHtml: draft.content || '',
          placeholder: 'Start writing. Type / for headings, lists, images, tables, and more.',
          onUpload: async (file) => {
            const dataUrl = await fileToDataUrl(file);
            const res = await ownerApi.media.upload({ dataUrl, name: file.name });
            return {
              id: res.item.id,
              url: res.item.url,
              alt: res.item.alt || file.name,
              width: 1200,
              height: 800
            };
          },
          onChange: () => setDirty(true)
        });
      })
      .catch((err) => setError(err.message || 'Could not load the editor.'));
    return () => {
      cancelled = true;
      if (editorRef.current) {
        try { editorRef.current.unmount(); } catch { /* ignore */ }
        editorRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, error, postId]);

  const update = (patch) => {
    setDraft((current) => ({ ...current, ...patch }));
    setDirty(true);
  };

  const save = async (nextStatus = null) => {
    if (saving) return;
    if (!draft.title.trim()) {
      setError('Add an article title before saving.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const value = editorRef.current?.getValue?.() || {
        contentJson: draft.contentJson,
        contentHtml: draft.content
      };
      const payload = {
        id: draft.id || undefined,
        title: draft.title.trim(),
        slug: draft.slug.trim(),
        excerpt: draft.excerpt.trim(),
        content: value.contentHtml || draft.content || '',
        contentJson: value.contentJson || null,
        status: nextStatus || draft.status,
        category: draft.category.trim() || 'General',
        tags: normalizeTags(draft.tags),
        author: draft.author.trim(),
        coverImage: draft.coverImage || { url: '', alt: '' },
        publishAt: draft.publishAt || '',
        seoTitle: draft.seoTitle.trim(),
        seoDescription: draft.seoDescription.trim(),
        canonical: draft.canonical.trim()
      };
      const res = await ownerApi.module.post('blog', payload);
      const saved = res.data || res;
      setDraft((current) => ({
        ...current,
        ...saved,
        id: saved.id || current.id,
        status: saved.status || payload.status,
        tags: normalizeTags(saved.tags || payload.tags),
        coverImage: saved.coverImage || payload.coverImage
      }));
      setDirty(false);
      setSavedAt(saved.updatedAt || new Date().toISOString());
      if (!postId && saved.id) {
        navigate(`blog/${saved.id}`);
      }
    } catch (err) {
      setError(err.message || 'Could not save the article.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!draft.id) return;
    if (!window.confirm(`Delete “${draft.title || 'this article'}”?`)) return;
    try {
      await ownerApi.module.del('blog', `/${encodeURIComponent(draft.id)}`);
      navigate('blog');
    } catch (err) {
      setError(err.message || 'Could not delete the article.');
    }
  };

  useEffect(() => {
    const onKey = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        save();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (loading) {
    return <div className="py-16 text-center text-sm text-muted-foreground">Loading document...</div>;
  }

  const published = draft.status === 'published';
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div className="flex min-w-0 items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => navigate('blog')} title="Back to articles">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Blog</span>
              <span className="text-xs text-muted-foreground">/</span>
              <span className="text-xs font-medium">{draft.id ? 'Edit article' : 'New article'}</span>
              {dirty ? <Badge variant="outline" className="text-[10px]">Unsaved</Badge> : savedAt ? <Badge variant="secondary" className="text-[10px]">Saved</Badge> : null}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {draft.slug && published ? (
            <Button variant="outline" size="sm" asChild>
              <a href={`${getSitePrefix()}/blog/${encodeURIComponent(draft.slug)}`} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" /> View</a>
            </Button>
          ) : null}
          <Button variant="outline" size="sm" onClick={() => setMetaOpen(true)}><Settings2 className="h-4 w-4" /> Details</Button>
          <Button variant={published ? 'outline' : 'default'} size="sm" disabled={saving} onClick={() => save('draft')}><Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save draft'}</Button>
          <Button size="sm" disabled={saving} onClick={() => save('published')}><Send className="h-4 w-4" /> {published ? 'Update' : 'Publish'}</Button>
          <div className="relative">
            <Button variant="ghost" size="icon" onClick={() => setMoreOpen((value) => !value)} title="More actions"><MoreHorizontal className="h-4 w-4" /></Button>
            {moreOpen ? (
              <div className="absolute right-0 top-10 z-30 w-48 rounded-md border bg-popover p-1 shadow-lg">
                <button type="button" className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-xs text-destructive hover:bg-accent" onClick={remove} disabled={!draft.id}>
                  <Trash2 className="h-3.5 w-3.5" /> Delete article
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {error ? <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</div> : null}

      <div className="rounded-lg border bg-card shadow-sm">
        <div className="border-b px-5 py-5 sm:px-8">
          <input
            value={draft.title}
            onChange={(event) => update({ title: event.target.value })}
            placeholder="Untitled article"
            className="w-full border-0 bg-transparent font-heading text-3xl font-bold tracking-tight outline-none placeholder:text-muted-foreground/50 sm:text-4xl"
            aria-label="Article title"
          />
          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5" />{draft.publishAt ? new Date(draft.publishAt).toLocaleString() : 'Not scheduled'}</span>
            <span>·</span>
            <span>{draft.category || 'General'}</span>
            {draft.tags?.length ? <><span>·</span><span>{normalizeTags(draft.tags).join(', ')}</span></> : null}
            {published ? <Badge variant="secondary" className="ml-auto text-[10px]"><CheckCircle2 className="mr-1 h-3 w-3" /> Published</Badge> : <Badge variant="outline" className="ml-auto text-[10px]">Draft</Badge>}
          </div>
        </div>
        <div ref={editorMountRef} className="min-h-[60vh]" />
      </div>

      <Modal
        open={metaOpen}
        onOpenChange={setMetaOpen}
        title="Article details"
        description="URL, excerpt, cover image, taxonomy, schedule, and SEO."
        wide
        footer={<Button onClick={() => setMetaOpen(false)}>Done</Button>}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Slug"><TextInput value={draft.slug} onChange={(event) => update({ slug: event.target.value })} placeholder="article-url-slug" /></Field>
          <Field label="Category"><TextInput value={draft.category} onChange={(event) => update({ category: event.target.value })} placeholder="General" /></Field>
          <Field label="Tags"><TextInput value={normalizeTags(draft.tags).join(', ')} onChange={(event) => update({ tags: event.target.value })} placeholder="design, studio, news" /></Field>
          <Field label="Author"><TextInput value={draft.author} onChange={(event) => update({ author: event.target.value })} /></Field>
        </div>
        <Field label="Excerpt"><TextArea rows={3} value={draft.excerpt} onChange={(event) => update({ excerpt: event.target.value })} /></Field>
        <Field label="Cover image URL" hint="Use Media Library or paste an image URL.">
          <div className="flex gap-2">
            <TextInput value={draft.coverImage?.url || ''} onChange={(event) => update({ coverImage: { ...(draft.coverImage || {}), url: event.target.value } })} />
            {draft.coverImage?.url ? <img src={draft.coverImage.url} alt="Cover preview" className="h-9 w-12 rounded border object-cover" /> : <span className="flex h-9 w-12 items-center justify-center rounded border text-muted-foreground"><ImageIcon className="h-4 w-4" /></span>}
          </div>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Status">
            <select className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm" value={draft.status} onChange={(event) => update({ status: event.target.value })}>
              <option value="draft">Draft</option>
              <option value="scheduled">Scheduled</option>
              <option value="published">Published</option>
            </select>
          </Field>
          <Field label="Publish date & time"><TextInput type="datetime-local" value={draft.publishAt ? draft.publishAt.slice(0, 16) : ''} onChange={(event) => update({ publishAt: event.target.value ? new Date(event.target.value).toISOString() : '' })} /></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="SEO title"><TextInput value={draft.seoTitle} onChange={(event) => update({ seoTitle: event.target.value })} /></Field>
          <Field label="Canonical URL"><TextInput value={draft.canonical} onChange={(event) => update({ canonical: event.target.value })} /></Field>
        </div>
        <Field label="SEO description"><TextArea rows={2} value={draft.seoDescription} onChange={(event) => update({ seoDescription: event.target.value })} /></Field>
      </Modal>
    </div>
  );
}

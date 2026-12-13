import React, { useEffect, useRef, useState } from 'react';
import { Newspaper, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageHeader, SectionCard, DataList, DataRow, EmptyState, Field, TextInput, TextArea, Modal } from '../components/ui.jsx';
import { useModuleData } from '../lib/useModuleData.js';
import { ownerApi, getSitePrefix } from '../lib/api.js';

let vendorPromise = null;
function ensureVendor() {
  if (window.bcYooptaEditor) return Promise.resolve(window.bcYooptaEditor);
  if (vendorPromise) return vendorPromise;
  vendorPromise = new Promise((resolve, reject) => {
    const prefix = getSitePrefix();
    if (!document.getElementById('bc-yoopta-css')) {
      const link = document.createElement('link');
      link.id = 'bc-yoopta-css';
      link.rel = 'stylesheet';
      link.href = `${prefix}/vendor/yoopta-editor.css`;
      document.head.appendChild(link);
    }
    const script = document.createElement('script');
    script.src = `${prefix}/vendor/yoopta-editor.js`;
    script.onload = () => resolve(window.bcYooptaEditor);
    script.onerror = () => reject(new Error('Could not load the blog editor.'));
    document.head.appendChild(script);
  });
  return vendorPromise;
}

const EMPTY_POST = { id: '', title: '', slug: '', excerpt: '', content: '', contentJson: null, status: 'draft' };

export function BlogPage() {
  const { data, loading, error, reload } = useModuleData('blog');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [draft, setDraft] = useState(EMPTY_POST);
  const [busy, setBusy] = useState(false);
  const editorMountRef = useRef(null);
  const editorRef = useRef(null);
  const posts = data?.posts || [];

  useEffect(() => {
    if (!dialogOpen) return undefined;
    let cancelled = false;
    ensureVendor().then((vendor) => {
      if (cancelled || !editorMountRef.current || !vendor) return;
      editorMountRef.current.innerHTML = '';
      editorRef.current = vendor.mount(editorMountRef.current, {
        contentJson: draft.contentJson || null,
        contentHtml: draft.content || '',
        placeholder: 'Write your article...'
      });
    }).catch((err) => window.alert(err.message));
    return () => {
      cancelled = true;
      if (editorRef.current) {
        try { editorRef.current.unmount(); } catch { /* ignore */ }
        editorRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dialogOpen]);

  const openNew = () => {
    setDraft({ ...EMPTY_POST });
    setDialogOpen(true);
  };

  const openEdit = (post) => {
    setDraft({
      id: post.id || '',
      title: post.title || '',
      slug: post.slug || '',
      excerpt: post.excerpt || '',
      content: post.content || '',
      contentJson: post.contentJson || null,
      status: post.status || (post.published ? 'published' : 'draft')
    });
    setDialogOpen(true);
  };

  const save = async () => {
    if (!draft.title.trim()) return;
    setBusy(true);
    try {
      const value = editorRef.current?.getValue?.() || { contentJson: draft.contentJson, contentHtml: draft.content };
      await ownerApi.module.post('blog', {
        id: draft.id || undefined,
        title: draft.title.trim(),
        slug: draft.slug.trim(),
        excerpt: draft.excerpt.trim(),
        status: draft.status,
        content: value.contentHtml || draft.content || '',
        contentJson: value.contentJson || null
      });
      setDialogOpen(false);
      await reload();
    } catch (err) { window.alert(err.message); }
    finally { setBusy(false); }
  };

  const remove = async (post) => {
    if (!window.confirm(`Delete “${post.title || 'this post'}”?`)) return;
    try {
      await ownerApi.module.del('blog', `/${encodeURIComponent(post.id)}`);
      await reload();
    } catch (err) { window.alert(err.message); }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Blog"
        description="Write and publish articles. Page heading and intro copy are edited in Edit Website."
        actions={<Button onClick={openNew}><Plus className="h-4 w-4" /> New article</Button>}
      />
      {error ? <div className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</div> : null}
      <SectionCard title={`${posts.length} article${posts.length === 1 ? '' : 's'}`} description="Published and draft posts.">
        {loading ? <p className="text-sm text-muted-foreground">Loading articles...</p> : posts.length === 0 ? (
          <EmptyState title="No articles yet" description="Write your first article to publish it on the blog." action={<Button onClick={openNew}><Newspaper className="h-4 w-4" /> New article</Button>} />
        ) : (
          <DataList>
            {posts.map((post) => (
              <DataRow
                key={post.id}
                title={post.title || 'Untitled Post'}
                subtitle={post.excerpt || ''}
                meta={`${post.category || 'General'} · ${post.publishedAt ? new Date(post.publishedAt).toLocaleDateString() : 'Not published'}`}
                badge={<Badge variant={post.status === 'published' ? 'secondary' : 'outline'}>{post.status || 'draft'}</Badge>}
                actions={
                  <>
                    <Button size="sm" variant="outline" onClick={() => openEdit(post)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(post)}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </>
                }
              />
            ))}
          </DataList>
        )}
      </SectionCard>

      <Modal
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={draft.id ? 'Edit article' : 'New article'}
        wide
        footer={<><Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button><Button disabled={busy || !draft.title.trim()} onClick={save}>{busy ? 'Saving...' : 'Save article'}</Button></>}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Title"><TextInput value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="Article title" /></Field>
          <Field label="Status">
            <select className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm" value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="scheduled">Scheduled</option>
            </select>
          </Field>
        </div>
        <Field label="Excerpt"><TextArea rows={2} value={draft.excerpt} onChange={(event) => setDraft({ ...draft, excerpt: event.target.value })} /></Field>
        <Field label="Content"><div ref={editorMountRef} className="min-h-[280px] rounded-md border p-3" /></Field>
      </Modal>
    </div>
  );
}

import React, { useMemo, useState } from 'react';
import { ExternalLink, Newspaper, Pencil, Plus, Search, Settings2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageHeader, SectionCard, DataList, DataRow, EmptyState, Field, TextInput, Modal } from '../components/ui.jsx';
import { useModuleData } from '../lib/useModuleData.js';
import { ownerApi, getSitePrefix } from '../lib/api.js';

export function BlogPage({ navigate }) {
  const { data, loading, error, reload } = useModuleData('blog');
  const [query, setQuery] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [postsPerPage, setPostsPerPage] = useState(9);
  const [busy, setBusy] = useState(false);
  const posts = data?.posts || [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter((post) => [post.title, post.excerpt, post.category, post.status].join(' ').toLowerCase().includes(q));
  }, [posts, query]);

  const openSettings = () => {
    setPostsPerPage(Number(data?.postsPerPage || 9));
    setSettingsOpen(true);
  };

  const saveSettings = async () => {
    setBusy(true);
    try {
      await ownerApi.module.post('blog', { postsPerPage: Number(postsPerPage) || 9 }, '/settings');
      setSettingsOpen(false);
      await reload();
    } catch (err) { window.alert(err.message); }
    finally { setBusy(false); }
  };

  const remove = async (post) => {
    if (!window.confirm(`Delete “${post.title || 'this article'}”?`)) return;
    try {
      await ownerApi.module.del('blog', `/${encodeURIComponent(post.id)}`);
      await reload();
    } catch (err) { window.alert(err.message); }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Blog"
        description="Write and publish articles in the document editor."
        actions={
          <>
            <Button variant="outline" onClick={openSettings}><Settings2 className="h-4 w-4" /> Settings</Button>
            <Button onClick={() => navigate('blog/new')}><Plus className="h-4 w-4" /> New article</Button>
          </>
        }
      />
      {error ? <div className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</div> : null}

      <SectionCard title={`${posts.length} article${posts.length === 1 ? '' : 's'}`} description="Published, scheduled, and draft content.">
        <div className="relative mb-4 max-w-md">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <TextInput value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search articles..." className="pl-8" />
        </div>
        {loading ? <p className="text-sm text-muted-foreground">Loading articles...</p> : filtered.length === 0 ? (
          <EmptyState
            title={posts.length ? 'No matching articles' : 'No articles yet'}
            description={posts.length ? 'Try a different search.' : 'Open the document editor and write your first article.'}
            action={posts.length ? null : <Button onClick={() => navigate('blog/new')}><Newspaper className="h-4 w-4" /> New article</Button>}
          />
        ) : (
          <DataList>
            {filtered.map((post) => (
              <DataRow
                key={post.id}
                title={post.title || 'Untitled Post'}
                subtitle={post.excerpt || 'No excerpt'}
                meta={`${post.category || 'General'} · ${post.publishedAt ? new Date(post.publishedAt).toLocaleDateString() : 'Not published'}`}
                badge={<Badge variant={post.status === 'published' ? 'secondary' : 'outline'}>{post.status || 'draft'}</Badge>}
                actions={
                  <>
                    <Button size="sm" onClick={() => navigate(`blog/${post.id}`)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                    {post.slug && post.status === 'published' ? (
                      <Button size="sm" variant="outline" asChild>
                        <a href={`${getSitePrefix()}/blog/${encodeURIComponent(post.slug)}`} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-3.5 w-3.5" /> View</a>
                      </Button>
                    ) : null}
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(post)}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </>
                }
              />
            ))}
          </DataList>
        )}
      </SectionCard>

      <Modal
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        title="Blog settings"
        description="Pagination only. Page headings, copy, and images are edited in Edit Website."
        footer={<><Button variant="outline" onClick={() => setSettingsOpen(false)}>Cancel</Button><Button disabled={busy} onClick={saveSettings}>Save settings</Button></>}
      >
        <Field label="Articles per page" hint="Number of posts shown on the public blog index.">
          <TextInput type="number" min="1" max="50" value={postsPerPage} onChange={(event) => setPostsPerPage(event.target.value)} />
        </Field>
      </Modal>
    </div>
  );
}

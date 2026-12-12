import { deletePost, getBlogData, upsertPost } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const { posts = [] } = getBlogData(ctx);

  return `
    <div class="bc-owner-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem;">
      <div>
        <h1>Blog & Articles</h1>
        <p class="bc-muted">Write, edit, categorize, and publish articles to your website.</p>
      </div>
      <button type="button" id="bc-new-post-btn" class="bc-btn bc-btn-primary">+ New Article</button>
    </div>

    <div class="bc-panel">
      <table class="bc-table">
        <thead><tr><th>Title</th><th>Category</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody id="bc-posts-tbody"></tbody>
      </table>
    </div>

    <div class="bc-panel" id="bc-post-editor" style="display:none;">
      <h2 id="bc-post-editor-title" style="margin-top:0;">Article Editor</h2>
      <form id="bc-post-form" class="bc-form">
        <input type="hidden" name="id" />
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem;">
          <label class="bc-label"><span>Title</span><input type="text" name="title" class="bc-input" required /></label>
          <label class="bc-label"><span>URL Slug</span><input type="text" name="slug" class="bc-input" placeholder="auto-generated-from-title" /></label>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:1rem;">
          <label class="bc-label"><span>Category</span><input type="text" name="category" class="bc-input" value="General" /></label>
          <label class="bc-label"><span>Tags (comma-separated)</span><input type="text" name="tags" class="bc-input" placeholder="news, tips" /></label>
          <label class="bc-label"><span>Author</span><input type="text" name="author" class="bc-input" value="Site Owner" /></label>
        </div>
        <label class="bc-label"><span>Cover Image URL (optional)</span><input type="text" name="coverImage" class="bc-input" placeholder="https://..." /></label>
        <label class="bc-label"><span>Excerpt</span><textarea name="excerpt" rows="2" class="bc-textarea"></textarea></label>
        <label class="bc-label"><span>Article Content</span><textarea name="content" rows="7" class="bc-textarea" required></textarea></label>
        <label style="display:flex; align-items:center; gap:0.5rem;"><input type="checkbox" name="published" checked /> Published (visible on public blog)</label>
        <div class="bc-form-actions">
          <button type="submit" class="bc-btn bc-btn-primary">Save Article</button>
          <button type="button" id="bc-cancel-post" class="bc-btn bc-btn-outline">Cancel</button>
          <span id="bc-post-status" class="bc-status-msg"></span>
        </div>
      </form>
    </div>

    <script>
      (function() {
        let posts = ${JSON.stringify(posts)};
        const tbody = document.getElementById('bc-posts-tbody');
        const editor = document.getElementById('bc-post-editor');
        const form = document.getElementById('bc-post-form');

        function renderTable() {
          tbody.innerHTML = '';
          posts.forEach((p) => {
            const tr = document.createElement('tr');
            tr.innerHTML = \`
              <td><strong>\${p.title}</strong></td>
              <td>\${p.category}</td>
              <td><span class="bc-badge">\${p.published ? 'Published' : 'Draft'}</span></td>
              <td class="bc-row-actions">
                <button type="button" class="bc-btn bc-btn-outline" data-edit="\${p.id}">Edit</button>
                <a href="/blog/\${p.slug}" target="_blank" class="bc-btn bc-btn-ghost">View ↗</a>
                <button type="button" class="bc-btn bc-btn-danger" data-del="\${p.id}">Delete</button>
              </td>
            \`;
            tbody.appendChild(tr);
          });
        }

        function openEditor(post) {
          editor.style.display = 'block';
          form.id.value = post?.id || '';
          form.title.value = post?.title || '';
          form.slug.value = post?.slug || '';
          form.category.value = post?.category || 'General';
          form.tags.value = (post?.tags || []).join(', ');
          form.author.value = post?.author || 'Site Owner';
          form.coverImage.value = post?.coverImage || '';
          form.excerpt.value = post?.excerpt || '';
          form.content.value = post?.content || '';
          form.published.checked = post ? Boolean(post.published) : true;
          editor.scrollIntoView({ behavior: 'smooth' });
        }

        document.getElementById('bc-new-post-btn').addEventListener('click', () => openEditor(null));
        document.getElementById('bc-cancel-post').addEventListener('click', () => { editor.style.display = 'none'; });

        tbody.addEventListener('click', async (e) => {
          const editId = e.target.dataset.edit;
          if (editId) openEditor(posts.find((p) => p.id === editId));
          const delId = e.target.dataset.del;
          if (delId) {
            await window.bcOwnerFetch('/api/owner/blog/' + encodeURIComponent(delId), 'DELETE');
            posts = posts.filter((p) => p.id !== delId);
            renderTable();
          }
        });

        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const payload = {
            id: form.id.value || undefined,
            title: form.title.value,
            slug: form.slug.value,
            category: form.category.value,
            tags: form.tags.value,
            author: form.author.value,
            coverImage: form.coverImage.value,
            excerpt: form.excerpt.value,
            content: form.content.value,
            published: form.published.checked
          };
          const res = await window.bcOwnerFetch('/api/owner/blog', 'POST', payload);
          const idx = posts.findIndex((p) => p.id === res.data.id);
          if (idx >= 0) posts[idx] = res.data;
          else posts.unshift(res.data);
          renderTable();
          document.getElementById('bc-post-status').textContent = 'Article saved!';
        });

        renderTable();
      })();
    </script>
  `;
}

export function handleApi({ req, parts, body, ctx }) {
  if (req.method === 'GET') return getBlogData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') {
    return { ok: true, data: upsertPost(ctx, body) };
  }
  if (req.method === 'DELETE' && parts[3]) {
    return { ok: true, data: deletePost(ctx, parts[3]) };
  }
  return { status: 405, data: { error: 'Method not allowed' } };
}

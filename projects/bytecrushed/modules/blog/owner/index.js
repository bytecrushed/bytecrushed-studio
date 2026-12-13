import { deletePost, getBlogData, saveBlogSettings, upsertPost } from '../shared/service.js';

export function renderEditPage({ ctx }) {
  const data = getBlogData(ctx);
  const esc = ctx.escapeHtml;

  return `
    <div class="bc-owner-header">
      <h1>Blog Page Text</h1>
      <p class="bc-muted">Edit the blog heading and intro copy. Articles are written and published on the Blog feature page.</p>
    </div>

    <div class="bc-panel">
      <form id="bc-blog-settings-form" class="bc-form">
        <div style="display:grid; grid-template-columns:1fr 2fr; gap:1rem;">
          <label class="bc-label"><span>Eyebrow Label</span><input type="text" name="blogEyebrow" class="bc-input" value="${esc(data.blogEyebrow || '')}" /></label>
          <label class="bc-label"><span>Blog Heading</span><input type="text" name="blogTitle" class="bc-input" value="${esc(data.blogTitle || '')}" required /></label>
        </div>
        <label class="bc-label"><span>Intro Description</span><textarea name="blogDescription" rows="2" class="bc-textarea">${esc(data.blogDescription || '')}</textarea></label>
        <div class="bc-form-actions">
          <button type="submit" class="bc-btn bc-btn-primary">Save Changes</button>
          <span id="bc-blog-settings-status" class="bc-status-msg"></span>
        </div>
      </form>
    </div>

    <script>
      (function() {
        document.getElementById('bc-blog-settings-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          await window.bcOwnerFetch('/api/owner/blog/settings', 'POST', Object.fromEntries(fd.entries()));
          document.getElementById('bc-blog-settings-status').textContent = 'Saved!';
        });
      })();
    </script>
  `;
}

export function renderOwnerPage({ ctx }) {
  const data = getBlogData(ctx);
  const { posts = [], postsPerPage = 9 } = data;
  const esc = ctx.escapeHtml;

  return `
    <div class="bc-owner-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem;">
      <div>
        <h1>Blog & Articles</h1>
        <p class="bc-muted">Write, schedule, and publish articles. Blog page text is managed in <a href="/manage/edit" class="bc-link">Edit Website</a>.</p>
      </div>
      <button type="button" id="bc-new-post-btn" class="bc-btn bc-btn-primary">+ New Article</button>
    </div>

    <div class="bc-panel">
      <div style="display:flex; align-items:end; gap:0.75rem; flex-wrap:wrap;">
        <label class="bc-label" style="max-width:160px;"><span>Posts per page</span><input id="bc-blog-per-page" type="number" min="1" max="50" class="bc-input" value="${Number(postsPerPage) || 9}" /></label>
        <button type="button" id="bc-blog-save-settings" class="bc-btn bc-btn-outline">Save</button>
        <span id="bc-blog-settings-status" class="bc-status-msg"></span>
      </div>
    </div>

    <div class="bc-panel">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; flex-wrap:wrap; margin-bottom:0.75rem;">
        <h2 style="margin:0;">Articles (${posts.length})</h2>
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
          <input id="bc-post-search" class="bc-input" placeholder="Search articles..." style="max-width:220px;" />
          <select id="bc-post-status-filter" class="bc-select" style="max-width:160px;">
            <option value="">All statuses</option>
            <option value="published">Published</option>
            <option value="scheduled">Scheduled</option>
            <option value="draft">Draft</option>
          </select>
        </div>
      </div>
      <table class="bc-table">
        <thead><tr><th>Title</th><th>Category</th><th>Status</th><th>Publish date</th><th>Actions</th></tr></thead>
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
          <label class="bc-label"><span>Author</span><input type="text" name="author" class="bc-input" value="Editorial Team" /></label>
        </div>

        <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:0.85rem; margin-bottom:0.5rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
            <strong style="font-size:0.875rem;">Cover Image</strong>
            <div class="bc-row-actions">
              <label class="bc-btn bc-btn-outline" style="cursor:pointer; padding:0.3rem 0.6rem; font-size:0.75rem;">Upload to Media<input type="file" id="bc-cover-upload" accept="image/*" style="display:none;" /></label>
              <button type="button" id="bc-cover-clear" class="bc-btn bc-btn-ghost" style="padding:0.3rem 0.6rem; font-size:0.75rem;">Remove</button>
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.5rem;">
            <input type="text" id="bc-cover-url" class="bc-input" placeholder="Image URL or media library URL" />
            <input type="text" id="bc-cover-alt" class="bc-input" placeholder="Alt text" />
          </div>
        </div>

        <label class="bc-label"><span>Excerpt</span><textarea name="excerpt" rows="2" class="bc-textarea"></textarea></label>

        <div>
          <div class="bc-label" style="margin-bottom:0.35rem;"><span>Article Content</span></div>
          <div class="bc-rte-toolbar" data-rte-toolbar>
            <button type="button" data-cmd="bold"><strong>B</strong></button>
            <button type="button" data-cmd="italic"><em>I</em></button>
            <button type="button" data-cmd="underline"><u>U</u></button>
            <button type="button" data-cmd="formatBlock" data-value="h2">H2</button>
            <button type="button" data-cmd="formatBlock" data-value="h3">H3</button>
            <button type="button" data-cmd="formatBlock" data-value="p">P</button>
            <button type="button" data-cmd="insertUnorderedList">• List</button>
            <button type="button" data-cmd="insertOrderedList">1. List</button>
            <button type="button" data-cmd="formatBlock" data-value="blockquote">Quote</button>
            <button type="button" data-cmd="createLink">Link</button>
            <button type="button" data-cmd="removeFormat">Clear</button>
          </div>
          <div id="bc-post-content" class="bc-rte" contenteditable="true" role="textbox" aria-multiline="true"></div>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem;">
          <label class="bc-label"><span>Status</span>
            <select name="status" id="bc-post-status" class="bc-select">
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="scheduled">Scheduled</option>
            </select>
          </label>
          <label class="bc-label" id="bc-post-publish-wrap" style="display:none;"><span>Publish at</span><input type="datetime-local" name="publishAt" id="bc-post-publish-at" class="bc-input" /></label>
        </div>

        <details class="bc-accordion">
          <summary><span>SEO & Sharing</span><span class="bc-muted" style="font-size:0.78rem; font-weight:400;">Optional ▾</span></summary>
          <div class="bc-accordion-body">
            <label class="bc-label"><span>SEO Title</span><input type="text" name="seoTitle" class="bc-input" placeholder="Defaults to the article title" /></label>
            <label class="bc-label"><span>SEO Description</span><textarea name="seoDescription" rows="2" class="bc-textarea" placeholder="Defaults to the excerpt"></textarea></label>
            <label class="bc-label"><span>Canonical URL</span><input type="url" name="canonical" class="bc-input" placeholder="https://example.com/blog/article" /></label>
          </div>
        </details>

        <div class="bc-form-actions">
          <button type="submit" class="bc-btn bc-btn-primary">Save Article</button>
          <button type="button" id="bc-cancel-post" class="bc-btn bc-btn-outline">Cancel</button>
          <span id="bc-post-status-msg" class="bc-status-msg"></span>
        </div>
      </form>
    </div>

    <script>
      (function() {
        function esc(value) {
          return String(value == null ? '' : value).replace(/[&<>"']/g, function(c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
          });
        }
        let posts = ${JSON.stringify(posts)};
        const tbody = document.getElementById('bc-posts-tbody');
        const editor = document.getElementById('bc-post-editor');
        const form = document.getElementById('bc-post-form');
        const contentEditor = document.getElementById('bc-post-content');
        const coverUrl = document.getElementById('bc-cover-url');
        const coverAlt = document.getElementById('bc-cover-alt');
        const searchInput = document.getElementById('bc-post-search');
        const statusFilter = document.getElementById('bc-post-status-filter');
        const statusSelect = document.getElementById('bc-post-status');
        const publishWrap = document.getElementById('bc-post-publish-wrap');
        const publishAtInput = document.getElementById('bc-post-publish-at');
        const perPageInput = document.getElementById('bc-blog-per-page');
        const settingsStatus = document.getElementById('bc-blog-settings-status');

        function statusOf(post) {
          if (post.status === 'published' || post.status === 'scheduled' || post.status === 'draft') return post.status;
          return post.published ? 'published' : 'draft';
        }
        function statusLabel(post) {
          const status = statusOf(post);
          if (status === 'scheduled') return 'Scheduled';
          if (status === 'published') return 'Published';
          return 'Draft';
        }
        function fmtDate(value) {
          if (!value) return '—';
          const date = new Date(value);
          return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        }
        function toLocalInput(value) {
          if (!value) return '';
          const date = new Date(value);
          if (Number.isNaN(date.getTime())) return '';
          const pad = (n) => String(n).padStart(2, '0');
          return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) + 'T' + pad(date.getHours()) + ':' + pad(date.getMinutes());
        }
        function toggleSchedule() {
          publishWrap.style.display = statusSelect.value === 'scheduled' ? '' : 'none';
        }

        function renderTable() {
          const q = String(searchInput.value || '').trim().toLowerCase();
          const status = statusFilter.value;
          const filtered = posts.filter((post) => {
            if (status && statusOf(post) !== status) return false;
            if (!q) return true;
            return [post.title, post.category, post.excerpt, ...(post.tags || [])].join(' ').toLowerCase().includes(q);
          });
          if (!filtered.length) {
            tbody.innerHTML = '<tr><td colspan="5" class="bc-muted">No articles match this view.</td></tr>';
            return;
          }
          tbody.innerHTML = filtered.map((post) => \`
            <tr>
              <td><strong>\${esc(post.title)}</strong></td>
              <td>\${esc(post.category)}</td>
              <td><span class="bc-badge">\${statusLabel(post)}</span></td>
              <td>\${fmtDate(post.publishAt || post.publishedAt)}</td>
              <td class="bc-row-actions">
                <button type="button" class="bc-btn bc-btn-outline" data-edit="\${esc(post.id)}">Edit</button>
                <a href="/blog/\${esc(post.slug)}" target="_blank" class="bc-btn bc-btn-ghost">View ↗</a>
                <button type="button" class="bc-btn bc-btn-danger" data-del="\${esc(post.id)}">Delete</button>
              </td>
            </tr>
          \`).join('');
        }

        function openEditor(post) {
          editor.style.display = 'block';
          form.id.value = post?.id || '';
          form.title.value = post?.title || '';
          form.slug.value = post?.slug || '';
          form.category.value = post?.category || 'General';
          form.tags.value = (post?.tags || []).join(', ');
          form.author.value = post?.author || 'Editorial Team';
          coverUrl.value = typeof post?.coverImage === 'string' ? post.coverImage : (post?.coverImage?.url || '');
          coverAlt.value = typeof post?.coverImage === 'object' ? (post?.coverImage?.alt || '') : '';
          form.excerpt.value = post?.excerpt || '';
          form.seoTitle.value = post?.seoTitle || '';
          form.seoDescription.value = post?.seoDescription || '';
          form.canonical.value = post?.canonical || '';
          contentEditor.innerHTML = post?.content || '';
          statusSelect.value = post ? statusOf(post) : 'draft';
          publishAtInput.value = toLocalInput(post?.publishAt);
          toggleSchedule();
          editor.scrollIntoView({ behavior: 'smooth' });
        }

        document.getElementById('bc-cover-upload').addEventListener('change', async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          try {
            const item = await window.bcMediaUpload(file, form.title.value || 'Cover image');
            coverUrl.value = item.url;
            coverAlt.value = coverAlt.value || item.alt || '';
          } catch (err) {
            window.alert(err.message || 'Upload failed');
          }
          e.target.value = '';
        });
        document.getElementById('bc-cover-clear').addEventListener('click', () => {
          coverUrl.value = '';
          coverAlt.value = '';
        });

        document.querySelector('[data-rte-toolbar]').addEventListener('click', (e) => {
          const button = e.target.closest('button[data-cmd]');
          if (!button) return;
          e.preventDefault();
          let value = button.getAttribute('data-value') || null;
          if (button.getAttribute('data-cmd') === 'createLink') {
            value = window.prompt('Link URL', 'https://');
            if (!value) return;
          }
          document.execCommand(button.getAttribute('data-cmd'), false, value);
          contentEditor.focus();
        });

        statusSelect.addEventListener('change', toggleSchedule);
        searchInput.addEventListener('input', renderTable);
        statusFilter.addEventListener('change', renderTable);

        document.getElementById('bc-blog-save-settings').addEventListener('click', async () => {
          try {
            await window.bcOwnerFetch('/api/owner/blog/settings', 'POST', { postsPerPage: Number(perPageInput.value) || 9 });
            settingsStatus.textContent = 'Saved!';
          } catch (err) {
            settingsStatus.textContent = err.message || 'Save failed';
          }
        });

        document.getElementById('bc-new-post-btn').addEventListener('click', () => openEditor(null));
        document.getElementById('bc-cancel-post').addEventListener('click', () => { editor.style.display = 'none'; });

        tbody.addEventListener('click', async (e) => {
          const editId = e.target.getAttribute('data-edit');
          if (editId) openEditor(posts.find((post) => post.id === editId));
          const deleteId = e.target.getAttribute('data-del');
          if (deleteId) {
            if (!window.confirm('Delete this article?')) return;
            await window.bcOwnerFetch('/api/owner/blog/' + encodeURIComponent(deleteId), 'DELETE');
            posts = posts.filter((post) => post.id !== deleteId);
            renderTable();
          }
        });

        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const status = statusSelect.value;
          let publishAt = '';
          if (status === 'scheduled') {
            const value = publishAtInput.value ? new Date(publishAtInput.value) : new Date(Date.now() + 60 * 60 * 1000);
            publishAt = value.toISOString();
          }
          const payload = {
            id: form.id.value || undefined,
            title: form.title.value,
            slug: form.slug.value,
            category: form.category.value,
            tags: form.tags.value,
            author: form.author.value,
            coverImage: { url: coverUrl.value, alt: coverAlt.value },
            excerpt: form.excerpt.value,
            content: contentEditor.innerHTML,
            status,
            publishAt,
            seoTitle: form.seoTitle.value,
            seoDescription: form.seoDescription.value,
            canonical: form.canonical.value
          };
          try {
            const res = await window.bcOwnerFetch('/api/owner/blog', 'POST', payload);
            const saved = res.data || res;
            const idx = posts.findIndex((post) => post.id === saved.id);
            if (idx >= 0) posts[idx] = saved;
            else posts.unshift(saved);
            renderTable();
            document.getElementById('bc-post-status-msg').textContent = 'Article saved!';
          } catch (err) {
            document.getElementById('bc-post-status-msg').textContent = err.message || 'Save failed';
          }
        });

        renderTable();
      })();
    </script>
  `;
}

export function handleApi({ req, parts, body, ctx }) {
  if (req.method === 'GET') return getBlogData(ctx);
  if ((req.method === 'POST' || req.method === 'PUT') && parts[3] === 'settings') {
    return { ok: true, data: saveBlogSettings(ctx, body) };
  }
  if (req.method === 'POST' || req.method === 'PUT') {
    return { ok: true, data: upsertPost(ctx, body) };
  }
  if (req.method === 'DELETE' && parts[3]) {
    return { ok: true, data: deletePost(ctx, parts[3]) };
  }
  return { status: 405, data: { error: 'Method not allowed' } };
}

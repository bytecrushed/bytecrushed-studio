import { deletePost, getBlogData, saveBlogSettings, upsertPost } from '../shared/service.js';

export function renderEditPage({ ctx }) {
  return renderOwnerPage({ ctx });
}

export function renderOwnerPage({ ctx }) {
  const data = getBlogData(ctx);
  const { posts = [], postsPerPage = 9 } = data;
  const esc = ctx.escapeHtml;
  const resolveAsset = (file) => (typeof ctx.assetUrl === 'function' ? ctx.assetUrl(file) : file);
  const yooptaCssUrl = resolveAsset('/vendor/yoopta-editor.css');
  const yooptaJsUrl = resolveAsset('/vendor/yoopta-editor.js');

  return `
    <link rel="stylesheet" href="${esc(yooptaCssUrl)}" />

    <!-- ARTICLES LIST VIEW -->
    <div id="op-blog-list-view">
      <div class="op-toolbar">
        <div class="op-toolbar-left">
          <div class="op-filter-pills" id="op-post-pills">
            <button type="button" class="op-filter-pill active" data-pfilter="">All Articles</button>
            <button type="button" class="op-filter-pill" data-pfilter="published">Published</button>
            <button type="button" class="op-filter-pill" data-pfilter="scheduled">Scheduled</button>
            <button type="button" class="op-filter-pill" data-pfilter="draft">Drafts</button>
          </div>
        </div>
        <div class="op-toolbar-right">
          <div class="op-search-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input id="bc-post-search" class="bc-input" placeholder="Search articles..." />
          </div>
        </div>
      </div>
      <div id="bc-posts-list"></div>
    </div>

    <!-- DISTRACTION-FREE EDITORIAL STUDIO VIEW -->
    <div id="op-blog-studio-view" style="display:none;">
      <div class="op-surface" style="padding:10px 14px; margin-bottom:14px; display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; position:sticky; top:0; z-index:15;">
        <div style="display:flex; align-items:center; gap:8px;">
          <button type="button" id="bc-cancel-post" class="bc-btn bc-btn-ghost bc-btn-sm">← Articles</button>
          <select id="bc-post-status" class="bc-select" style="width:auto; min-height:31px; height:31px; padding:0 10px; font-size:12.5px; font-weight:600;">
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="scheduled">Scheduled</option>
          </select>
          <input type="datetime-local" id="bc-post-publish-at" class="bc-input" style="display:none; width:auto; height:31px; min-height:31px; font-size:12px;" />
        </div>
        <div style="display:flex; align-items:center; gap:6px;">
          <button type="button" id="op-post-props-sheet-btn" class="bc-btn bc-btn-outline bc-btn-sm">Properties &amp; Cover</button>
          <a id="op-post-view-live" href="/blog" target="_blank" class="bc-btn bc-btn-ghost bc-btn-sm" style="display:none;">View ↗</a>
          <button type="button" id="op-post-delete-btn" class="bc-btn bc-btn-danger bc-btn-sm" style="display:none;">Delete</button>
          <button type="button" id="op-post-save-btn" class="bc-btn bc-btn-primary bc-btn-sm">Save Article</button>
        </div>
      </div>

      <div style="display:grid; grid-template-columns:minmax(0, 1fr) 310px; gap:16px; align-items:start;" id="op-blog-studio-cols">
        <style>
          @media (max-width: 980px) {
            #op-blog-studio-cols { grid-template-columns: 1fr !important; }
            #op-blog-props-rail { display: none !important; }
          }
          @media (min-width: 981px) {
            #op-post-props-sheet-btn { display: none !important; }
          }
        </style>

        <!-- Center Writing Canvas -->
        <div class="op-surface" style="padding:28px clamp(18px, 4vw, 44px); min-height:68dvh;">
          <input type="hidden" id="op-post-id" />
          <input type="text" id="op-post-title" placeholder="Article title..." style="width:100%; border:0; outline:none; background:transparent; color:var(--op-fg); font:750 clamp(22px, 3vw, 30px)/1.2 var(--op-font-sans); letter-spacing:-0.025em; margin-bottom:10px;" />
          <textarea id="op-post-excerpt" rows="2" placeholder="Add a brief summary or lead excerpt..." style="width:100%; border:0; border-bottom:1px solid var(--op-border); outline:none; background:transparent; color:var(--op-fg-muted); font:400 15px/1.5 var(--op-font-sans); resize:none; padding-bottom:12px; margin-bottom:18px;"></textarea>
          <div id="bc-yoopta-root" class="bc-yoopta-root"></div>
          <textarea id="bc-post-content-fallback" rows="14" class="bc-textarea" style="display:none;" placeholder="Write article content..."></textarea>
        </div>

        <!-- Desktop / Wide Tablet Properties Inspector Rail -->
        <aside id="op-blog-props-rail" class="op-surface" style="padding:15px; display:flex; flex-direction:column; gap:13px; position:sticky; top:68px;">
          <strong style="font-size:12px; text-transform:uppercase; letter-spacing:0.05em; color:var(--op-fg-muted);">Article Properties</strong>
          <div id="op-cover-slot-mount"></div>
          <label class="bc-label"><span>URL Slug</span><input class="bc-input op-mono" id="op-post-slug" placeholder="auto-from-title" /></label>
          <label class="bc-label"><span>Category</span><input class="bc-input" id="op-post-category" value="General" /></label>
          <label class="bc-label"><span>Tags (comma-separated)</span><input class="bc-input" id="op-post-tags" placeholder="insights, news" /></label>
          <label class="bc-label"><span>Author</span><input class="bc-input" id="op-post-author" value="Editorial Team" /></label>
          <details class="bc-accordion">
            <summary><span>SEO &amp; Sharing</span><span class="bc-muted" style="font-size:11px;">Optional ▾</span></summary>
            <div class="bc-accordion-body">
              <label class="bc-label"><span>SEO Title</span><input class="bc-input" id="op-post-seo-title" placeholder="Defaults to title" /></label>
              <label class="bc-label"><span>SEO Description</span><textarea class="bc-textarea" rows="2" id="op-post-seo-desc" placeholder="Defaults to excerpt"></textarea></label>
              <label class="bc-label"><span>Canonical URL</span><input class="bc-input" id="op-post-canonical" placeholder="https://..." /></label>
            </div>
          </details>
        </aside>
      </div>
    </div>

    <script src="${esc(yooptaJsUrl)}"></script>
    <script>
      document.addEventListener('DOMContentLoaded', function() {
        const esc = window.bcEscapeHtml;
        let posts = ${JSON.stringify(posts)};
        let blogMeta = {
          postsPerPage: ${Number(postsPerPage) || 9},
          blogEyebrow: ${JSON.stringify(data.blogEyebrow || '')},
          blogTitle: ${JSON.stringify(data.blogTitle || '')},
          blogDescription: ${JSON.stringify(data.blogDescription || '')}
        };
        let statusFilter = '';
        let yooptaInstance = null;

        const listView = document.getElementById('op-blog-list-view');
        const studioView = document.getElementById('op-blog-studio-view');
        const listEl = document.getElementById('bc-posts-list');
        const yooptaRoot = document.getElementById('bc-yoopta-root');
        const fallbackTextarea = document.getElementById('bc-post-content-fallback');
        const statusSelect = document.getElementById('bc-post-status');
        const publishAtInput = document.getElementById('bc-post-publish-at');

        function mountDefaultTopbar() {
          window.bcMountTopbar({
            actionsHtml:
              '<button type="button" id="op-blog-settings-btn" class="bc-btn bc-btn-outline bc-btn-sm">' + window.bcIcon('settings') + '<span>Blog Settings</span></button>' +
              '<button type="button" id="bc-new-post-btn" class="bc-btn bc-btn-primary bc-btn-sm">' + window.bcIcon('plus') + '<span>Write Article</span></button>',
            mobileActionsHtml:
              '<button type="button" id="op-blog-settings-mob" class="op-icon-btn" title="Blog Settings">' + window.bcIcon('settings') + '</button>' +
              '<button type="button" id="bc-new-post-mob" class="bc-btn bc-btn-primary bc-btn-sm">' + window.bcIcon('plus') + '<span>Write</span></button>'
          });
          document.getElementById('bc-new-post-btn')?.addEventListener('click', function() { openEditor(null); });
          document.getElementById('bc-new-post-mob')?.addEventListener('click', function() { openEditor(null); });
          document.getElementById('op-blog-settings-btn')?.addEventListener('click', openBlogSettingsDrawer);
          document.getElementById('op-blog-settings-mob')?.addEventListener('click', openBlogSettingsDrawer);
        }
        mountDefaultTopbar();

        function statusOf(p) {
          if (p.status === 'published' || p.status === 'scheduled' || p.status === 'draft') return p.status;
          return p.published ? 'published' : 'draft';
        }
        function statusTone(st) {
          if (st === 'published') return 'op-pill-success';
          if (st === 'scheduled') return 'op-pill-info';
          return '';
        }
        function fmtDate(v) {
          if (!v) return '—';
          const d = new Date(v);
          return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString();
        }
        function toLocalInput(v) {
          if (!v) return '';
          const d = new Date(v);
          if (Number.isNaN(d.getTime())) return '';
          const pad = function(n) { return String(n).padStart(2, '0'); };
          return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
        }

        function renderList() {
          const q = String(document.getElementById('bc-post-search').value || '').trim().toLowerCase();
          const filtered = posts.filter(function(p) {
            if (statusFilter && statusOf(p) !== statusFilter) return false;
            if (!q) return true;
            return [p.title, p.category, p.excerpt, (p.tags || []).join(' ')].join(' ').toLowerCase().includes(q);
          });
          if (!filtered.length) {
            listEl.innerHTML = '<div class="op-surface op-empty"><span class="op-empty-icon">' + window.bcIcon('blog') + '</span><h3>No articles match</h3><p>Start writing articles, announcements, or guides for your readers.</p></div>';
            return;
          }
          listEl.innerHTML = '<div class="op-list">' + filtered.map(function(p) {
            const st = statusOf(p);
            const cover = typeof p.coverImage === 'string' ? p.coverImage : (p.coverImage && p.coverImage.url);
            const sub = [p.category || 'General', p.author || 'Editorial', fmtDate(p.publishAt || p.publishedAt)].filter(Boolean).join(' · ');
            return '<div class="op-list-row" data-post-id="' + esc(p.id) + '">' +
              '<span class="op-avatar" style="width:46px; height:36px; border-radius:7px;">' + (cover ? '<img src="' + esc(window.bcAssetUrl(cover)) + '" alt="" />' : window.bcIcon('blog')) + '</span>' +
              '<div class="op-row-main">' +
                '<div class="op-row-title"><span class="op-row-title-text">' + esc(p.title || 'Untitled Article') + '</span></div>' +
                '<div class="op-row-sub">' + esc(sub) + '</div>' +
              '</div>' +
              '<div class="op-row-end">' +
                '<span class="op-pill ' + statusTone(st) + '">' + esc(st.charAt(0).toUpperCase() + st.slice(1)) + '</span>' +
                window.bcIcon('chevronRight', 'op-row-chevron') +
              '</div>' +
            '</div>';
          }).join('') + '</div>';
        }

        function unmountYoopta() {
          if (yooptaInstance) {
            try { yooptaInstance.unmount(); } catch (_) {}
            yooptaInstance = null;
          }
          yooptaRoot.innerHTML = '';
        }

        function mountYoopta(post) {
          unmountYoopta();
          if (window.bcYooptaEditor && typeof window.bcYooptaEditor.mount === 'function') {
            fallbackTextarea.style.display = 'none';
            yooptaRoot.style.display = '';
            yooptaInstance = window.bcYooptaEditor.mount(yooptaRoot, {
              contentJson: post?.contentJson || null,
              contentHtml: post?.content || '',
              onUpload: async function(file) { return window.bcMediaUpload(file); },
              placeholder: "Start writing... Type '/' for headings, callouts, images, and lists"
            });
          } else {
            yooptaRoot.style.display = 'none';
            fallbackTextarea.style.display = '';
            fallbackTextarea.value = post?.content || '';
          }
        }

        function syncScheduleInput() {
          publishAtInput.style.display = statusSelect.value === 'scheduled' ? '' : 'none';
        }
        statusSelect.addEventListener('change', syncScheduleInput);

        function openEditor(post) {
          listView.style.display = 'none';
          studioView.style.display = '';
          document.getElementById('op-post-id').value = post?.id || '';
          document.getElementById('op-post-title').value = post?.title || '';
          document.getElementById('op-post-excerpt').value = post?.excerpt || '';
          document.getElementById('op-post-slug').value = post?.slug || '';
          document.getElementById('op-post-category').value = post?.category || 'General';
          document.getElementById('op-post-tags').value = (post?.tags || []).join(', ');
          document.getElementById('op-post-author').value = post?.author || 'Editorial Team';
          document.getElementById('op-post-seo-title').value = post?.seoTitle || '';
          document.getElementById('op-post-seo-desc').value = post?.seoDescription || '';
          document.getElementById('op-post-canonical').value = post?.canonical || '';

          const cover = typeof post?.coverImage === 'string' ? post.coverImage : (post?.coverImage?.url || '');
          const coverMount = document.getElementById('op-cover-slot-mount');
          coverMount.innerHTML = window.bcRenderImageSlot({ id: 'op-post-cover-url', label: 'Cover Image', url: cover });
          window.bcWireImageSlots(coverMount);

          statusSelect.value = post ? statusOf(post) : 'draft';
          publishAtInput.value = toLocalInput(post?.publishAt);
          syncScheduleInput();

          const liveBtn = document.getElementById('op-post-view-live');
          const delBtn = document.getElementById('op-post-delete-btn');
          if (post && post.slug) {
            liveBtn.style.display = '';
            liveBtn.href = (window.bcSitePrefix || '') + '/blog/' + encodeURIComponent(post.slug);
          } else {
            liveBtn.style.display = 'none';
          }
          delBtn.style.display = post ? '' : 'none';

          mountYoopta(post);
          if (!post) document.getElementById('op-post-title').focus();
        }

        function closeEditor() {
          unmountYoopta();
          studioView.style.display = 'none';
          listView.style.display = '';
        }

        async function saveCurrentArticle() {
          const title = document.getElementById('op-post-title').value.trim();
          if (!title) {
            document.getElementById('op-post-title').focus();
            window.bcToast.error('Please enter an article title');
            return;
          }
          const status = statusSelect.value;
          let publishAt = '';
          if (status === 'scheduled') {
            const dt = publishAtInput.value ? new Date(publishAtInput.value) : new Date(Date.now() + 3600000);
            publishAt = dt.toISOString();
          }
          let contentHtml = fallbackTextarea.value;
          let contentJson = undefined;
          if (yooptaInstance) {
            const val = yooptaInstance.getValue();
            contentHtml = val.contentHtml || '';
            contentJson = val.contentJson || null;
          }
          const payload = {
            id: document.getElementById('op-post-id').value || undefined,
            title: title,
            slug: document.getElementById('op-post-slug').value.trim(),
            category: document.getElementById('op-post-category').value.trim() || 'General',
            tags: document.getElementById('op-post-tags').value,
            author: document.getElementById('op-post-author').value.trim(),
            coverImage: { url: (document.getElementById('op-post-cover-url') || {}).value || '' },
            excerpt: document.getElementById('op-post-excerpt').value.trim(),
            content: contentHtml,
            contentJson: contentJson,
            status: status,
            publishAt: publishAt,
            seoTitle: document.getElementById('op-post-seo-title').value.trim(),
            seoDescription: document.getElementById('op-post-seo-desc').value.trim(),
            canonical: document.getElementById('op-post-canonical').value.trim()
          };
          try {
            const res = await window.bcOwnerFetch('/api/owner/blog', 'POST', payload);
            const saved = res.data || res;
            document.getElementById('op-post-id').value = saved.id;
            document.getElementById('op-post-slug').value = saved.slug || '';
            const idx = posts.findIndex(function(p) { return p.id === saved.id; });
            if (idx >= 0) posts[idx] = saved;
            else posts.unshift(saved);
            renderList();
            document.getElementById('op-post-delete-btn').style.display = '';
            if (saved.slug) {
              const liveBtn = document.getElementById('op-post-view-live');
              liveBtn.style.display = '';
              liveBtn.href = (window.bcSitePrefix || '') + '/blog/' + encodeURIComponent(saved.slug);
            }
            window.bcToast('Article saved');
          } catch (err) {
            window.bcToast.error(err.message || 'Save failed');
          }
        }

        // Mobile / Portrait Tablet Properties Bottom Sheet inside Studio
        document.getElementById('op-post-props-sheet-btn').addEventListener('click', function() {
          const curCover = (document.getElementById('op-post-cover-url') || {}).value || '';
          window.bcDrawer.open({
            title: 'Article Properties',
            subtitle: 'Cover image, taxonomy, and SEO',
            html:
              window.bcRenderImageSlot({ id: 'op-sh-cover', label: 'Cover Image', url: curCover }) +
              '<label class="bc-label"><span>URL Slug</span><input class="bc-input op-mono" id="op-sh-slug" value="' + esc(document.getElementById('op-post-slug').value) + '" /></label>' +
              '<div class="op-grid-2">' +
                '<label class="bc-label"><span>Category</span><input class="bc-input" id="op-sh-cat" value="' + esc(document.getElementById('op-post-category').value) + '" /></label>' +
                '<label class="bc-label"><span>Author</span><input class="bc-input" id="op-sh-auth" value="' + esc(document.getElementById('op-post-author').value) + '" /></label>' +
              '</div>' +
              '<label class="bc-label"><span>Tags (comma-separated)</span><input class="bc-input" id="op-sh-tags" value="' + esc(document.getElementById('op-post-tags').value) + '" /></label>' +
              '<label class="bc-label"><span>SEO Title</span><input class="bc-input" id="op-sh-stitle" value="' + esc(document.getElementById('op-post-seo-title').value) + '" /></label>' +
              '<label class="bc-label"><span>SEO Description</span><textarea class="bc-textarea" rows="2" id="op-sh-sdesc">' + esc(document.getElementById('op-post-seo-desc').value) + '</textarea></label>',
            footerHtml: '<button type="button" class="bc-btn bc-btn-primary bc-btn-full" id="op-sh-apply">Apply Properties</button>',
            onMount: function(body, foot) {
              foot.querySelector('#op-sh-apply').addEventListener('click', function() {
                const nextCover = body.querySelector('#op-sh-cover').value;
                const coverMount = document.getElementById('op-cover-slot-mount');
                coverMount.innerHTML = window.bcRenderImageSlot({ id: 'op-post-cover-url', label: 'Cover Image', url: nextCover });
                window.bcWireImageSlots(coverMount);
                document.getElementById('op-post-slug').value = body.querySelector('#op-sh-slug').value;
                document.getElementById('op-post-category').value = body.querySelector('#op-sh-cat').value;
                document.getElementById('op-post-author').value = body.querySelector('#op-sh-auth').value;
                document.getElementById('op-post-tags').value = body.querySelector('#op-sh-tags').value;
                document.getElementById('op-post-seo-title').value = body.querySelector('#op-sh-stitle').value;
                document.getElementById('op-post-seo-desc').value = body.querySelector('#op-sh-sdesc').value;
                window.bcDrawer.close();
              });
            }
          });
        });

        function openBlogSettingsDrawer() {
          window.bcDrawer.open({
            title: 'Blog Settings & Header',
            html:
              '<label class="bc-label"><span>Articles Per Page</span><input type="number" min="1" max="50" class="bc-input" id="op-bs-pp" value="' + Number(blogMeta.postsPerPage || 9) + '" /></label>' +
              '<label class="bc-label"><span>Eyebrow Label</span><input class="bc-input" id="op-bs-eye" value="' + esc(blogMeta.blogEyebrow) + '" /></label>' +
              '<label class="bc-label"><span>Blog Page Heading</span><input class="bc-input" id="op-bs-title" value="' + esc(blogMeta.blogTitle) + '" /></label>' +
              '<label class="bc-label"><span>Intro Description</span><textarea class="bc-textarea" rows="3" id="op-bs-desc">' + esc(blogMeta.blogDescription) + '</textarea></label>',
            footerHtml:
              '<button type="button" class="bc-btn bc-btn-outline" id="op-bs-cancel">Cancel</button>' +
              '<button type="button" class="bc-btn bc-btn-primary" id="op-bs-save">Save Settings</button>',
            onMount: function(body, foot) {
              foot.querySelector('#op-bs-cancel').addEventListener('click', function() { window.bcDrawer.close(); });
              foot.querySelector('#op-bs-save').addEventListener('click', async function() {
                const next = {
                  postsPerPage: Number(body.querySelector('#op-bs-pp').value) || 9,
                  blogEyebrow: body.querySelector('#op-bs-eye').value,
                  blogTitle: body.querySelector('#op-bs-title').value,
                  blogDescription: body.querySelector('#op-bs-desc').value
                };
                try {
                  await window.bcOwnerFetch('/api/owner/blog/settings', 'POST', next);
                  blogMeta = next;
                  window.bcDrawer.close();
                  window.bcToast('Blog settings saved');
                } catch (err) { window.bcToast.error(err.message); }
              });
            }
          });
        }

        document.getElementById('bc-cancel-post').addEventListener('click', closeEditor);
        document.getElementById('op-post-save-btn').addEventListener('click', saveCurrentArticle);
        document.getElementById('op-post-delete-btn').addEventListener('click', async function() {
          const id = document.getElementById('op-post-id').value;
          if (!id) return;
          const ok = await window.bcConfirm({ title: 'Delete Article?', message: 'Permanently delete this article?', confirmText: 'Delete Article', danger: true });
          if (!ok) return;
          await window.bcOwnerFetch('/api/owner/blog/' + encodeURIComponent(id), 'DELETE');
          posts = posts.filter(function(p) { return p.id !== id; });
          closeEditor();
          renderList();
          window.bcToast('Article deleted');
        });

        window.addEventListener('keydown', function(e) {
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's' && studioView.style.display !== 'none') {
            e.preventDefault();
            saveCurrentArticle();
          }
        });

        document.getElementById('op-post-pills').addEventListener('click', function(e) {
          const btn = e.target.closest('[data-pfilter]');
          if (!btn) return;
          statusFilter = btn.getAttribute('data-pfilter');
          document.querySelectorAll('[data-pfilter]').forEach(function(b) { b.classList.toggle('active', b === btn); });
          renderList();
        });
        document.getElementById('bc-post-search').addEventListener('input', renderList);
        listEl.addEventListener('click', function(e) {
          const row = e.target.closest('[data-post-id]');
          if (!row) return;
          openEditor(posts.find(function(p) { return p.id === row.getAttribute('data-post-id'); }));
        });

        renderList();
        if (new URLSearchParams(window.location.search).get('new') === '1') {
          openEditor(null);
        }
      });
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

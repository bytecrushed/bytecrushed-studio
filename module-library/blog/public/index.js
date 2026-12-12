import { findPostBySlug, getBlogData, getPublishedPosts } from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/blog' || pathname.startsWith('/blog/');
}

export function render({ pathname, reqUrl, ctx }) {
  const esc = ctx.escapeHtml;
  const blogData = getBlogData(ctx);

  if (pathname.startsWith('/blog/')) {
    const slug = pathname.replace(/^\/blog\//, '').replace(/\/$/, '');
    const post = findPostBySlug(ctx, slug);
    if (!post) {
      return {
        title: 'Article Not Found',
        html: `<section class="bc-section"><div class="bc-container"><h1>Article Not Found</h1><a href="/blog" class="bc-btn bc-btn-outline">← Back to Blog</a></div></section>`
      };
    }

    const paragraphs = String(post.content || '')
      .split(/\n+/)
      .filter(Boolean)
      .map((p) => `<p>${esc(p)}</p>`)
      .join('');

    const tagsHtml = (post.tags || []).map((t) => `<span class="bc-badge">#${esc(t)}</span>`).join(' ');

    return {
      title: post.title,
      html: `
        <section class="bc-section">
          <div class="bc-container" style="max-width:780px;">
            <a href="/blog" style="text-decoration:none; color:hsl(var(--primary)); font-size:0.9rem;">← Back to Blog</a>
            <div style="margin-top:1rem; display:flex; gap:0.5rem; align-items:center;">
              <span class="bc-badge">${esc(post.category)}</span>
              <span class="bc-muted" style="font-size:0.85rem;">${new Date(post.publishedAt).toLocaleDateString()} • ${esc(post.author)}</span>
            </div>
            <h1 style="font-size:2.35rem; margin:0.75rem 0 1rem; line-height:1.2;">${esc(post.title)}</h1>
            ${post.coverImage ? `<img src="${esc(post.coverImage)}" alt="${esc(post.title)}" style="width:100%; max-height:380px; object-fit:cover; border-radius:var(--radius); margin-bottom:1.5rem;" />` : ''}
            <div style="font-size:1.05rem;">${paragraphs}</div>
            ${tagsHtml ? `<div style="margin-top:2rem; display:flex; gap:0.4rem; flex-wrap:wrap;">${tagsHtml}</div>` : ''}
          </div>
        </section>
      `
    };
  }

  const category = reqUrl?.searchParams?.get('category') || '';
  const tag = reqUrl?.searchParams?.get('tag') || '';
  const posts = getPublishedPosts(ctx, { category, tag });

  const cards = posts
    .map(
      (p) => `
      <article class="bc-card" style="display:flex; flex-direction:column; gap:0.5rem;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span class="bc-badge">${esc(p.category)}</span>
          <span class="bc-muted" style="font-size:0.8rem;">${new Date(p.publishedAt).toLocaleDateString()}</span>
        </div>
        <h2 style="margin:0.25rem 0; font-size:1.25rem;">
          <a href="/blog/${esc(p.slug)}" style="text-decoration:none; color:inherit;">${esc(p.title)}</a>
        </h2>
        <p class="bc-muted" style="margin:0; font-size:0.92rem; flex:1;">${esc(p.excerpt)}</p>
        <a href="/blog/${esc(p.slug)}" style="color:hsl(var(--primary)); text-decoration:none; font-size:0.875rem; font-weight:500; margin-top:0.5rem;">Read Article →</a>
      </article>`
    )
    .join('');

  return {
    title: blogData.blogTitle || 'Blog',
    html: `
      <section class="bc-section">
        <div class="bc-container">
          <h1 style="font-size:2.25rem; margin:0 0 0.5rem;">${esc(blogData.blogTitle || 'Blog')}</h1>
          <p class="bc-muted" style="margin:0 0 2rem;">${esc(blogData.blogDescription || '')}</p>
          ${posts.length ? `<div class="bc-grid">${cards}</div>` : '<p class="bc-muted">No published articles yet.</p>'}
        </div>
      </section>
    `
  };
}

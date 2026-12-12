import { findPostBySlug, getBlogData, getPublishedPosts } from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/blog' || pathname.startsWith('/blog/');
}

function normalizeCover(post) {
  if (!post.coverImage) return { url: '', alt: '' };
  if (typeof post.coverImage === 'string') return { url: post.coverImage, alt: post.title || '' };
  return post.coverImage;
}

export function render({ pathname, reqUrl, ctx }) {
  const esc = ctx.escapeHtml;
  const blogData = getBlogData(ctx);
  const layout = ctx.getModuleLayout('blog');
  const coverDef = ctx.getModule('blog')?.manifest?.imageSlots?.coverImage || {
    aspectRatio: '16 / 9',
    label: 'Article Cover Image'
  };

  if (pathname.startsWith('/blog/')) {
    const slug = pathname.replace(/^\/blog\//, '').replace(/\/$/, '');
    const post = findPostBySlug(ctx, slug);
    if (!post) {
      return {
        title: 'Article Not Found',
        html: `<section class="bc-section"><div class="bc-container"><h1 class="bc-h1">Article Not Found</h1><a href="/blog" class="bc-btn bc-btn-outline">← Back to Blog</a></div></section>`
      };
    }

    const paragraphs = String(post.content || '')
      .split(/\n+/)
      .filter(Boolean)
      .map((p) => `<p>${esc(p)}</p>`)
      .join('');

    const tagsHtml = (post.tags || []).map((t) => `<span class="bc-badge">#${esc(t)}</span>`).join(' ');
    const coverSlot = ctx.renderImageSlot(normalizeCover(post), coverDef);

    return {
      title: post.title,
      html: `
        <article class="bc-section">
          <div class="bc-container" style="max-width:820px;">
            <a href="/blog" style="text-decoration:none; color:hsl(var(--primary)); font-size:0.9rem; font-weight:500;">← Back to Blog</a>
            <div style="margin-top:1.5rem; display:flex; gap:0.65rem; align-items:center; flex-wrap:wrap;">
              <span class="bc-badge">${esc(post.category)}</span>
              <span class="bc-muted" style="font-size:0.875rem;">${new Date(post.publishedAt).toLocaleDateString()} • ${esc(post.author)}</span>
            </div>
            <h1 class="bc-display" style="margin-top:0.75rem;">${esc(post.title)}</h1>
            <div style="margin:2rem 0 2.5rem;">${coverSlot}</div>
            <div class="bc-prose">${paragraphs}</div>
            ${tagsHtml ? `<div style="margin-top:2.5rem; padding-top:1.5rem; border-top:1px solid hsl(var(--border)); display:flex; gap:0.45rem; flex-wrap:wrap;">${tagsHtml}</div>` : ''}
          </div>
        </article>
      `
    };
  }

  const category = reqUrl?.searchParams?.get('category') || '';
  const tag = reqUrl?.searchParams?.get('tag') || '';
  const posts = getPublishedPosts(ctx, { category, tag });

  const renderCard = (p) => `
    <article class="bc-card bc-card-interactive" style="padding:0; overflow:hidden; display:flex; flex-direction:column;">
      <a href="/blog/${esc(p.slug)}" style="display:block;">
        ${ctx.renderImageSlot(normalizeCover(p), { ...coverDef, aspectRatio: '16 / 10' })}
      </a>
      <div style="padding:1.5rem; display:flex; flex-direction:column; gap:0.6rem; flex:1;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span class="bc-badge">${esc(p.category)}</span>
          <span class="bc-muted" style="font-size:0.8rem;">${new Date(p.publishedAt).toLocaleDateString()}</span>
        </div>
        <h2 style="margin:0.15rem 0; font-size:1.25rem; line-height:1.3;">
          <a href="/blog/${esc(p.slug)}" style="text-decoration:none; color:inherit;">${esc(p.title)}</a>
        </h2>
        <p class="bc-muted" style="margin:0; font-size:0.925rem; flex:1;">${esc(p.excerpt)}</p>
        <a href="/blog/${esc(p.slug)}" style="color:hsl(var(--primary)); text-decoration:none; font-size:0.875rem; font-weight:500; margin-top:0.4rem;">Read Article →</a>
      </div>
    </article>`;

  let contentHtml = '';
  if (!posts.length) {
    contentHtml = '<p class="bc-muted">No published articles yet.</p>';
  } else if (layout === 'minimal-list') {
    contentHtml = `
      <div style="max-width:820px; border-top:1px solid hsl(var(--border));">
        ${posts
          .map(
            (p) => `
          <article style="padding:2rem 0; border-bottom:1px solid hsl(var(--border)); display:grid; grid-template-columns:160px 1fr; gap:1.5rem; align-items:start;">
            <div class="bc-muted" style="font-size:0.85rem;">
              <div>${new Date(p.publishedAt).toLocaleDateString()}</div>
              <div style="margin-top:0.35rem;"><span class="bc-badge">${esc(p.category)}</span></div>
            </div>
            <div>
              <h2 style="margin:0 0 0.5rem; font-size:1.35rem;"><a href="/blog/${esc(p.slug)}" style="text-decoration:none; color:inherit;">${esc(p.title)}</a></h2>
              <p class="bc-muted" style="margin:0 0 0.75rem;">${esc(p.excerpt)}</p>
              <a href="/blog/${esc(p.slug)}" style="color:hsl(var(--primary)); text-decoration:none; font-size:0.875rem; font-weight:500;">Read Article →</a>
            </div>
          </article>`
          )
          .join('')}
      </div>`;
  } else if (layout === 'editorial-magazine') {
    const [lead, ...rest] = posts;
    const leadHtml = `
      <article class="bc-card bc-card-interactive bc-split" style="margin-bottom:2.5rem; gap:2.25rem;">
        <a href="/blog/${esc(lead.slug)}" style="display:block;">
          ${ctx.renderImageSlot(normalizeCover(lead), coverDef)}
        </a>
        <div>
          <div style="display:flex; gap:0.6rem; align-items:center; margin-bottom:0.75rem;">
            <span class="bc-badge">Featured • ${esc(lead.category)}</span>
            <span class="bc-muted" style="font-size:0.825rem;">${new Date(lead.publishedAt).toLocaleDateString()}</span>
          </div>
          <h2 class="bc-h2"><a href="/blog/${esc(lead.slug)}" style="text-decoration:none; color:inherit;">${esc(lead.title)}</a></h2>
          <p class="bc-muted" style="margin:0 0 1.25rem;">${esc(lead.excerpt)}</p>
          <a href="/blog/${esc(lead.slug)}" class="bc-btn bc-btn-primary">Read Featured Story</a>
        </div>
      </article>`;
    contentHtml = `${leadHtml}${rest.length ? `<div class="bc-grid">${rest.map(renderCard).join('')}</div>` : ''}`;
  } else {
    contentHtml = `<div class="bc-grid">${posts.map(renderCard).join('')}</div>`;
  }

  return {
    title: blogData.blogTitle || 'Blog',
    html: `
      <section class="bc-section">
        <div class="bc-container">
          <div style="max-width:680px; margin-bottom:3rem;">
            ${blogData.blogEyebrow ? `<span class="bc-eyebrow">${esc(blogData.blogEyebrow)}</span>` : ''}
            <h1 class="bc-display">${esc(blogData.blogTitle || 'Blog')}</h1>
            ${blogData.blogDescription ? `<p class="bc-lead">${esc(blogData.blogDescription)}</p>` : ''}
          </div>
          ${contentHtml}
        </div>
      </section>
    `
  };
}

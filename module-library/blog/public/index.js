import { findPostBySlug, getBlogData, getPublishedPosts, getReadingTime, getRelatedPosts } from '../shared/service.js';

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
  const configuredLayout = ctx.getModuleLayout('blog');
  const layout = ['editorial-spread', 'magazine-mosaic', 'minimal-index', 'horizontal-rail', 'blog-grid', 'blog-horizontal', 'blog-overlay', 'blog-list', 'blog-feature'].includes(configuredLayout)
    ? configuredLayout
    : 'editorial-spread';
  const coverDef = ctx.getModule('blog')?.manifest?.imageSlots?.coverImage || {
    aspectRatio: '16 / 9',
    label: 'Article Cover Image'
  };

  const filterHref = (params) => {
    const search = new URLSearchParams();
    Object.entries(params || {}).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        search.set(key, String(value).trim());
      }
    });
    const query = search.toString();
    return '/blog' + (query ? '?' + query : '');
  };

  const renderCard = (p, extraClass = '') => `
    <article class="bc-card bc-card-interactive ${extraClass}" style="padding:0; overflow:hidden; display:flex; flex-direction:column;">
      <a href="/blog/${esc(p.slug)}" style="display:block;">
        ${ctx.renderImageSlot(normalizeCover(p), { ...coverDef, aspectRatio: '16 / 10' })}
      </a>
      <div style="padding:1.5rem; display:flex; flex-direction:column; gap:0.6rem; flex:1;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
          <a href="${filterHref({ category: p.category })}" class="bc-badge" style="text-decoration:none;">${esc(p.category)}</a>
          <span class="bc-muted" style="font-size:0.8rem;">${new Date(p.publishAt || p.publishedAt).toLocaleDateString()}</span>
        </div>
        <h2 style="margin:0.15rem 0; font-size:1.25rem; line-height:1.3;">
          <a href="/blog/${esc(p.slug)}" style="text-decoration:none; color:inherit;">${esc(p.title)}</a>
        </h2>
        <p class="bc-muted" style="margin:0; font-size:0.925rem; flex:1;">${esc(p.excerpt)}</p>
        <div class="bc-muted" style="font-size:0.8rem;">${getReadingTime(p.content)} min read</div>
        <a href="/blog/${esc(p.slug)}" style="color:hsl(var(--primary)); text-decoration:none; font-size:0.875rem; font-weight:500; margin-top:0.4rem;">Read Article →</a>
      </div>
    </article>`;

  if (pathname.startsWith('/blog/')) {
    const slug = pathname.replace(/^\/blog\//, '').replace(/\/$/, '');
    const post = findPostBySlug(ctx, slug);
    if (!post) {
      return {
        title: 'Article Not Found',
        description: '',
        html: `<section class="bc-section"><div class="bc-container"><h1 class="bc-h1">Article Not Found</h1><a href="/blog" class="bc-btn bc-btn-outline">← Back to Blog</a></div></section>`
      };
    }

    const rawContent = String(post.content || '');
    const contentHtml = /<[a-z][\s\S]*>/i.test(rawContent)
      ? rawContent
      : rawContent
          .split(/\n+/)
          .filter(Boolean)
          .map((paragraph) => `<p>${esc(paragraph)}</p>`)
          .join('');

    const tagsHtml = (post.tags || [])
      .map((tag) => `<a href="${filterHref({ tag })}" class="bc-badge" style="text-decoration:none;">#${esc(tag)}</a>`)
      .join(' ');
    const coverSlot = ctx.renderImageSlot(normalizeCover(post), coverDef);
    const related = getRelatedPosts(ctx, post, 3);

    return {
      title: post.seoTitle || post.title,
      description: post.seoDescription || post.excerpt || '',
      ogImage: normalizeCover(post).url || '',
      canonical: post.canonical || '',
      html: `
        <article class="bc-section">
          <div class="bc-container" style="max-width:820px;">
            <a href="/blog" style="text-decoration:none; color:hsl(var(--primary)); font-size:0.9rem; font-weight:500;">← Back to Blog</a>
            <div style="margin-top:1.5rem; display:flex; gap:0.65rem; align-items:center; flex-wrap:wrap;">
              <a href="${filterHref({ category: post.category })}" class="bc-badge" style="text-decoration:none;">${esc(post.category)}</a>
              <span class="bc-muted" style="font-size:0.875rem;">${new Date(post.publishAt || post.publishedAt).toLocaleDateString()} • ${esc(post.author)} • ${getReadingTime(post.content)} min read</span>
            </div>
            <h1 class="bc-display" style="margin-top:0.75rem;">${esc(post.title)}</h1>
            <div style="margin:2rem 0 2.5rem;">${coverSlot}</div>
            <div class="bc-prose">${contentHtml}</div>
            ${tagsHtml ? `<div style="margin-top:2.5rem; padding-top:1.5rem; border-top:1px solid hsl(var(--border)); display:flex; gap:0.45rem; flex-wrap:wrap;">${tagsHtml}</div>` : ''}
          </div>
        </article>
        ${related.length ? `
        <section class="bc-section" style="padding-top:0;">
          <div class="bc-container" style="max-width:960px;">
            <h2 class="bc-h2">Related Articles</h2>
            <div class="bc-grid">${related.map(renderCard).join('')}</div>
          </div>
        </section>` : ''}
      `
    };
  }

  const category = reqUrl?.searchParams?.get('category') || '';
  const tag = reqUrl?.searchParams?.get('tag') || '';
  const query = reqUrl?.searchParams?.get('q') || '';
  const allPosts = getPublishedPosts(ctx, { category, tag, q: query });
  const perPage = Math.max(1, Number(blogData.postsPerPage) || 9);
  const totalPages = Math.max(1, Math.ceil(allPosts.length / perPage));
  const requestedPage = Number(reqUrl?.searchParams?.get('page') || 1);
  const page = Math.min(totalPages, Math.max(1, Number.isFinite(requestedPage) ? requestedPage : 1));
  const start = (page - 1) * perPage;
  const posts = allPosts.slice(start, start + perPage);

  const pageHref = (pageNumber) => filterHref({ q: query, category, tag, page: pageNumber > 1 ? pageNumber : '' });

  const paginationHtml = totalPages > 1
    ? `
      <nav style="display:flex; justify-content:center; align-items:center; gap:0.5rem; margin-top:2.75rem; flex-wrap:wrap;">
        ${page > 1 ? `<a href="${pageHref(page - 1)}" class="bc-btn bc-btn-outline">← Previous</a>` : ''}
        ${Array.from({ length: totalPages }, (_, index) => index + 1)
          .map((pageNumber) => `<a href="${pageHref(pageNumber)}" class="bc-btn ${pageNumber === page ? 'bc-btn-primary' : 'bc-btn-outline'}">${pageNumber}</a>`)
          .join('')}
        ${page < totalPages ? `<a href="${pageHref(page + 1)}" class="bc-btn bc-btn-outline">Next →</a>` : ''}
      </nav>`
    : '';

  let contentHtml = '';
  if (!posts.length) {
    contentHtml = '<p class="bc-muted">No published articles match this view yet.</p>';
  } else if (layout === 'minimal-index') {
    contentHtml = `
      <div style="border-top:1px solid hsl(var(--border));">
        ${posts
          .map(
            (p) => `
          <article class="bc-blog-index-row">
            <div class="bc-blog-index-meta">
              <span>${new Date(p.publishAt || p.publishedAt).toLocaleDateString()}</span>
              <span>${esc(p.category)}</span>
              <span>${getReadingTime(p.content)} min read</span>
            </div>
            <div>
              <h2 class="bc-h2" style="margin:0 0 0.5rem;"><a href="/blog/${esc(p.slug)}" style="text-decoration:none; color:inherit;">${esc(p.title)}</a></h2>
              <p class="bc-muted" style="margin:0 0 0.75rem;">${esc(p.excerpt)}</p>
              <a href="/blog/${esc(p.slug)}" style="color:hsl(var(--primary)); text-decoration:none; font-size:0.875rem; font-weight:500;">Read Article →</a>
            </div>
          </article>`
          )
          .join('')}
      </div>`;
  } else if (layout === 'horizontal-rail') {
    contentHtml = `<div class="bc-blog-rail">${posts.map((p) => renderCard(p)).join('')}</div>`;
  } else if (layout === 'blog-grid') {
    contentHtml = `<div class="bc-blog-grid" data-bc-source="hyperui:marketing/blog-cards/1">${posts.map((p) => renderCard(p)).join('')}</div>`;
  } else if (layout === 'blog-horizontal') {
    contentHtml = `<div class="bc-blog-horizontal" data-bc-source="hyperui:marketing/blog-cards/2">${posts
      .map(
        (p) => `<article class="bc-blog-horizontal-item">
          <a href="/blog/${esc(p.slug)}" class="bc-blog-horizontal-media">${ctx.renderImageSlot(normalizeCover(p), { ...coverDef, aspectRatio: '4 / 3' })}</a>
          <div class="bc-blog-horizontal-copy">
            <div class="bc-blog-horizontal-meta"><span class="bc-badge">${esc(p.category)}</span><span class="bc-muted">${new Date(p.publishAt || p.publishedAt).toLocaleDateString()} • ${getReadingTime(p.content)} min read</span></div>
            <h2><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a></h2>
            <p class="bc-muted">${esc(p.excerpt)}</p>
            <a href="/blog/${esc(p.slug)}" class="bc-blog-readmore">Read Article →</a>
          </div>
        </article>`
      )
      .join('')}</div>`;
  } else if (layout === 'blog-overlay') {
    contentHtml = `<div class="bc-blog-overlay-grid" data-bc-source="hyperui:marketing/blog-cards/3">${posts
      .map(
        (p) => `<article class="bc-blog-overlay-card">
          ${ctx.renderImageSlot(normalizeCover(p), { ...coverDef, aspectRatio: '4 / 3' }, 'bc-blog-overlay-img')}
          <div class="bc-blog-overlay-body">
            <span class="bc-badge">${esc(p.category)}</span>
            <h2><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a></h2>
            <p>${esc(p.excerpt)}</p>
          </div>
        </article>`
      )
      .join('')}</div>`;
  } else if (layout === 'blog-list') {
    contentHtml = `<div class="bc-blog-list" data-bc-source="hyperui:marketing/blog-cards/5">${posts
      .map(
        (p) => `<article class="bc-blog-list-item">
          <div class="bc-blog-list-thumb">${ctx.renderImageSlot(normalizeCover(p), { ...coverDef, aspectRatio: '1 / 1' })}</div>
          <div class="bc-blog-list-copy">
            <div class="bc-blog-horizontal-meta"><span class="bc-badge">${esc(p.category)}</span><span class="bc-muted">${new Date(p.publishAt || p.publishedAt).toLocaleDateString()}</span></div>
            <h2><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a></h2>
            <p class="bc-muted">${esc(p.excerpt)}</p>
          </div>
        </article>`
      )
      .join('')}</div>`;
  } else if (layout === 'blog-feature') {
    const [lead, ...rest] = posts;
    contentHtml = `<div class="bc-blog-feature" data-bc-source="hyperui:marketing/blog-cards/1">
      <article class="bc-blog-feature-lead">
        <a href="/blog/${esc(lead.slug)}" class="bc-blog-feature-media">${ctx.renderImageSlot(normalizeCover(lead), { ...coverDef, aspectRatio: '16 / 9' })}</a>
        <div class="bc-blog-feature-copy">
          <div class="bc-blog-horizontal-meta"><span class="bc-badge">${esc(lead.category)}</span><span class="bc-muted">${new Date(lead.publishAt || lead.publishedAt).toLocaleDateString()}</span></div>
          <h2><a href="/blog/${esc(lead.slug)}">${esc(lead.title)}</a></h2>
          <p class="bc-muted">${esc(lead.excerpt)}</p>
        </div>
      </article>
      ${rest.length ? `<div class="bc-blog-feature-side">${rest.map((p) => `<article class="bc-blog-feature-item"><span class="bc-badge">${esc(p.category)}</span><h3><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a></h3><span class="bc-muted">${new Date(p.publishAt || p.publishedAt).toLocaleDateString()}</span></article>`).join('')}</div>` : ''}
    </div>`;
  } else if (layout === 'magazine-mosaic') {
    contentHtml = `<div class="bc-blog-mosaic">${posts
      .map((p, index) => renderCard(p, `bc-blog-mosaic-item${index === 0 ? ' bc-blog-mosaic-item--wide' : ''}`))
      .join('')}</div>`;
  } else {
    const [lead, ...rest] = posts;
    const leadHtml = `
      <article class="bc-blog-spread-lead">
        <a href="/blog/${esc(lead.slug)}" class="bc-blog-spread-media" style="display:block;">
          ${ctx.renderImageSlot(normalizeCover(lead), { ...coverDef, aspectRatio: '16 / 10' })}
        </a>
        <div class="bc-blog-spread-body">
          <div style="display:flex; gap:0.6rem; align-items:center; margin-bottom:0.75rem; flex-wrap:wrap;">
            <a href="${filterHref({ category: lead.category })}" class="bc-badge" style="text-decoration:none;">${esc(lead.category)}</a>
            <span class="bc-muted" style="font-size:0.825rem;">${new Date(lead.publishAt || lead.publishedAt).toLocaleDateString()} • ${getReadingTime(lead.content)} min read</span>
          </div>
          <h2 class="bc-h2" style="margin-top:0;"><a href="/blog/${esc(lead.slug)}" style="text-decoration:none; color:inherit;">${esc(lead.title)}</a></h2>
          <p class="bc-muted" style="margin:0 0 1.25rem;">${esc(lead.excerpt)}</p>
          <a href="/blog/${esc(lead.slug)}" class="bc-btn bc-btn-primary">Read Featured Story</a>
        </div>
      </article>`;
    contentHtml = `${leadHtml}${rest.length ? `<div class="bc-grid">${rest.map((p) => renderCard(p)).join('')}</div>` : ''}`;
  }

  const activeFilter = [
    category ? `category “${esc(category)}”` : '',
    tag ? `tag #${esc(tag)}` : '',
    query ? `search “${esc(query)}”` : ''
  ].filter(Boolean).join(' and ');

  return {
    title: blogData.blogTitle || 'Blog',
    description: blogData.blogDescription || '',
    html: `
      <section class="bc-section">
        <div class="bc-container">
          <div style="max-width:680px; margin-bottom:2.5rem;">
            <h1 class="bc-display">${esc(blogData.blogTitle || 'Blog')}</h1>
            ${blogData.blogDescription ? `<p class="bc-lead">${esc(blogData.blogDescription)}</p>` : ''}
          </div>
          <form method="get" action="/blog" style="display:flex; gap:0.5rem; flex-wrap:wrap; align-items:center; margin-bottom:2rem;">
            <input type="search" name="q" class="bc-input" style="max-width:320px;" placeholder="Search articles..." value="${esc(query)}" />
            ${category ? `<input type="hidden" name="category" value="${esc(category)}" />` : ''}
            ${tag ? `<input type="hidden" name="tag" value="${esc(tag)}" />` : ''}
            <button type="submit" class="bc-btn bc-btn-primary">Search</button>
            ${query || category || tag ? `<a href="/blog" class="bc-btn bc-btn-outline">Clear</a>` : ''}
          </form>
          ${activeFilter ? `<p class="bc-muted" style="margin:-1rem 0 1.5rem; font-size:0.9rem;">Showing ${activeFilter}.</p>` : ''}
          ${contentHtml}
          ${paginationHtml}
        </div>
      </section>
    `
  };
}

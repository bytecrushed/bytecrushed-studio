export function getBlogData(ctx) {
  return ctx.readModuleData('blog', { blogEyebrow: 'Journal', blogTitle: 'Blog', blogDescription: '', posts: [] });
}

export function saveBlogSettings(ctx, settings) {
  const data = getBlogData(ctx);
  return ctx.writeModuleData('blog', {
    ...data,
    blogEyebrow: settings.blogEyebrow ?? data.blogEyebrow,
    blogTitle: settings.blogTitle ?? data.blogTitle,
    blogDescription: settings.blogDescription ?? data.blogDescription
  });
}

export function getPublishedPosts(ctx, { category, tag } = {}) {
  const data = getBlogData(ctx);
  return (data.posts || [])
    .filter((p) => p.published)
    .filter((p) => !category || p.category === category)
    .filter((p) => !tag || (p.tags || []).includes(tag))
    .sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));
}

export function findPostBySlug(ctx, slug) {
  const data = getBlogData(ctx);
  return (data.posts || []).find((p) => p.published && p.slug === slug) || null;
}

export function upsertPost(ctx, postInput) {
  const data = getBlogData(ctx);
  const posts = [...(data.posts || [])];
  const id = postInput.id || 'post-' + Date.now();
  const slug = String(postInput.slug || postInput.title || 'post')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const tags = Array.isArray(postInput.tags)
    ? postInput.tags
    : String(postInput.tags || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

  const idx = posts.findIndex((p) => p.id === id);
  const existing = idx >= 0 ? posts[idx] : {};
  const coverImage =
    typeof postInput.coverImage === 'string'
      ? { url: postInput.coverImage, alt: '' }
      : postInput.coverImage ?? existing.coverImage ?? { url: '', alt: '' };

  const record = {
    id,
    title: String(postInput.title || 'Untitled Post').trim(),
    slug,
    excerpt: String(postInput.excerpt || ''),
    content: String(postInput.content || ''),
    category: String(postInput.category || 'General').trim(),
    tags,
    coverImage,
    author: String(postInput.author || 'Editorial Team'),
    published: Boolean(postInput.published),
    publishedAt: postInput.publishedAt || (idx >= 0 ? posts[idx].publishedAt : new Date().toISOString())
  };

  if (idx >= 0) posts[idx] = record;
  else posts.unshift(record);

  ctx.writeModuleData('blog', { ...data, posts });
  return record;
}

export function deletePost(ctx, id) {
  const data = getBlogData(ctx);
  const posts = (data.posts || []).filter((p) => p.id !== id);
  ctx.writeModuleData('blog', { ...data, posts });
  return { deleted: id };
}

const DEFAULT_POSTS_PER_PAGE = 9;

export function postStatus(post) {
  if (post?.status === 'published' || post?.status === 'scheduled' || post?.status === 'draft') {
    return post.status;
  }
  return post?.published ? 'published' : 'draft';
}

function isDue(post, now = Date.now()) {
  const stamp = new Date(post?.publishAt || post?.publishedAt || 0).getTime();
  return Number.isFinite(stamp) && stamp > 0 && stamp <= now;
}

export function isPostPublic(post, now = Date.now()) {
  const status = postStatus(post);
  if (status === 'published') return true;
  if (status === 'scheduled') return isDue(post, now);
  return false;
}

function normalizeContentJson(value) {
  // Plate stores an array of blocks; legacy Yoopta content is a keyed object.
  if (!value || typeof value !== 'object') return null;
  return value;
}

function normalizePost(post) {
  const status = postStatus(post);
  return {
    ...post,
    contentJson: normalizeContentJson(post?.contentJson),
    status,
    published: status === 'published' || (status === 'scheduled' && isDue(post)),
    seoTitle: post?.seoTitle || '',
    seoDescription: post?.seoDescription || '',
    canonical: post?.canonical || ''
  };
}

function stripHtml(value) {
  return String(value || '').replace(/<[^>]+>/g, ' ');
}

const ALLOWED_EMBED_HOSTS = [
  'youtube.com',
  'www.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
  'player.vimeo.com',
  'vimeo.com',
  'www.loom.com',
  'loom.com',
  'www.figma.com',
  'figma.com',
  'codepen.io',
  'open.spotify.com',
  'www.dailymotion.com',
  'geo.dailymotion.com'
];

function isAllowedEmbedSrc(src) {
  try {
    const parsed = new URL(String(src || '').trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_EMBED_HOSTS.some((allowed) => host === allowed || host.endsWith('.' + allowed));
  } catch {
    return false;
  }
}

export function sanitizeBlogHtml(input) {
  let html = String(input || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<(object|embed|applet|base|meta|link)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(object|embed|applet|base|meta|link)\b[^>]*\/?>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/gi, '');

  html = html.replace(/<iframe\b([^>]*)>[\s\S]*?<\/iframe>/gi, (match, attrs) => {
    const srcMatch = String(attrs || '').match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const src = srcMatch ? (srcMatch[1] || srcMatch[2] || srcMatch[3] || '') : '';
    if (!isAllowedEmbedSrc(src)) return '';
    return match;
  });

  return html;
}

export function getReadingTime(content) {
  const words = stripHtml(content).trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function getBlogData(ctx) {
  const data = ctx.readModuleData('blog', {
    blogEyebrow: 'Journal',
    blogTitle: 'Blog',
    blogDescription: '',
    posts: [],
    postsPerPage: DEFAULT_POSTS_PER_PAGE
  });
  return {
    ...data,
    postsPerPage: Math.max(1, Number(data.postsPerPage) || DEFAULT_POSTS_PER_PAGE),
    posts: (data.posts || []).map(normalizePost)
  };
}

export function saveBlogSettings(ctx, settings) {
  const data = getBlogData(ctx);
  return ctx.writeModuleData('blog', {
    ...data,
    blogEyebrow: settings.blogEyebrow ?? data.blogEyebrow,
    blogTitle: settings.blogTitle ?? data.blogTitle,
    blogDescription: settings.blogDescription ?? data.blogDescription,
    postsPerPage: settings.postsPerPage != null
      ? Math.max(1, Number(settings.postsPerPage) || DEFAULT_POSTS_PER_PAGE)
      : data.postsPerPage
  });
}

export function getPublishedPosts(ctx, { category, tag, q } = {}) {
  const data = getBlogData(ctx);
  const now = Date.now();
  const needle = String(q || '').trim().toLowerCase();
  return (data.posts || [])
    .filter((post) => isPostPublic(post, now))
    .filter((post) => !category || post.category === category)
    .filter((post) => !tag || (post.tags || []).includes(tag))
    .filter((post) => {
      if (!needle) return true;
      return [post.title, post.excerpt, stripHtml(post.content), post.category, ...(post.tags || [])]
        .join(' ')
        .toLowerCase()
        .includes(needle);
    })
    .sort((a, b) => new Date(b.publishAt || b.publishedAt || 0) - new Date(a.publishAt || a.publishedAt || 0));
}

export function findPostBySlug(ctx, slug) {
  const data = getBlogData(ctx);
  const clean = String(slug || '').trim();
  return (data.posts || []).find((post) => isPostPublic(post) && post.slug === clean) || null;
}

export function getRelatedPosts(ctx, post, limit = 3) {
  if (!post) return [];
  const data = getBlogData(ctx);
  return (data.posts || [])
    .filter((item) => item.id !== post.id && isPostPublic(item))
    .filter((item) => item.category === post.category)
    .sort((a, b) => new Date(b.publishAt || b.publishedAt || 0) - new Date(a.publishAt || a.publishedAt || 0))
    .slice(0, Math.max(0, limit));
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
        .map((tag) => tag.trim())
        .filter(Boolean);

  const idx = posts.findIndex((post) => post.id === id);
  const existing = idx >= 0 ? posts[idx] : {};
  const coverImage =
    typeof postInput.coverImage === 'string'
      ? { url: postInput.coverImage, alt: '' }
      : postInput.coverImage ?? existing.coverImage ?? { url: '', alt: '' };

  const status = postInput.status === 'published' || postInput.status === 'scheduled' || postInput.status === 'draft'
    ? postInput.status
    : (postInput.published ? 'published' : 'draft');

  const publishAtRaw = String(postInput.publishAt || '').trim();
  const publishAt = status === 'scheduled'
    ? (publishAtRaw || new Date(Date.now() + 60 * 60 * 1000).toISOString())
    : (publishAtRaw || existing.publishAt || '');

  const publishedAt = status === 'published'
    ? (existing.status === 'published' && existing.publishedAt ? existing.publishedAt : new Date().toISOString())
    : (publishAt || existing.publishedAt || '');

  const contentJson =
    postInput.contentJson !== undefined
      ? normalizeContentJson(postInput.contentJson)
      : postInput.content !== undefined
        ? null
        : normalizeContentJson(existing.contentJson);

  const record = {
    id,
    title: String(postInput.title || 'Untitled Post').trim(),
    slug,
    excerpt: String(postInput.excerpt || ''),
    content: sanitizeBlogHtml(postInput.content),
    contentJson,
    category: String(postInput.category || 'General').trim(),
    tags,
    coverImage,
    author: String(postInput.author || 'Editorial Team'),
    status,
    published: status === 'published' || (status === 'scheduled' && isDue({ publishAt })),
    publishAt,
    publishedAt,
    seoTitle: String(postInput.seoTitle || '').trim(),
    seoDescription: String(postInput.seoDescription || '').trim(),
    canonical: String(postInput.canonical || '').trim()
  };

  if (idx >= 0) posts[idx] = record;
  else posts.unshift(record);

  ctx.writeModuleData('blog', { ...data, posts });
  return record;
}

export function deletePost(ctx, id) {
  const data = getBlogData(ctx);
  const posts = (data.posts || []).filter((post) => post.id !== id);
  ctx.writeModuleData('blog', { ...data, posts });
  return { deleted: id };
}

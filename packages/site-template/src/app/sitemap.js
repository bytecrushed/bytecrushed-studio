import { loadSiteState } from '../lib/site-loader.js';

export const dynamic = 'force-dynamic';

export default function sitemap() {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
  try {
    const state = loadSiteState();
    const now = new Date();
    return (state.pages || []).map((page) => {
      const cleanSlug = page.slug === '/' ? '' : `/${String(page.slug).replace(/^\/+/, '')}`;
      return {
        url: `${baseUrl}${cleanSlug || '/'}`,
        lastModified: now,
        changeFrequency: cleanSlug === '' ? 'weekly' : 'monthly',
        priority: cleanSlug === '' ? 1.0 : 0.7
      };
    });
  } catch {
    return [{ url: `${baseUrl}/`, lastModified: new Date(), priority: 1.0 }];
  }
}

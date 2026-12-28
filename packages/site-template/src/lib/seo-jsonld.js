/**
 * Generates Schema.org JSON-LD structured data for standalone client sites:
 * LocalBusiness, Product, Article, Event, and JobPosting.
 */
export function buildSiteJsonLd(state, pageSlug = '/') {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
  const s = state.settings || {};
  const db = state.dbData || {};
  const graph = [];

  // 1. LocalBusiness
  graph.push({
    '@type': 'LocalBusiness',
    name: s.businessName || 'Business',
    description: s.tagline || '',
    url: baseUrl,
    email: s.contactEmail || undefined,
    telephone: s.contactPhone || undefined,
    address: s.address
      ? {
          '@type': 'PostalAddress',
          streetAddress: s.address,
          addressCountry: 'GB'
        }
      : undefined,
    openingHours: s.openingHours || undefined
  });

  // 2. Products
  for (const prod of (db.products || []).slice(0, 20)) {
    graph.push({
      '@type': 'Product',
      name: prod.name,
      description: prod.description || '',
      image: prod.imageUrl || undefined,
      offers: {
        '@type': 'Offer',
        priceCurrency: 'GBP',
        price: Number(prod.price || 0).toFixed(2),
        availability: Number(prod.stock || 0) > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock'
      }
    });
  }

  // 3. Articles
  for (const post of (db.blogPosts || []).slice(0, 10)) {
    graph.push({
      '@type': 'Article',
      headline: post.title,
      description: post.excerpt || '',
      datePublished: post.publishedAt || undefined,
      author: { '@type': 'Organization', name: s.businessName || 'Business' }
    });
  }

  // 4. Events
  for (const ev of (db.events || []).slice(0, 10)) {
    graph.push({
      '@type': 'Event',
      name: ev.title,
      startDate: ev.date ? `${ev.date}T${ev.time || '10:00'}:00Z` : undefined,
      location: ev.location ? { '@type': 'Place', name: ev.location } : undefined,
      description: ev.description || '',
      offers: {
        '@type': 'Offer',
        priceCurrency: 'GBP',
        price: Number(ev.price || 0).toFixed(2)
      }
    });
  }

  // 5. JobPostings
  for (const job of (db.jobs || []).slice(0, 10)) {
    graph.push({
      '@type': 'JobPosting',
      title: job.title,
      description: job.description || job.title,
      employmentType: job.type || 'FULL_TIME',
      hiringOrganization: { '@type': 'Organization', name: s.businessName || 'Business' },
      jobLocation: {
        '@type': 'Place',
        address: { '@type': 'PostalAddress', addressLocality: job.location || 'United Kingdom', addressCountry: 'GB' }
      }
    });
  }

  return {
    '@context': 'https://schema.org',
    '@id': `${baseUrl}${pageSlug === '/' ? '/' : `/${String(pageSlug).replace(/^\/+/, '')}`}`,
    '@graph': graph
  };
}

export const MODULE_CATALOG = [
  {
    id: 'base',
    name: 'Header & Footer Shell',
    category: 'shell',
    layouts: [
      { id: 'header-classic', name: 'Classic Header', description: 'Logo left, links centre-right, CTA right.' },
      { id: 'header-centered', name: 'Centered Editorial', description: 'Centred wordmark over hairline nav bar.' },
      { id: 'header-split', name: 'Split Utility', description: 'Top contact strip over main navigation.' },
      { id: 'header-minimal', name: 'Minimal Bar', description: 'Clean compact bar with essential links.' }
    ],
    footerLayouts: [
      { id: 'footer-columns', name: 'Editorial Columns', description: 'Multi-column navigation, contact, and brand summary.' },
      { id: 'footer-minimal', name: 'Minimal Strip', description: 'Compact single-row footer.' },
      { id: 'footer-editorial', name: 'Large Statement', description: 'Oversized display wordmark with concise links.' },
      { id: 'footer-cta', name: 'CTA Band Footer', description: 'Closing call-to-action band above navigation columns.' }
    ],
    defaultData: {}
  },
  {
    id: 'announcement',
    name: 'Announcement',
    category: 'marketing',
    layouts: [
      { id: 'announcement-bar', name: 'Top Strip', description: 'Slim high-contrast announcement bar.' },
      { id: 'announcement-card', name: 'Inline Notice Card', description: 'Contained announcement card with CTA.' }
    ],
    defaultData: {
      eyebrow: 'Notice',
      text: 'Free UK delivery on all orders over £50 this month.',
      linkLabel: 'Learn more',
      linkHref: '/shop'
    }
  },
  {
    id: 'hero',
    name: 'Hero Banner',
    category: 'marketing',
    layouts: [
      { id: 'hero-split', name: 'Split Showcase', description: 'Editorial copy and trust cues left, framed photography right.' },
      { id: 'hero-editorial', name: 'Editorial Masthead', description: 'Magazine masthead with display headline, structured footer rule, and wide frame.' },
      { id: 'hero-centered', name: 'Centered Stage', description: 'Focused pill eyebrow, monumental headline, dual CTAs, and trust strip.' },
      { id: 'hero-fullbleed', name: 'Framed Feature', description: 'Full-bleed architectural showcase with dark scrim overlay and bold typography.' }
    ],
    defaultData: {
      eyebrow: 'Established in the UK',
      heading: 'Crafted with intent. Built to last.',
      subheading: 'Thoughtful design, dependable delivery, and clear communication from day one.',
      primaryCtaLabel: 'Get in Touch',
      primaryCtaHref: '/contact',
      secondaryCtaLabel: 'Our Story',
      secondaryCtaHref: '/about',
      imageUrl: '',
      imageAlt: 'Hero showcase',
      highlights: ['UK-based studio', 'Transparent fixed scope', 'Direct specialist support']
    }
  },
  {
    id: 'logo-cloud',
    name: 'Logo Cloud',
    category: 'marketing',
    layouts: [
      { id: 'logos-strip', name: 'Single Strip', description: 'Balanced horizontal partner wordmarks.' },
      { id: 'logos-grid', name: 'Hairline Grid', description: 'Bordered partner tiles.' },
      { id: 'logos-titled', name: 'Titled Band', description: 'Heading beside partner grid.' }
    ],
    defaultData: {
      eyebrow: 'Trusted By',
      heading: 'Partners & accreditations',
      logos: [
        { name: 'Guild of Master Craftsmen' },
        { name: 'Which? Trusted Trader' },
        { name: 'RIBA Chartered' },
        { name: 'B Corp UK' },
        { name: 'Made in Britain' }
      ]
    }
  },
  {
    id: 'features',
    name: 'Features & Services',
    category: 'marketing',
    layouts: [
      { id: 'features-grid', name: 'Architectural Grid', description: 'Seamless hairline-divided capability grid with numbered badges.' },
      { id: 'features-bento', name: 'Editorial Bento', description: 'Inverted flagship highlight beside stacked supporting capability cards.' },
      { id: 'features-list', name: 'Structured Rows', description: 'Sticky intro column beside hairline-divided horizontal capability rows.' }
    ],
    defaultData: {
      eyebrow: 'What We Do',
      heading: 'Practical craftsmanship, clear scope.',
      description: 'Every service is scoped upfront with transparent UK pricing.',
      items: [
        { title: 'Bespoke Design', meta: 'Tailored Scope', description: 'Tailored to your brand, customers, and space — never generic.' },
        { title: 'Reliable Delivery', meta: 'Fixed Milestones', description: 'Agreed milestones with proactive updates at every stage.' },
        { title: 'Ongoing Care', meta: 'UK Support', description: 'Long-term support and maintenance long after handover.' }
      ]
    }
  },
  {
    id: 'about',
    name: 'About Us',
    category: 'content',
    layouts: [
      { id: 'about-split', name: 'Split Story', description: 'Editorial story beside framed image.' },
      { id: 'about-story', name: 'Longform Editorial', description: 'Centred reading column with founder quote.' },
      { id: 'about-values', name: 'Story & Values', description: 'Mission overview above core principles.' }
    ],
    defaultData: {
      eyebrow: 'Our Story',
      heading: 'Independent craft rooted in attention to detail.',
      intro: 'Founded in the UK to bring calm, high-standard workmanship to every client.',
      body: 'We focus on lasting materials, transparent pricing, and direct relationships with the people we serve.',
      imageUrl: '',
      imageAlt: 'Workshop and team',
      values: [
        { title: 'Honest Pricing', description: 'Clear quotes with zero hidden surprises.' },
        { title: 'Built to Endure', description: 'Materials and methods chosen for longevity.' },
        { title: 'Personal Service', description: 'Speak directly with the people doing the work.' }
      ]
    }
  },
  {
    id: 'stats',
    name: 'Metrics & Stats',
    category: 'marketing',
    layouts: [
      { id: 'stats-band', name: 'Bordered Band', description: 'Full-width hairline-divided figures.' },
      { id: 'stats-cards', name: 'Metric Cards', description: 'Elevated individual stat tiles.' },
      { id: 'stats-editorial', name: 'Editorial Split', description: 'Narrative summary beside bold numbers.' }
    ],
    defaultData: {
      eyebrow: 'By The Numbers',
      heading: 'Proven across the UK',
      metrics: [
        { value: '12+', label: 'Years operating' },
        { value: '480+', label: 'Completed commissions' },
        { value: '4.9/5', label: 'Client review score' },
        { value: '24h', label: 'Typical response time' }
      ]
    }
  },
  {
    id: 'process',
    name: 'Process & Timeline',
    category: 'marketing',
    layouts: [
      { id: 'process-steps', name: 'Numbered Steps', description: 'Horizontal step progression.' },
      { id: 'process-timeline', name: 'Vertical Timeline', description: 'Structured vertical milestone stack.' },
      { id: 'process-cards', name: 'Phase Cards', description: 'Detailed phase cards with durations.' }
    ],
    defaultData: {
      eyebrow: 'How It Works',
      heading: 'A calm, predictable process.',
      steps: [
        { step: '01', title: 'Discovery & Quote', description: 'We listen to your goals and send a clear fixed scope.' },
        { step: '02', title: 'Design & Build', description: 'We craft your project with regular check-ins along the way.' },
        { step: '03', title: 'Launch & Care', description: 'Smooth handover with ongoing support whenever you need us.' }
      ]
    }
  },
  {
    id: 'testimonials',
    name: 'Testimonials',
    category: 'marketing',
    layouts: [
      { id: 'testimonials-grid', name: 'Quote Grid', description: 'Three-column client quote cards with aggregate rating and initials avatars.' },
      { id: 'testimonials-featured', name: 'Featured Pullquote', description: 'Interactive editorial pullquote spotlight with Prev/Next and client switcher.' },
      { id: 'testimonials-strip', name: 'Rating Strip', description: 'Hairline-divided verified review ledger with aggregate score header.' }
    ],
    defaultData: {
      eyebrow: 'Client Words',
      heading: 'What our customers say',
      quotes: [
        {
          quote: 'Everything arrived on schedule and the quality exceeded our expectations. Effortless from start to finish.',
          author: 'Sarah Bennett',
          role: 'Homeowner, Harrogate',
          rating: 5
        },
        {
          quote: 'Clear communication, honest pricing, and remarkable attention to the small finishing details.',
          author: 'David Patel',
          role: 'Director, Northgate Studio',
          rating: 5
        },
        {
          quote: 'They listened carefully to our brief and delivered something our customers compliment every week.',
          author: 'Claire Holloway',
          role: 'Founder, Alder & Bean Bristol',
          rating: 5
        }
      ]
    }
  },
  {
    id: 'team',
    name: 'Team & Leadership',
    category: 'content',
    layouts: [
      { id: 'team-grid', name: 'Portrait Cards', description: 'Three-up team cards with bios.' },
      { id: 'team-profiles', name: 'Editorial Profiles', description: 'Horizontal detailed profiles.' },
      { id: 'team-compact', name: 'Compact Directory', description: 'Clean avatar-and-role list.' }
    ],
    defaultData: {
      eyebrow: 'The Team',
      heading: 'Meet the people behind the work',
      members: [
        { name: 'Hannah Reid', role: 'Founder & Lead Designer', bio: '14 years leading craft-focused British projects.', imageUrl: '' },
        { name: 'Callum Wright', role: 'Operations & Delivery', bio: 'Keeps every timeline, supplier, and launch running smoothly.', imageUrl: '' },
        { name: 'Priya Nair', role: 'Client Experience', bio: 'Your day-to-day contact for onboarding and ongoing support.', imageUrl: '' }
      ]
    }
  },
  {
    id: 'pricing',
    name: 'Pricing & Packages',
    category: 'marketing',
    layouts: [
      { id: 'pricing-cards', name: 'Tier Cards', description: 'Side-by-side package cards with accented featured highlight and optional billing toggle.' },
      { id: 'pricing-comparison', name: 'Feature Matrix', description: 'Structured deliverable comparison matrix with check/dash columns.' },
      { id: 'pricing-minimal', name: 'Editorial Rows', description: 'Clean hairline-divided package rows with inline deliverables.' }
    ],
    defaultData: {
      eyebrow: 'Pricing',
      heading: 'Simple, transparent packages',
      description: 'All prices in GBP with zero surprise add-ons.',
      tiers: [
        {
          name: 'Essential',
          price: '£495',
          period: 'fixed',
          description: 'Ideal for getting started quickly with core deliverables.',
          features: ['Initial consultation', 'Core deliverables', 'Email support'],
          ctaLabel: 'Choose Essential',
          ctaHref: '/contact',
          featured: false
        },
        {
          name: 'Signature',
          price: '£1,250',
          period: 'fixed',
          description: 'Our most popular complete package for growing UK businesses.',
          features: ['Initial consultation', 'Core deliverables', 'Email support', 'Priority turnaround', '30-day aftercare included'],
          ctaLabel: 'Choose Signature',
          ctaHref: '/contact',
          featured: true
        },
        {
          name: 'Bespoke',
          price: '£2,450',
          period: 'fixed',
          description: 'Tailored end-to-end commissioning with dedicated ongoing support.',
          features: ['Initial consultation', 'Core deliverables', 'Email support', 'Priority turnaround', '30-day aftercare included', 'Dedicated project lead'],
          ctaLabel: 'Request Bespoke',
          ctaHref: '/contact',
          featured: false
        }
      ]
    }
  },
  {
    id: 'faq',
    name: 'FAQ',
    category: 'marketing',
    layouts: [
      { id: 'faq-accordion', name: 'Accordion Stack', description: 'Expandable question list.' },
      { id: 'faq-split', name: 'Split Intro & FAQ', description: 'Heading column beside expandable questions.' },
      { id: 'faq-grid', name: 'Two-Column Grid', description: 'Open two-column Q&A cards.' }
    ],
    defaultData: {
      eyebrow: 'Questions',
      heading: 'Frequently asked questions',
      items: [
        { question: 'How quickly can we get started?', answer: 'Most projects kick off within 5 working days of approving your quote.' },
        { question: 'Do you cover the whole UK?', answer: 'Yes — we serve clients across England, Scotland, Wales, and Northern Ireland.' },
        { question: 'How does payment work?', answer: '50% deposit to reserve your slot and 50% upon sign-off, payable securely by card or bank transfer.' }
      ]
    }
  },
  {
    id: 'cta',
    name: 'Call to Action',
    category: 'marketing',
    layouts: [
      { id: 'cta-band', name: 'Inverted Band', description: 'High-contrast full-width call-to-action.' },
      { id: 'cta-split', name: 'Split Action', description: 'Headline left, buttons right inside framed card.' },
      { id: 'cta-card', name: 'Centered Card', description: 'Focused centred conversion card.' }
    ],
    defaultData: {
      eyebrow: 'Ready When You Are',
      heading: 'Let us help bring your next project to life.',
      description: 'Send us a short note and we will reply within one UK working day.',
      primaryCtaLabel: 'Start a Conversation',
      primaryCtaHref: '/contact',
      secondaryCtaLabel: '',
      secondaryCtaHref: ''
    }
  },
  {
    id: 'newsletter',
    name: 'Newsletter Signup',
    category: 'marketing',
    layouts: [
      { id: 'newsletter-inline', name: 'Inline Bar', description: 'Compact single-row email signup.' },
      { id: 'newsletter-card', name: 'Centered Panel', description: 'Dedicated newsletter subscription card.' },
      { id: 'newsletter-split', name: 'Split Benefits', description: 'Subscriber perks beside signup form.' }
    ],
    defaultData: {
      eyebrow: 'Stay In The Loop',
      heading: 'Seasonal releases & studio notes.',
      description: 'One thoughtful email a month. Unsubscribe anytime.',
      buttonLabel: 'Subscribe',
      benefits: ['Early access to limited drops', 'Seasonal UK offers', 'Zero spam ever']
    }
  },
  {
    id: 'contact',
    name: 'Contact & Enquiries',
    category: 'operations',
    layouts: [
      { id: 'contact-split', name: 'Details & Form Split', description: 'Business details beside enquiry form.' },
      { id: 'contact-centered', name: 'Focused Form', description: 'Centred clean enquiry card.' },
      { id: 'contact-cards', name: 'Info Cards + Form', description: 'Contact detail cards above full form.' }
    ],
    defaultData: {
      eyebrow: 'Contact',
      heading: 'Tell us about your project.',
      description: 'We reply to every enquiry within one UK working day.',
      submitLabel: 'Send Enquiry'
    }
  },
  {
    id: 'blog',
    name: 'Blog & Journal',
    category: 'content',
    layouts: [
      { id: 'blog-grid', name: 'Editorial Grid', description: 'Unboxed 3-column journal grid with category filter and reader modal.' },
      { id: 'blog-editorial', name: 'Magazine Spread', description: 'Asymmetric lead story beside hairline-divided supporting rail.' },
      { id: 'blog-list', name: 'Minimal Index', description: 'Clean hairline-divided archive rows with dates and categories.' }
    ],
    defaultData: {
      eyebrow: 'Journal',
      heading: 'Notes, guides & news',
      description: 'Insights, seasonal releases, and behind-the-scenes updates from our team.',
      posts: [
        { slug: 'behind-the-craft', title: 'How we choose materials that age gracefully', excerpt: 'A closer look at sourcing sustainably from independent UK makers and workshops.', publishedAt: '2026-11-12', category: 'Craft', readTime: '4 min read' },
        { slug: 'preparing-your-brief', title: 'Five questions to answer before starting a project', excerpt: 'A practical checklist to save time, clarify scope, and keep budgets predictable.', publishedAt: '2026-10-28', category: 'Guides', readTime: '5 min read' },
        { slug: 'seasonal-roast-notes', title: 'Autumn harvest notes from our small-batch roastery', excerpt: 'Why washed Ethiopian lots shine in filter brews and how we dial in each roast.', publishedAt: '2026-10-09', category: 'Journal', readTime: '3 min read' }
      ]
    }
  },
  {
    id: 'gallery',
    name: 'Image Gallery',
    category: 'content',
    layouts: [
      { id: 'gallery-grid', name: 'Contact Sheet Grid', description: 'Edge-to-edge 3-column photography grid with category filter and lightbox.' },
      { id: 'gallery-masonry', name: 'Editorial Collage', description: 'Asymmetric 12-column collage pairing wide lead frames with companion studies.' },
      { id: 'gallery-editorial', name: 'Curated Monograph', description: 'Alternating wide frames beside numbered editorial captions and lightbox view.' }
    ],
    defaultData: {
      eyebrow: 'Gallery',
      heading: 'Selected work & spaces',
      items: [
        { title: 'Project Study 01', caption: 'Completed in Yorkshire — bespoke timber joinery & natural light', category: 'Featured', imageUrl: '' },
        { title: 'Project Study 02', caption: 'Natural oak detailing with hand-rubbed oil finish', category: 'Interior', imageUrl: '' },
        { title: 'Project Study 03', caption: 'Small-batch stoneware glazed in warm bone ivory', category: 'Craft', imageUrl: '' },
        { title: 'Project Study 04', caption: 'Workshop bench and seasonal material library', category: 'Studio', imageUrl: '' }
      ]
    }
  },
  {
    id: 'booking',
    name: 'Appointments & Booking',
    category: 'operations',
    layouts: [
      { id: 'booking-split', name: 'Services & Booking Split', description: 'Interactive service rail beside elevated scheduler with quick time slots.' },
      { id: 'booking-card', name: 'Centered Booking Card', description: 'Segmented service pills above streamlined single-column scheduler.' },
      { id: 'booking-services', name: 'Service Cards + Sheet', description: 'Selectable service showcase cards opening a slide-over booking sheet.' }
    ],
    defaultData: {
      eyebrow: 'Appointments',
      heading: 'Book a session with our team.',
      description: 'Pick a service and preferred time — we confirm every booking by email.',
      services: [
        { id: 'srv-consult', name: 'Initial Consultation', durationMins: 45, price: 0, description: 'Discuss your requirements, scope, and practical options.' },
        { id: 'srv-standard', name: 'Standard Appointment', durationMins: 60, price: 65, description: 'Full one-to-one tailored session with our lead specialist.' },
        { id: 'srv-workshop', name: 'Deep-Dive Workshop', durationMins: 120, price: 145, description: 'Extended planning session with written roadmap and follow-up.' }
      ]
    }
  },
  {
    id: 'events',
    name: 'Events & RSVP',
    category: 'operations',
    layouts: [
      { id: 'events-list', name: 'Event Schedule', description: 'Chronological calendar rows with date stamps, seat meters, and RSVP modal.' },
      { id: 'events-cards', name: 'Event Cards', description: 'Three-column event showcase cards with date badges and live availability.' },
      { id: 'events-featured', name: 'Featured Gathering', description: 'High-contrast spotlight banner with seat counter above upcoming dates rail.' }
    ],
    defaultData: {
      eyebrow: 'Upcoming Events',
      heading: 'Workshops & open mornings',
      description: 'Small-group sessions hosted at our UK studio — reserve your place online.',
      events: [
        { id: 'evt-1', title: 'Open Studio & Tasting Morning', date: '2027-02-14', time: '10:00', location: 'Yorkshire Studio', capacity: 24, seatsLeft: 5, price: 0, description: 'Meet the makers, explore material samples, and enjoy small-batch coffee.' },
        { id: 'evt-2', title: 'Seasonal Craft & Dial-In Workshop', date: '2027-03-06', time: '14:00', location: 'Bristol Roastery', capacity: 16, seatsLeft: 9, price: 35, description: 'Hands-on afternoon session covering technique, tools, and sourcing.' },
        { id: 'evt-3', title: 'Evening Q&A and Preview Night', date: '2027-03-27', time: '18:30', location: 'Leeds Showroom', capacity: 30, seatsLeft: 18, price: 12, description: 'First look at our spring collection with light refreshments included.' }
      ]
    }
  },
  {
    id: 'jobs',
    name: 'Careers & Jobs',
    category: 'operations',
    layouts: [
      { id: 'jobs-list', name: 'Open Roles List', description: 'Clean role list with expandable application form.' },
      { id: 'jobs-cards', name: 'Role Cards', description: 'Department-grouped role cards.' }
    ],
    defaultData: {
      eyebrow: 'Careers',
      heading: 'Join our team',
      description: 'We hire thoughtful people who care deeply about their craft.',
      roles: [
        { id: 'job-1', title: 'Senior Craftsperson', location: 'Yorkshire (On-site)', type: 'Full-time', salary: '£38,000 – £46,000', description: 'Lead bespoke commissions from workshop prep to final installation.' }
      ]
    }
  },
  {
    id: 'store',
    name: 'E-Commerce Store',
    category: 'commerce',
    layouts: [
      { id: 'store-grid', name: 'Editorial Lookbook Grid', description: 'Unboxed image-first product grid with search, sort, Quick View, and slide-over bag.' },
      { id: 'store-featured', name: 'Storefront Spotlight + Grid', description: 'Full-width flagship product feature above supporting collection grid.' },
      { id: 'store-filtered', name: 'Filtered Collection Sidebar', description: 'Collapsible sidebar filters (category, price, stock) & sorting beside product grid.' },
      { id: 'store-list', name: 'Catalogue Index Rows', description: 'Hairline-divided horizontal catalogue rows with specs, Quick View, and Add to Bag.' }
    ],
    defaultData: {
      eyebrow: 'Online Shop',
      heading: 'Shop the collection',
      description: 'Dispatched across the UK with tracked delivery or local Click & Collect.',
      products: [
        { id: 'prod-1', slug: 'house-blend', name: 'Signature House Blend', category: 'Coffee', price: 12.5, stock: 24, badge: 'Bestseller', description: 'Milk chocolate, toasted hazelnut, and orange zest. 250g whole bean roasted weekly.', imageUrl: '' },
        { id: 'prod-2', slug: 'single-origin', name: 'Ethiopia Single Origin', category: 'Coffee', price: 15.0, stock: 16, badge: 'New Harvest', description: 'Floral bergamot, white peach, and crisp citrus finish. Washed 250g filter roast.', imageUrl: '' },
        { id: 'prod-3', slug: 'ceramic-cup', name: 'Hand-Thrown Ceramic Cup', category: 'Goods', price: 28.0, stock: 4, badge: 'Low Stock', description: 'Stoneware cup glazed in warm bone ivory by an independent UK potter.', imageUrl: '' },
        { id: 'prod-4', slug: 'tasting-flight', name: 'Roaster’s Tasting Box', category: 'Gifts', price: 38.0, stock: 12, description: 'Three 200g seasonal origins with brew guide cards in plastic-free UK packaging.', imageUrl: '' }
      ]
    }
  },
  {
    id: 'login',
    name: 'Customer Accounts',
    category: 'commerce',
    layouts: [
      { id: 'login-split', name: 'Split Account Portal', description: 'Benefits panel beside sign-in/register form.' },
      { id: 'login-centered', name: 'Centered Auth Card', description: 'Focused sign-in and account creation card.' }
    ],
    defaultData: {
      eyebrow: 'Customer Account',
      heading: 'Sign in to track orders & downloads',
      description: 'Access past orders, Royal Mail tracking, digital downloads, and saved UK addresses.'
    }
  },
  {
    id: 'legal',
    name: 'UK Legal & GDPR',
    category: 'compliance',
    layouts: [
      { id: 'legal-hub', name: 'Tabbed Legal Hub', description: 'Privacy Policy, Terms & Conditions, and UK Returns Policy.' },
      { id: 'legal-document', name: 'Single Policy View', description: 'Clean longform editorial policy page.' }
    ],
    defaultData: {
      eyebrow: 'Legal & Privacy',
      heading: 'Policies & UK GDPR Information',
      disclaimer: 'These standard UK policy templates are provided for convenience and do not constitute formal legal advice.',
      cookieBannerEnabled: true
    }
  }
];

export const MODULE_MAP = Object.fromEntries(MODULE_CATALOG.map((m) => [m.id, m]));

export function getModuleMeta(moduleId) {
  return MODULE_MAP[moduleId] || null;
}

export function getDefaultSectionData(moduleId) {
  const meta = getModuleMeta(moduleId);
  return meta ? structuredClone(meta.defaultData || {}) : {};
}

export function getDefaultLayoutId(moduleId) {
  const meta = getModuleMeta(moduleId);
  return meta?.layouts?.[0]?.id || 'default';
}

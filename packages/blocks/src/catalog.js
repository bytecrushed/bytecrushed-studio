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
      { id: 'hero-split', name: 'Split Showcase', description: 'Editorial copy on the left, framed photography on the right.' },
      { id: 'hero-editorial', name: 'Editorial Masthead', description: 'Large display typography with asymmetric supporting brief.' },
      { id: 'hero-centered', name: 'Centered Stage', description: 'Focused headline, subheading, and dual actions.' },
      { id: 'hero-fullbleed', name: 'Framed Feature', description: 'Headline above wide architectural visual frame.' }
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
      imageAlt: 'Hero showcase'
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
      { id: 'features-grid', name: 'Card Grid', description: 'Three-column service and feature cards.' },
      { id: 'features-bento', name: 'Editorial Bento', description: 'Asymmetric lead highlight beside supporting tiles.' },
      { id: 'features-list', name: 'Structured Rows', description: 'Numbered horizontal capability rows.' }
    ],
    defaultData: {
      eyebrow: 'What We Do',
      heading: 'Practical craftsmanship, clear scope.',
      description: 'Every service is scoped upfront with transparent UK pricing.',
      items: [
        { title: 'Bespoke Design', description: 'Tailored to your brand, customers, and space — never generic.' },
        { title: 'Reliable Delivery', description: 'Agreed milestones with proactive updates at every stage.' },
        { title: 'Ongoing Care', description: 'Long-term support and maintenance long after handover.' }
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
      { id: 'testimonials-grid', name: 'Quote Grid', description: 'Balanced multi-card customer quotes.' },
      { id: 'testimonials-featured', name: 'Featured Pullquote', description: 'Single large editorial testimonial.' },
      { id: 'testimonials-strip', name: 'Rating Strip', description: 'Compact verified star-rating rows.' }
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
      { id: 'pricing-cards', name: 'Tier Cards', description: 'Side-by-side packages with featured highlight.' },
      { id: 'pricing-comparison', name: 'Feature Matrix', description: 'Structured comparison table.' },
      { id: 'pricing-minimal', name: 'Editorial Rows', description: 'Clean horizontal package list.' }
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
          description: 'Ideal for getting started quickly.',
          features: ['Initial consultation', 'Core deliverables', 'Email support'],
          ctaLabel: 'Choose Essential',
          ctaHref: '/contact',
          featured: false
        },
        {
          name: 'Signature',
          price: '£1,250',
          period: 'fixed',
          description: 'Our most popular complete package.',
          features: ['Everything in Essential', 'Priority turnaround', '30-day aftercare included'],
          ctaLabel: 'Choose Signature',
          ctaHref: '/contact',
          featured: true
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
      { id: 'blog-grid', name: 'Article Grid', description: 'Three-column editorial article cards.' },
      { id: 'blog-editorial', name: 'Featured + List', description: 'Lead story beside supporting posts.' },
      { id: 'blog-list', name: 'Minimal Index', description: 'Clean hairline-divided article rows.' }
    ],
    defaultData: {
      eyebrow: 'Journal',
      heading: 'Notes, guides & news',
      description: 'Insights and updates from our team.',
      posts: [
        { slug: 'behind-the-craft', title: 'How we choose materials that age gracefully', excerpt: 'A closer look at sourcing sustainably from UK partners.', publishedAt: '2026-11-12', category: 'Craft' },
        { slug: 'preparing-your-brief', title: 'Five questions to answer before starting a project', excerpt: 'A practical checklist to save time and keep budgets clear.', publishedAt: '2026-10-28', category: 'Guides' }
      ]
    }
  },
  {
    id: 'gallery',
    name: 'Image Gallery',
    category: 'content',
    layouts: [
      { id: 'gallery-grid', name: 'Uniform Grid', description: 'Balanced 3-column framed photography grid.' },
      { id: 'gallery-masonry', name: 'Editorial Asymmetric', description: 'Alternating wide and portrait frames.' },
      { id: 'gallery-editorial', name: 'Captioned Showcase', description: 'Large curated frames with titles and notes.' }
    ],
    defaultData: {
      eyebrow: 'Gallery',
      heading: 'Selected work & spaces',
      items: [
        { title: 'Project Study 01', caption: 'Completed in Yorkshire', category: 'Featured', imageUrl: '' },
        { title: 'Project Study 02', caption: 'Natural oak detailing', category: 'Interior', imageUrl: '' },
        { title: 'Project Study 03', caption: 'Hand-finished surfaces', category: 'Craft', imageUrl: '' }
      ]
    }
  },
  {
    id: 'booking',
    name: 'Appointments & Booking',
    category: 'operations',
    layouts: [
      { id: 'booking-split', name: 'Services & Booking Form', description: 'Service list beside date/time request form.' },
      { id: 'booking-card', name: 'Centered Booking Card', description: 'Single-column streamlined scheduler.' },
      { id: 'booking-services', name: 'Service Selector', description: 'Selectable service cards with live booking form.' }
    ],
    defaultData: {
      eyebrow: 'Appointments',
      heading: 'Book a session with our team.',
      description: 'Pick a service and preferred time — we confirm every booking by email.',
      services: [
        { id: 'srv-consult', name: 'Initial Consultation', durationMins: 45, price: 0, description: 'Discuss your requirements and options.' },
        { id: 'srv-standard', name: 'Standard Appointment', durationMins: 60, price: 65, description: 'Full one-to-one tailored session.' }
      ]
    }
  },
  {
    id: 'events',
    name: 'Events & RSVP',
    category: 'operations',
    layouts: [
      { id: 'events-list', name: 'Event Schedule', description: 'Chronological rows with inline RSVP.' },
      { id: 'events-cards', name: 'Event Cards', description: 'Multi-column event showcase cards.' },
      { id: 'events-featured', name: 'Featured Gathering', description: 'Spotlight hero event with seat counter.' }
    ],
    defaultData: {
      eyebrow: 'Upcoming Events',
      heading: 'Workshops & open mornings',
      events: [
        { id: 'evt-1', title: 'Open Studio & Tasting Morning', date: '2027-02-14', time: '10:00', location: 'Yorkshire Studio', capacity: 24, seatsLeft: 9, price: 0, description: 'Meet the makers, explore samples, and enjoy coffee.' }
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
      { id: 'store-grid', name: 'Catalogue Grid', description: 'Clean product cards with quick-add basket.' },
      { id: 'store-featured', name: 'Featured + Grid', description: 'Flagship product spotlight above catalogue.' },
      { id: 'store-filtered', name: 'Category Filtered', description: 'Category filter bar above product grid.' },
      { id: 'store-list', name: 'Editorial List', description: 'Detailed horizontal product rows.' }
    ],
    defaultData: {
      eyebrow: 'Online Shop',
      heading: 'Shop the collection',
      description: 'Dispatched across the UK with tracked delivery or local Click & Collect.',
      products: [
        { id: 'prod-1', slug: 'house-blend', name: 'Signature House Blend', category: 'Coffee', price: 12.5, stock: 24, description: 'Milk chocolate, toasted hazelnut, and orange zest. 250g whole bean.', imageUrl: '' },
        { id: 'prod-2', slug: 'single-origin', name: 'Ethiopia Single Origin', category: 'Coffee', price: 14.0, stock: 16, description: 'Floral bergamot, white peach, and crisp citrus finish. 250g.', imageUrl: '' },
        { id: 'prod-3', slug: 'ceramic-cup', name: 'Hand-Thrown Ceramic Cup', category: 'Goods', price: 28.0, stock: 8, description: 'Stoneware cup glazed in warm bone ivory by a UK potter.', imageUrl: '' }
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

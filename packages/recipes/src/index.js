export function buildLegalDocs({
  businessName = 'Your Business',
  contactEmail = 'hello@example.co.uk',
  address = 'United Kingdom',
  includesStore = false
} = {}) {
  const docs = [
    {
      docType: 'privacy',
      title: 'UK GDPR Privacy & Cookie Policy',
      content: `${businessName} is committed to protecting your personal data in accordance with UK GDPR and the Data Protection Act 2018.

1. Data We Collect
When you submit an enquiry, request an appointment, subscribe to our newsletter, or place an order, we collect only the information needed to respond to your request and deliver our services (such as your name, email address, telephone number, and delivery address).

2. How We Use Your Data
We use your information solely to communicate with you, fulfil bookings or orders, meet UK tax and accounting obligations, and send updates where you have explicitly opted in. We never sell your data to third parties.

3. Cookies
We use strictly necessary cookies to keep this website functioning securely and optional privacy-first analytics that do not track you across websites.

4. Your UK GDPR Rights
You have the right to request access to, correction of, or deletion of your personal data at any time. To exercise your rights, email ${contactEmail}.

Data Controller: ${businessName}, ${address}.`
    },
    {
      docType: 'terms',
      title: 'Terms & Conditions',
      content: `These terms set out the basis on which ${businessName} provides this website and its services.

1. Quotes & Pricing
All prices are displayed in Pounds Sterling (GBP £). Written quotes remain valid for 30 days unless otherwise specified.

2. Bookings & Cancellations
Where appointments or commissions are scheduled, please provide at least 24 hours' notice for rescheduling.

3. Intellectual Property
All content, photography, and copy on this website belong to ${businessName} or its licensors and may not be reproduced without permission.

4. Governing Law
These terms are governed by the laws of England and Wales. Contact ${contactEmail} with any questions.`
    }
  ];

  docs.push({
    docType: 'returns',
    title: includesStore ? 'UK Delivery & Returns Policy' : 'Cancellations & Service Guarantee',
    content: includesStore
      ? `${businessName} dispatches UK orders via tracked courier or Royal Mail, with local Click & Collect available where offered at checkout.

1. 14-Day UK Cooling-Off Period
Under the UK Consumer Contracts Regulations, you have 14 days from receiving your order to cancel and return eligible unused goods in their original packaging (perishable or bespoke personalised items are exempt unless faulty).

2. Faulty or Damaged Items
If an item arrives damaged or faulty, contact ${contactEmail} within 30 days with your order reference and we will arrange a prompt replacement or full refund.

3. Refunds
Approved refunds are processed back to your original payment method within 5 working days of receiving the returned item.`
      : `${businessName} stands behind the quality of every piece of work we deliver.

1. Cancellations
You may cancel or reschedule appointments or standard service requests by emailing ${contactEmail} with at least 24 hours' notice.

2. Put-It-Right Guarantee
If anything falls short of the agreed scope, notify us within 14 days of completion and we will resolve it promptly.`
  });

  return docs;
}

export const INDUSTRY_RECIPES = {
  trade: {
    id: 'trade',
    name: 'Local UK Trade & Craft',
    summary: 'Joiners, builders, electricians, plumbers, and regional home specialists.',
    recommendedPreset: 'swiss-minimal',
    defaultMode: 'light',
    defaultBusinessName: 'Northgate Joinery & Build',
    tagline: 'Bespoke architectural joinery, kitchens, and period renovations across Yorkshire.',
    contactEmail: 'hello@northgatejoinery.co.uk',
    contactPhone: '0113 496 0412',
    address: 'Unit 4, Mill Yard, Harrogate HG1 2AB',
    openingHours: 'Mon–Fri, 08:00–17:30',
    headerLayout: 'header-split',
    footerLayout: 'footer-cta',
    includesStore: false,
    pages: [
      {
        slug: '/',
        title: 'Home',
        seoTitle: 'Bespoke Joinery & Renovations | Yorkshire',
        seoDescription: 'Trusted local joinery, cabinetry, and home renovations with fixed written quotes.',
        navOrder: 0,
        sections: [
          {
            moduleId: 'hero',
            layoutId: 'hero-split',
            data: {
              eyebrow: 'Harrogate & Yorkshire',
              heading: 'Precision joinery built for British homes.',
              subheading: 'From custom oak staircases to full kitchen cabinetry — measured, crafted in our Yorkshire workshop, and fitted with zero fuss.',
              primaryCtaLabel: 'Request a Free Quote',
              primaryCtaHref: '/contact',
              secondaryCtaLabel: 'Our Services',
              secondaryCtaHref: '/services',
              imageAlt: 'Bespoke Yorkshire oak joinery workshop',
              highlights: ['10-year joinery guarantee', 'Fixed written quotes', 'FSC-certified UK timber']
            }
          },
          {
            moduleId: 'logo-cloud',
            layoutId: 'logos-strip',
            data: {
              eyebrow: 'Accreditations',
              logos: [
                { name: 'Guild of Master Craftsmen' },
                { name: 'Which? Trusted Trader' },
                { name: 'FMB Member' },
                { name: 'Checkatrade Approved' },
                { name: 'FSC Certified Timber' }
              ]
            }
          },
          {
            moduleId: 'features',
            layoutId: 'features-list',
            data: {
              eyebrow: 'Core Services',
              heading: 'Every commission handled end to end.',
              description: 'One dedicated team from site survey to final polish.',
              items: [
                { title: 'Bespoke Kitchens & Pantries', meta: 'Full Turnkey', description: 'Solid hardwood frames, hand-painted finishes, and soft-close cabinetry built to the millimetre.' },
                { title: 'Fitted Wardrobes & Alcoves', meta: 'Made to Measure', description: 'Floor-to-ceiling storage tailored cleanly around period coving, chimneys, and uneven walls.' },
                { title: 'Staircases & Timber Windows', meta: 'Conservation Grade', description: 'Conservation-grade sash windows and architectural staircases crafted from sustainable oak.' }
              ]
            }
          },
          {
            moduleId: 'stats',
            layoutId: 'stats-band',
            data: {
              eyebrow: 'Track Record',
              heading: 'Trusted by homeowners & architects',
              metrics: [
                { value: '18 yrs', label: 'Workshop heritage' },
                { value: '620+', label: 'Completed homes' },
                { value: '10 yr', label: 'Workmanship guarantee' },
                { value: '4.9/5', label: 'Verified local reviews' }
              ]
            }
          },
          {
            moduleId: 'process',
            layoutId: 'process-steps',
            data: {
              eyebrow: 'How We Work',
              heading: 'Clear scope from first visit to handover.',
              steps: [
                { step: '01', title: 'Site Measure & Quote', description: 'We visit your home, discuss materials, and send a fixed-price written quote within 48 hours.' },
                { step: '02', title: 'Workshop Crafting', description: 'Everything is built and pre-fitted in our local workshop to minimise disruption on site.' },
                { step: '03', title: 'Clean Installation', description: 'Dust-extracted fitting, tidy daily clean-down, and a 10-year joinery guarantee.' }
              ]
            }
          },
          {
            moduleId: 'testimonials',
            layoutId: 'testimonials-grid',
            data: {
              eyebrow: 'Homeowner Reviews',
              heading: 'Recommended across Yorkshire',
              quotes: [
                { quote: 'Immaculate craftsmanship on our pantry and alcove units. Left the house spotless every evening.', author: 'Claire & Tom Hughes', role: 'Harrogate', rating: 5 },
                { quote: 'Honest fixed quote, arrived exactly on schedule, and the oak staircase looks like it has always belonged here.', author: 'Martin Dawson', role: 'Ilkley', rating: 5 },
                { quote: 'Our listed-building sash windows now glide silently and cut out every draught without losing any period character.', author: 'Fiona Whittaker', role: 'York', rating: 5 }
              ]
            }
          },
          {
            moduleId: 'cta',
            layoutId: 'cta-band',
            data: {
              eyebrow: 'Free Site Survey',
              heading: 'Planning a renovation or bespoke piece?',
              description: 'Send us a few rough measurements or photos and we will arrange a visit.',
              primaryCtaLabel: 'Book a Survey',
              primaryCtaHref: '/contact'
            }
          }
        ]
      },
      {
        slug: 'services',
        title: 'Services',
        seoTitle: 'Services & Pricing Guide',
        seoDescription: 'Transparent UK trade services, gallery, and frequently asked questions.',
        navOrder: 1,
        sections: [
          {
            moduleId: 'features',
            layoutId: 'features-grid',
            data: {
              eyebrow: 'What We Build',
              heading: 'Workshop-made to measure.',
              description: 'All timber sourced responsibly from certified UK suppliers.',
              items: [
                { title: 'Kitchen Cabinetry', meta: 'Hand-Painted', description: 'Full shaker or contemporary kitchens with stone worktop coordination.' },
                { title: 'Architectural Joinery', meta: 'Solid Oak', description: 'Internal oak doors, panelling, library shelving, and boot rooms.' },
                { title: 'Heritage Restoration', meta: 'Listed Homes', description: 'Listed-building sash window repair and draught-proofing.' }
              ]
            }
          },
          {
            moduleId: 'gallery',
            layoutId: 'gallery-grid',
            data: {
              eyebrow: 'Recent Commissions',
              heading: 'Completed local work',
              items: [
                { title: 'Ripon Farmhouse Kitchen', caption: 'Hand-painted tulipwood & oak island', category: 'Kitchens' },
                { title: 'Harrogate Dressing Room', caption: 'Full-height smoked oak wardrobes', category: 'Storage' },
                { title: 'Yorkshire Stone Boot Room', caption: 'Bench seating & slatted coat storage', category: 'Joinery' },
                { title: 'Ilkley Victorian Staircase', caption: 'Quarter-sawn oak treads and turned spindles', category: 'Heritage' }
              ]
            }
          },
          {
            moduleId: 'faq',
            layoutId: 'faq-accordion',
            data: {
              eyebrow: 'Questions',
              heading: 'Common questions before booking',
              items: [
                { question: 'How far do you travel for installations?', answer: 'We cover Harrogate, York, Leeds, Ilkley, and surrounding North & West Yorkshire.' },
                { question: 'Are your quotes fixed?', answer: 'Yes — once drawings and timber finishes are signed off, your written quote is fixed.' },
                { question: 'Are you fully insured?', answer: 'Yes, we carry £5M public liability insurance and guarantee all joinery for 10 years.' }
              ]
            }
          }
        ]
      },
      {
        slug: 'about',
        title: 'About',
        seoTitle: 'About Our Workshop',
        seoDescription: 'Meet the craftspeople behind our workshop.',
        navOrder: 2,
        sections: [
          {
            moduleId: 'about',
            layoutId: 'about-values',
            data: {
              eyebrow: 'Our Workshop',
              heading: 'Traditional joinery with modern precision.',
              intro: 'We founded our workshop to prove local trades can combine heirloom craftsmanship with punctual, clear communication.',
              values: [
                { title: 'Fixed Quotes', description: 'Itemised pricing with zero mid-job surprises.' },
                { title: 'Clean Sites', description: 'Dust extraction and floor protection on every visit.' },
                { title: 'UK Timber', description: 'FSC-certified hardwoods chosen for decades of daily use.' }
              ]
            }
          },
          {
            moduleId: 'team',
            layoutId: 'team-compact',
            data: {
              eyebrow: 'The Makers',
              heading: 'Who works on your home',
              members: [
                { name: 'Gareth Shaw', role: 'Master Joiner & Founder', bio: '20 years crafting bespoke British kitchens and architectural stairs.' },
                { name: 'Owen Ellis', role: 'Lead Bench Joiner', bio: 'Specialises in precision cabinetry and heritage sash restoration.' },
                { name: 'Rachel Kemp', role: 'Project Coordinator', bio: 'Schedules surveys, samples, and keeps every handover running on time.' }
              ]
            }
          }
        ]
      },
      {
        slug: 'contact',
        title: 'Contact',
        seoTitle: 'Request a Quote',
        seoDescription: 'Get in touch for a free site survey and written quote.',
        navOrder: 3,
        sections: [
          {
            moduleId: 'contact',
            layoutId: 'contact-split',
            data: {
              eyebrow: 'Free Quote',
              heading: 'Tell us about your project.',
              description: 'Share rough room sizes, preferred timber or paint finishes, and your ideal timescale. We reply within one working day.',
              submitLabel: 'Request Quote'
            }
          }
        ]
      },
      {
        slug: 'legal',
        title: 'Legal',
        seoTitle: 'Privacy & Terms',
        seoDescription: 'UK GDPR privacy policy, terms, and guarantee.',
        navOrder: 4,
        visible: false,
        sections: [
          {
            moduleId: 'legal',
            layoutId: 'legal-hub',
            data: {
              eyebrow: 'Policies',
              heading: 'Privacy, Terms & Guarantee',
              disclaimer: 'Standard UK policy templates pre-filled for convenience; please review with a solicitor if required.'
            }
          }
        ]
      }
    ],
    seedRecords: {
      galleryItems: [
        { title: 'Ripon Farmhouse Kitchen', caption: 'Hand-painted tulipwood & solid oak island', category: 'Kitchens' },
        { title: 'Harrogate Dressing Room', caption: 'Floor-to-ceiling smoked oak wardrobes', category: 'Storage' },
        { title: 'Yorkshire Boot Room', caption: 'Bench seating & panelled coat hooks', category: 'Joinery' },
        { title: 'Ilkley Victorian Staircase', caption: 'Quarter-sawn oak treads and turned spindles', category: 'Heritage' }
      ]
    }
  },

  shop: {
    id: 'shop',
    name: 'Independent UK Online Shop',
    summary: 'Specialty retail, coffee roasters, ceramics, homeware, and local brands selling online.',
    recommendedPreset: 'boutique-retail',
    defaultMode: 'light',
    defaultBusinessName: 'Alder & Bean Roasters',
    tagline: 'Small-batch specialty coffee roasted weekly in Bristol and dispatched across the UK.',
    contactEmail: 'hello@alderandbean.co.uk',
    contactPhone: '0117 496 0288',
    address: '12 Rope Walk, Bristol BS1 4TR',
    openingHours: 'Tue–Sat, 09:00–16:30',
    headerLayout: 'header-classic',
    footerLayout: 'footer-columns',
    includesStore: true,
    pages: [
      {
        slug: '/',
        title: 'Home',
        seoTitle: 'Small-Batch Specialty Coffee | UK Delivery',
        seoDescription: 'Freshly roasted single-origin coffee and ceramic brew gear dispatched across the UK.',
        navOrder: 0,
        sections: [
          {
            moduleId: 'announcement',
            layoutId: 'announcement-bar',
            data: {
              eyebrow: 'UK Dispatch',
              text: 'Free Royal Mail Tracked 48 delivery on all UK orders over £35.',
              linkLabel: 'Shop Coffee',
              linkHref: '/shop'
            }
          },
          {
            moduleId: 'hero',
            layoutId: 'hero-split',
            data: {
              eyebrow: 'Roasted in Bristol',
              heading: 'Seasonal coffee roasted to order every Tuesday.',
              subheading: 'Direct-trade beans, compostable bags, and hand-thrown stoneware — packed fresh and posted across the UK.',
              primaryCtaLabel: 'Shop the Roasts',
              primaryCtaHref: '/shop',
              secondaryCtaLabel: 'Our Story',
              secondaryCtaHref: '/about',
              imageAlt: 'Specialty coffee bags and ceramic pour-over',
              highlights: ['Roasted every Tuesday', 'Free UK post over £35', 'Compostable bags']
            }
          },
          {
            moduleId: 'store',
            layoutId: 'store-featured',
            data: {
              eyebrow: 'Fresh Release',
              heading: 'Shop this week’s roast',
              description: 'Order by 2pm for same-day dispatch or local Bristol Click & Collect.'
            }
          },
          {
            moduleId: 'features',
            layoutId: 'features-grid',
            data: {
              eyebrow: 'Why Alder & Bean',
              heading: 'Thoughtfully sourced, zero compromise.',
              items: [
                { title: 'Roasted Weekly', meta: '48h Freshness', description: 'Every bag carries its roast date so your coffee arrives at peak flavour.' },
                { title: 'UK Tracked Post', meta: 'Royal Mail Tracked', description: 'Royal Mail Tracked 24/48 or free Click & Collect from our Bristol roastery.' },
                { title: 'Plastic-Free Packaging', meta: 'Zero Plastic', description: '100% home-compostable pouches and recyclable kraft mailers.' }
              ]
            }
          },
          {
            moduleId: 'newsletter',
            layoutId: 'newsletter-split',
            data: {
              eyebrow: 'Roastery Notes',
              heading: 'First access to micro-lot drops.',
              description: 'One short email a month with new harvests and brew guides.',
              buttonLabel: 'Join List',
              benefits: ['10% off your first bag', 'Early micro-lot access', 'Brew recipes from our head roaster']
            }
          }
        ]
      },
      {
        slug: 'shop',
        title: 'Shop',
        seoTitle: 'Online Shop | Coffee & Goods',
        seoDescription: 'Browse freshly roasted coffee beans, gift sets, and ceramics.',
        navOrder: 1,
        sections: [
          {
            moduleId: 'store',
            layoutId: 'store-filtered',
            data: {
              eyebrow: 'Online Store',
              heading: 'All coffee & brew goods',
              description: 'Prices include UK VAT where applicable. Free UK delivery over £35.'
            }
          }
        ]
      },
      {
        slug: 'blog',
        title: 'Journal',
        seoTitle: 'Brew Guides & Journal',
        seoDescription: 'Pour-over guides, harvest updates, and roastery notes.',
        navOrder: 2,
        sections: [
          {
            moduleId: 'blog',
            layoutId: 'blog-editorial',
            data: {
              eyebrow: 'Brew Journal',
              heading: 'Guides & harvest notes'
            }
          }
        ]
      },
      {
        slug: 'about',
        title: 'About',
        seoTitle: 'About Our Roastery',
        seoDescription: 'Meet our Bristol coffee roasters.',
        navOrder: 3,
        sections: [
          {
            moduleId: 'about',
            layoutId: 'about-split',
            data: {
              eyebrow: 'Independent Roastery',
              heading: 'Small batches, transparent relationships.',
              intro: 'We buy directly from smallholder farms and roast on a low-emission drum roaster in Bristol.',
              body: 'Whether you pull espresso at home or brew a morning cafetiere, we roast for sweetness, clarity, and repeatable daily joy.'
            }
          }
        ]
      },
      {
        slug: 'contact',
        title: 'Contact',
        seoTitle: 'Contact & Wholesale',
        seoDescription: 'Reach our roastery for order help or UK wholesale enquiries.',
        navOrder: 4,
        sections: [
          {
            moduleId: 'contact',
            layoutId: 'contact-split',
            data: {
              eyebrow: 'Say Hello',
              heading: 'Order help & wholesale enquiries.',
              description: 'Running a cafe or office? Drop us a line for sample boxes and trade pricing.',
              submitLabel: 'Send Message'
            }
          }
        ]
      },
      {
        slug: 'legal',
        title: 'Legal',
        seoTitle: 'UK Delivery, Returns & Privacy',
        seoDescription: 'UK GDPR privacy policy, terms, and 14-day returns.',
        navOrder: 5,
        visible: false,
        sections: [
          {
            moduleId: 'legal',
            layoutId: 'legal-hub',
            data: {
              eyebrow: 'Store Policies',
              heading: 'Delivery, Returns & Privacy'
            }
          }
        ]
      }
    ],
    seedRecords: {
      products: [
        { slug: 'clifton-house-blend', name: 'Clifton House Blend', category: 'Coffee', price: 11.5, stock: 34, description: 'Milk chocolate, roasted hazelnut, and sweet tangerine. 250g whole bean.' },
        { slug: 'ethiopia-guji-washed', name: 'Ethiopia Guji Washed', category: 'Coffee', price: 13.5, stock: 18, description: 'Jasmine blossom, white peach, and crisp bergamot finish. 250g filter roast.' },
        { slug: 'decaf-colombia-sugarcane', name: 'Colombia Sugarcane Decaf', category: 'Coffee', price: 12.0, stock: 22, description: 'Caramel, baked apple, and cocoa — naturally decaffeinated. 250g.' },
        { slug: 'stoneware-flat-white-cup', name: 'Stoneware Flat White Cup', category: 'Ceramics', price: 24.0, stock: 3, description: 'Hand-thrown in Cornwall with a speckled warm bone glaze. 180ml.' },
        { slug: 'ceramic-pour-over-dripper', name: 'Ribbed Ceramic V60 Dripper', category: 'Ceramics', price: 32.0, stock: 9, description: 'High-heat retention stoneware dripper crafted for crisp 1–2 cup brews.' },
        { slug: 'roasters-tasting-flight', name: 'Roaster’s Tasting Box (3×200g)', category: 'Gifts', price: 38.0, stock: 15, description: 'Three seasonal single origins with printed tasting cards in plastic-free gift packaging.' }
      ],
      blogPosts: [
        {
          slug: 'v60-morning-recipe',
          title: 'Our everyday V60 pour-over recipe',
          excerpt: 'A repeatable 15g to 250ml ratio that brings out sweetness without bitterness.',
          body: 'Start with 15g of freshly ground filter coffee (medium-fine, similar to table salt) and 250ml of filtered UK soft water at 93°C.\n\nRinse the paper filter thoroughly to warm your server, add the grounds, and pour 45ml evenly to bloom for 40 seconds. Gently swirl once so every grain is saturated.\n\nFinish with two slow concentric pours up to 150ml and 250ml, aiming for a total drawdown between 2:45 and 3:05. The result is a clean, sweet cup with sparkling fruit clarity.',
          publishedAt: '2026-11-18',
          category: 'Brew Guides'
        },
        {
          slug: 'winter-harvest-arrival',
          title: 'First look at our winter Ethiopian harvest',
          excerpt: 'Why washed high-altitude Guji lots shine in the colder months.',
          body: 'This season’s washed Guji lot was grown above 2,050 metres by smallholder farmers delivering ripe cherry to the Hambela washing station.\n\nWe roasted sample profiles across four curves on our Bristol drum roaster before locking in a light-medium development that preserves delicate jasmine aromatics while rounding out a syrupy white peach sweetness.',
          publishedAt: '2026-11-02',
          category: 'Origins'
        },
        {
          slug: 'caring-for-stoneware',
          title: 'Inside our Cornish ceramics collaboration',
          excerpt: 'How heat retention and rim thickness change the taste of a morning flat white.',
          body: 'Working alongside an independent potter in St Ives, we spent three months testing clay bodies and lip profiles to create our 180ml flat white cup.\n\nA slightly thicker stoneware base holds temperature through the final sip, while a gently tapered rim directs crema and aromatics cleanly across the palate.',
          publishedAt: '2026-10-19',
          category: 'Craft'
        }
      ]
    }
  },

  salon: {
    id: 'salon',
    name: 'UK Salon & Beauty Studio',
    summary: 'Hair salons, barbers, aesthetics clinics, spas, and wellness studios with online bookings.',
    recommendedPreset: 'luxury-editorial',
    defaultMode: 'light',
    defaultBusinessName: 'Mercer & Hart Studio',
    tagline: 'Calm, appointment-only hair & colour studio in Bath.',
    contactEmail: 'appointments@mercerandhart.co.uk',
    contactPhone: '01225 496 110',
    address: '19 Saville Row, Bath BA1 2QP',
    openingHours: 'Tue–Sat, 09:30–18:30',
    headerLayout: 'header-centered',
    footerLayout: 'footer-editorial',
    includesStore: false,
    pages: [
      {
        slug: '/',
        title: 'Home',
        seoTitle: 'Hair & Colour Studio | Bath',
        seoDescription: 'Bespoke cutting, natural colour, and calm one-to-one salon appointments.',
        navOrder: 0,
        sections: [
          {
            moduleId: 'hero',
            layoutId: 'hero-editorial',
            data: {
              eyebrow: 'Bath · By Appointment',
              heading: 'Unrushed hair & lived-in colour.',
              subheading: 'A sunlit Georgian townhouse studio dedicated to tailored cuts, botanical scalp care, and colour that grows out effortlessly.',
              primaryCtaLabel: 'Book an Appointment',
              primaryCtaHref: '/book',
              secondaryCtaLabel: 'View Services',
              secondaryCtaHref: '/team',
              highlights: ['Appointment only', 'Low-tox botanical colour', 'Georgian townhouse']
            }
          },
          {
            moduleId: 'about',
            layoutId: 'about-split',
            data: {
              eyebrow: 'The Studio',
              heading: 'Quiet luxury, zero rushing.',
              intro: 'Every appointment starts with an unhurried consultation over artisan tea so your hair suits your daily routine.',
              body: 'We use low-tox colour systems, sulphate-free botanical care, and recycled towels across our four-chair Bath townhouse.'
            }
          },
          {
            moduleId: 'pricing',
            layoutId: 'pricing-minimal',
            data: {
              eyebrow: 'Treatment Menu',
              heading: 'Signature studio services',
              description: 'All appointments include consultation, botanical cleanse, and tailored styling.',
              tiers: [
                { name: 'Cut & Finish', price: '£68', period: '60 mins', description: 'Consultation, scalp massage, tailored cut, and blow-dry.', features: ['Senior stylist', 'Botanical cleanse', 'Tailored home-care advice'], ctaLabel: 'Book Cut', ctaHref: '/book', featured: false },
                { name: 'Lived-In Colour & Cut', price: '£165', period: '150 mins', description: 'Bespoke balayage or dimensional gloss with precision cut.', features: ['Senior stylist', 'Botanical cleanse', 'Bond builder included', 'Custom gloss toner'], ctaLabel: 'Book Colour', ctaHref: '/book', featured: true },
                { name: 'Gloss & Botanical Ritual', price: '£92', period: '75 mins', description: 'Sheer tone refresh with restorative scalp & moisture therapy.', features: ['Senior stylist', 'Botanical cleanse', 'Custom gloss toner', 'Steam scalp treatment'], ctaLabel: 'Book Ritual', ctaHref: '/book', featured: false }
              ]
            }
          },
          {
            moduleId: 'testimonials',
            layoutId: 'testimonials-featured',
            data: {
              eyebrow: 'Guest Notes',
              quotes: [
                { quote: 'The calmest salon experience I have ever had — my colour still looks seamless three months later.', author: 'Eleanor Vance', role: 'Bath', rating: 5 },
                { quote: 'Freya took the time to understand my curl pattern and gave me the easiest cut to style at home.', author: 'Sophie Alverez', role: 'Clifton, Bristol', rating: 5 },
                { quote: 'Feels more like a sunlit design studio than a busy salon. Worth travelling across Somerset for.', author: 'Hannah Bellamy', role: 'Frome', rating: 5 }
              ]
            }
          }
        ]
      },
      {
        slug: 'book',
        title: 'Book',
        seoTitle: 'Book an Appointment',
        seoDescription: 'Request your appointment online.',
        navOrder: 1,
        sections: [
          {
            moduleId: 'booking',
            layoutId: 'booking-split',
            data: {
              eyebrow: 'Online Booking',
              heading: 'Reserve your chair.',
              description: 'Choose a service and preferred time. New colour guests receive a quick complimentary patch test.'
            }
          }
        ]
      },
      {
        slug: 'team',
        title: 'Team',
        seoTitle: 'Meet Our Stylists',
        seoDescription: 'Senior stylists and colour specialists.',
        navOrder: 2,
        sections: [
          {
            moduleId: 'team',
            layoutId: 'team-grid',
            data: {
              eyebrow: 'Our Stylists',
              heading: 'Experienced hands, warm welcome',
              members: [
                { name: 'Freya Mercer', role: 'Founder & Creative Director', bio: '15 years in editorial cutting across London and Bath.' },
                { name: 'Imogen Hart', role: 'Head of Colour', bio: 'Known for natural, sun-lit blondes and rich dimensional brunettes.' },
                { name: 'Nadia Patel', role: 'Senior Stylist', bio: 'Specialises in textured hair, curls, and low-maintenance shapes.' }
              ]
            }
          }
        ]
      },
      {
        slug: 'gallery',
        title: 'Gallery',
        seoTitle: 'Studio Gallery',
        seoDescription: 'Recent studio work and interior photography.',
        navOrder: 3,
        sections: [
          {
            moduleId: 'gallery',
            layoutId: 'gallery-masonry',
            data: {
              eyebrow: 'Portfolio',
              heading: 'Inside the studio'
            }
          }
        ]
      },
      {
        slug: 'contact',
        title: 'Contact',
        seoTitle: 'Visit & Contact',
        seoDescription: 'Directions, hours, and enquiries.',
        navOrder: 4,
        sections: [
          {
            moduleId: 'contact',
            layoutId: 'contact-split',
            data: {
              eyebrow: 'Enquiries',
              heading: 'Questions before you book?',
              description: 'Unsure which colour service fits? Send us a quick message and we will guide you.',
              submitLabel: 'Send Enquiry'
            }
          }
        ]
      },
      {
        slug: 'legal',
        title: 'Legal',
        seoTitle: 'Privacy & Cancellation Policy',
        seoDescription: 'UK GDPR privacy policy and salon terms.',
        navOrder: 5,
        visible: false,
        sections: [{ moduleId: 'legal', layoutId: 'legal-hub', data: { eyebrow: 'Studio Policies', heading: 'Privacy & Booking Terms' } }]
      }
    ],
    seedRecords: {
      bookingServices: [
        { name: 'Consultation & Patch Test', durationMins: 20, price: 0, description: 'Complimentary chat for new colour guests.' },
        { name: 'Cut & Signature Finish', durationMins: 60, price: 68, description: 'Tailored haircut with botanical scalp massage.' },
        { name: 'Lived-In Colour & Gloss', durationMins: 150, price: 165, description: 'Dimensional colour, bond care, and finish.' }
      ],
      galleryItems: [
        { title: 'Georgian Townhouse Light', caption: 'Our sunlit main salon floor', category: 'Studio' },
        { title: 'Soft Copper Gloss', caption: 'Dimensional autumn colour', category: 'Colour' },
        { title: 'Textured French Bob', caption: 'Effortless air-dry finish', category: 'Cutting' },
        { title: 'Botanical Apothecary Bar', caption: 'Refillable sulphate-free scalp care', category: 'Studio' }
      ]
    }
  },

  cafe: {
    id: 'cafe',
    name: 'Independent Cafe & Bakery',
    summary: 'Cafes, bakeries, bistros, farm shops, and hospitality venues.',
    recommendedPreset: 'warm-organic',
    defaultMode: 'light',
    defaultBusinessName: 'Hearth & Grain Bakery',
    tagline: 'Slow-fermented sourdough, seasonal pastries, and specialty coffee in Norwich.',
    contactEmail: 'hello@hearthandgrain.co.uk',
    contactPhone: '01603 496 301',
    address: '8 St Benedicts Street, Norwich NR2 4AG',
    openingHours: 'Wed–Sun, 08:00–15:30',
    headerLayout: 'header-classic',
    footerLayout: 'footer-cta',
    includesStore: true,
    pages: [
      {
        slug: '/',
        title: 'Home',
        seoTitle: 'Sourdough Bakery & Cafe | Norwich',
        seoDescription: 'Hand-shaped sourdough loaves, morning pastries, and neighbourhood coffee.',
        navOrder: 0,
        sections: [
          {
            moduleId: 'hero',
            layoutId: 'hero-fullbleed',
            data: {
              eyebrow: 'Norwich · Baked Fresh Daily',
              heading: 'Slow-fermented sourdough & morning pastry.',
              subheading: 'Stoneground Norfolk heritage grain, cultured butter, and 36-hour cold fermentation — warm from the deck oven every morning at 8am.',
              primaryCtaLabel: 'Pre-Order Loaves',
              primaryCtaHref: '/shop',
              secondaryCtaLabel: 'Baking Workshops',
              secondaryCtaHref: '/events',
              imageAlt: 'Warm sourdough loaves on bakery table'
            }
          },
          {
            moduleId: 'features',
            layoutId: 'features-bento',
            data: {
              eyebrow: 'On The Counter',
              heading: 'Simple ingredients, patient baking.',
              items: [
                { title: 'Country Sourdough', meta: '36h Cold Ferment', description: 'Wild levain fermented for 36 hours using organic Norfolk stoneground flour.' },
                { title: 'Morning Viennoiserie', meta: 'Cultured Butter', description: 'Cardamom buns, brown-butter croissants, and seasonal fruit danishes.' },
                { title: 'Neighbourhood Coffee', meta: 'UK Roasted', description: 'Dialled-in UK specialty espresso and oat flat whites alongside loose-leaf teas.' }
              ]
            }
          },
          {
            moduleId: 'events',
            layoutId: 'events-featured',
            data: {
              eyebrow: 'Bakery Workshops',
              heading: 'Learn sourdough in our bakehouse',
              description: 'Hands-on evening classes and weekend tastings on St Benedicts Street.'
            }
          },
          {
            moduleId: 'newsletter',
            layoutId: 'newsletter-card',
            data: {
              eyebrow: 'Weekly Bake List',
              heading: 'Friday menu drops & seasonal specials.',
              description: 'Know what is coming out of the oven before the weekend.',
              buttonLabel: 'Sign Me Up'
            }
          }
        ]
      },
      {
        slug: 'shop',
        title: 'Pre-Order',
        seoTitle: 'Click & Collect Bakery Shop',
        seoDescription: 'Pre-order sourdough loaves and pastry boxes for local collection.',
        navOrder: 1,
        sections: [
          {
            moduleId: 'store',
            layoutId: 'store-grid',
            data: {
              eyebrow: 'Click & Collect',
              heading: 'Reserve your loaves',
              description: 'Order by 6pm for next-day collection from our Norwich counter.'
            }
          }
        ]
      },
      {
        slug: 'events',
        title: 'Workshops',
        seoTitle: 'Sourdough Workshops & Tasting Evenings',
        seoDescription: 'Hands-on evening baking classes and supper clubs.',
        navOrder: 2,
        sections: [
          {
            moduleId: 'events',
            layoutId: 'events-cards',
            data: {
              eyebrow: 'Gatherings',
              heading: 'Upcoming bakehouse classes',
              description: 'Small groups of 12–16 with aprons, flour, and refreshments provided.'
            }
          }
        ]
      },
      {
        slug: 'contact',
        title: 'Visit Us',
        seoTitle: 'Opening Hours & Contact',
        seoDescription: 'Find our bakery, opening times, and catering enquiries.',
        navOrder: 3,
        sections: [
          {
            moduleId: 'contact',
            layoutId: 'contact-cards',
            data: {
              eyebrow: 'Visit & Catering',
              heading: 'Pop in or enquire about catering.',
              description: 'Planning a wedding brunch or office pastry box? Get in touch.',
              submitLabel: 'Send Message'
            }
          }
        ]
      },
      {
        slug: 'legal',
        title: 'Legal',
        seoTitle: 'Privacy & Store Terms',
        seoDescription: 'UK GDPR privacy policy and Click & Collect terms.',
        navOrder: 4,
        visible: false,
        sections: [{ moduleId: 'legal', layoutId: 'legal-hub', data: { eyebrow: 'Policies', heading: 'Privacy & Bakery Terms' } }]
      }
    ],
    seedRecords: {
      products: [
        { slug: 'country-white-sourdough', name: 'Country White Sourdough', category: 'Loaves', price: 4.8, stock: 20, description: 'Blistered crust, open crumb, 850g classic loaf baked fresh daily.' },
        { slug: 'seeded-heritage-rye', name: 'Seeded Heritage Rye', category: 'Loaves', price: 5.2, stock: 14, description: 'Toasted flax, sunflower, and pumpkin seeds in stoneground Norfolk rye.' },
        { slug: 'weekend-pastry-box', name: 'Weekend Pastry Box (4)', category: 'Pastries', price: 15.5, stock: 4, description: 'Two brown-butter croissants, one cardamom bun, one seasonal fruit danish.' },
        { slug: 'toasted-oat-granola', name: 'Maple & Pecan Bakehouse Granola', category: 'Pantry', price: 7.5, stock: 18, description: 'Slow-toasted British jumbo oats, sea salt, and organic maple syrup. 450g.' }
      ],
      events: [
        { title: 'Evening Sourdough Fundamentals', date: '2027-02-20', time: '18:30', location: 'Norwich Bakehouse', capacity: 12, price: 65, description: 'Learn levain care, folding, shaping, and take home your own banneton & dough.' },
        { title: 'Sunday Morning Cupping & Pastry', date: '2027-03-07', time: '09:30', location: 'Norwich Bakehouse', capacity: 16, price: 0, description: 'Free neighbourhood coffee tasting alongside fresh cardamom knots.' },
        { title: 'Seasonal Viennoiserie Masterclass', date: '2027-03-21', time: '14:00', location: 'Norwich Bakehouse', capacity: 10, price: 78, description: 'Hands-on laminated dough workshop covering croissants, knots, and fruit danishes.' }
      ]
    }
  },

  agency: {
    id: 'agency',
    name: 'Creative Agency & Studio',
    summary: 'Design studios, consultants, architects, video teams, and B2B agencies.',
    recommendedPreset: 'dark-studio',
    defaultMode: 'dark',
    defaultBusinessName: 'Vellum Digital Studio',
    tagline: 'Brand systems, product design, and technical engineering for ambitious UK teams.',
    contactEmail: 'studio@vellumdigital.co.uk',
    contactPhone: '020 7946 0819',
    address: '42 Redchurch Street, London E2 7DP',
    openingHours: 'Mon–Fri, 09:00–18:00',
    headerLayout: 'header-minimal',
    footerLayout: 'footer-editorial',
    includesStore: false,
    pages: [
      {
        slug: '/',
        title: 'Home',
        seoTitle: 'Brand & Digital Product Studio | London',
        seoDescription: 'Senior-led brand identity, web platforms, and product engineering.',
        navOrder: 0,
        sections: [
          {
            moduleId: 'hero',
            layoutId: 'hero-editorial',
            data: {
              eyebrow: 'London · Independent Studio',
              heading: 'Sharp brands & resilient digital products.',
              subheading: 'We partner with founders and marketing leads to design coherent visual systems and build fast web experiences that convert.',
              primaryCtaLabel: 'Start a Brief',
              primaryCtaHref: '/contact',
              secondaryCtaLabel: 'Selected Work',
              secondaryCtaHref: '/work',
              highlights: ['Senior-led squads', 'Fixed-scope sprints', 'London & UK remote']
            }
          },
          {
            moduleId: 'stats',
            layoutId: 'stats-editorial',
            data: {
              eyebrow: 'Impact',
              heading: 'Senior craft without agency bloat.',
              metrics: [
                { value: '45+', label: 'Launched platforms' },
                { value: '3.2×', label: 'Avg conversion lift' },
                { value: '100%', label: 'Senior-led teams' },
                { value: '<1s', label: 'Target page load' }
              ]
            }
          },
          {
            moduleId: 'features',
            layoutId: 'features-bento',
            data: {
              eyebrow: 'Capabilities',
              heading: 'Three disciplines under one roof.',
              items: [
                { title: 'Brand & Design Systems', meta: 'Identity & Tokens', description: 'Typography, identity guidelines, and tokenised component libraries built to scale.' },
                { title: 'Web Platforms & Commerce', meta: 'Next.js & Commerce', description: 'Bespoke Next.js storefronts and marketing sites engineered for speed and clarity.' },
                { title: 'Ongoing Product Retainers', meta: 'Embedded Sprints', description: 'Embedded design and engineering sprints that keep your roadmap shipping.' }
              ]
            }
          },
          {
            moduleId: 'pricing',
            layoutId: 'pricing-cards',
            data: {
              eyebrow: 'Engagement Models',
              heading: 'Clear sprints, transparent fees.',
              description: 'Fixed UK project pricing with direct access to senior designers and engineers.',
              tiers: [
                { name: 'Brand Sprint', price: '£4,500', period: '3 weeks', description: 'Visual identity, typography, and launch deck.', features: ['Identity system', 'Design tokens', 'Brand guidelines'], ctaLabel: 'Book Sprint', ctaHref: '/contact', featured: false },
                { name: 'Flagship Website', price: '£9,800', period: '6 weeks', description: 'Full brand refresh plus custom Next.js build.', features: ['Identity system', 'Design tokens', 'UX & editorial copy', 'Bespoke component system', 'Analytics & SEO handover'], ctaLabel: 'Start Project', ctaHref: '/contact', featured: true },
                { name: 'Product Retainer', price: '£5,200', period: 'per month', description: 'Embedded senior design and frontend shipping every week.', features: ['Design tokens', 'Bespoke component system', 'Weekly sprint demos', 'Dedicated Slack & Linear'], ctaLabel: 'Enquire Retainer', ctaHref: '/contact', featured: false }
              ]
            }
          },
          {
            moduleId: 'cta',
            layoutId: 'cta-split',
            data: {
              eyebrow: 'New Projects',
              heading: 'Have a launch coming up?',
              description: 'Share your goals and timeline — we reply within 24 hours.',
              primaryCtaLabel: 'Send a Brief',
              primaryCtaHref: '/contact'
            }
          }
        ]
      },
      {
        slug: 'work',
        title: 'Work',
        seoTitle: 'Selected Case Studies',
        seoDescription: 'Recent identity, web, and product projects.',
        navOrder: 1,
        sections: [
          {
            moduleId: 'gallery',
            layoutId: 'gallery-editorial',
            data: {
              eyebrow: 'Case Studies',
              heading: 'Selected recent releases'
            }
          },
          {
            moduleId: 'testimonials',
            layoutId: 'testimonials-strip',
            data: {
              eyebrow: 'Client Feedback',
              heading: 'Long-term partnerships',
              quotes: [
                { quote: 'Vellum redesigned our flagship store and doubled mobile conversion within six weeks.', author: 'Oliver Grant', role: 'Co-Founder, Finch & Loom', rating: 5 },
                { quote: 'Direct access to senior designers and engineers made every week feel effortless.', author: 'Amina Farooq', role: 'VP Marketing, Relay Energy', rating: 5 },
                { quote: 'Their design system cut our new feature release time in half across web and product.', author: 'James Alcock', role: 'Head of Product, Kestrel Audio', rating: 5 }
              ]
            }
          }
        ]
      },
      {
        slug: 'careers',
        title: 'Careers',
        seoTitle: 'Open Studio Roles',
        seoDescription: 'Join our London studio.',
        navOrder: 2,
        sections: [
          {
            moduleId: 'jobs',
            layoutId: 'jobs-list',
            data: {
              eyebrow: 'Open Roles',
              heading: 'Work with us',
              description: 'Hybrid London / UK remote roles with four-day summer Fridays.'
            }
          }
        ]
      },
      {
        slug: 'contact',
        title: 'Contact',
        seoTitle: 'Start a Project',
        seoDescription: 'Send a project brief to our studio.',
        navOrder: 3,
        sections: [
          {
            moduleId: 'contact',
            layoutId: 'contact-split',
            data: {
              eyebrow: 'New Brief',
              heading: 'Tell us what you are building.',
              description: 'We work with UK and European teams across brand, web, and product.',
              submitLabel: 'Send Brief'
            }
          }
        ]
      },
      {
        slug: 'legal',
        title: 'Legal',
        seoTitle: 'Privacy & Terms',
        seoDescription: 'UK GDPR privacy policy and studio terms.',
        navOrder: 4,
        visible: false,
        sections: [{ moduleId: 'legal', layoutId: 'legal-hub', data: { eyebrow: 'Legal', heading: 'Privacy & Studio Terms' } }]
      }
    ],
    seedRecords: {
      galleryItems: [
        { title: 'Finch & Loom Commerce', caption: 'Headless UK homeware storefront & brand system', category: 'E-Commerce' },
        { title: 'Relay Energy Platform', caption: 'B2B climate analytics dashboard & identity', category: 'Product' },
        { title: 'Kestrel Audio', caption: 'Editorial product launch site for British hi-fi maker', category: 'Web' },
        { title: 'Alder & Bean Rebrand', caption: 'Packaging, typography, and retail identity system', category: 'Identity' }
      ],
      jobs: [
        { title: 'Senior Brand & UI Designer', location: 'London / UK Hybrid', type: 'Full-time', salary: '£62,000 – £72,000', description: 'Own visual direction, typography, and component systems across flagship client launches.' },
        { title: 'Frontend Engineer (Next.js)', location: 'UK Remote', type: 'Full-time', salary: '£65,000 – £78,000', description: 'Build ultra-fast accessible interfaces with React, Tailwind, and crisp motion.' }
      ]
    }
  }
};

export const INDUSTRY_RECIPE_LIST = Object.values(INDUSTRY_RECIPES);

export function getIndustryRecipe(industry) {
  return INDUSTRY_RECIPES[industry] || INDUSTRY_RECIPES.trade;
}

export function buildSiteSeedFromRecipe({
  slug,
  name,
  industry = 'trade',
  presetId = null,
  email = null,
  phone = null,
  address = null,
  tagline = null,
  brandColor = null,
  selectedModules = []
} = {}) {
  const recipe = getIndustryRecipe(industry);
  const businessName = (name && name.trim()) || recipe.defaultBusinessName;
  const contactEmail = (email && email.trim()) || recipe.contactEmail;
  const contactPhone = (phone && phone.trim()) || recipe.contactPhone;
  const businessAddress = (address && address.trim()) || recipe.address;
  const customTagline = (tagline && tagline.trim()) || recipe.tagline;
  const chosenPreset = presetId || recipe.recommendedPreset;

  const pages = structuredClone(recipe.pages);
  const seedRecords = structuredClone(recipe.seedRecords || {});

  // Tailor hero subheading when customer provided a custom business summary
  if (tagline && tagline.trim() && pages[0]?.sections?.[0]?.moduleId === 'hero') {
    pages[0].sections[0].data = {
      ...pages[0].sections[0].data,
      subheading: tagline.trim()
    };
  }

  // Inject any paid add-on modules chosen in the specification wizard that aren't already in the recipe
  const requested = Array.isArray(selectedModules) ? selectedModules : [];
  const hasModule = (modId) =>
    pages.some((p) => (p.sections || []).some((s) => s.moduleId === modId));
  const insertBeforeLegal = (pageObj) => {
    const legalIdx = pages.findIndex((p) => p.slug === 'legal');
    if (legalIdx >= 0) {
      pages.splice(legalIdx, 0, pageObj);
    } else {
      pages.push(pageObj);
    }
  };

  if (requested.includes('store') && !hasModule('store')) {
    insertBeforeLegal({
      slug: 'shop',
      title: 'Shop',
      seoTitle: `Online Shop | ${businessName}`,
      seoDescription: `Browse and order online from ${businessName}.`,
      navOrder: 2,
      sections: [
        {
          moduleId: 'store',
          layoutId: 'store-filtered',
          data: {
            eyebrow: 'Online Shop',
            heading: 'Shop our collection',
            description: 'Fast UK delivery or convenient local collection.'
          }
        },
        {
          moduleId: 'login',
          layoutId: 'login-split',
          data: {
            eyebrow: 'Customer Accounts',
            heading: 'Track your orders anytime',
            description: 'Sign in to check delivery status, past receipts, and saved addresses.'
          }
        }
      ]
    });
    if (!seedRecords.products?.length) {
      seedRecords.products = [
        { slug: 'signature-item-1', name: `${businessName} Signature Pack`, category: 'Featured', price: 24.0, stock: 20, description: 'Our flagship bestseller prepared and dispatched across the UK.' },
        { slug: 'starter-bundle', name: 'Essential Starter Set', category: 'Bundles', price: 38.0, stock: 12, description: 'Curated set ready for gifting or everyday use.' },
        { slug: 'gift-voucher', name: 'Digital Gift Card (£50)', category: 'Gifts', price: 50.0, stock: 50, description: 'Instant email voucher redeemable online or in person.' }
      ];
    }
  }

  if (requested.includes('booking') && !hasModule('booking')) {
    insertBeforeLegal({
      slug: 'book',
      title: 'Book',
      seoTitle: `Book Online | ${businessName}`,
      seoDescription: `Choose a service and request an appointment with ${businessName}.`,
      navOrder: 2,
      sections: [
        {
          moduleId: 'booking',
          layoutId: 'booking-split',
          data: {
            eyebrow: 'Online Booking',
            heading: 'Book your appointment',
            description: 'Choose a service and preferred time — we confirm every request by email.'
          }
        }
      ]
    });
    if (!seedRecords.bookingServices?.length) {
      seedRecords.bookingServices = [
        { name: 'Initial Consultation', durationMins: 30, price: 0, description: 'Friendly introductory chat to discuss what you need.' },
        { name: 'Standard Session', durationMins: 60, price: 65, description: 'Tailored one-to-one appointment.' },
        { name: 'Extended Workshop', durationMins: 120, price: 145, description: 'In-depth session with full follow-up plan.' }
      ];
    }
  }

  if (requested.includes('events') && !hasModule('events')) {
    insertBeforeLegal({
      slug: 'events',
      title: 'Events',
      seoTitle: `Upcoming Events | ${businessName}`,
      seoDescription: `Reserve your seat at upcoming sessions hosted by ${businessName}.`,
      navOrder: 3,
      sections: [
        {
          moduleId: 'events',
          layoutId: 'events-cards',
          data: {
            eyebrow: 'Upcoming Dates',
            heading: 'Workshops & gatherings',
            description: 'Small-group events — book your place in seconds.'
          }
        }
      ]
    });
    if (!seedRecords.events?.length) {
      seedRecords.events = [
        { title: `${businessName} Open Morning`, date: '2027-02-20', time: '10:00', location: businessAddress, capacity: 20, price: 0, description: 'Drop in, meet the team, and explore what we do.' },
        { title: 'Hands-On Workshop Session', date: '2027-03-14', time: '14:00', location: businessAddress, capacity: 12, price: 35, description: 'Guided afternoon workshop with materials and refreshments included.' }
      ];
    }
  }

  if (requested.includes('blog') && !hasModule('blog')) {
    insertBeforeLegal({
      slug: 'blog',
      title: 'Journal',
      seoTitle: `News & Guides | ${businessName}`,
      seoDescription: `Latest news, tips, and updates from ${businessName}.`,
      navOrder: 3,
      sections: [
        {
          moduleId: 'blog',
          layoutId: 'blog-editorial',
          data: {
            eyebrow: 'Journal',
            heading: 'News, guides & updates'
          }
        }
      ]
    });
    if (!seedRecords.blogPosts?.length) {
      seedRecords.blogPosts = [
        { slug: 'welcome-to-our-new-site', title: `Welcome to the new ${businessName} website`, excerpt: 'What we have been working on and how to get the most from our services.', body: `We are delighted to launch our new online home for ${businessName}.\n\nExplore our services, view recent work, and get in touch anytime — we reply within one working day.`, publishedAt: new Date().toISOString().slice(0, 10), category: 'News' },
        { slug: 'how-to-prepare-your-project', title: 'Three simple tips before you get started', excerpt: 'A short practical checklist to help us tailor the best result for you.', body: 'Before reaching out, jot down your ideal timescale, any examples you like, and your top priority. Even a few bullet points help us give you a clear, accurate plan straight away.', publishedAt: new Date().toISOString().slice(0, 10), category: 'Guides' }
      ];
    }
  }

  if (requested.includes('jobs') && !hasModule('jobs')) {
    insertBeforeLegal({
      slug: 'careers',
      title: 'Careers',
      seoTitle: `Careers | ${businessName}`,
      seoDescription: `Explore open roles and apply to join ${businessName}.`,
      navOrder: 4,
      sections: [
        {
          moduleId: 'jobs',
          layoutId: 'jobs-list',
          data: {
            eyebrow: 'Careers',
            heading: `Join ${businessName}`,
            description: 'We are always pleased to hear from thoughtful, skilled people.'
          }
        }
      ]
    });
    if (!seedRecords.jobs?.length) {
      seedRecords.jobs = [
        { title: 'Team Specialist', location: businessAddress, type: 'Full-time', salary: 'Competitive', description: 'Help deliver high-standard client work alongside our friendly UK team.' }
      ];
    }
  }

  // Re-normalise navOrder cleanly
  pages.forEach((p, idx) => {
    p.navOrder = idx;
  });

  const paletteOverrides =
    brandColor && /^#[0-9a-fA-F]{6}$/.test(brandColor.trim())
      ? { accent: brandColor.trim() }
      : {};

  const includesStore = Boolean(recipe.includesStore) || requested.includes('store');

  return {
    settings: {
      slug: slug || 'demo-site',
      businessName,
      industry: recipe.id,
      tagline: customTagline,
      contactEmail,
      contactPhone,
      address: businessAddress,
      openingHours: recipe.openingHours,
      headerLayout: recipe.headerLayout,
      footerLayout: recipe.footerLayout,
      cookieBannerEnabled: true,
      copyrightText: `© ${new Date().getFullYear()} ${businessName}. All rights reserved.`
    },
    theme: {
      presetId: chosenPreset,
      mode: chosenPreset === 'dark-studio' ? 'dark' : recipe.defaultMode,
      fontPairing: null,
      radiusScale: null,
      borderWeight: null,
      shadowDepth: null,
      motionLevel: null,
      paletteOverrides
    },
    pages,
    legalDocs: buildLegalDocs({
      businessName,
      contactEmail,
      address: businessAddress,
      includesStore
    }),
    seedRecords
  };
}

const ADDON_RECORD_KEYS = {
  store: 'products',
  booking: 'bookingServices',
  events: 'events',
  blog: 'blogPosts',
  jobs: 'jobs'
};

/**
 * Pages and starter records for add-ons switched on after a site was generated.
 * Skips modules the site already has and pages whose slug is taken, so it is safe to re-run.
 */
export function buildAddonModulePatch({
  slug,
  name,
  industry = 'trade',
  email = null,
  phone = null,
  address = null,
  moduleIds = [],
  existingPageSlugs = [],
  existingModuleIds = []
} = {}) {
  const wanted = (Array.isArray(moduleIds) ? moduleIds : []).filter(
    (id) => id in ADDON_RECORD_KEYS && !existingModuleIds.includes(id)
  );
  if (!wanted.length) return { pages: [], seedRecords: {} };

  const seed = buildSiteSeedFromRecipe({ slug, name, industry, email, phone, address, selectedModules: wanted });
  const taken = new Set(existingPageSlugs);
  const pages = seed.pages.filter(
    (p) => !taken.has(p.slug) && (p.sections || []).some((s) => wanted.includes(s.moduleId))
  );
  const seedRecords = {};
  for (const id of wanted) {
    const key = ADDON_RECORD_KEYS[id];
    const hasPage = pages.some((p) => (p.sections || []).some((s) => s.moduleId === id));
    if (hasPage && seed.seedRecords[key]?.length) seedRecords[key] = seed.seedRecords[key];
  }
  return { pages, seedRecords };
}

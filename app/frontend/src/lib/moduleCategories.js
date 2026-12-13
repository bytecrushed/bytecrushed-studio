export const MODULE_CATEGORY_GROUPS = [
  {
    id: 'core',
    label: 'Home Sections & Essential Pages',
    description: 'Build the landing page from section modules, plus About and Contact pages.',
    moduleIds: [
      'base',
      'hero',
      'features',
      'text',
      'stats',
      'testimonials',
      'team',
      'pricing',
      'faq',
      'cta',
      'about',
      'contact'
    ]
  },
  {
    id: 'publishing',
    label: 'Publishing & Media',
    description: 'Editorial blog articles and responsive image galleries.',
    moduleIds: ['blog', 'gallery']
  },
  {
    id: 'workflows',
    label: 'Commerce, Booking & Workflows',
    description: 'Interactive client workflows: store, appointments, quotes, events, jobs, and accounts.',
    moduleIds: ['store', 'booking', 'quotes', 'events', 'jobs', 'login']
  }
];

export function groupModulesByCategory(modulesList) {
  const remaining = new Map((modulesList || []).map((m) => [m.id, m]));
  const groups = [];

  for (const def of MODULE_CATEGORY_GROUPS) {
    const items = [];
    for (const id of def.moduleIds) {
      if (remaining.has(id)) {
        items.push(remaining.get(id));
        remaining.delete(id);
      }
    }
    if (items.length > 0) {
      groups.push({ ...def, modules: items });
    }
  }

  if (remaining.size > 0) {
    groups.push({
      id: 'other',
      label: 'Other Modules',
      description: 'Additional modules discovered from the catalog.',
      modules: Array.from(remaining.values()).sort((a, b) => a.name.localeCompare(b.name))
    });
  }

  return groups;
}

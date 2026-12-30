export const PORTAL_PERMISSION_OPTIONS = [
  { id: 'content', label: 'Page Content & Copy', description: 'Edit headlines, copy, FAQs, pricing, and legal policies.' },
  { id: 'media', label: 'Media Library', description: 'Upload and select site images.' },
  { id: 'store', label: 'E-Commerce Store', description: 'Manage products, stock, prices, and orders.' },
  { id: 'blog', label: 'Blog & Journal', description: 'Write, schedule, and publish articles.' },
  { id: 'bookings', label: 'Appointments & Bookings', description: 'Manage services and confirm customer bookings.' },
  { id: 'events', label: 'Events & RSVPs', description: 'Create events and view guest RSVPs.' },
  { id: 'jobs', label: 'Careers & Applications', description: 'Post roles and review applicants.' },
  { id: 'contact', label: 'Contact Enquiries', description: 'Read and respond to customer enquiries.' },
  { id: 'newsletter', label: 'Newsletter Subscribers', description: 'View and manage email subscribers.' },
  { id: 'email', label: 'Business Email', description: 'Manage mailboxes, aliases, webmail, and email migrations.' },
  { id: 'analytics', label: 'Overview & Analytics', description: 'View traffic, orders, and activity charts.' },
  { id: 'exports', label: 'Data Exports & Backups', description: 'Download safe CSV/JSON exports and view backup status.' },
  { id: 'team', label: 'Team & Permissions', description: 'Invite staff and configure module permissions (owners).' }
] as const;

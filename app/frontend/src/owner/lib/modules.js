import { Briefcase, CalendarDays, Image as ImageIcon, Mail, Newspaper, Quote, ShoppingBag, Ticket, Users } from 'lucide-react';

export const MODULE_META = {
  store: { label: 'Shop', icon: ShoppingBag, group: 'operations' },
  booking: { label: 'Bookings', icon: CalendarDays, group: 'operations' },
  contact: { label: 'Inquiries', icon: Mail, group: 'operations' },
  quotes: { label: 'Quotes', icon: Quote, group: 'operations' },
  jobs: { label: 'Careers', icon: Briefcase, group: 'operations' },
  blog: { label: 'Blog', icon: Newspaper, group: 'content' },
  gallery: { label: 'Gallery', icon: ImageIcon, group: 'content' },
  events: { label: 'Events', icon: Ticket, group: 'content' },
  login: { label: 'Members', icon: Users, group: 'content' }
};

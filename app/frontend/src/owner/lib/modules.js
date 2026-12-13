import {
  BarChart3,
  Briefcase,
  CalendarDays,
  CreditCard,
  HelpCircle,
  Image as ImageIcon,
  Info,
  LayoutGrid,
  Mail,
  MessageSquareQuote,
  Newspaper,
  Quote,
  ShoppingBag,
  Sparkles,
  Ticket,
  UserRound,
  Users
} from 'lucide-react';

export const MODULE_META = {
  store: { label: 'Shop', icon: ShoppingBag, group: 'operations' },
  booking: { label: 'Bookings', icon: CalendarDays, group: 'operations' },
  contact: { label: 'Inquiries', icon: Mail, group: 'operations' },
  quotes: { label: 'Quotes', icon: Quote, group: 'operations' },
  jobs: { label: 'Careers', icon: Briefcase, group: 'operations' },
  hero: { label: 'Hero', icon: Sparkles, group: 'content' },
  features: { label: 'Features', icon: LayoutGrid, group: 'content' },
  stats: { label: 'Stats', icon: BarChart3, group: 'content' },
  testimonials: { label: 'Testimonials', icon: MessageSquareQuote, group: 'content' },
  team: { label: 'Team', icon: UserRound, group: 'content' },
  pricing: { label: 'Pricing', icon: CreditCard, group: 'content' },
  faq: { label: 'FAQ', icon: HelpCircle, group: 'content' },
  about: { label: 'About', icon: Info, group: 'content' },
  blog: { label: 'Blog', icon: Newspaper, group: 'content' },
  gallery: { label: 'Gallery', icon: ImageIcon, group: 'content' },
  events: { label: 'Events', icon: Ticket, group: 'content' },
  login: { label: 'Members', icon: Users, group: 'content' }
};

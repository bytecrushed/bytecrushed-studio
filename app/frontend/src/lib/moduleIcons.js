import {
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  Calendar,
  CreditCard,
  HelpCircle,
  Home,
  Image,
  Layers,
  LayoutTemplate,
  ListOrdered,
  Mail,
  Megaphone,
  Newspaper,
  Quote,
  Send,
  ShoppingBag,
  Sparkles,
  Ticket,
  User,
  Users
} from 'lucide-react';

export const MODULE_ICONS = {
  home: Home,
  gallery: Image,
  contact: Mail,
  login: User,
  blog: Newspaper,
  store: ShoppingBag,
  booking: Calendar,
  events: Ticket,
  jobs: Briefcase,
  base: Layers,
  hero: Sparkles,
  features: LayoutTemplate,
  stats: BarChart3,
  testimonials: Quote,
  team: Users,
  pricing: CreditCard,
  faq: HelpCircle,
  cta: Megaphone,
  'logo-cloud': Building2,
  newsletter: Send,
  announcement: Bell,
  process: ListOrdered
};

export function getModuleIcon(moduleId) {
  return MODULE_ICONS[moduleId] || LayoutTemplate;
}

import {
  BarChart3,
  Briefcase,
  Calendar,
  CreditCard,
  FileText,
  HelpCircle,
  Home,
  Image,
  Layers,
  LayoutTemplate,
  Mail,
  Megaphone,
  MessageSquare,
  Newspaper,
  Quote,
  ShoppingBag,
  Sparkles,
  Ticket,
  User,
  Users
} from 'lucide-react';

export const MODULE_ICONS = {
  home: Home,
  gallery: Image,
  quotes: MessageSquare,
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
  text: FileText,
  stats: BarChart3,
  testimonials: Quote,
  team: Users,
  pricing: CreditCard,
  faq: HelpCircle,
  cta: Megaphone
};

export function getModuleIcon(moduleId) {
  return MODULE_ICONS[moduleId] || LayoutTemplate;
}

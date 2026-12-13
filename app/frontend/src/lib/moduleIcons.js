import {
  Briefcase,
  Calendar,
  Home,
  Image,
  Layers,
  LayoutTemplate,
  Mail,
  MessageSquare,
  Newspaper,
  ShoppingBag,
  Ticket,
  User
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
  base: Layers
};

export function getModuleIcon(moduleId) {
  return MODULE_ICONS[moduleId] || LayoutTemplate;
}

import {
  BookOpen,
  CalendarClock,
  CalendarRange,
  ClipboardPaste,
  Home,
  ListChecks,
  Settings,
  type LucideIcon,
} from 'lucide-react';

/**
 * `alsoActiveOn`: other path prefixes that belong to this section (e.g. a fiche belongs to "Matières").
 * `inBottomBar`: one of the five entries of the phone navigation bar (the others go under « Plus »).
 */
export type NavItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  alsoActiveOn?: string[];
  inBottomBar?: boolean;
};

// Data-driven so future modules can register their own entries.
export const navItems: NavItem[] = [
  { to: '/', label: "Aujourd’hui", icon: Home, end: true, inBottomBar: true },
  { to: '/agenda', label: 'Agenda', icon: CalendarRange, inBottomBar: true },
  { to: '/planning', label: 'Planning', icon: ListChecks, inBottomBar: true },
  { to: '/echeances', label: 'Échéances', icon: CalendarClock, inBottomBar: true },
  { to: '/matieres', label: 'Matières', icon: BookOpen, alsoActiveOn: ['/fiches/', '/chapitres/'], inBottomBar: true },
  { to: '/import', label: 'Importer', icon: ClipboardPaste },
  { to: '/parametres', label: 'Paramètres', icon: Settings },
];

/** Whether a navigation entry is the current section. */
export function isNavActive(item: NavItem, pathname: string): boolean {
  if (item.alsoActiveOn?.some((prefix) => pathname.startsWith(prefix))) return true;
  if (item.end || item.to === '/') return pathname === item.to;
  return pathname === item.to || pathname.startsWith(`${item.to}/`);
}

import {
  BookOpen,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  ClipboardPaste,
  Home,
  ListChecks,
  Settings,
  type LucideIcon,
} from 'lucide-react';

/** `alsoActiveOn`: other path prefixes that belong to this section (e.g. a fiche belongs to "Matières"). */
export type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean; alsoActiveOn?: string[] };

// Data-driven so future modules can register their own entries.
export const navItems: NavItem[] = [
  { to: '/', label: "Aujourd'hui", icon: Home, end: true },
  { to: '/agenda', label: 'Agenda', icon: CalendarRange },
  { to: '/semaine', label: 'Semaine', icon: CalendarDays },
  { to: '/planning', label: 'Planning', icon: ListChecks },
  { to: '/echeances', label: 'Échéances', icon: CalendarClock },
  { to: '/matieres', label: 'Matières', icon: BookOpen, alsoActiveOn: ['/fiches/'] },
  { to: '/import', label: 'Importer', icon: ClipboardPaste },
  { to: '/parametres', label: 'Paramètres', icon: Settings },
];

import {
  Activity,
  BookOpen,
  CalendarClock,
  CalendarRange,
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
  // « Importer » lives in the settings since P2-M27 (« Sauvegarde et import »).
  { to: '/parametres', label: 'Paramètres', icon: Settings, alsoActiveOn: ['/import'] },
];

/**
 * The private « Cycle et suivi » module (P2-M10): listed only when the account turned it on, under « Plus » on a
 * phone (never in the bottom bar), just before « Paramètres ».
 */
export const CYCLE_NAV_ITEM: NavItem = { to: '/suivi', label: 'Cycle et suivi', icon: Activity };

/** The entries to show: the fixed ones, and « Cycle et suivi » only when it is turned on. */
export function navItemsFor({ cycleTracking }: { cycleTracking?: boolean }): NavItem[] {
  if (!cycleTracking) return navItems;
  const at = navItems.findIndex((item) => item.to === '/parametres');
  return [...navItems.slice(0, at), CYCLE_NAV_ITEM, ...navItems.slice(at)];
}

/** Whether a navigation entry is the current section. */
export function isNavActive(item: NavItem, pathname: string): boolean {
  if (item.alsoActiveOn?.some((prefix) => pathname.startsWith(prefix))) return true;
  if (item.end || item.to === '/') return pathname === item.to;
  return pathname === item.to || pathname.startsWith(`${item.to}/`);
}

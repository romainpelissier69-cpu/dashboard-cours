import {
  Activity,
  BookOpen,
  CalendarClock,
  CalendarDays,
  Dumbbell,
  Flower2,
  GraduationCap,
  HeartPulse,
  Home,
  House,
  LayoutDashboard,
  ListChecks,
  NotebookPen,
  Settings,
  Sparkles,
  Sprout,
  Target,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

/**
 * `alsoActiveOn`: other path prefixes that belong to this section (e.g. a fiche belongs to "Matières").
 * `inBottomBar`: one of the entries of the phone navigation bar.
 */
export type NavItem = {
  to: string;
  label: string;
  /** Name under a title that already says it (« Agenda » in the row of the courses). */
  shortLabel?: string;
  icon: LucideIcon;
  end?: boolean;
  alsoActiveOn?: string[];
  inBottomBar?: boolean;
  /** Tab whose content is not built yet: shows the « Bientôt » screen. */
  soon?: boolean;
};

export type NavGroupId = 'cours' | 'corps' | 'vie';
export type NavGroup = { id: NavGroupId; label: string; icon: LucideIcon; items: NavItem[] };
export type NavEntry = { kind: 'item'; item: NavItem } | { kind: 'group'; group: NavGroup };

const TODAY_ITEM: NavItem = { to: '/', label: 'Aujourd’hui', icon: Home, end: true, inBottomBar: true };
const AGENDA_ITEM: NavItem = { to: '/agenda', label: 'Agenda', icon: CalendarDays, inBottomBar: true };
const HABITS_ITEM: NavItem = { to: '/habitudes', label: 'Habitudes', icon: Sprout, inBottomBar: true, soon: true };

/** Always alone at the very bottom of the menu. « Importer » lives in the settings since P2-M27. */
export const SETTINGS_ITEM: NavItem = { to: '/parametres', label: 'Paramètres', icon: Settings, alsoActiveOn: ['/import'] };

/**
 * The private « Cycle et suivi » module (P2-M10): listed only when the account turned it on, last of the « Cours »
 * group until M32 takes it apart (V4-6).
 */
export const CYCLE_NAV_ITEM: NavItem = { to: '/suivi', label: 'Cycle et suivi', icon: Activity };

const COURSE_GROUP: NavGroup = {
  id: 'cours',
  label: 'Cours',
  icon: GraduationCap,
  items: [
    // `end`: « /cours/agenda » has its own entry.
    { to: '/cours', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
    { to: '/cours/agenda', label: 'Agenda des cours', shortLabel: 'Agenda', icon: CalendarClock },
    { to: '/planning', label: 'Planning', icon: ListChecks },
    { to: '/echeances', label: 'Échéances', icon: CalendarClock },
    { to: '/matieres', label: 'Matières', icon: BookOpen, alsoActiveOn: ['/fiches/', '/chapitres/', '/copies/'] },
  ],
};

const BODY_GROUP: NavGroup = {
  id: 'corps',
  label: 'Corps et santé',
  icon: Activity,
  items: [
    { to: '/sport', label: 'Sport', icon: Dumbbell, soon: true },
    { to: '/sante', label: 'Santé', icon: HeartPulse, soon: true },
    { to: '/soin-de-soi', label: 'Soin de soi', icon: Flower2, soon: true },
  ],
};

const LIFE_GROUP: NavGroup = {
  id: 'vie',
  label: 'Ma vie',
  icon: Sparkles,
  items: [
    HABITS_ITEM,
    { to: '/objectifs', label: 'Objectifs', icon: Target, soon: true },
    { to: '/journal', label: 'Journal', icon: NotebookPen, soon: true },
    { to: '/argent', label: 'Argent', icon: Wallet, soon: true },
    { to: '/maison', label: 'Maison', icon: House, soon: true },
  ],
};

/** The menu from top to bottom, « Paramètres » apart (V4 reference §3). */
export const topEntries: NavEntry[] = [
  { kind: 'item', item: TODAY_ITEM },
  { kind: 'item', item: AGENDA_ITEM },
  { kind: 'group', group: COURSE_GROUP },
  { kind: 'group', group: BODY_GROUP },
  { kind: 'group', group: LIFE_GROUP },
];

/** The menu to show: « Cycle et suivi » closes the « Cours » group, only when it is turned on. */
export function navFor({ cycleTracking }: { cycleTracking?: boolean }): NavEntry[] {
  if (!cycleTracking) return topEntries;
  return topEntries.map((entry) =>
    entry.kind === 'group' && entry.group.id === 'cours'
      ? { kind: 'group', group: { ...entry.group, items: [...entry.group.items, CYCLE_NAV_ITEM] } }
      : entry,
  );
}

/** « Cours » as a single entry (folded menu, phone bar): opens the course dashboard. */
export const COURSE_ENTRY: NavItem = { to: '/cours', label: 'Cours', icon: GraduationCap, inBottomBar: true };

/** The folded menu: these icons, then nothing until « Paramètres » (Romain's screenshot). */
export const closedEntries: NavItem[] = [TODAY_ITEM, AGENDA_ITEM, COURSE_ENTRY];

/** The phone bar, before the « Plus » button. */
export const bottomBarEntries: NavItem[] = [TODAY_ITEM, AGENDA_ITEM, COURSE_ENTRY, HABITS_ITEM];

const isUnder = (pathname: string, root: string) => pathname === root || pathname.startsWith(`${root}/`);

/** Whether a navigation entry is the current section. */
export function isNavActive(item: NavItem, pathname: string): boolean {
  if (item === COURSE_ENTRY) return isCourseArea(pathname) || groupOf(pathname)?.id === 'cours';
  if (item.alsoActiveOn?.some((prefix) => pathname.startsWith(prefix))) return true;
  if (item.end || item.to === '/') return pathname === item.to;
  return isUnder(pathname, item.to);
}

/** The group that holds the current page, if any. */
export function groupOf(pathname: string): NavGroup | undefined {
  for (const entry of navFor({ cycleTracking: true })) {
    if (entry.kind === 'group' && entry.group.items.some((item) => isNavActive(item, pathname))) return entry.group;
  }
  return undefined;
}

const COURSE_ROOTS = ['/cours', '/planning', '/echeances', '/matieres', '/fiches', '/chapitres', '/copies', '/cartes'];

/** The course area (« Focus cours », V4 reference §5): no reminder and nothing about daily life is shown there. */
export function isCourseArea(pathname: string): boolean {
  return COURSE_ROOTS.some((root) => isUnder(pathname, root));
}

/** First-level screens of the courses, where a phone shows the row of tabs. */
export function hasCourseTabs(pathname: string): boolean {
  return groupOf(pathname)?.id === 'cours' && [...COURSE_GROUP.items, CYCLE_NAV_ITEM].some((item) => item.to === pathname);
}

/** The tabs of the courses on a phone. */
export function courseTabs(options: { cycleTracking?: boolean }): NavItem[] {
  const entry = navFor(options).find((candidate) => candidate.kind === 'group' && candidate.group.id === 'cours');
  return entry?.kind === 'group' ? entry.group.items : [];
}

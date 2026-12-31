import { describe, expect, it } from 'vitest';
import {
  bottomBarEntries,
  closedEntries,
  COURSE_ENTRY,
  courseTabs,
  CYCLE_NAV_ITEM,
  groupOf,
  hasCourseTabs,
  isCourseArea,
  isNavActive,
  navFor,
  SETTINGS_ITEM,
  topEntries,
  type NavEntry,
} from './navigation';

const itemsOf = (entries: NavEntry[]) => entries.flatMap((entry) => (entry.kind === 'item' ? [entry.item] : entry.group.items));
const byPath = (to: string) => [...itemsOf(topEntries), SETTINGS_ITEM].find((item) => item.to === to)!;
const names = (entries: NavEntry[]) => entries.map((entry) => (entry.kind === 'item' ? entry.item.label : entry.group.label));

describe('menu (V4)', () => {
  it('keeps the order of the reference', () => {
    expect(names(topEntries)).toEqual(['Aujourd’hui', 'Agenda', 'Cours', 'Corps et santé', 'Ma vie']);
    expect(itemsOf(topEntries).map((item) => item.to)).toEqual([
      '/',
      '/agenda',
      '/cours',
      '/cours/agenda',
      '/planning',
      '/echeances',
      '/matieres',
      '/sport',
      '/sante',
      '/soin-de-soi',
      '/habitudes',
      '/objectifs',
      '/journal',
      '/argent',
      '/maison',
    ]);
    // Sixteen entries with « Paramètres », which stays apart, and no address twice.
    expect(new Set([...itemsOf(topEntries), SETTINGS_ITEM].map((item) => item.to)).size).toBe(16);
  });

  it('marks the tabs that are not built yet', () => {
    const soon = itemsOf(topEntries).filter((item) => item.soon).map((item) => item.label);
    expect(soon).toEqual(['Sport', 'Santé', 'Soin de soi', 'Habitudes', 'Objectifs', 'Journal', 'Argent', 'Maison']);
  });

  it('shows three icons when folded, and four entries in the phone bar', () => {
    expect(closedEntries.map((item) => item.label)).toEqual(['Aujourd’hui', 'Agenda', 'Cours']);
    expect(closedEntries.at(-1)!.to).toBe('/cours');
    expect(bottomBarEntries.map((item) => item.label)).toEqual(['Aujourd’hui', 'Agenda', 'Cours', 'Habitudes']);
    expect(bottomBarEntries.every((item) => item.inBottomBar)).toBe(true);
  });

  it('finds the current section', () => {
    expect(isNavActive(byPath('/'), '/')).toBe(true);
    expect(isNavActive(byPath('/'), '/agenda')).toBe(false);
    expect(isNavActive(byPath('/matieres'), '/matieres/maths')).toBe(true);
    expect(isNavActive(byPath('/matieres'), '/fiches/f1')).toBe(true);
    expect(isNavActive(byPath('/matieres'), '/copies/c1')).toBe(true);
    expect(isNavActive(byPath('/planning'), '/plan')).toBe(false);
    expect(isNavActive(SETTINGS_ITEM, '/import')).toBe(true);
  });

  it('never lights two entries at once', () => {
    const everything = [...itemsOf(navFor({ cycleTracking: true })), SETTINGS_ITEM];
    for (const path of [...everything.map((item) => item.to), '/fiches/a', '/chapitres/a', '/copies/a', '/matieres/a', '/import']) {
      expect(everything.filter((item) => isNavActive(item, path)), path).toHaveLength(1);
    }
    expect(isNavActive(byPath('/cours'), '/cours/agenda')).toBe(false);
    expect(isNavActive(byPath('/agenda'), '/cours/agenda')).toBe(false);
  });

  it('finds the group of a page', () => {
    expect(groupOf('/cours/agenda')?.id).toBe('cours');
    expect(groupOf('/fiches/f1')?.id).toBe('cours');
    expect(groupOf('/sante')?.id).toBe('corps');
    expect(groupOf('/maison')?.id).toBe('vie');
    expect(groupOf('/')).toBeUndefined();
    expect(groupOf('/agenda')).toBeUndefined();
    expect(groupOf('/parametres')).toBeUndefined();
  });
});

describe('course area', () => {
  it('covers the courses and their sub-pages', () => {
    for (const path of ['/cours', '/cours/agenda', '/planning', '/echeances', '/matieres', '/matieres/maths/profil', '/fiches/f1', '/chapitres/c1/plein-ecran', '/copies/c1', '/cartes']) {
      expect(isCourseArea(path), path).toBe(true);
    }
  });

  it('leaves the rest of life out, and look-alike addresses too', () => {
    for (const path of ['/', '/agenda', '/coursier', '/cartesien', '/habitudes', '/sante', '/parametres', '/import', '/synchro']) {
      expect(isCourseArea(path), path).toBe(false);
    }
  });

  it('lights « Cours » on the whole area', () => {
    expect(isNavActive(COURSE_ENTRY, '/planning')).toBe(true);
    expect(isNavActive(COURSE_ENTRY, '/fiches/f1')).toBe(true);
    expect(isNavActive(COURSE_ENTRY, '/suivi')).toBe(true);
    expect(isNavActive(COURSE_ENTRY, '/sport')).toBe(false);
  });

  it('shows the row of tabs on first-level screens only', () => {
    for (const path of ['/cours', '/cours/agenda', '/planning', '/echeances', '/matieres', '/suivi']) expect(hasCourseTabs(path), path).toBe(true);
    for (const path of ['/matieres/maths', '/fiches/f1', '/chapitres/c1', '/copies/c1', '/agenda', '/']) expect(hasCourseTabs(path), path).toBe(false);
    expect(courseTabs({}).map((item) => item.shortLabel ?? item.label)).toEqual(['Tableau de bord', 'Agenda', 'Planning', 'Échéances', 'Matières']);
  });
});

describe('« Cycle et suivi » entry (P2-M10)', () => {
  it('is not listed unless the account turned it on', () => {
    expect(navFor({})).toEqual(topEntries);
    expect(itemsOf(navFor({ cycleTracking: false })).some((item) => item.to === '/suivi')).toBe(false);
    expect(courseTabs({}).includes(CYCLE_NAV_ITEM)).toBe(false);
  });

  it('closes the « Cours » group, never the phone bar nor the folded menu', () => {
    const items = itemsOf(navFor({ cycleTracking: true }));
    expect(items[items.indexOf(CYCLE_NAV_ITEM) - 1]!.label).toBe('Matières');
    expect(courseTabs({ cycleTracking: true }).at(-1)).toBe(CYCLE_NAV_ITEM);
    expect([...bottomBarEntries, ...closedEntries]).not.toContain(CYCLE_NAV_ITEM);
    // The shared list is not modified.
    expect(itemsOf(topEntries)).toHaveLength(15);
  });
});

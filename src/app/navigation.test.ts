import { describe, expect, it } from 'vitest';
import { CYCLE_NAV_ITEM, isNavActive, navItems, navItemsFor } from './navigation';

const byPath = (to: string) => navItems.find((item) => item.to === to)!;

describe('navigation', () => {
  it('keeps five entries in the phone bar and the rest under « Plus »', () => {
    expect(navItems.filter((item) => item.inBottomBar)).toHaveLength(5);
    expect(navItems.filter((item) => !item.inBottomBar).map((item) => item.label)).toEqual(['Paramètres']);
    expect(navItems.some((item) => item.to === '/import')).toBe(false);
  });

  it('finds the current section', () => {
    expect(isNavActive(byPath('/'), '/')).toBe(true);
    expect(isNavActive(byPath('/'), '/agenda')).toBe(false);
    expect(isNavActive(byPath('/matieres'), '/matieres/maths')).toBe(true);
    expect(isNavActive(byPath('/matieres'), '/fiches/f1')).toBe(true);
    expect(isNavActive(byPath('/planning'), '/plan')).toBe(false);
    expect(isNavActive(byPath('/parametres'), '/import')).toBe(true);
  });
});

describe('« Cycle et suivi » entry (P2-M10)', () => {
  it('is not listed unless the account turned it on', () => {
    expect(navItemsFor({})).toEqual(navItems);
    expect(navItemsFor({ cycleTracking: false }).some((item) => item.to === '/suivi')).toBe(false);
  });

  it('is listed under « Plus », before « Paramètres », never in the bottom bar', () => {
    const items = navItemsFor({ cycleTracking: true });
    expect(items.filter((item) => !item.inBottomBar).map((item) => item.label)).toEqual(['Cycle et suivi', 'Paramètres']);
    expect(CYCLE_NAV_ITEM.inBottomBar).toBeUndefined();
  });
});

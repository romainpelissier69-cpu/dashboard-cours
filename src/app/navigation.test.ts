import { describe, expect, it } from 'vitest';
import { isNavActive, navItems } from './navigation';

const byPath = (to: string) => navItems.find((item) => item.to === to)!;

describe('navigation', () => {
  it('keeps five entries in the phone bar and the rest under « Plus »', () => {
    expect(navItems.filter((item) => item.inBottomBar)).toHaveLength(5);
    expect(navItems.filter((item) => !item.inBottomBar).map((item) => item.label)).toEqual(['Importer', 'Paramètres']);
  });

  it('finds the current section', () => {
    expect(isNavActive(byPath('/'), '/')).toBe(true);
    expect(isNavActive(byPath('/'), '/agenda')).toBe(false);
    expect(isNavActive(byPath('/matieres'), '/matieres/maths')).toBe(true);
    expect(isNavActive(byPath('/matieres'), '/fiches/f1')).toBe(true);
    expect(isNavActive(byPath('/planning'), '/plan')).toBe(false);
  });
});

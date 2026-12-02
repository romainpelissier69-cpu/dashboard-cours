import { describe, expect, it } from 'vitest';
import { Atom, BookOpen, Calculator, Code, Landmark, Languages, Leaf } from 'lucide-react';
import { subjectIcon } from './subjectIcon';

describe('subjectIcon', () => {
  it.each([
    ['Maths', Calculator],
    ['Mathématiques expertes', Calculator],
    ['Physique-Chimie', Atom],
    ['SVT', Leaf],
    ['Histoire-Géo', Landmark],
    ['Philosophie', BookOpen],
    ['Français', BookOpen],
    ['Anglais', Languages],
    ['LV2 Espagnol', Languages],
    ['NSI', Code],
  ])('%s', (name, icon) => {
    expect(subjectIcon(name)).toBe(icon);
  });

  it('has no icon for an unknown subject (initials instead)', () => {
    expect(subjectIcon('SES')).toBeUndefined();
    expect(subjectIcon('EPS')).toBeUndefined();
    expect(subjectIcon('')).toBeUndefined();
  });
});

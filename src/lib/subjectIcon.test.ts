import { describe, expect, it } from 'vitest';
import { Atom, BookOpen, Calculator, Code, Landmark, Languages, Leaf } from 'lucide-react';
import { subjectArtKey, subjectIcon } from './subjectIcon';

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

describe('subjectArtKey', () => {
  it.each([
    ['Maths', 'maths'],
    ['Physique-Chimie', 'physique'],
    ['SVT', 'svt'],
    ['Histoire-Géo', 'histoire'],
    ['Géographie', 'geographie'],
    ['Philosophie', 'philosophie'],
    ['Français', 'lettres'],
    ['LV2 Espagnol', 'langues'],
    ['SES', 'ses'],
    ['NSI', 'nsi'],
  ])('%s', (name, key) => {
    expect(subjectArtKey(name)).toBe(key);
  });

  it('has no illustration for an unknown subject', () => {
    expect(subjectArtKey('EPS')).toBeUndefined();
  });
});

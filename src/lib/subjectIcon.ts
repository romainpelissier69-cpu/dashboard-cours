// Icon of a subject from its name (P2-M26 bonus): keywords only, nothing stored. Unknown → undefined (the screen
// then shows the subject's initials on its color).
import { Atom, BookOpen, Calculator, Code, Landmark, Languages, Leaf, type LucideIcon } from 'lucide-react';

const RULES: [RegExp, LucideIcon][] = [
  [/\b(nsi|informatique|numerique|code)\b/, Code],
  [/\b(maths?|mathematiques?)\b/, Calculator],
  [/\b(physique|chimie|pc)\b/, Atom],
  [/\b(svt|biologie|sciences de la vie)\b/, Leaf],
  [/\b(histoire|geo|geographie|hggsp)\b/, Landmark],
  [/\b(anglais|espagnol|allemand|italien|langues?|lv[12]|llcer)\b/, Languages],
  [/\b(francais|philo|philosophie|litterature|lettres)\b/, BookOpen],
];

function normalize(name: string): string {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function subjectIcon(name: string): LucideIcon | undefined {
  const text = normalize(name);
  return RULES.find(([pattern]) => pattern.test(text))?.[1];
}

/** 3D illustrations of the « Glace liquide » palettes (src/assets/icons), chosen by keywords like the icons. */
export type SubjectArtKey = 'maths' | 'physique' | 'svt' | 'lettres' | 'histoire' | 'geographie' | 'langues' | 'philosophie' | 'ses' | 'nsi';

const ART_RULES: [RegExp, SubjectArtKey][] = [
  [/\b(nsi|informatique|numerique|code)\b/, 'nsi'],
  [/\b(maths?|mathematiques?)\b/, 'maths'],
  [/\b(physique|chimie|pc)\b/, 'physique'],
  [/\b(svt|biologie|sciences de la vie)\b/, 'svt'],
  [/\b(histoire|hggsp)\b/, 'histoire'],
  [/\b(geo|geographie)\b/, 'geographie'],
  [/\b(anglais|espagnol|allemand|italien|langues?|lv[12]|llcer)\b/, 'langues'],
  [/\b(philo|philosophie)\b/, 'philosophie'],
  [/\b(francais|litterature|lettres)\b/, 'lettres'],
  [/\b(ses|economie|eco)\b/, 'ses'],
];

export function subjectArtKey(name: string): SubjectArtKey | undefined {
  const text = normalize(name);
  return ART_RULES.find(([pattern]) => pattern.test(text))?.[1];
}

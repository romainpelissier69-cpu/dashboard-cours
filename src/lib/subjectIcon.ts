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

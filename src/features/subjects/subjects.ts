import type { Subject } from '../../lib/schemas';

// Pastel palette (SPEC §8) offered for new subjects.
export const SUBJECT_COLORS = ['#7bc4a4', '#f8c9b0', '#9bb8e8', '#e8a0bf', '#f2d27a', '#b4a7e5', '#8fd3d8', '#e89f8b'];

/** First palette color not used yet, cycling when all are taken. */
export function pickSubjectColor(subjects: Subject[]): string {
  const used = new Set(subjects.map((s) => s.color.toLowerCase()));
  return SUBJECT_COLORS.find((c) => !used.has(c)) ?? SUBJECT_COLORS[subjects.length % SUBJECT_COLORS.length];
}

export function sortSubjects(subjects: Subject[]): Subject[] {
  return [...subjects].sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));
}

/** Points of each list shown in the teacher card (P2-M22); the rest is in the full profile. */
export const TEACHER_SUMMARY_COUNT = 3;

/** First points of a list and how many are left for the full profile (« + 2 autres »). */
export function summarizePoints(items: string[], count = TEACHER_SUMMARY_COUNT): { shown: string[]; hidden: number } {
  return { shown: items.slice(0, count), hidden: Math.max(0, items.length - count) };
}

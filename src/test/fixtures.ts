import type { Chapter, Deadline, Fiche, Flashcard, StudySession, Subject, TeacherProfile, Copy, StudentProfile, GradeEntry, SleepLog, ScreenTimeLog, HabitDay, MoodLog, TrainingLog } from '../lib/schemas';
import { createEmptyData, type AppData } from '../store/data';

export function makeSubject(overrides: Partial<Subject> = {}): Subject {
  return { id: 'histoire', name: 'Histoire', color: '#7BC4A4', coef: 3, ...overrides };
}

export function makeTeacher(overrides: Partial<TeacherProfile> = {}): TeacherProfile {
  return {
    id: 'prof-histoire',
    name: 'M. Martin',
    subjectId: 'histoire',
    expectations: ['Plan clair'],
    pitfalls: ['Hors sujet'],
    methodNotes: '',
    updatedAt: '2026-11-17',
    ...overrides,
  };
}

export function makeFiche(overrides: Partial<Fiche> = {}): Fiche {
  return {
    id: 'fiche-1',
    subjectId: 'histoire',
    title: 'Asie-Pacifique',
    courseDate: '2026-11-17',
    contentMd: '# Asie',
    tags: [],
    status: 'a_revoir',
    ...overrides,
  };
}

export function makeChapter(overrides: Partial<Chapter> = {}): Chapter {
  return { id: 'ch-1', subjectId: 'histoire', number: 1, title: 'Asie', contentMd: '', status: 'a_revoir', ...overrides };
}

/** A flashcard never seen, of the fiche `fiche-1` (P2-M28). */
export function makeCard(overrides: Partial<Flashcard> = {}): Flashcard {
  return { id: 'carte-1', subjectId: 'histoire', ficheId: 'fiche-1', front: 'Question ?', back: 'Réponse.', ...overrides };
}

export function makeDeadline(overrides: Partial<Deadline> = {}): Deadline {
  return {
    id: 'ds-1',
    subjectId: 'histoire',
    title: 'DS n°2',
    type: 'DS',
    date: '2026-12-05',
    weight: 3,
    ficheIds: [],
    ...overrides,
  };
}

export function makeSession(overrides: Partial<StudySession> = {}): StudySession {
  return { id: 'session-1', date: '2026-11-30', start: '18:00', durationMin: 30, subjectId: 'histoire', type: 'cours', ...overrides };
}

export function makeStudentProfile(overrides: Partial<StudentProfile> = {}): StudentProfile {
  return { id: 'profil-histoire', subjectId: 'histoire', strengths: ['Introduction'], weaknesses: ['Croquis'], notesMd: '', updatedAt: '2026-12-01', ...overrides };
}

export function makeCopy(overrides: Partial<Copy> = {}): Copy {
  return { id: 'copie-1', subjectId: 'histoire', kind: 'copie', title: 'DS n°2', date: '2026-11-24', analysisMd: '', ...overrides };
}

export function makeData(overrides: Partial<AppData> = {}): AppData {
  return { ...createEmptyData(), ...overrides };
}

/** « Cycle et suivi » (P2-M10): fictitious grades, nights and screen times only. */
export function makeGrade(overrides: Partial<GradeEntry> = {}): GradeEntry {
  return { id: 'note-1', subjectId: 'histoire', date: '2026-11-20', grade: { value: 14, outOf: 20 }, coef: 1, ...overrides };
}

export function makeSleepLog(overrides: Partial<SleepLog> = {}): SleepLog {
  const date = overrides.date ?? '2026-12-01';
  return { id: `sommeil-${date}`, date, bedtime: '23:00', wakeTime: '07:00', ...overrides };
}

export function makeScreenTime(overrides: Partial<ScreenTimeLog> = {}): ScreenTimeLog {
  const date = overrides.date ?? '2026-12-01';
  return { id: `ecran-${date}`, date, minutes: 150, ...overrides };
}

/** Daily life (P2-M30): fictitious checks, sessions and marks only. */
export function makeHabitDay(date: string, done: string[], skipped?: string[]): HabitDay {
  return { id: `habitudes-${date}`, date, done, ...(skipped ? { skipped } : {}) };
}

export function makeTraining(overrides: Partial<TrainingLog> = {}): TrainingLog {
  const { date = '2026-12-01', kind = 'gym' } = overrides;
  return { id: `sport-${date}-${kind}`, date, kind, ...overrides };
}

export function makeMood(overrides: Partial<MoodLog> = {}): MoodLog {
  const date = overrides.date ?? '2026-12-01';
  return { id: `ressenti-${date}`, date, body: 3, mind: 4, ...overrides };
}

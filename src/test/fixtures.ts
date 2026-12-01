import type { Chapter, Deadline, Fiche, StudySession, Subject, TeacherProfile } from '../lib/schemas';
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

export function makeData(overrides: Partial<AppData> = {}): AppData {
  return { ...createEmptyData(), ...overrides };
}

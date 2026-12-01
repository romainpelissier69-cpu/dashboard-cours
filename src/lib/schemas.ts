import { z } from 'zod';

// French error messages for built-in checks, with a plainer message for missing fields.
z.config({
  ...z.locales.fr(),
  customError: (issue) =>
    issue.code === 'invalid_type' && issue.input === undefined ? 'Champ obligatoire manquant' : undefined,
});

function isRealDate(value: string): boolean {
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date attendue au format AAAA-MM-JJ')
  .refine(isRealDate, 'Date inexistante');

export const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Heure attendue au format HH:mm');

export const idSchema = z.string().trim().min(1, 'Identifiant vide').max(160, 'Identifiant trop long');

const colorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Couleur attendue au format #RRGGBB');
const nameSchema = z.string().trim().min(1, 'Champ obligatoire').max(200, 'Texte trop long');

/** Kind of subject (P2-M19): decides the wording of the mastery levels. Absent until the user chooses it. */
export const SUBJECT_KINDS = ['scientifique', 'litteraire'] as const;
export const subjectKindSchema = z.enum(SUBJECT_KINDS);

/** Mastery level of a chapter or of a practice exam (P2-M19): 0 to 4, the wording depends on the subject kind. */
export const levelSchema = z
  .number()
  .int('Le niveau est un nombre entier de 0 à 4')
  .min(0, 'Le niveau va de 0 à 4')
  .max(4, 'Le niveau va de 0 à 4');

export const subjectSchema = z.strictObject({
  id: idSchema,
  name: nameSchema,
  color: colorSchema,
  coef: z.number().positive('Le coefficient doit être positif').max(100),
  teacherId: idSchema.optional(),
  /** Scientific or literary (P2-M19); absent = not chosen yet. */
  kind: subjectKindSchema.optional(),
});

export const teacherProfileSchema = z.strictObject({
  id: idSchema,
  name: nameSchema,
  subjectId: idSchema,
  expectations: z.array(z.string()),
  pitfalls: z.array(z.string()),
  methodNotes: z.string(),
  updatedAt: dateSchema,
});

export const FICHE_STATUSES = ['a_revoir', 'moyen', 'maitrise'] as const;
export const ficheStatusSchema = z.enum(FICHE_STATUSES);

/** A chapter: the complete course of one part of the program, with its own mastery status (V2.1). */
export const chapterSchema = z.strictObject({
  id: idSchema,
  subjectId: idSchema,
  /** Number in the year's progression (Ch1, Ch2…), for ordering. */
  number: z.number().int('Nombre entier attendu').min(0).max(99).optional(),
  title: nameSchema,
  /** First lesson of the chapter. */
  startDate: dateSchema.optional(),
  /** The whole course, in Markdown (formulas in LaTeX). */
  contentMd: z.string(),
  status: ficheStatusSchema,
  lastReviewedAt: dateSchema.optional(),
  /** Days when the chapter was checked as revised (P2-M17): « révisé N fois » is their number. */
  reviewedOn: z.array(dateSchema).optional(),
  /** Mastery level 0 to 4 entered by hand (P2-M19). The derived level 1 of a scientific subject is never stored. */
  level: levelSchema.optional(),
});

export const ficheSchema = z.strictObject({
  id: idSchema,
  subjectId: idSchema,
  title: nameSchema,
  courseDate: dateSchema,
  contentMd: z.string(),
  tags: z.array(z.string()),
  status: ficheStatusSchema,
  lastReviewedAt: dateSchema.optional(),
  /** Days when the fiche was checked as revised (P2-M17): « révisée N fois » is their number. */
  reviewedOn: z.array(dateSchema).optional(),
  /** Chapter this fiche belongs to (V2.1). */
  chapterId: idSchema.optional(),
});

/** `evaluation` (P2-M20): a small test in class (QCM, test out of 10). It is not counted as a DS (`EXAM_TYPES`). */
export const DEADLINE_TYPES = ['DS', 'composition', 'bac_blanc', 'evaluation', 'oral', 'autre'] as const;
export const deadlineTypeSchema = z.enum(DEADLINE_TYPES);
export const weightSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);

export const deadlineSchema = z.strictObject({
  id: idSchema,
  subjectId: idSchema,
  title: nameSchema,
  type: deadlineTypeSchema,
  date: dateSchema,
  startTime: timeSchema.optional(),
  durationMin: z.number().int().positive('La durée doit être positive').max(24 * 60).optional(),
  weight: weightSchema,
  ficheIds: z.array(idSchema),
  /** Chapters on the program (V2.1): when not empty, the revision is planned chapter by chapter. */
  chapterIds: z.array(idSchema).optional(),
});

export const weekdaySchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
  z.literal(7),
]);

export const busySlotSchema = z
  .strictObject({
    id: idSchema,
    weekday: weekdaySchema,
    start: timeSchema,
    end: timeSchema,
    kind: z.enum(['cours', 'sport', 'autre']),
    label: z.string(),
    subjectId: idSchema.optional(),
    /** Not during school holidays (e.g. the commute). Slots of kind `cours` always behave this way. */
    schoolDaysOnly: z.boolean().optional(),
    /** Only on even or odd weeks (see `Settings.referenceEvenWeek`). */
    weeks: z.enum(['paire', 'impaire']).optional(),
  })
  .refine((slot) => slot.start < slot.end, { message: 'La fin doit être après le début', path: ['end'] });

export const manualBlockSchema = z
  .strictObject({
    id: idSchema,
    date: dateSchema,
    start: timeSchema,
    end: timeSchema,
    label: z.string(),
  })
  .refine((block) => block.start < block.end, { message: 'La fin doit être après le début', path: ['end'] });

const minutesSchema = z.number().int('Nombre entier attendu').min(0).max(24 * 60);

export const settingsSchema = z
  .strictObject({
    dayStart: timeSchema,
    dayEnd: timeSchema,
    maxMinutesPerDayWeek: minutesSchema,
    maxMinutesPerDayWeekend: minutesSchema,
    sessionMinMin: minutesSchema.min(5, 'Au moins 5 minutes'),
    sessionMaxMin: minutesSchema.min(5, 'Au moins 5 minutes'),
    baseMinutesPerFiche: minutesSchema.min(5, 'Au moins 5 minutes'),
    lastExportAt: dateSchema.optional(),
    /** A day of a week known to be even; without it, the week of 2026-01-05 is the even reference. */
    referenceEvenWeek: dateSchema.optional(),
    /** Parity follows the ISO week number (aligned on `referenceEvenWeek`) instead of alternating every week. */
    parityByWeekNumber: z.boolean().optional(),
    // Planner preferences (P2-M6). All optional: without them, the planner behaves as before.
    /** Start of the planning window on Saturday and Sunday (`dayStart` when absent). */
    dayStartWeekend: timeSchema.optional(),
    /** Free minutes kept between two revision sessions. */
    breakMin: minutesSchema.max(120, '120 minutes au plus').optional(),
    /** Free minutes kept after each sport slot. */
    afterSportMin: minutesSchema.max(240, '240 minutes au plus').optional(),
    /** Sessions are placed in this window first, then anywhere else in the day. */
    preferredWindow: z
      .strictObject({ start: timeSchema, end: timeSchema })
      .refine((w) => w.start < w.end, { message: 'La fin doit être après le début', path: ['end'] })
      .optional(),
    /** Missed sessions (past and not done) of upcoming deadlines are planned again. */
    replanMissed: z.boolean().optional(),
  })
  .refine((s) => s.dayStart < s.dayEnd, { message: 'La fin de journée doit être après le début', path: ['dayEnd'] })
  .refine((s) => !s.dayStartWeekend || s.dayStartWeekend < s.dayEnd, {
    message: 'Le début du week-end doit être avant la fin de journée',
    path: ['dayStartWeekend'],
  })
  .refine((s) => s.sessionMinMin <= s.sessionMaxMin, {
    message: 'La durée maximale doit être supérieure ou égale à la durée minimale',
    path: ['sessionMaxMin'],
  });

export const revisionTaskSchema = z
  .strictObject({
    id: idSchema,
    deadlineId: idSchema,
    /** What is revised: a fiche, or (V2.1) a whole chapter. Exactly one of the two. */
    ficheId: idSchema.optional(),
    chapterId: idSchema.optional(),
    date: dateSchema,
    start: timeSchema,
    end: timeSchema,
    pass: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    done: z.boolean(),
    /** Placed by hand: regenerating the plan keeps it where it is. */
    pinned: z.boolean().optional(),
  })
  .refine((t) => (t.ficheId === undefined) !== (t.chapterId === undefined), {
    message: 'Une séance révise soit une fiche (ficheId), soit un chapitre (chapterId)',
    path: ['ficheId'],
  });

/** Change of one occurrence of a weekly slot: skipped that day, or moved to other hours that day. */
export const slotExceptionSchema = z
  .strictObject({
    id: idSchema,
    slotId: idSchema,
    date: dateSchema,
    action: z.enum(['skip', 'override']),
    start: timeSchema.optional(),
    end: timeSchema.optional(),
    label: z.string().optional(),
  })
  .refine((e) => e.action === 'skip' || (e.start !== undefined && e.end !== undefined && e.start < e.end), {
    message: 'Un horaire modifié a besoin d’un début et d’une fin (la fin après le début)',
    path: ['end'],
  });

/** School holidays, from `start` to `end` included. */
export const holidaySchema = z
  .strictObject({
    id: idSchema,
    label: nameSchema,
    start: dateSchema,
    end: dateSchema,
  })
  .refine((h) => h.start <= h.end, { message: 'La fin doit être le même jour ou après le début', path: ['end'] });

export const EVENT_CATEGORIES = ['perso', 'rdv', 'sortie', 'anniversaire', 'devoir', 'autre'] as const;
export const eventCategorySchema = z.enum(EVENT_CATEGORIES);

export const recurrenceSchema = z.strictObject({
  freq: z.enum(['weekly', 'monthly', 'yearly']),
  /** Last day of the repetition, included. */
  until: dateSchema.optional(),
});

/** Agenda entry: one-off or recurring, all day or timed. A homework is an event of category `devoir`. */
export const calendarEventSchema = z
  .strictObject({
    id: idSchema,
    title: nameSchema,
    date: dateSchema,
    start: timeSchema.optional(),
    end: timeSchema.optional(),
    category: eventCategorySchema,
    recurrence: recurrenceSchema.optional(),
    /** A timed event removes its time from the revision planning. */
    blocksRevision: z.boolean(),
    subjectId: idSchema.optional(),
    done: z.boolean().optional(),
    notes: z.string().max(5000, 'Texte trop long').optional(),
  })
  .refine((e) => e.end === undefined || e.start !== undefined, { message: 'Une heure de fin demande une heure de début', path: ['start'] })
  .refine((e) => e.start === undefined || e.end === undefined || e.start < e.end, {
    message: 'La fin doit être après le début',
    path: ['end'],
  })
  .refine((e) => !e.recurrence?.until || e.recurrence.until >= e.date, {
    message: 'La fin de la répétition doit être après la date',
    path: ['recurrence', 'until'],
  });

/** What happened during a day, written in the evening (« bilan du soir »). One entry per date. */
export const journalEntrySchema = z.strictObject({
  id: idSchema,
  date: dateSchema,
  text: z.string().max(20000, 'Texte trop long'),
});

export const STUDY_TYPES = ['cours', 'exercices', 'fiche', 'entrainement'] as const;
export const studyTypeSchema = z.enum(STUDY_TYPES);

/**
 * Time really spent revising (P2-M18), measured by the timer or entered by hand. `start` is stored (local
 * start time, kept for the record and the merge) but never shown: only durations are displayed.
 */
export const studySessionSchema = z
  .strictObject({
    id: idSchema,
    /** Local day of the start (`YYYY-MM-DD`): a session crossing midnight belongs to the day it started. */
    date: dateSchema,
    start: timeSchema,
    durationMin: z.number().int('Nombre entier attendu').min(1, 'Au moins 1 minute').max(24 * 60, '24 heures au plus'),
    subjectId: idSchema,
    /** What was revised, optional: a fiche or a chapter, never both. */
    ficheId: idSchema.optional(),
    chapterId: idSchema.optional(),
    type: studyTypeSchema,
    /** Level 0 to 4 of a practice exam (P2-M19), only for the type `entrainement`. */
    level: levelSchema.optional(),
    /** Free note about a practice exam (form, content), only for the type `entrainement`. */
    note: z.string().max(2000, 'Note trop longue (2 000 caractères au plus)').optional(),
  })
  .refine((s) => s.ficheId === undefined || s.chapterId === undefined, {
    message: 'Une session vise une fiche (ficheId) ou un chapitre (chapterId), pas les deux',
    path: ['chapterId'],
  })
  .refine((s) => s.type === 'entrainement' || (s.level === undefined && s.note === undefined), {
    message: 'Un niveau et une note ne se donnent qu’à un entraînement (type « entrainement »)',
    path: ['type'],
  });

export type Subject = z.infer<typeof subjectSchema>;
export type SubjectKind = z.infer<typeof subjectKindSchema>;
export type Level = z.infer<typeof levelSchema>;
export type TeacherProfile = z.infer<typeof teacherProfileSchema>;
export type FicheStatus = z.infer<typeof ficheStatusSchema>;
export type Fiche = z.infer<typeof ficheSchema>;
export type Chapter = z.infer<typeof chapterSchema>;
export type DeadlineType = z.infer<typeof deadlineTypeSchema>;
export type Weight = z.infer<typeof weightSchema>;
export type Deadline = z.infer<typeof deadlineSchema>;
export type Weekday = z.infer<typeof weekdaySchema>;
export type BusySlot = z.infer<typeof busySlotSchema>;
export type ManualBlock = z.infer<typeof manualBlockSchema>;
export type Settings = z.infer<typeof settingsSchema>;
export type RevisionTask = z.infer<typeof revisionTaskSchema>;
export type SlotException = z.infer<typeof slotExceptionSchema>;
export type Holiday = z.infer<typeof holidaySchema>;
export type EventCategory = z.infer<typeof eventCategorySchema>;
export type Recurrence = z.infer<typeof recurrenceSchema>;
export type CalendarEvent = z.infer<typeof calendarEventSchema>;
export type JournalEntry = z.infer<typeof journalEntrySchema>;
export type StudyType = z.infer<typeof studyTypeSchema>;
export type StudySession = z.infer<typeof studySessionSchema>;

export const DEFAULT_SETTINGS: Settings = {
  dayStart: '07:30',
  dayEnd: '21:30',
  maxMinutesPerDayWeek: 120,
  maxMinutesPerDayWeekend: 240,
  sessionMinMin: 20,
  sessionMaxMin: 45,
  baseMinutesPerFiche: 30,
};

/** Technical path of a field, e.g. `fiches[2].courseDate`. */
export function formatPath(path: readonly PropertyKey[]): string {
  return path
    .map((part, index) => (typeof part === 'number' ? `[${part}]` : `${index === 0 ? '' : '.'}${String(part)}`))
    .join('');
}

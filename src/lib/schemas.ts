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

/** Local date and time without a time zone, e.g. `2027-01-14T23:10`. */
const localDateTimeSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/, 'Date et heure attendues au format AAAA-MM-JJTHH:mm')
  .refine((value) => isRealDate(value.slice(0, 10)), 'Date inexistante');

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

/** Longest question and answer of a card (P2-M28): one idea, read in a few seconds on a phone. */
export const MAX_CARD_FRONT = 600;
export const MAX_CARD_BACK = 1500;
/** Last step of the spacing scale (« acquise », see src/features/cards/spacing.ts). */
export const MAX_CARD_STEP = 6;

/** Never trimmed: a formula broken by a single backslash can start with a form feed, which must stay detectable. */
const cardText = (empty: string, tooLong: string, max: number) => z.string().max(max, tooLong).refine((text) => text.trim() !== '', empty);

const countSchema = z.number().int('Nombre entier attendu').min(0, 'Pas de nombre négatif').max(100_000);

/** Learning state of a card (P2-M28): one object, always written and merged as a whole. */
export const cardReviewSchema = z.strictObject({
  /** Step on the fixed spacing scale, 0 to 6. */
  step: z.number().int('Nombre entier attendu').min(0).max(MAX_CARD_STEP),
  /** Next day the card is due, and last day it was answered. */
  dueOn: dateSchema,
  lastOn: dateSchema,
  /** Days with an answer, and how many of them were « Pas su ». */
  count: countSchema,
  lapses: countSchema,
});

/** A flashcard (P2-M28): written by Claude from a fiche, or by hand. */
export const cardSchema = z
  .strictObject({
    id: idSchema,
    subjectId: idSchema,
    /** Where it comes from: a fiche (the card then belongs to the fiche's chapter), or a chapter alone. */
    ficheId: idSchema.optional(),
    chapterId: idSchema.optional(),
    /** Short Markdown, with formulas. */
    front: cardText('La question est vide', `Question trop longue (${MAX_CARD_FRONT} caractères au plus)`, MAX_CARD_FRONT),
    back: cardText('La réponse est vide', `Réponse trop longue (${MAX_CARD_BACK} caractères au plus)`, MAX_CARD_BACK),
    /** Set aside by the student: never proposed. */
    suspended: z.boolean().optional(),
    /** Absent = never seen. */
    review: cardReviewSchema.optional(),
  })
  .refine((c) => c.ficheId === undefined || c.chapterId === undefined, {
    message: 'Une carte de fiche prend le chapitre de sa fiche : ne donne pas chapterId avec ficheId',
    path: ['chapterId'],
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
    /**
     * The « Cycle et suivi » module (grades, sleep, screen time, P2-M10) is shown. Absent or false: hidden
     * everywhere. Stored with the account's document, so it follows the account, not the device.
     */
    cycleTracking: z.boolean().optional(),
    /** First name used by the greeting (P2-M30): follows the account, was kept per device before. */
    firstName: z.string().trim().min(1, 'Champ obligatoire').max(30, 'Prénom trop long (30 caractères au plus)').optional(),
    /** « Je vais dormir » was pressed at this local time (P2-M30) and the night is still open. Shared by all the devices. */
    nightStartedAt: localDateTimeSchema.optional(),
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

/** `cartes` (P2-M28): time spent on flashcards. */
export const STUDY_TYPES = ['cours', 'exercices', 'fiche', 'entrainement', 'cartes'] as const;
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
    /** Time counted by itself while reading or answering cards (P2-M28), never by the timer. */
    auto: z.boolean().optional(),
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

/**
 * The student's own profile in a subject (P2-M23), next to the teacher's: one per subject, with the id
 * `profil-<subjectId>` ({@link studentProfileId}) so that two devices creating it never make two.
 */
export const studentProfileSchema = z.strictObject({
  id: idSchema,
  subjectId: idSchema,
  strengths: z.array(z.string().max(500, 'Texte trop long')).max(50, '50 points au plus'),
  weaknesses: z.array(z.string().max(500, 'Texte trop long')).max(50, '50 points au plus'),
  /** Free notes, in Markdown. */
  notesMd: z.string().max(20000, 'Texte trop long'),
  updatedAt: dateSchema,
});

/** Id of the student profile of a subject (deterministic: one per subject, merged by id). */
export function studentProfileId(subjectId: string): string {
  return `profil-${subjectId}`.slice(0, 160);
}

/**
 * Kind of scanned paper (P2-M23): a graded test of the student (`copie`), a practice exam done and corrected
 * (`entrainement`), or a reference copy of a very good student (`reference`, shown in the teacher's profile, anonymized).
 */
export const COPY_KINDS = ['copie', 'entrainement', 'reference'] as const;
export const copyKindSchema = z.enum(COPY_KINDS);

/** Files accepted on the server (photos are turned into JPEG in the browser before they are sent). */
export const FILE_TYPES = ['image/jpeg', 'image/png', 'application/pdf'] as const;
export const fileTypeSchema = z.enum(FILE_TYPES);
/** Largest file accepted, same value as the bucket of docs/supabase/002-copies-storage.sql. */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_FILES_PER_COPY = 20;

/** Safe segment of a file path: letters, digits, dot, dash, underscore; never « . » or « .. ». */
const PATH_SEGMENT = '[A-Za-z0-9_-][A-Za-z0-9._-]{0,119}';

/**
 * Reference to a file stored online (P2-M23): never its content. `path` is `<folder>/<file>` inside the
 * account's own folder of the bucket (the account id is added when the file is read, never stored).
 */
export const fileRefSchema = z.strictObject({
  path: z.string().regex(new RegExp(`^${PATH_SEGMENT}/${PATH_SEGMENT}$`), 'Chemin de fichier invalide'),
  /** Name of the file when it was chosen (shown only). */
  name: z.string().trim().min(1, 'Champ obligatoire').max(200, 'Texte trop long'),
  type: fileTypeSchema,
  /** Size in bytes, as sent. */
  size: z.number().int('Nombre entier attendu').min(1).max(MAX_FILE_BYTES, 'Fichier trop gros (10 Mo au plus)'),
  /** A small preview exists next to the file (`<path without extension>.thumb.jpg`). */
  thumb: z.literal(true).optional(),
});

/** A grade on a scale, e.g. 14.5 out of 20 (P2-M23): recorded only, averages come with P2-M10. */
export const gradeSchema = z
  .strictObject({
    value: z.number().min(0, 'La note ne peut pas être négative').max(1000),
    outOf: z.number().positive('Le barème doit être positif').max(1000),
  })
  .refine((g) => g.value <= g.outOf, { message: 'La note dépasse le barème', path: ['value'] });

export const copySchema = z
  .strictObject({
    id: idSchema,
    subjectId: idSchema,
    kind: copyKindSchema,
    title: nameSchema,
    /** Day of the test (or of the practice exam). */
    date: dateSchema,
    grade: gradeSchema.optional(),
    /** Coefficient of the grade (absent = 1), for the averages of P2-M10. */
    coef: z.number().positive('Le coefficient doit être positif').max(100).optional(),
    /** The deadline (DS, evaluation…) this copy comes from. */
    deadlineId: idSchema.optional(),
    chapterIds: z.array(idSchema).optional(),
    /** Analysis in Markdown (for a reference copy: what it does well, what to take from it). */
    analysisMd: z.string().max(20000, 'Texte trop long'),
    files: z.array(fileRefSchema).max(MAX_FILES_PER_COPY, `${MAX_FILES_PER_COPY} fichiers au plus`).optional(),
    /** A reference copy: the student confirmed the name was hidden before sending its files. */
    anonymized: z.literal(true).optional(),
  })
  .refine((c) => new Set((c.files ?? []).map((f) => f.path)).size === (c.files ?? []).length, {
    message: 'Le même fichier apparaît deux fois',
    path: ['files'],
  })
  .refine((c) => c.kind !== 'reference' || !c.files?.length || c.anonymized === true, {
    message: 'Une copie de référence avec des fichiers doit être anonymisée (anonymized: true)',
    path: ['anonymized'],
  });

/**
 * A grade entered in the « Cycle et suivi » module (P2-M10). Graded copies (P2-M23) count too, without being
 * entered again: a grade lives in one place only (`gradeItems` in src/features/tracking/tracking.ts).
 */
export const gradeEntrySchema = z.strictObject({
  id: idSchema,
  subjectId: idSchema,
  /** Day of the test. */
  date: dateSchema,
  title: z.string().trim().max(200, 'Texte trop long').optional(),
  grade: gradeSchema,
  /** Coefficient of the grade (absent = 1). */
  coef: z.number().positive('Le coefficient doit être positif').max(100).optional(),
  /** The past deadline (DS, composition, evaluation…) this grade comes from. */
  deadlineId: idSchema.optional(),
});

/** Longest night accepted (a longer one is almost always a mistyped time). */
export const MAX_SLEEP_MIN = 16 * 60;

/** Minutes between going to bed and getting up; a night that crosses midnight is handled (23:30 → 07:00 = 450). */
export function sleepMinutes(bedtime: string, wakeTime: string): number {
  const toMin = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  return (toMin(wakeTime) - toMin(bedtime) + 24 * 60) % (24 * 60);
}

export const SLEEP_QUALITIES = [1, 2, 3, 4, 5] as const;
/** The same five steps for the intensity of a training and for the mood (P2-M30). */
export const RATINGS = SLEEP_QUALITIES;
const ratingSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]);

/**
 * One night of sleep (P2-M10), entered by hand. `date` is the day of the wake-up (the night of the 1st to the
 * 2nd is dated the 2nd) and the id is fixed per day (`sommeil-<date>`): a night is corrected, never doubled.
 */
export const sleepLogSchema = z
  .strictObject({
    id: idSchema,
    date: dateSchema,
    bedtime: timeSchema,
    wakeTime: timeSchema,
    /** 1 (very bad) to 5 (very good); absent = not rated. */
    quality: ratingSchema.optional(),
    /** « Je ne sais plus » (P2-M30): an average, never counted in an average, a goal or a crossing. */
    estimated: z.literal(true).optional(),
  })
  .refine((log) => sleepMinutes(log.bedtime, log.wakeTime) > 0, {
    message: 'Le coucher et le lever ne peuvent pas être à la même heure',
    path: ['wakeTime'],
  })
  .refine((log) => sleepMinutes(log.bedtime, log.wakeTime) <= MAX_SLEEP_MIN, {
    message: 'Nuit de plus de 16 heures : vérifie les heures de coucher et de lever',
    path: ['wakeTime'],
  });

/** Screen time of one day (P2-M10), read in the phone's settings and entered by hand; id fixed per day (`ecran-<date>`). */
export const screenTimeLogSchema = z.strictObject({
  id: idSchema,
  date: dateSchema,
  minutes: z.number().int('Nombre entier de minutes attendu').min(0, 'Pas de durée négative').max(24 * 60, '24 heures au plus'),
  /** Most used app that day, optional. */
  topApp: z.string().trim().max(60, 'Nom trop long (60 caractères au plus)').optional(),
  /** « Je ne sais plus » (P2-M30): an average, never counted in an average, a goal or a crossing. */
  estimated: z.literal(true).optional(),
});

export const HABIT_MOMENTS = ['reveil', 'journee', 'retour', 'soir', 'objectif'] as const;
export const HABIT_AUTOS = ['ecran', 'sport', 'coucher', 'cours'] as const;
export const HABIT_ICONS = [
  'bed',
  'apple',
  'sparkles',
  'cookie',
  'notebook',
  'book-check',
  'dumbbell',
  'smartphone',
  'moon',
  'droplets',
  'footprints',
  'book',
  'music',
  'brush',
  'backpack',
  'heart',
] as const;

/**
 * One habit of the list (P2-M30). A change of goal never rewrites the past: the old version gets `until` and a
 * new one starts (`<id>-<date>`). The day's habits are those whose `from`/`until` hold the day.
 */
export const habitSchema = z
  .strictObject({
    id: idSchema,
    name: z.string().trim().min(1, 'Champ obligatoire').max(60, 'Nom trop long (60 caractères au plus)'),
    /** An icon this version does not know (newer backup) becomes the default one. */
    icon: z.enum(HABIT_ICONS).catch('sparkles'),
    moment: z.enum(HABIT_MOMENTS),
    /** Place in its moment. */
    order: z.number().int('Nombre entier attendu').min(0, 'Pas de nombre négatif'),
    /** Counts when done, never missed. */
    bonus: z.literal(true).optional(),
    /** Checked by itself from the other data; never written in `habitDays` (except `cours`, also by hand). */
    auto: z.enum(HABIT_AUTOS).optional(),
    /** Minutes of screen time (`ecran`) or bedtime `HH:mm` (`coucher`). */
    target: z.union([z.number().int('Nombre entier de minutes attendu').min(1, 'Au moins 1 minute').max(24 * 60, '24 heures au plus'), timeSchema]).optional(),
    /** Absent = every day. */
    weekdays: z.array(weekdaySchema).min(1, 'Au moins un jour').max(7, 'Un jour n’apparaît qu’une fois').optional(),
    /** First day counted. */
    from: dateSchema,
    /** Last day counted (habit stopped). */
    until: dateSchema.optional(),
  })
  .refine((h) => (h.auto === 'ecran' ? typeof h.target === 'number' : h.auto === 'coucher' ? typeof h.target === 'string' : h.target === undefined), {
    message: 'Objectif attendu en minutes pour l’écran, en HH:mm pour le coucher, absent ailleurs',
    path: ['target'],
  })
  .refine((h) => !h.weekdays || new Set(h.weekdays).size === h.weekdays.length, { message: 'Un jour n’apparaît qu’une fois', path: ['weekdays'] });

/** Checks made by hand on one day (P2-M30); id fixed per day (`habitudes-<date>`). A day without any check has no entry. */
export const habitDaySchema = z
  .strictObject({
    id: idSchema,
    date: dateSchema,
    done: z.array(idSchema),
    /** « Pas aujourd’hui »: out of that day's total. */
    skipped: z.array(idSchema).optional(),
  })
  .refine((day) => !day.skipped?.some((id) => day.done.includes(id)), { message: 'Une habitude ne peut pas être faite et mise de côté le même jour', path: ['skipped'] });

export const TRAINING_KINDS = ['gym', 'salle', 'autre'] as const;

/** One training session (P2-M30), private; several a day are possible (`sport-<date>-<kind>`, then `-2`). */
export const trainingLogSchema = z
  .strictObject({
    id: idSchema,
    date: dateSchema,
    kind: z.enum(TRAINING_KINDS),
    /** What « autre » was. */
    label: z.string().trim().min(1, 'Champ obligatoire').max(40, 'Texte trop long (40 caractères au plus)').optional(),
    durationMin: z.number().int('Nombre entier de minutes attendu').min(1, 'Au moins 1 minute').max(600, '10 heures au plus').optional(),
    /** 1 (very easy) to 5 (very hard). */
    intensity: ratingSchema.optional(),
  })
  .refine((log) => log.label === undefined || log.kind === 'autre', { message: 'Un libellé ne se donne que pour « autre »', path: ['label'] });

/** How the day felt (P2-M30), private; one per day (`ressenti-<date>`), 1 (very low) to 5 (very good). */
export const moodLogSchema = z
  .strictObject({ id: idSchema, date: dateSchema, body: ratingSchema.optional(), mind: ratingSchema.optional() })
  .refine((log) => log.body !== undefined || log.mind !== undefined, { message: 'Donne au moins une des deux notes', path: ['body'] });

export type Subject = z.infer<typeof subjectSchema>;
export type SubjectKind = z.infer<typeof subjectKindSchema>;
export type Level = z.infer<typeof levelSchema>;
export type TeacherProfile = z.infer<typeof teacherProfileSchema>;
export type FicheStatus = z.infer<typeof ficheStatusSchema>;
export type Fiche = z.infer<typeof ficheSchema>;
export type Chapter = z.infer<typeof chapterSchema>;
export type CardReview = z.infer<typeof cardReviewSchema>;
export type Flashcard = z.infer<typeof cardSchema>;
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
export type StudentProfile = z.infer<typeof studentProfileSchema>;
export type CopyKind = z.infer<typeof copyKindSchema>;
export type FileType = z.infer<typeof fileTypeSchema>;
export type FileRef = z.infer<typeof fileRefSchema>;
export type Grade = z.infer<typeof gradeSchema>;
export type Copy = z.infer<typeof copySchema>;
export type GradeEntry = z.infer<typeof gradeEntrySchema>;
export type SleepQuality = (typeof SLEEP_QUALITIES)[number];
export type SleepLog = z.infer<typeof sleepLogSchema>;
export type ScreenTimeLog = z.infer<typeof screenTimeLogSchema>;
export type Habit = z.infer<typeof habitSchema>;
export type HabitMoment = Habit['moment'];
export type HabitIcon = Habit['icon'];
export type HabitDay = z.infer<typeof habitDaySchema>;
export type TrainingLog = z.infer<typeof trainingLogSchema>;
export type TrainingKind = TrainingLog['kind'];
export type MoodLog = z.infer<typeof moodLogSchema>;
export type Rating = z.infer<typeof ratingSchema>;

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

// Import / export format (SPEC §7): the "contract" with the Claude chat. Pure functions, no React.
import { z } from 'zod';
import {
  busySlotSchema,
  calendarEventSchema,
  cardSchema,
  chapterSchema,
  copySchema,
  deadlineSchema,
  ficheSchema,
  formatPath,
  gradeEntrySchema,
  habitDaySchema,
  habitSchema,
  holidaySchema,
  journalEntrySchema,
  manualBlockSchema,
  moodLogSchema,
  revisionTaskSchema,
  screenTimeLogSchema,
  settingsSchema,
  slotExceptionSchema,
  sleepLogSchema,
  studentProfileSchema,
  studySessionSchema,
  subjectSchema,
  teacherProfileSchema,
  trainingLogSchema,
  type Chapter,
  type Copy,
  type Fiche,
  type Flashcard,
} from '../../lib/schemas';
import { formatShortDate } from '../../lib/dates';
import { COLLECTION_KEYS, type AppData, type CollectionKey } from '../../store/data';
import { migrate } from '../../store/migrations';
import { upsertById, upsertTeacher } from '../../store/operations';

export const IMPORT_FORMAT = 'dashboard-import';
export const IMPORT_VERSION = 1;
/** Same order of size as the browser storage (about 5 MB): a full backup must always fit. */
export const MAX_IMPORT_BYTES = 5_000_000;

export const importPayloadSchema = z
  .strictObject({
    format: z.literal(IMPORT_FORMAT, { message: `Le champ doit valoir "${IMPORT_FORMAT}"` }),
    version: z.literal(IMPORT_VERSION, { message: `Version ${IMPORT_VERSION} attendue` }),
    createdAt: z.string().optional(),
    subjects: z.array(subjectSchema).optional(),
    teachers: z.array(teacherProfileSchema).optional(),
    chapters: z.array(chapterSchema).optional(),
    fiches: z.array(ficheSchema).optional(),
    cards: z.array(cardSchema).optional(),
    deadlines: z.array(deadlineSchema).optional(),
    busySlots: z.array(busySlotSchema).optional(),
    manualBlocks: z.array(manualBlockSchema).optional(),
    revisionTasks: z.array(revisionTaskSchema).optional(),
    slotExceptions: z.array(slotExceptionSchema).optional(),
    holidays: z.array(holidaySchema).optional(),
    events: z.array(calendarEventSchema).optional(),
    journal: z.array(journalEntrySchema).optional(),
    studySessions: z.array(studySessionSchema).optional(),
    studentProfiles: z.array(studentProfileSchema).optional(),
    copies: z.array(copySchema).optional(),
    // « Cycle et suivi » (P2-M10): kept by backups; the Claude connector refuses to write them.
    grades: z.array(gradeEntrySchema).optional(),
    sleepLogs: z.array(sleepLogSchema).optional(),
    screenTimeLogs: z.array(screenTimeLogSchema).optional(),
    // Daily life (P2-M30): kept by backups; the Claude connector reads the habits and writes none of these.
    habits: z.array(habitSchema).optional(),
    habitDays: z.array(habitDaySchema).optional(),
    trainingLogs: z.array(trainingLogSchema).optional(),
    moodLogs: z.array(moodLogSchema).optional(),
    settings: settingsSchema.optional(),
  })
  .superRefine((payload, ctx) => {
    for (const key of COLLECTION_KEYS) {
      const seen = new Set<string>();
      (payload[key] ?? []).forEach((item, index) => {
        if (seen.has(item.id)) {
          ctx.addIssue({ code: 'custom', path: [key, index, 'id'], message: `Identifiant en double : « ${item.id} »` });
        }
        seen.add(item.id);
      });
    }
    // One student profile per subject (P2-M23).
    const profiled = new Set<string>();
    (payload.studentProfiles ?? []).forEach((profile, index) => {
      if (profiled.has(profile.subjectId)) {
        ctx.addIssue({ code: 'custom', path: ['studentProfiles', index, 'subjectId'], message: `Un seul profil par matière : « ${profile.subjectId} » en a déjà un` });
      }
      profiled.add(profile.subjectId);
    });
    // One night, one screen time (P2-M10), one list of checks and one mood (P2-M30) per day.
    for (const key of ['sleepLogs', 'screenTimeLogs', 'habitDays', 'moodLogs'] as const) {
      const days = new Set<string>();
      (payload[key] ?? []).forEach((entry, index) => {
        if (days.has(entry.date)) ctx.addIssue({ code: 'custom', path: [key, index, 'date'], message: `Un seul relevé par jour : le ${entry.date} en a déjà un` });
        days.add(entry.date);
      });
    }
  });

export type ImportPayload = z.infer<typeof importPayloadSchema>;

export type ParseResult = { ok: true; payload: ImportPayload } | { ok: false; errors: string[] };

/**
 * Pulls the JSON object out of what was pasted: the content of a ``` code block when there is one
 * (a chat answer), otherwise everything from the first "{" to the last "}".
 */
export function extractJson(text: string): string {
  // The closing fence must start a line: "```" inside a JSON string (fiche with code) never does.
  const fenced = /```[\w-]*[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*```/.exec(text);
  if (fenced) return fenced[1].trim();
  const BYTE_ORDER_MARK = 0xfeff;
  const trimmed = (text.charCodeAt(0) === BYTE_ORDER_MARK ? text.slice(1) : text).trim();
  if (trimmed.startsWith('{')) return trimmed;
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  return start !== -1 && end > start ? trimmed.slice(start, end + 1) : trimmed;
}

const TRUNCATED_MESSAGE = 'JSON incomplet : le bloc semble coupé à la fin (accolade ou crochet manquant). Recopie-le en entier.';

/** More `{` / `[` opened than closed outside strings: the block was cut before its end. */
function hasUnclosedBrackets(source: string): boolean {
  let depth = 0;
  let inString = false;
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (inString) {
      if (char === '\\') index += 1;
      else if (char === '"') inString = false;
    } else if (char === '"') inString = true;
    else if (char === '{' || char === '[') depth += 1;
    else if (char === '}' || char === ']') depth -= 1;
  }
  return depth > 0 || inString;
}

/** French explanation of a JSON syntax error, with the line and column when the browser gives them. */
function describeJsonError(error: unknown, source: string, text = source): string {
  const message = error instanceof Error ? error.message : String(error);
  // An opening ``` fence without its closing one also means the chat answer was cut.
  const openFenceOnly = /```[\w-]*[ \t]*\r?\n/.test(text) && !/\r?\n[ \t]*```/.test(text);
  if (/end of (json )?(input|data)/i.test(message) || openFenceOnly || hasUnclosedBrackets(source)) {
    return TRUNCATED_MESSAGE;
  }
  let line: number | undefined;
  let column: number | undefined;
  const lineColumn = /line (\d+) column (\d+)/i.exec(message);
  const position = /position (\d+)/i.exec(message);
  if (lineColumn) {
    line = Number(lineColumn[1]);
    column = Number(lineColumn[2]);
  } else if (position) {
    const before = source.slice(0, Number(position[1]));
    line = before.split('\n').length;
    column = before.length - before.lastIndexOf('\n');
  }
  const where = line !== undefined ? ` à la ligne ${line}, colonne ${column}` : '';
  // « \underline » or « \vec » written with a single backslash: invalid JSON escape.
  if (/unicode|escape/i.test(message)) {
    return `JSON invalide${where} : un antislash n’est pas doublé. Dans le bloc, chaque \\ d’une formule s’écrit \\\\ (par exemple \\\\frac).`;
  }
  return `JSON invalide${where} : vérifie les virgules, les guillemets et les accolades à cet endroit.`;
}

/**
 * True when a text holds a LaTeX command broken by a single backslash in the JSON block: « \frac »
 * becomes a form feed + « rac », « \beta » a backspace, « \times » a tab + « imes », and so on.
 */
export function hasBrokenFormula(text: string): boolean {
  return (
    text.includes('\u0008') ||
    text.includes('\u000c') ||
    /\t(?:imes|heta|ext|an\b|au\b|ilde|riangle|o\b|op\b)/.test(text) ||
    /\r(?:ight|ho\b|angle|Vert|vert|floor|ceil)/.test(text) ||
    /\n(?:abla|eq\b|eg\b|otin|u\b|ewline)/.test(text)
  );
}

const ITEM_LABELS: Record<CollectionKey, string> = {
  subjects: 'Matière',
  teachers: 'Profil de prof',
  chapters: 'Chapitre',
  fiches: 'Fiche',
  cards: 'Carte',
  deadlines: 'Échéance',
  busySlots: 'Créneau',
  manualBlocks: 'Indisponibilité',
  revisionTasks: 'Tâche de révision',
  slotExceptions: 'Exception de créneau',
  holidays: 'Vacances',
  events: 'Événement',
  journal: 'Note du journal',
  studySessions: 'Session de révision',
  studentProfiles: 'Mon profil',
  copies: 'Copie',
  grades: 'Note',
  sleepLogs: 'Nuit',
  screenTimeLogs: 'Temps d’écran',
  habits: 'Habitude',
  habitDays: 'Journée d’habitudes',
  trainingLogs: 'Entraînement',
  moodLogs: 'Ressenti',
};

const FIELD_LABELS: Record<string, string> = {
  id: 'identifiant',
  name: 'nom',
  title: 'titre',
  color: 'couleur',
  coef: 'coefficient',
  teacherId: 'profil de prof (teacherId)',
  subjectId: 'matière (subjectId)',
  expectations: "ce qu'il valorise",
  pitfalls: "ce qu'il sanctionne",
  methodNotes: 'notes de méthode',
  updatedAt: 'date de mise à jour',
  courseDate: 'date du cours',
  contentMd: 'contenu',
  tags: 'mots-clés',
  status: 'statut',
  lastReviewedAt: 'dernière révision',
  reviewedOn: 'jours de révision',
  type: 'type',
  date: 'date',
  startTime: 'heure de début',
  durationMin: 'durée en minutes',
  weight: 'importance',
  ficheIds: 'fiches du périmètre (ficheIds)',
  chapterIds: 'chapitres au programme (chapterIds)',
  chapterId: 'chapitre (chapterId)',
  number: 'numéro',
  startDate: 'date de début',
  weekday: 'jour',
  start: 'début',
  end: 'fin',
  kind: 'type',
  level: 'niveau',
  note: 'note',
  label: 'libellé',
  deadlineId: 'échéance (deadlineId)',
  ficheId: 'fiche (ficheId)',
  pass: 'passe',
  done: 'faite',
  dayStart: 'début de journée',
  dayEnd: 'fin de journée',
  maxMinutesPerDayWeek: 'révision max. en semaine',
  maxMinutesPerDayWeekend: 'révision max. le week-end',
  sessionMinMin: 'séance minimale',
  sessionMaxMin: 'séance maximale',
  baseMinutesPerFiche: 'temps de base par fiche',
  lastExportAt: 'dernier export',
  strengths: 'points forts',
  weaknesses: 'points faibles',
  notesMd: 'notes',
  grade: 'note',
  value: 'note obtenue',
  outOf: 'barème',
  analysisMd: 'analyse',
  files: 'fichiers',
  path: 'chemin',
  size: 'taille',
  thumb: 'miniature',
  anonymized: 'anonymisée',
  bedtime: 'heure de coucher',
  wakeTime: 'heure de lever',
  quality: 'qualité',
  minutes: 'minutes',
  topApp: 'application la plus utilisée',
  front: 'question',
  back: 'réponse',
  suspended: 'mise de côté',
  review: 'avancement',
  step: 'étape',
  dueOn: 'prochaine date',
  lastOn: 'dernière réponse',
  count: 'nombre de réponses',
  lapses: 'nombre d’oublis',
  auto: 'automatique',
  icon: 'icône',
  moment: 'moment',
  order: 'place',
  bonus: 'bonus',
  target: 'objectif',
  weekdays: 'jours',
  from: 'premier jour',
  until: 'dernier jour',
  skipped: 'pas ce jour-là',
  estimated: 'estimé',
  intensity: 'intensité',
  body: 'physique',
  mind: 'mental',
  firstName: 'prénom',
  nightStartedAt: 'nuit commencée',
};

function isCollectionKey(value: unknown): value is CollectionKey {
  return typeof value === 'string' && (COLLECTION_KEYS as readonly string[]).includes(value);
}

/** A short name for a raw (possibly invalid) item: its title, name, label, question (card) or id. */
function rawItemName(raw: unknown): string | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const record = raw as Record<string, unknown>;
  const name = [record.title, record.name, record.label, record.front, record.id].find((v) => typeof v === 'string' && v.trim());
  if (typeof name !== 'string') return undefined;
  return name.length > 40 ? `${name.slice(0, 39)}…` : name;
}

/** Human description of where an error is, e.g. "Fiche n°2 « Japon » › date du cours". */
export function describeIssuePath(path: readonly PropertyKey[], json: unknown): string {
  if (path.length === 0) return 'Bloc JSON';
  const [first, second] = path;
  const parts: string[] = [];
  let rest: readonly PropertyKey[];
  if (isCollectionKey(first) && typeof second === 'number') {
    const raw = (json as Record<string, unknown[] | undefined> | null)?.[first]?.[second];
    const name = rawItemName(raw);
    parts.push(`${ITEM_LABELS[first]} n°${second + 1}${name ? ` « ${name} »` : ''}`);
    rest = path.slice(2);
  } else if (isCollectionKey(first)) {
    parts.push(`Liste « ${first} »`);
    rest = path.slice(1);
  } else if (first === 'settings') {
    parts.push('Paramètres');
    rest = path.slice(1);
  } else {
    parts.push(`Champ « ${String(first)} »`);
    rest = path.slice(1);
  }
  for (const part of rest) parts.push(typeof part === 'number' ? `n°${part + 1}` : (FIELD_LABELS[String(part)] ?? String(part)));
  return parts.join(' › ');
}

/** One clear French message per problem, with the technical path in parentheses for Claude. */
export function formatImportIssues(error: z.ZodError, json: unknown): string[] {
  return error.issues.map((issue) => {
    const technical = issue.path.length > 1 ? ` (${formatPath(issue.path)})` : '';
    return `${describeIssuePath(issue.path, json)} : ${issue.message}${technical}`;
  });
}

/**
 * A raw copy of the app storage (`{ state, version }`, like the copy taken before a migration)
 * becomes a full backup in the import format; anything else is returned unchanged.
 */
function fromStoredCopy(json: unknown): unknown {
  if (typeof json !== 'object' || json === null || 'format' in json) return json;
  const { state, version } = json as { state?: unknown; version?: unknown };
  if (typeof state !== 'object' || state === null || typeof version !== 'number') return json;
  const { planMeta: _planMeta, ...data } = migrate(state, version);
  void _planMeta;
  const { createdAt: _createdAt, ...payload } = buildExport(data, '');
  void _createdAt;
  return payload;
}

/** Parses and validates pasted text or a file: size, JSON syntax, strict schema. */
export function parseImport(text: string): ParseResult {
  if (new TextEncoder().encode(text).length > MAX_IMPORT_BYTES) {
    return { ok: false, errors: ['Bloc trop volumineux (5 Mo maximum).'] };
  }
  const source = extractJson(text);
  if (!source) return { ok: false, errors: ['Le bloc est vide.'] };
  let json: unknown;
  try {
    json = JSON.parse(source);
  } catch (error) {
    return { ok: false, errors: [describeJsonError(error, source, text)] };
  }
  json = fromStoredCopy(json);
  const result = importPayloadSchema.safeParse(json);
  if (!result.success) return { ok: false, errors: formatImportIssues(result.error, json) };
  return { ok: true, payload: result.data };
}

export type ApplyOptions = {
  /** Keep the status and last review date of fiches that already exist, and the state of the cards (default: replace them). */
  keepProgress?: boolean;
};

function withProgressOf<T extends Fiche | Chapter>(incoming: T, existing: T): T {
  const { lastReviewedAt: _ignored, reviewedOn: _days, ...rest } = incoming;
  void _ignored;
  void _days;
  // The level entered by hand (P2-M19, chapters only) is progress too: the existing one wins, an incoming one only fills a gap.
  const { level: incomingLevel, ...withoutLevel } = rest as typeof rest & { level?: number };
  const level = (existing as { level?: number }).level ?? incomingLevel;
  return {
    ...withoutLevel,
    ...(level !== undefined ? { level } : {}),
    status: existing.status,
    ...(existing.lastReviewedAt ? { lastReviewedAt: existing.lastReviewedAt } : {}),
    ...(existing.reviewedOn ? { reviewedOn: existing.reviewedOn } : {}),
  } as T;
}

/** A rewritten card (P2-M28) keeps its learning state and whether it was set aside: only its text and its origin change. */
function withCardStateOf(incoming: Flashcard, existing: Flashcard): Flashcard {
  const { review: _review, suspended: _suspended, ...rest } = incoming;
  void _review;
  void _suspended;
  return {
    ...rest,
    ...(existing.suspended !== undefined ? { suspended: existing.suspended } : {}),
    ...(existing.review ? { review: existing.review } : {}),
  };
}

/** A card always has the subject of its fiche, or of its chapter (P2-M28), e.g. after the fiche moved to another subject. */
export function alignCardSubjects(cards: Flashcard[], fiches: readonly Fiche[], chapters: readonly Chapter[]): Flashcard[] {
  const byFiche = new Map(fiches.map((f) => [f.id, f.subjectId]));
  const byChapter = new Map(chapters.map((c) => [c.id, c.subjectId]));
  const expected = (card: Flashcard): string =>
    (card.ficheId !== undefined ? byFiche.get(card.ficheId) : card.chapterId !== undefined ? byChapter.get(card.chapterId) : undefined) ?? card.subjectId;
  if (cards.every((card) => expected(card) === card.subjectId)) return cards;
  return cards.map((card) => (expected(card) === card.subjectId ? card : { ...card, subjectId: expected(card) }));
}

/**
 * The files of a copy are sent from the app only (P2-M23): an imported copy that does not list them (an
 * analysis written by Claude) keeps the files and the anonymity confirmation it already has.
 */
function withFilesOf(incoming: Copy, existing: Copy): Copy {
  const files = incoming.files ?? existing.files;
  const anonymized = incoming.anonymized ?? existing.anonymized;
  return { ...incoming, ...(files ? { files } : {}), ...(anonymized ? { anonymized } : {}) };
}

/** Upserts every item of the payload by id. Never deletes anything. */
export function applyImport(data: AppData, payload: ImportPayload, options: ApplyOptions = {}): AppData {
  let next: AppData = { ...data };
  for (const subject of payload.subjects ?? []) {
    const existing = next.subjects.find((s) => s.id === subject.id);
    const teacherId = subject.teacherId ?? existing?.teacherId;
    // The kind of subject (P2-M19) is chosen in the app: an import that does not mention it keeps it.
    const kind = subject.kind ?? existing?.kind;
    next.subjects = upsertById(next.subjects, { ...subject, ...(teacherId ? { teacherId } : {}), ...(kind ? { kind } : {}) });
  }
  for (const teacher of payload.teachers ?? []) next = upsertTeacher(next, teacher);
  for (const chapter of payload.chapters ?? []) {
    const existing = options.keepProgress ? next.chapters.find((c) => c.id === chapter.id) : undefined;
    next.chapters = upsertById(next.chapters, existing ? withProgressOf(chapter, existing) : chapter);
  }
  for (const fiche of payload.fiches ?? []) {
    const existing = options.keepProgress ? next.fiches.find((f) => f.id === fiche.id) : undefined;
    next.fiches = upsertById(next.fiches, existing ? withProgressOf(fiche, existing) : fiche);
  }
  for (const card of payload.cards ?? []) {
    const existing = options.keepProgress ? next.cards.find((c) => c.id === card.id) : undefined;
    next.cards = upsertById(next.cards, existing ? withCardStateOf(card, existing) : card);
  }
  next.cards = alignCardSubjects(next.cards, next.fiches, next.chapters);
  for (const deadline of payload.deadlines ?? []) next.deadlines = upsertById(next.deadlines, deadline);
  for (const slot of payload.busySlots ?? []) next.busySlots = upsertById(next.busySlots, slot);
  for (const block of payload.manualBlocks ?? []) next.manualBlocks = upsertById(next.manualBlocks, block);
  for (const task of payload.revisionTasks ?? []) next.revisionTasks = upsertById(next.revisionTasks, task);
  for (const exception of payload.slotExceptions ?? [])
    next.slotExceptions = upsertById(next.slotExceptions, exception);
  for (const holiday of payload.holidays ?? []) next.holidays = upsertById(next.holidays, holiday);
  for (const event of payload.events ?? []) next.events = upsertById(next.events, event);
  for (const entry of payload.journal ?? []) next.journal = upsertById(next.journal, entry);
  for (const session of payload.studySessions ?? []) next.studySessions = upsertById(next.studySessions, session);
  for (const profile of payload.studentProfiles ?? []) {
    // One profile per subject: an incoming profile replaces the one the subject already has, whatever its id.
    const existing = next.studentProfiles.find((p) => p.subjectId === profile.subjectId && p.id !== profile.id);
    next.studentProfiles = upsertById(next.studentProfiles, existing ? { ...profile, id: existing.id } : profile);
  }
  for (const copy of payload.copies ?? []) {
    const existing = next.copies.find((c) => c.id === copy.id);
    next.copies = upsertById(next.copies, existing ? withFilesOf(copy, existing) : copy);
  }
  for (const grade of payload.grades ?? []) next.grades = upsertById(next.grades, grade);
  // One night and one screen time per day (P2-M10): an incoming entry replaces the one of its day, whatever its id.
  for (const log of payload.sleepLogs ?? []) {
    next.sleepLogs = upsertById(next.sleepLogs.filter((l) => l.date !== log.date || l.id === log.id), log);
  }
  for (const log of payload.screenTimeLogs ?? []) {
    next.screenTimeLogs = upsertById(next.screenTimeLogs.filter((l) => l.date !== log.date || l.id === log.id), log);
  }
  for (const habit of payload.habits ?? []) next.habits = upsertById(next.habits, habit);
  // One list of checks and one mood per day (P2-M30), as above.
  for (const day of payload.habitDays ?? []) {
    next.habitDays = upsertById(next.habitDays.filter((d) => d.date !== day.date || d.id === day.id), day);
  }
  for (const log of payload.trainingLogs ?? []) next.trainingLogs = upsertById(next.trainingLogs, log);
  for (const log of payload.moodLogs ?? []) {
    next.moodLogs = upsertById(next.moodLogs.filter((l) => l.date !== log.date || l.id === log.id), log);
  }
  if (payload.settings) {
    // Set in the app only: the private module (P2-M10), the first name and the open night (P2-M30). Settings that do
    // not mention them keep them.
    const { cycleTracking, firstName, nightStartedAt } = next.settings;
    const kept = Object.fromEntries(Object.entries({ cycleTracking, firstName, nightStartedAt }).filter(([, value]) => value !== undefined));
    next.settings = { ...kept, ...payload.settings };
  }
  return next;
}

/** Lists broken links between entities (e.g. a fiche pointing to an unknown subject). */
export function checkReferences(data: AppData): string[] {
  const errors: string[] = [];
  const subjectIds = new Set(data.subjects.map((s) => s.id));
  const ficheIds = new Set(data.fiches.map((f) => f.id));
  const chapterIds = new Set(data.chapters.map((c) => c.id));
  const deadlineIds = new Set(data.deadlines.map((d) => d.id));
  const teacherIds = new Set(data.teachers.map((t) => t.id));

  for (const s of data.subjects) {
    if (s.teacherId && !teacherIds.has(s.teacherId))
      errors.push(`Matière « ${s.name} » : profil de prof « ${s.teacherId} » introuvable`);
  }
  for (const t of data.teachers) {
    if (!subjectIds.has(t.subjectId)) errors.push(`Profil « ${t.name} » : matière « ${t.subjectId} » introuvable`);
  }
  for (const c of data.chapters) {
    if (!subjectIds.has(c.subjectId)) errors.push(`Chapitre « ${c.title} » : matière « ${c.subjectId} » introuvable`);
  }
  for (const f of data.fiches) {
    if (!subjectIds.has(f.subjectId)) errors.push(`Fiche « ${f.title} » : matière « ${f.subjectId} » introuvable`);
    if (f.chapterId !== undefined && !chapterIds.has(f.chapterId))
      errors.push(`Fiche « ${f.title} » : chapitre « ${f.chapterId} » introuvable`);
  }
  for (const c of data.cards) {
    const name = rawItemName(c) ?? c.id;
    if (!subjectIds.has(c.subjectId)) errors.push(`Carte « ${name} » : matière « ${c.subjectId} » introuvable`);
    // Without either, no page would show it.
    if (c.ficheId === undefined && c.chapterId === undefined) errors.push(`Carte « ${name} » : donne sa fiche (ficheId) ou son chapitre (chapterId)`);
    if (c.ficheId !== undefined && !ficheIds.has(c.ficheId)) errors.push(`Carte « ${name} » : fiche « ${c.ficheId} » introuvable`);
    if (c.chapterId !== undefined && !chapterIds.has(c.chapterId))
      errors.push(`Carte « ${name} » : chapitre « ${c.chapterId} » introuvable`);
  }
  for (const d of data.deadlines) {
    if (!subjectIds.has(d.subjectId)) errors.push(`Échéance « ${d.title} » : matière « ${d.subjectId} » introuvable`);
    for (const id of d.ficheIds) {
      if (!ficheIds.has(id)) errors.push(`Échéance « ${d.title} » : fiche « ${id} » introuvable`);
    }
    for (const id of d.chapterIds ?? []) {
      if (!chapterIds.has(id)) errors.push(`Échéance « ${d.title} » : chapitre « ${id} » introuvable`);
    }
  }
  for (const b of data.busySlots) {
    if (b.subjectId && !subjectIds.has(b.subjectId))
      errors.push(`Créneau « ${b.label} » : matière « ${b.subjectId} » introuvable`);
  }
  for (const t of data.revisionTasks) {
    if (!deadlineIds.has(t.deadlineId)) errors.push(`Tâche « ${t.id} » : échéance « ${t.deadlineId} » introuvable`);
    if (t.ficheId !== undefined && !ficheIds.has(t.ficheId)) errors.push(`Tâche « ${t.id} » : fiche « ${t.ficheId} » introuvable`);
    if (t.chapterId !== undefined && !chapterIds.has(t.chapterId))
      errors.push(`Tâche « ${t.id} » : chapitre « ${t.chapterId} » introuvable`);
  }
  const slotIds = new Set(data.busySlots.map((b) => b.id));
  for (const e of data.slotExceptions) {
    if (!slotIds.has(e.slotId)) errors.push(`Exception « ${e.id} » : créneau « ${e.slotId} » introuvable`);
  }
  for (const e of data.events) {
    if (e.subjectId && !subjectIds.has(e.subjectId))
      errors.push(`Événement « ${e.title} » : matière « ${e.subjectId} » introuvable`);
  }
  for (const s of data.studySessions) {
    if (!subjectIds.has(s.subjectId)) errors.push(`Session « ${s.id} » : matière « ${s.subjectId} » introuvable`);
    if (s.ficheId !== undefined && !ficheIds.has(s.ficheId)) errors.push(`Session « ${s.id} » : fiche « ${s.ficheId} » introuvable`);
    if (s.chapterId !== undefined && !chapterIds.has(s.chapterId))
      errors.push(`Session « ${s.id} » : chapitre « ${s.chapterId} » introuvable`);
  }
  const profiled = new Set<string>();
  for (const p of data.studentProfiles) {
    if (!subjectIds.has(p.subjectId)) errors.push(`Profil « ${p.id} » : matière « ${p.subjectId} » introuvable`);
    if (profiled.has(p.subjectId)) errors.push(`Profil « ${p.id} » : la matière « ${p.subjectId} » a déjà un profil`);
    profiled.add(p.subjectId);
  }
  for (const c of data.copies) {
    if (!subjectIds.has(c.subjectId)) errors.push(`Copie « ${c.title} » : matière « ${c.subjectId} » introuvable`);
    if (c.deadlineId !== undefined && !deadlineIds.has(c.deadlineId))
      errors.push(`Copie « ${c.title} » : échéance « ${c.deadlineId} » introuvable`);
    for (const id of c.chapterIds ?? []) {
      if (!chapterIds.has(id)) errors.push(`Copie « ${c.title} » : chapitre « ${id} » introuvable`);
    }
    if (c.kind === 'reference' && c.files?.length && !c.anonymized)
      errors.push(`Copie « ${c.title} » : une copie de référence avec des fichiers doit être anonymisée`);
  }
  for (const g of data.grades) {
    if (!subjectIds.has(g.subjectId)) errors.push(`Note « ${g.title ?? g.id} » : matière « ${g.subjectId} » introuvable`);
    if (g.deadlineId !== undefined && !deadlineIds.has(g.deadlineId))
      errors.push(`Note « ${g.title ?? g.id} » : échéance « ${g.deadlineId} » introuvable`);
  }
  const habitIds = new Set(data.habits.map((h) => h.id));
  for (const day of data.habitDays) {
    for (const id of [...day.done, ...(day.skipped ?? [])]) {
      if (!habitIds.has(id)) errors.push(`Journée d’habitudes du ${day.date} : habitude « ${id} » introuvable`);
    }
  }
  return errors;
}

export const COLLECTION_LABELS: Record<CollectionKey, string> = {
  subjects: 'Matières',
  teachers: 'Profils de profs',
  chapters: 'Chapitres',
  fiches: 'Fiches',
  cards: 'Cartes',
  deadlines: 'Échéances',
  busySlots: 'Créneaux fixes',
  manualBlocks: 'Indisponibilités',
  revisionTasks: 'Tâches de révision',
  slotExceptions: 'Exceptions de créneaux',
  holidays: 'Vacances',
  events: 'Événements',
  journal: 'Journal',
  studySessions: 'Temps de révision',
  studentProfiles: 'Mon profil',
  copies: 'Copies',
  grades: 'Notes',
  sleepLogs: 'Sommeil',
  screenTimeLogs: 'Temps d’écran',
  habits: 'Habitudes',
  habitDays: 'Journées d’habitudes',
  trainingLogs: 'Entraînements',
  moodLogs: 'Ressenti',
};

export type ItemChange = 'new' | 'updated' | 'unchanged';

export type PreviewItem = { id: string; label: string; change: ItemChange };

export type ImportSummaryLine = { key: CollectionKey; created: number; updated: number; unchanged: number };

/** JSON with sorted keys, to compare objects whatever their key order. */
export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/** Every item of the payload, with what importing it would do. */
export function previewItems(
  data: AppData,
  payload: ImportPayload,
  options: ApplyOptions = {},
): Partial<Record<CollectionKey, PreviewItem[]>> {
  const applied = applyImport(data, payload, options);
  const result: Partial<Record<CollectionKey, PreviewItem[]>> = {};
  for (const key of COLLECTION_KEYS) {
    const incoming = payload[key] ?? [];
    if (incoming.length === 0) continue;
    const before = new Map<string, unknown>(data[key].map((item) => [item.id, item]));
    const after = new Map<string, unknown>(applied[key].map((item) => [item.id, item]));
    result[key] = incoming.map((item) => {
      const existing = before.get(item.id);
      const change: ItemChange = !existing
        ? 'new'
        : stableStringify(existing) === stableStringify(after.get(item.id))
          ? 'unchanged'
          : 'updated';
      return { id: item.id, label: rawItemName(item) ?? item.id, change };
    });
  }
  return result;
}

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count > 1 ? pluralForm : singular}`;
}

/** e.g. "Fiches : 3 ajouts, 1 mise à jour, 2 sans changement". */
export function formatSummaryLine(line: ImportSummaryLine): string {
  const parts: string[] = [];
  if (line.created) parts.push(plural(line.created, 'ajout', 'ajouts'));
  if (line.updated) parts.push(plural(line.updated, 'mise à jour', 'mises à jour'));
  if (line.unchanged) parts.push(`${line.unchanged} sans changement`);
  return `${COLLECTION_LABELS[line.key]} : ${parts.join(', ')}`;
}

export type ImportPreview = {
  summary: ImportSummaryLine[];
  items: Partial<Record<CollectionKey, PreviewItem[]>>;
  settingsReplaced: boolean;
  /** Broken links: the import cannot be applied. */
  errors: string[];
  /** Worth knowing, but the import can still be applied. */
  warnings: string[];
  /** Existing fiches, chapters and cards whose progress (status, review days, card state) differs in the payload. */
  progressConflicts: number;
  /** True when applying would change nothing. */
  nothingToDo: boolean;
};

/** What an import would change, and whether the result would be consistent. */
export function previewImport(
  data: AppData,
  payload: ImportPayload,
  options: ApplyOptions & { today?: string } = {},
): ImportPreview {
  const items = previewItems(data, payload, options);
  const summary: ImportSummaryLine[] = COLLECTION_KEYS.filter((key) => items[key]).map((key) => ({
    key,
    created: items[key]!.filter((i) => i.change === 'new').length,
    updated: items[key]!.filter((i) => i.change === 'updated').length,
    unchanged: items[key]!.filter((i) => i.change === 'unchanged').length,
  }));

  const warnings: string[] = [];
  if (options.today) {
    for (const d of payload.deadlines ?? []) {
      if (d.date < options.today) warnings.push(`Échéance « ${d.title} » : date déjà passée (${formatShortDate(d.date)}).`);
    }
  }
  for (const c of payload.chapters ?? []) {
    if (hasBrokenFormula(c.contentMd)) {
      warnings.push(`Chapitre « ${c.title} » : formule probablement abîmée (antislash non doublé dans le bloc). Demande au chat de doubler les \\.`);
    }
  }
  for (const f of payload.fiches ?? []) {
    if (!f.contentMd.trim()) warnings.push(`Fiche « ${f.title} » : contenu vide.`);
    if (hasBrokenFormula(f.contentMd)) {
      warnings.push(`Fiche « ${f.title} » : formule probablement abîmée (antislash non doublé dans le bloc). Demande au chat de doubler les \\.`);
    }
  }

  for (const c of payload.cards ?? []) {
    if (hasBrokenFormula(`${c.front}\n${c.back}`)) {
      warnings.push(`Carte « ${rawItemName(c) ?? c.id} » : formule probablement abîmée (antislash non doublé dans le bloc). Demande au chat de doubler les \\.`);
    }
  }

  const existingProgress = new Map<string, Fiche | Chapter>([
    ...data.fiches.map((f) => [`fiche:${f.id}`, f] as const),
    ...data.chapters.map((c) => [`chapter:${c.id}`, c] as const),
  ]);
  const progressConflicts = [
    ...(payload.fiches ?? []).map((f) => [`fiche:${f.id}`, f] as const),
    ...(payload.chapters ?? []).map((c) => [`chapter:${c.id}`, c] as const),
  ].filter(([key, item]) => {
    const existing = existingProgress.get(key);
    return existing &&
      (existing.status !== item.status ||
        existing.lastReviewedAt !== item.lastReviewedAt ||
        stableStringify(existing.reviewedOn ?? null) !== stableStringify(item.reviewedOn ?? null));
  }).length;
  const existingCards = new Map(data.cards.map((c) => [c.id, c]));
  const cardConflicts = (payload.cards ?? []).filter((card) => {
    const existing = existingCards.get(card.id);
    return (
      existing !== undefined &&
      ((existing.suspended ?? false) !== (card.suspended ?? false) || stableStringify(existing.review ?? null) !== stableStringify(card.review ?? null))
    );
  }).length;

  const settingsReplaced =
    payload.settings !== undefined && stableStringify(payload.settings) !== stableStringify(data.settings);

  return {
    summary,
    items,
    settingsReplaced,
    errors: checkReferences(applyImport(data, payload, options)),
    warnings,
    progressConflicts: progressConflicts + cardConflicts,
    nothingToDo: !settingsReplaced && summary.every((line) => line.created === 0 && line.updated === 0),
  };
}

/** Full backup in the import format. */
export function buildExport(data: AppData, createdAt: string): ImportPayload {
  return {
    format: IMPORT_FORMAT,
    version: IMPORT_VERSION,
    createdAt,
    subjects: data.subjects,
    teachers: data.teachers,
    chapters: data.chapters,
    fiches: data.fiches,
    cards: data.cards,
    deadlines: data.deadlines,
    busySlots: data.busySlots,
    manualBlocks: data.manualBlocks,
    revisionTasks: data.revisionTasks,
    slotExceptions: data.slotExceptions,
    holidays: data.holidays,
    events: data.events,
    journal: data.journal,
    studySessions: data.studySessions,
    studentProfiles: data.studentProfiles,
    copies: data.copies,
    grades: data.grades,
    sleepLogs: data.sleepLogs,
    screenTimeLogs: data.screenTimeLogs,
    habits: data.habits,
    habitDays: data.habitDays,
    trainingLogs: data.trainingLogs,
    moodLogs: data.moodLogs,
    settings: data.settings,
  };
}

export function exportFileName(today: string): string {
  return `dashboard-${today}.json`;
}

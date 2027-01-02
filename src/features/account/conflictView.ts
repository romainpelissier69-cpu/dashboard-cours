// Texts of the conflicts on the synchronisation screen (P2-M15), pure so the wording is tested in one place.
// Loaded with that screen only; the indicator's texts are in syncStatusText.ts.
import type { HabitMoment, Rating, SubjectKind, TrainingKind, Weekday } from '../../lib/schemas';
import { KIND_LABELS, kindOfSubject, levelTextOf } from '../mastery/mastery';
import { HABIT_MOMENT_LABELS, INTENSITY_LABELS, MOOD_LABELS, TRAINING_KIND_LABELS } from '../habits/labels';
import { WEEKDAY_SHORT } from '../schedule/schedule';
import { SLEEP_QUALITY_LABELS } from '../tracking/tracking';
import { COPY_KIND_LABELS, formatGrade } from '../copies/copies';
import type { Conflict, MergeScope } from './merge';

const SCOPE_LABELS: Record<MergeScope, string> = {
  subjects: 'Matière',
  teachers: 'Profil de prof',
  chapters: 'Chapitre',
  fiches: 'Fiche',
  cards: 'Carte',
  deadlines: 'Échéance',
  busySlots: 'Créneau fixe',
  manualBlocks: 'Indisponibilité',
  revisionTasks: 'Séance de révision',
  slotExceptions: 'Exception de créneau',
  holidays: 'Vacances',
  events: 'Événement',
  journal: 'Bilan du soir',
  studySessions: 'Temps de révision',
  studentProfiles: 'Mon profil',
  copies: 'Copie',
  grades: 'Note',
  sleepLogs: 'Nuit',
  screenTimeLogs: 'Temps d’écran',
  habits: 'Habitude',
  habitDays: 'Journée d’habitudes',
  trainingLogs: 'Entraînement',
  moodLogs: 'Ressenti',
  settings: 'Réglages',
};

const FIELD_LABELS: Record<string, string> = {
  name: 'Nom',
  title: 'Titre',
  label: 'Libellé',
  color: 'Couleur',
  coef: 'Coefficient',
  contentMd: 'Contenu',
  methodNotes: 'Méthode',
  expectations: 'Attentes',
  pitfalls: 'Pièges',
  status: 'Maîtrise',
  courseDate: 'Date du cours',
  startDate: 'Début',
  number: 'Numéro',
  chapterId: 'Chapitre',
  subjectId: 'Matière',
  tags: 'Étiquettes',
  type: 'Type',
  date: 'Date',
  start: 'Début',
  end: 'Fin',
  startTime: 'Heure',
  durationMin: 'Durée (min)',
  weight: 'Importance',
  ficheIds: 'Fiches au programme',
  chapterIds: 'Chapitres au programme',
  weekday: 'Jour',
  kind: 'Genre',
  weeks: 'Semaines',
  schoolDaysOnly: 'Jours de classe seulement',
  category: 'Catégorie',
  recurrence: 'Répétition',
  blocksRevision: 'Bloque la révision',
  done: 'Fait',
  notes: 'Notes',
  text: 'Texte',
  dayStart: 'Début de journée',
  dayEnd: 'Fin de journée',
  dayStartWeekend: 'Début de journée le week-end',
  maxMinutesPerDayWeek: 'Maximum par jour (semaine)',
  maxMinutesPerDayWeekend: 'Maximum par jour (week-end)',
  sessionMinMin: 'Séance minimale',
  sessionMaxMin: 'Séance maximale',
  baseMinutesPerFiche: 'Temps par fiche',
  breakMin: 'Pause',
  afterSportMin: 'Après le sport',
  preferredWindow: 'Plage préférée',
  replanMissed: 'Reproposer les séances manquées',
  referenceEvenWeek: 'Semaine paire de référence',
  parityByWeekNumber: 'Suivre le numéro de semaine',
  lastReviewedAt: 'Révisée le',
  level: 'Niveau',
  strengths: 'Points forts',
  weaknesses: 'Points faibles',
  notesMd: 'Notes',
  grade: 'Note',
  analysisMd: 'Analyse',
  files: 'Fichiers',
  deadlineId: 'Échéance',
  anonymized: 'Anonymisée',
  updatedAt: 'Mis à jour le',
  cycleTracking: 'Cycle et suivi',
  bedtime: 'Coucher',
  wakeTime: 'Lever',
  quality: 'Qualité',
  minutes: 'Temps d’écran (min)',
  topApp: 'Appli la plus utilisée',
  front: 'Question',
  back: 'Réponse',
  suspended: 'Mise de côté',
  ficheId: 'Fiche',
  icon: 'Icône',
  moment: 'Moment',
  order: 'Place',
  bonus: 'Bonus',
  auto: 'Se coche seule',
  target: 'Objectif',
  weekdays: 'Jours',
  from: 'Depuis le',
  until: 'Jusqu’au',
  skipped: 'Pas ce jour-là',
  estimated: 'Estimé',
  intensity: 'Intensité',
  body: 'Physique',
  mind: 'Mental',
  firstName: 'Prénom',
  nightStartedAt: 'Nuit commencée',
};

const STATUS_LABELS: Record<string, string> = { a_revoir: 'À revoir', moyen: 'Moyen', maitrise: 'Maîtrisé' };

/** Fields shown for a deleted-or-kept item, in this order, when present. */
const SUMMARY_FIELDS = ['name', 'title', 'label', 'front', 'back', 'suspended', 'date', 'courseDate', 'start', 'end', 'status', 'level', 'kind', 'grade', 'coef', 'bedtime', 'wakeTime', 'quality', 'minutes', 'topApp', 'estimated', 'durationMin', 'intensity', 'body', 'mind', 'moment', 'target', 'weekdays', 'files', 'contentMd', 'analysisMd', 'notesMd', 'text', 'notes'];

/** Fields shown for a study session: never its start time. */
const SESSION_SUMMARY_FIELDS = ['date', 'durationMin', 'type', 'level', 'note'];

export function scopeLabel(scope: MergeScope): string {
  return SCOPE_LABELS[scope];
}

/** Label of a field; `kind` and `note` mean something different depending on the item (a subject, a fixed slot, a session). */
export function fieldLabel(field: string, scope?: MergeScope): string {
  if (field === 'kind' && scope === 'subjects') return 'Type de matière';
  if (field === 'kind' && scope === 'copies') return 'Type de copie';
  // Since P2-M27 a chapter only shows its level: its old status is kept in the data, without any effect.
  if (field === 'status' && scope === 'chapters') return 'Ancien statut (sans effet)';
  if (field === 'kind' && scope === 'trainingLogs') return 'Type d’entraînement';
  if (field === 'note' && scope === 'studySessions') return 'Note sur l’entraînement';
  return FIELD_LABELS[field] ?? field;
}

/** Kind of the subject of the conflicting chapter or session, to word its level (undefined when not chosen). */
export function conflictSubjectKind(conflict: Conflict, subjects: readonly { id: string; kind?: SubjectKind }[]): SubjectKind | undefined {
  const subjectId = (conflict.local ?? conflict.remote)?.subjectId;
  return typeof subjectId === 'string' ? kindOfSubject(subjectId, subjects) : undefined;
}

/** e.g. « Fiche « Asie » », « Réglages ». */
export function conflictTitle(conflict: Conflict): string {
  if (conflict.scope === 'settings') return SCOPE_LABELS.settings;
  const item = conflict.local ?? conflict.remote;
  const name = item?.title ?? item?.name ?? item?.label ?? item?.front ?? (['journal', 'studySessions', 'grades', 'sleepLogs', 'screenTimeLogs', 'trainingLogs', 'moodLogs', 'habitDays'].includes(conflict.scope) ? item?.date : undefined);
  if (typeof name !== 'string' || !name) return SCOPE_LABELS[conflict.scope];
  // The question of a card can be long.
  return `${SCOPE_LABELS[conflict.scope]} « ${conflict.scope === 'cards' && name.length > 60 ? `${name.slice(0, 59)}…` : name} »`;
}

export function conflictReason(conflict: Conflict): string {
  // The cards of a fiche deleted on one side only (P2-M28) go or stay with it.
  const count = conflict.cards ? conflict.cards.local.length || conflict.cards.remote.length : 0;
  const cards = count ? ` ${count > 1 ? `Ses ${count} cartes suivent` : 'Sa carte suit'} ton choix.` : '';
  if (conflict.reason === 'deleted-here') return `Supprimé dans ce navigateur, modifié sur un autre appareil.${cards}`;
  if (conflict.reason === 'deleted-there') return `Supprimé sur un autre appareil, modifié dans ce navigateur.${cards}`;
  return conflict.fields.length > 1
    ? 'Modifié des deux côtés, différemment.'
    : `${fieldLabel(conflict.fields[0] ?? '', conflict.scope)} modifié des deux côtés, différemment.`;
}

/** What a value needs to be worded: the kind of item, and the kind of subject for a mastery level. */
export type ValueContext = { scope?: MergeScope; subjectKind?: SubjectKind };

/** Readable value of a field (never HTML: shown as text). */
export function formatValue(field: string, value: unknown, context: ValueContext = {}): string {
  if (value === undefined || value === null || value === '') return '(vide)';
  if (field === 'status' && typeof value === 'string') return STATUS_LABELS[value] ?? value;
  // « Niveau 3 – Approfondissement », not « 3 » (the words depend on the kind of subject).
  if (field === 'level') return levelTextOf(context.subjectKind, value) ?? String(value);
  if (field === 'kind' && context.scope === 'subjects' && typeof value === 'string') return KIND_LABELS[value as SubjectKind] ?? value;
  if (field === 'kind' && context.scope === 'copies' && typeof value === 'string') return COPY_KIND_LABELS[value as keyof typeof COPY_KIND_LABELS] ?? value;
  // A copy (P2-M23): « 14,5/20 », and its files by name (never their address).
  if (field === 'grade' && typeof value === 'object' && typeof (value as { value?: unknown }).value === 'number')
    return formatGrade(value as { value: number; outOf: number });
  if (field === 'files' && Array.isArray(value))
    return value.length ? value.map((f) => String((f as { name?: unknown }).name ?? 'fichier')).join(', ') : '(aucun)';
  if (field === 'kind' && context.scope === 'trainingLogs' && typeof value === 'string') return TRAINING_KIND_LABELS[value as TrainingKind] ?? value;
  if (field === 'moment' && typeof value === 'string') return HABIT_MOMENT_LABELS[value as HabitMoment] ?? value;
  if (field === 'quality' && typeof value === 'number') return SLEEP_QUALITY_LABELS[value as Rating] ?? String(value);
  if (field === 'intensity' && typeof value === 'number') return INTENSITY_LABELS[value as Rating] ?? String(value);
  if ((field === 'body' || field === 'mind') && typeof value === 'number') return MOOD_LABELS[value as Rating] ?? String(value);
  if (field === 'weekdays' && Array.isArray(value)) return value.map((day) => WEEKDAY_SHORT[day as Weekday] ?? String(day)).join(', ');
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
  if (Array.isArray(value)) return value.length ? value.map((v) => (typeof v === 'string' ? v : JSON.stringify(v))).join(', ') : '(aucun)';
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if (typeof record.start === 'string' && typeof record.end === 'string') return `${record.start} – ${record.end}`;
    return JSON.stringify(value);
  }
  return String(value);
}

/** The fields to show side by side: those in conflict, or a summary of the item for a deletion. */
export function fieldsToShow(conflict: Conflict): string[] {
  const useful = conflict.fields.filter((f) => !(conflict.scope === 'studySessions' && f === 'start') && !(conflict.scope === 'chapters' && f === 'status'));
  if (useful.length) return useful;
  // Only the old status of a chapter differs: shown all the same, so that the choice is clear.
  if (conflict.scope === 'chapters' && conflict.fields.length) return conflict.fields;
  const item = conflict.local ?? conflict.remote ?? {};
  // A study session never shows its start time (P2-M17 rule: durations only).
  if (conflict.scope === 'studySessions') return SESSION_SUMMARY_FIELDS.filter((field) => field in item);
  return SUMMARY_FIELDS.filter((field) => field in item && !(conflict.scope === 'chapters' && field === 'status'));
}

export type ChoiceLabels = { local: string; remote: string };

export function choiceLabels(conflict: Conflict): ChoiceLabels {
  if (conflict.reason === 'deleted-here') return { local: 'Confirmer la suppression', remote: 'Restaurer cette version' };
  if (conflict.reason === 'deleted-there') return { local: 'Garder cette version', remote: 'Confirmer la suppression' };
  return { local: 'Garder cette version', remote: 'Garder cette version' };
}

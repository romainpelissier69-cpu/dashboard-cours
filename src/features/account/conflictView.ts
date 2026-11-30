// Texts of the conflicts on the synchronisation screen (P2-M15), pure so the wording is tested in one place.
// Loaded with that screen only; the indicator's texts are in syncStatusText.ts.
import type { Conflict, MergeScope } from './merge';

const SCOPE_LABELS: Record<MergeScope, string> = {
  subjects: 'Matière',
  teachers: 'Profil de prof',
  chapters: 'Chapitre',
  fiches: 'Fiche',
  deadlines: 'Échéance',
  busySlots: 'Créneau fixe',
  manualBlocks: 'Indisponibilité',
  revisionTasks: 'Séance de révision',
  slotExceptions: 'Exception de créneau',
  holidays: 'Vacances',
  events: 'Événement',
  journal: 'Bilan du soir',
  studySessions: 'Temps de révision',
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
};

const STATUS_LABELS: Record<string, string> = { a_revoir: 'À revoir', moyen: 'Moyen', maitrise: 'Maîtrisé' };

/** Fields shown for a deleted-or-kept item, in this order, when present. */
const SUMMARY_FIELDS = ['name', 'title', 'label', 'date', 'courseDate', 'start', 'end', 'status', 'contentMd', 'text', 'notes'];

/** Fields shown for a study session: never its start time. */
const SESSION_SUMMARY_FIELDS = ['date', 'durationMin', 'type'];

export function scopeLabel(scope: MergeScope): string {
  return SCOPE_LABELS[scope];
}

export function fieldLabel(field: string): string {
  return FIELD_LABELS[field] ?? field;
}

/** e.g. « Fiche « Asie » », « Réglages ». */
export function conflictTitle(conflict: Conflict): string {
  if (conflict.scope === 'settings') return SCOPE_LABELS.settings;
  const item = conflict.local ?? conflict.remote;
  const name = item?.title ?? item?.name ?? item?.label ?? (conflict.scope === 'journal' || conflict.scope === 'studySessions' ? item?.date : undefined);
  return typeof name === 'string' && name ? `${SCOPE_LABELS[conflict.scope]} « ${name} »` : SCOPE_LABELS[conflict.scope];
}

export function conflictReason(conflict: Conflict): string {
  if (conflict.reason === 'deleted-here') return 'Supprimé dans ce navigateur, modifié sur un autre appareil.';
  if (conflict.reason === 'deleted-there') return 'Supprimé sur un autre appareil, modifié dans ce navigateur.';
  return conflict.fields.length > 1 ? 'Modifié des deux côtés, différemment.' : `${fieldLabel(conflict.fields[0] ?? '')} modifié des deux côtés, différemment.`;
}

/** Readable value of a field (never HTML: shown as text). */
export function formatValue(field: string, value: unknown): string {
  if (value === undefined || value === null || value === '') return '(vide)';
  if (field === 'status' && typeof value === 'string') return STATUS_LABELS[value] ?? value;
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
  const shown = conflict.scope === 'studySessions' ? conflict.fields.filter((f) => f !== 'start') : conflict.fields;
  if (shown.length) return shown;
  const item = conflict.local ?? conflict.remote ?? {};
  // A study session never shows its start time (P2-M17 rule: durations only).
  if (conflict.scope === 'studySessions') return SESSION_SUMMARY_FIELDS.filter((field) => field in item);
  return SUMMARY_FIELDS.filter((field) => field in item);
}

export type ChoiceLabels = { local: string; remote: string };

export function choiceLabels(conflict: Conflict): ChoiceLabels {
  if (conflict.reason === 'deleted-here') return { local: 'Confirmer la suppression', remote: 'Restaurer cette version' };
  if (conflict.reason === 'deleted-there') return { local: 'Garder cette version', remote: 'Confirmer la suppression' };
  return { local: 'Garder cette version', remote: 'Garder cette version' };
}

// What Claude reads and writes through the connector (P2-M24, conception §5.6 and §6.3). Pure functions on
// `AppData`, shared with the app: the connector reuses the app's own context, report, import rules and
// checks instead of copies of them. Nothing here talks to the network (see connectorTools.ts).
import type { z } from 'zod';
import type { Copy } from '../../lib/schemas';
import { COLLECTION_KEYS, type AppData, type CollectionKey } from '../../store/data';
import { chapterLabel, sortChapters } from '../chapters/chapters';
import { DEADLINE_TYPE_LABELS, splitDeadlines } from '../deadlines/deadlines';
import { STATUS_LABELS } from '../fiches/fiches';
import { COPY_KIND_LABELS, formatGrade, sortCopies } from '../copies/copies';
import { addDays } from '../../lib/dates';
import { describePreparation, timedReport } from '../importer/coach';
import {
  applyImport,
  checkReferences,
  formatImportIssues,
  IMPORT_FORMAT,
  IMPORT_VERSION,
  importPayloadSchema,
  MAX_IMPORT_BYTES,
  previewItems,
  stableStringify,
  type ImportPayload,
} from '../importer/importFormat';

/** Today in Paris (`YYYY-MM-DD`), whatever the time zone of the server (the connector runs in UTC). */
export function parisToday(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Collections Claude can list and read one by one. */
export const READABLE_COLLECTIONS = [
  'subjects',
  'teachers',
  'studentProfiles',
  'chapters',
  'fiches',
  'deadlines',
  'copies',
  'events',
  'journal',
  'studySessions',
  'holidays',
] as const satisfies readonly CollectionKey[];
export type ReadableCollection = (typeof READABLE_COLLECTIONS)[number];

export function isReadableCollection(value: unknown): value is ReadableCollection {
  return typeof value === 'string' && (READABLE_COLLECTIONS as readonly string[]).includes(value);
}

/** Most lines returned by {@link listItems} (Claude filters by subject beyond that). */
export const LIST_LIMIT = 200;

const subjectNameOf = (data: AppData) => {
  const names = new Map(data.subjects.map((s) => [s.id, s.name]));
  return (id: string | undefined) => (id ? (names.get(id) ?? id) : '');
};

function cut(text: string, max: number): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

/** One line per item of a collection (id first, as Claude must reuse it), optionally for one subject. */
export function listItems(data: AppData, collection: ReadableCollection, subjectId?: string): string[] {
  const subject = subjectNameOf(data);
  const ofSubject = <T extends { subjectId?: string }>(items: readonly T[]) => (subjectId ? items.filter((i) => i.subjectId === subjectId) : [...items]);
  let lines: string[];
  switch (collection) {
    case 'subjects':
      lines = [...data.subjects].sort((a, b) => a.name.localeCompare(b.name, 'fr')).map((s) => `- ${s.id} : ${s.name} (coef. ${s.coef})`);
      break;
    case 'teachers':
      lines = ofSubject(data.teachers).map((t) => `- ${t.id} : ${t.name} (${subject(t.subjectId)}, mis à jour le ${t.updatedAt})`);
      break;
    case 'studentProfiles':
      lines = ofSubject(data.studentProfiles).map(
        (p) => `- ${p.id} : Mon profil en ${subject(p.subjectId)} (${p.strengths.length} points forts, ${p.weaknesses.length} points faibles, mis à jour le ${p.updatedAt})`,
      );
      break;
    case 'chapters':
      lines = sortChapters(ofSubject(data.chapters)).map(
        (c) => `- ${c.id} : ${chapterLabel(c)} (${subject(c.subjectId)}, ${STATUS_LABELS[c.status].toLowerCase()}${c.level !== undefined ? `, niveau ${c.level}` : ''})`,
      );
      break;
    case 'fiches':
      lines = ofSubject(data.fiches)
        .sort((a, b) => b.courseDate.localeCompare(a.courseDate) || a.id.localeCompare(b.id))
        .map((f) => `- ${f.id} : ${f.title} (${subject(f.subjectId)}, cours du ${f.courseDate}, ${STATUS_LABELS[f.status].toLowerCase()}${f.chapterId ? `, chapitre ${f.chapterId}` : ''})`);
      break;
    case 'deadlines':
      lines = ofSubject(data.deadlines)
        .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
        .map((d) => `- ${d.id} : ${DEADLINE_TYPE_LABELS[d.type]} « ${d.title} » (${subject(d.subjectId)}, ${d.date})`);
      break;
    case 'copies':
      lines = sortCopies(ofSubject(data.copies)).map(
        (c) =>
          `- ${c.id} : ${c.title} (${COPY_KIND_LABELS[c.kind].toLowerCase()}, ${subject(c.subjectId)}, ${c.date}, ` +
          `${c.grade ? formatGrade(c.grade) : 'pas de note'}, ${c.files?.length ?? 0} fichier${(c.files?.length ?? 0) > 1 ? 's' : ''})`,
      );
      break;
    case 'events':
      lines = ofSubject(data.events)
        .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id))
        .map((e) => `- ${e.id} : ${e.title} (${e.date}${e.subjectId ? `, ${subject(e.subjectId)}` : ''})`);
      break;
    case 'journal':
      lines = [...data.journal].sort((a, b) => b.date.localeCompare(a.date)).map((j) => `- ${j.id} : ${j.date} — ${cut(j.text, 120)}`);
      break;
    case 'studySessions':
      lines = ofSubject(data.studySessions)
        .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id))
        .map((s) => `- ${s.id} : ${s.date}, ${subject(s.subjectId)}, ${s.durationMin} min (${s.type})`);
      break;
    case 'holidays':
      lines = [...data.holidays].sort((a, b) => a.start.localeCompare(b.start)).map((h) => `- ${h.id} : ${h.label} (${h.start} → ${h.end})`);
      break;
  }
  if (lines.length === 0) return ['(aucun élément)'];
  if (lines.length > LIST_LIMIT) return [...lines.slice(0, LIST_LIMIT), `… et ${lines.length - LIST_LIMIT} autres : précise une matière (subject_id).`];
  return lines;
}

/** A copy as Claude reads it: everything but its files, which are listed apart (never their path). */
export function copyForClaude(copy: Copy): { item: Omit<Copy, 'files' | 'anonymized'>; files: string[] } {
  const { files, anonymized: _anonymized, ...item } = copy;
  void _anonymized;
  return {
    item,
    files: (files ?? []).map((f, index) => `${index + 1}. ${f.name} (${f.type === 'application/pdf' ? 'PDF' : 'photo'}, ${Math.max(1, Math.round(f.size / 1024))} Ko)`),
  };
}

/**
 * The full content of one item, as JSON in the import format (so Claude can change it and write it back),
 * or null when there is no such item. A copy comes without its files (listed apart).
 */
export function getItem(data: AppData, collection: ReadableCollection, id: string): string | null {
  const item = (data[collection] as readonly { id: string }[]).find((i) => i.id === id);
  if (!item) return null;
  if (collection === 'copies') {
    const { item: copy, files } = copyForClaude(item as Copy);
    const filesText = files.length
      ? `\n\nFichiers de cette copie (lisibles avec get_copy_files, par leur numéro) :\n${files.join('\n')}`
      : '\n\nAucun fichier (photo ou PDF) pour cette copie.';
    return `${JSON.stringify({ copies: [copy] }, null, 2)}${filesText}`;
  }
  return JSON.stringify({ [collection]: [item] }, null, 2);
}

/** Upcoming deadlines (and those of the last `pastDays` days), with their program and preparation. */
export function deadlinesReport(data: AppData, today: string, pastDays = 0): string[] {
  const { upcoming, past } = splitDeadlines(data.deadlines, today);
  const lines = ['Échéances à venir (les plus proches d’abord) :'];
  if (upcoming.length === 0) lines.push('- (aucune)');
  for (const d of upcoming) lines.push(`- ${d.id} : ${describePreparation(d, data, today)}`);
  if (pastDays > 0) {
    const since = addDays(today, -pastDays);
    const recent = past.filter((d) => d.date >= since).sort((a, b) => b.date.localeCompare(a.date));
    lines.push('', `Échéances passées des ${pastDays} derniers jours :`);
    if (recent.length === 0) lines.push('- (aucune)');
    for (const d of recent) lines.push(`- ${d.id} : ${DEADLINE_TYPE_LABELS[d.type]} « ${d.title} » (${subjectNameOf(data)(d.subjectId)}, ${d.date})`);
  }
  return lines;
}

/** « Temps révisé » : the timed report of the activity card (durations only, never a time of day). */
export function studyTimeReport(data: AppData, today: string): string[] {
  return timedReport(data, today);
}

// ——— Writing ———————————————————————————————————————————————————————————————————————————

/** Words for the summary of a write: singular, plural, feminine (agreement of « ajouté », « mis à jour »). */
const ITEM_WORDS: Record<CollectionKey, [string, string, boolean]> = {
  subjects: ['matière', 'matières', true],
  teachers: ['profil de prof', 'profils de prof', false],
  chapters: ['chapitre', 'chapitres', false],
  fiches: ['fiche', 'fiches', true],
  deadlines: ['échéance', 'échéances', true],
  busySlots: ['créneau', 'créneaux', false],
  manualBlocks: ['bloc', 'blocs', false],
  revisionTasks: ['séance du planificateur', 'séances du planificateur', true],
  slotExceptions: ['exception de créneau', 'exceptions de créneau', true],
  holidays: ['période de vacances', 'périodes de vacances', true],
  events: ['événement', 'événements', false],
  journal: ['bilan du soir', 'bilans du soir', false],
  studySessions: ['session de révision', 'sessions de révision', true],
  studentProfiles: ['« Mon profil »', '« Mon profil »', false],
  copies: ['copie', 'copies', true],
};

function countPhrase(key: CollectionKey, count: number, verb: 'ajouté' | 'mis à jour'): string {
  const [singular, plural, feminine] = ITEM_WORDS[key];
  const agreed = verb === 'ajouté' ? `ajouté${feminine ? 'e' : ''}${count > 1 ? 's' : ''}` : `mis${feminine ? 'e' : ''}${count > 1 && feminine ? 's' : ''} à jour`;
  return `${count} ${count > 1 ? plural : singular} ${agreed}`;
}

export type WritePlan =
  | {
      ok: true;
      /** False when the data would not change (nothing to save). */
      changed: boolean;
      /** e.g. « 1 fiche mise à jour, 1 échéance ajoutée ». */
      summary: string;
      /** One line per changed item, e.g. « fiche mise à jour : japon-1 « Japon » ». */
      details: string[];
      data: AppData;
    }
  | { ok: false; errors: string[] };

function refused(...errors: string[]): WritePlan {
  return { ok: false, errors };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Applies a block written by Claude (format `dashboard-import` v1) to the account's data, with the rules of the
 * import screen: strict schema, creation or update by id, progress kept (`keepProgress`), files of a copy kept,
 * links checked. Never deletes anything. Settings and the files of a copy are changed in the app only.
 */
export function planWrite(data: AppData, input: unknown): WritePlan {
  let raw: unknown = input;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      return refused('Le bloc n’est pas un JSON valide : envoie un objet au format "dashboard-import".');
    }
  }
  if (!isRecord(raw)) return refused('Bloc vide ou illisible : envoie un objet au format "dashboard-import" (par exemple { "fiches": [ … ] }).');
  if (new TextEncoder().encode(JSON.stringify(raw)).length > MAX_IMPORT_BYTES) return refused('Bloc trop volumineux (5 Mo maximum) : envoie-le en plusieurs fois.');
  // The two fixed fields may be left out: they are always the same.
  const json: Record<string, unknown> = { format: IMPORT_FORMAT, version: IMPORT_VERSION, ...raw };

  const rules: string[] = [];
  if ('settings' in json) rules.push('Paramètres : ils se modifient seulement dans l’app (retire "settings").');
  if (Array.isArray(json.copies)) {
    json.copies.forEach((copy, index) => {
      if (isRecord(copy) && ('files' in copy || 'anonymized' in copy)) {
        rules.push(`Copie n°${index + 1} : les fichiers ("files") et "anonymized" se gèrent seulement dans l’app (retire-les ; les fichiers existants sont gardés).`);
      }
    });
  }
  if (rules.length) return refused(...rules);

  const parsed = importPayloadSchema.safeParse(json);
  if (!parsed.success) return refused(...formatImportIssues(parsed.error as z.ZodError, json));
  const payload: ImportPayload = parsed.data;

  const options = { keepProgress: true };
  const next = applyImport(data, payload, options);
  // Links: only problems this block would bring are refused (an old one already in the data does not block Claude).
  const before = new Set(checkReferences(data));
  const broken = checkReferences(next).filter((error) => !before.has(error));
  if (broken.length) return refused(...broken.map((error) => `Lien cassé : ${error}`));

  // Never a deletion: every item of the account is still there (guard, applyImport never deletes).
  for (const key of COLLECTION_KEYS) {
    const kept = new Set(next[key].map((i) => i.id));
    const lost = data[key].filter((i) => !kept.has(i.id));
    if (lost.length) return refused(`Suppression refusée (${ITEM_WORDS[key][1]} : ${lost.map((i) => i.id).join(', ')}). Seul Romain supprime, dans l’app.`);
  }

  const items = previewItems(data, payload, options);
  const parts: string[] = [];
  const details: string[] = [];
  for (const key of COLLECTION_KEYS) {
    const list = items[key];
    if (!list) continue;
    const created = list.filter((i) => i.change === 'new');
    const updated = list.filter((i) => i.change === 'updated');
    if (created.length) parts.push(countPhrase(key, created.length, 'ajouté'));
    if (updated.length) parts.push(countPhrase(key, updated.length, 'mis à jour'));
    const [singular, , feminine] = ITEM_WORDS[key];
    for (const i of created) details.push(`${singular} ajouté${feminine ? 'e' : ''} : ${i.id} « ${cut(i.label, 60)} »`);
    for (const i of updated) details.push(`${singular} mis${feminine ? 'e' : ''} à jour : ${i.id} « ${cut(i.label, 60)} »`);
  }
  const changed = stableStringify(next) !== stableStringify(data);
  return { ok: true, changed, summary: changed && parts.length ? parts.join(', ') : 'rien ne change', details, data: next };
}

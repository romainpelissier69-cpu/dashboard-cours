// Import / export format (SPEC §7). Pure functions, no React.
import { z } from 'zod';
import {
  busySlotSchema,
  deadlineSchema,
  ficheSchema,
  formatIssues,
  manualBlockSchema,
  revisionTaskSchema,
  settingsSchema,
  subjectSchema,
  teacherProfileSchema,
} from '../../lib/schemas';
import { COLLECTION_KEYS, type AppData, type CollectionKey } from '../../store/data';
import { upsertById, upsertTeacher } from '../../store/operations';

export const IMPORT_FORMAT = 'dashboard-import';
export const IMPORT_VERSION = 1;
export const MAX_IMPORT_BYTES = 1_000_000;

export const importPayloadSchema = z
  .strictObject({
    format: z.literal(IMPORT_FORMAT, { message: `Le champ doit valoir "${IMPORT_FORMAT}"` }),
    version: z.literal(IMPORT_VERSION, { message: `Version ${IMPORT_VERSION} attendue` }),
    createdAt: z.string().optional(),
    subjects: z.array(subjectSchema).optional(),
    teachers: z.array(teacherProfileSchema).optional(),
    fiches: z.array(ficheSchema).optional(),
    deadlines: z.array(deadlineSchema).optional(),
    busySlots: z.array(busySlotSchema).optional(),
    manualBlocks: z.array(manualBlockSchema).optional(),
    revisionTasks: z.array(revisionTaskSchema).optional(),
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
  });

export type ImportPayload = z.infer<typeof importPayloadSchema>;

export type ParseResult = { ok: true; payload: ImportPayload } | { ok: false; errors: string[] };

/** Parses and validates raw JSON text (size, syntax, strict schema). */
export function parseImport(text: string): ParseResult {
  if (new TextEncoder().encode(text).length > MAX_IMPORT_BYTES) {
    return { ok: false, errors: ['Fichier trop volumineux (1 Mo maximum).'] };
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    return { ok: false, errors: [`JSON invalide : ${(error as Error).message}`] };
  }
  const result = importPayloadSchema.safeParse(json);
  if (!result.success) return { ok: false, errors: formatIssues(result.error) };
  return { ok: true, payload: result.data };
}

/** Upserts every item of the payload by id. Never deletes anything. */
export function applyImport(data: AppData, payload: ImportPayload): AppData {
  let next: AppData = { ...data };
  for (const subject of payload.subjects ?? []) {
    const existing = next.subjects.find((s) => s.id === subject.id);
    next.subjects = upsertById(next.subjects, { ...subject, teacherId: subject.teacherId ?? existing?.teacherId });
  }
  for (const teacher of payload.teachers ?? []) next = upsertTeacher(next, teacher);
  for (const fiche of payload.fiches ?? []) next.fiches = upsertById(next.fiches, fiche);
  for (const deadline of payload.deadlines ?? []) next.deadlines = upsertById(next.deadlines, deadline);
  for (const slot of payload.busySlots ?? []) next.busySlots = upsertById(next.busySlots, slot);
  for (const block of payload.manualBlocks ?? []) next.manualBlocks = upsertById(next.manualBlocks, block);
  for (const task of payload.revisionTasks ?? []) next.revisionTasks = upsertById(next.revisionTasks, task);
  if (payload.settings) next.settings = { ...payload.settings };
  return next;
}

/** Lists broken links between entities (e.g. a fiche pointing to an unknown subject). */
export function checkReferences(data: AppData): string[] {
  const errors: string[] = [];
  const subjectIds = new Set(data.subjects.map((s) => s.id));
  const ficheIds = new Set(data.fiches.map((f) => f.id));
  const deadlineIds = new Set(data.deadlines.map((d) => d.id));
  const teacherIds = new Set(data.teachers.map((t) => t.id));

  for (const s of data.subjects) {
    if (s.teacherId && !teacherIds.has(s.teacherId))
      errors.push(`Matière « ${s.name} » : profil de prof « ${s.teacherId} » introuvable`);
  }
  for (const t of data.teachers) {
    if (!subjectIds.has(t.subjectId)) errors.push(`Profil « ${t.name} » : matière « ${t.subjectId} » introuvable`);
  }
  for (const f of data.fiches) {
    if (!subjectIds.has(f.subjectId)) errors.push(`Fiche « ${f.title} » : matière « ${f.subjectId} » introuvable`);
  }
  for (const d of data.deadlines) {
    if (!subjectIds.has(d.subjectId)) errors.push(`Échéance « ${d.title} » : matière « ${d.subjectId} » introuvable`);
    for (const id of d.ficheIds) {
      if (!ficheIds.has(id)) errors.push(`Échéance « ${d.title} » : fiche « ${id} » introuvable`);
    }
  }
  for (const b of data.busySlots) {
    if (b.subjectId && !subjectIds.has(b.subjectId))
      errors.push(`Créneau « ${b.label} » : matière « ${b.subjectId} » introuvable`);
  }
  for (const t of data.revisionTasks) {
    if (!deadlineIds.has(t.deadlineId)) errors.push(`Tâche « ${t.id} » : échéance « ${t.deadlineId} » introuvable`);
    if (!ficheIds.has(t.ficheId)) errors.push(`Tâche « ${t.id} » : fiche « ${t.ficheId} » introuvable`);
  }
  return errors;
}

export const COLLECTION_LABELS: Record<CollectionKey, string> = {
  subjects: 'Matières',
  teachers: 'Profils de profs',
  fiches: 'Fiches',
  deadlines: 'Échéances',
  busySlots: 'Créneaux fixes',
  manualBlocks: 'Indisponibilités',
  revisionTasks: 'Tâches de révision',
};

export type ImportSummaryLine = { key: CollectionKey; created: number; updated: number };

export function summarizeImport(data: AppData, payload: ImportPayload): ImportSummaryLine[] {
  const lines: ImportSummaryLine[] = [];
  for (const key of COLLECTION_KEYS) {
    const incoming = payload[key] ?? [];
    if (incoming.length === 0) continue;
    const existingIds = new Set(data[key].map((item) => item.id));
    const updated = incoming.filter((item) => existingIds.has(item.id)).length;
    lines.push({ key, created: incoming.length - updated, updated });
  }
  return lines;
}

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count > 1 ? pluralForm : singular}`;
}

/** e.g. "Fiches : 3 ajouts, 1 mise à jour". */
export function formatSummaryLine(line: ImportSummaryLine): string {
  const parts: string[] = [];
  if (line.created) parts.push(plural(line.created, 'ajout', 'ajouts'));
  if (line.updated) parts.push(plural(line.updated, 'mise à jour', 'mises à jour'));
  return `${COLLECTION_LABELS[line.key]} : ${parts.join(', ')}`;
}

export type ImportPreview = { summary: ImportSummaryLine[]; settingsReplaced: boolean; errors: string[] };

/** What an import would change, and whether the result would be consistent. */
export function previewImport(data: AppData, payload: ImportPayload): ImportPreview {
  return {
    summary: summarizeImport(data, payload),
    settingsReplaced: payload.settings !== undefined,
    errors: checkReferences(applyImport(data, payload)),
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
    fiches: data.fiches,
    deadlines: data.deadlines,
    busySlots: data.busySlots,
    manualBlocks: data.manualBlocks,
    revisionTasks: data.revisionTasks,
    settings: data.settings,
  };
}

export function exportFileName(today: string): string {
  return `dashboard-${today}.json`;
}

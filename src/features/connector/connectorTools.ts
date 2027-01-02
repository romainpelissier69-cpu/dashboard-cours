// The tools of the Claude connector (P2-M24): what Claude may call, described in French for Claude, and what
// each one does on the signed-in account. Pure apart from the `ConnectorStore` it is given: the Edge Function
// passes one that talks to Supabase with the user's own token (rules 001, 002, 003 apply), the tests one
// backed by PGlite. Never deletes anything; never uses a service key.
import { SCHEMA_VERSION } from '../../store/migrations';
import { buildChatContext } from '../importer/chatContext';
import { buildActivityReport } from '../importer/coach';
import { readCloudData, type RemoteDocument } from '../account/cloudSync';
import { thumbPath } from '../copies/copies';
import type { AppData } from '../../store/data';
import {
  copyForClaude,
  deadlinesReport,
  eveningReview,
  getItem,
  isReadableCollection,
  listItems,
  parisToday,
  planWrite,
  READABLE_COLLECTIONS,
  studyTimeReport,
} from './connectorData';

/** A failure of the store, sorted for the message given to Claude. */
export class StoreError extends Error {
  constructor(
    readonly kind: 'conflict' | 'signed-out' | 'unavailable',
    message: string,
  ) {
    super(message);
  }
}

export type ChangeEntry = { summary: string; note?: string; revisionBefore: number; revisionAfter: number };

/** The signed-in account, as the tools see it (always with the user's own rights). */
export interface ConnectorStore {
  /** The account's document, or null when it has none yet. */
  readDocument(): Promise<RemoteDocument | null>;
  /** Replaces the document if the account still holds `expectedRevision`, else throws a `conflict` StoreError. */
  saveDocument(expectedRevision: number, schemaVersion: number, data: AppData): Promise<{ revision: number }>;
  /** Adds a line to the journal of Claude's changes (table claude_changes). */
  logChange(entry: ChangeEntry): Promise<void>;
  /** A file of the account (path inside its own folder), or null when it cannot be read. */
  readFile(path: string): Promise<{ bytes: Uint8Array; type: string } | null>;
}

export type ToolContent =
  | { type: 'text'; text: string }
  | { type: 'image'; data: string; mimeType: string }
  | { type: 'resource'; resource: { uri: string; mimeType: string; blob: string } };

export type ToolResult = { content: ToolContent[]; isError?: boolean };

type JsonSchema = Record<string, unknown>;

export type ToolDefinition = {
  name: string;
  title: string;
  description: string;
  inputSchema: JsonSchema;
  annotations: { title: string; readOnlyHint: boolean; destructiveHint: boolean; idempotentHint?: boolean; openWorldHint: boolean };
};

const noInput: JsonSchema = { type: 'object', properties: {}, additionalProperties: false };

function readOnly(name: string, title: string, description: string, inputSchema: JsonSchema = noInput): ToolDefinition {
  return { name, title, description, inputSchema, annotations: { title, readOnlyHint: true, destructiveHint: false, openWorldHint: false } };
}

/** Most files sent back by one call of get_copy_files (full size: one at a time). */
export const MAX_PREVIEWS_PER_CALL = 6;

export const TOOLS: ToolDefinition[] = [
  readOnly(
    'get_context',
    'Lire le contexte',
    'Contexte du Dashboard Cours de Romain (élève de Terminale) : matières, profils de profs, « Mon profil », chapitres avec leur niveau (0 à 4), ' +
      'fiches récentes avec leur nombre de cartes, échéances à venir, copies récentes, avec leurs identifiants (id). À lire en premier dans chaque conversation : ' +
      'réutilise exactement ces id pour lire ou modifier un élément.',
  ),
  readOnly(
    'get_activity_report',
    'Lire le bilan d’activité',
    'Bilan d’activité de la carte « Demander conseil à Claude » : fiches et chapitres cochés sur 14 jours, flashcards vues et réussite, ' +
      'fiches aux cartes les plus ratées, programme des 2 prochains DS, chapitres jamais revus, préparation des prochaines échéances, ' +
      'derniers entraînements, temps chronométré et derniers bilans du soir.',
  ),
  readOnly(
    'get_evening_review',
    'Lire le bilan du soir',
    'Bilan du soir de Romain pour aujourd’hui (heure de Paris) : cours du jour (emploi du temps, semaines paires ou impaires, vacances), ' +
      'devoirs pour le prochain jour de cours et devoirs en retard, DS et évaluations des 7 prochains jours avec leur programme, ' +
      'fiches et chapitres cochés aujourd’hui et révisions du jour encore à cocher, temps chronométré aujourd’hui, bilan du soir (journal) déjà écrit ou non, ' +
      'puis les questions courtes à poser à Romain. À appeler au début de chaque bilan du soir ; pendant les vacances, il dit qu’il n’y a rien à faire.',
  ),
  readOnly(
    'list_items',
    'Lister des éléments',
    'Liste les éléments d’une collection (id et résumé), éventuellement pour une seule matière. Collections : ' +
      'subjects (matières), teachers (profils de profs), studentProfiles (« Mon profil »), chapters (chapitres), fiches, ' +
      'cards (flashcards : question, réponse, fiche, avancement), deadlines (échéances), ' +
      'copies (copies notées, entraînements, copies de référence), events (événements de l’agenda), journal (bilans du soir), ' +
      'studySessions (temps révisé), holidays (vacances), ' +
      'habits (ses habitudes) et habitDays (celles cochées à la main, par jour), toutes deux en lecture seule.',
    {
      type: 'object',
      properties: {
        collection: { type: 'string', enum: [...READABLE_COLLECTIONS], description: 'La collection à lister.' },
        subject_id: { type: 'string', description: 'Facultatif : id d’une matière pour ne lister que ses éléments.' },
      },
      required: ['collection'],
      additionalProperties: false,
    },
  ),
  readOnly(
    'get_item',
    'Lire un élément en entier',
    'Contenu complet d’un élément (fiche, chapitre avec son cours, profil de prof, « Mon profil », échéance, copie avec son analyse…), ' +
      'en JSON au format d’import : pour le modifier, change ce JSON et renvoie-le avec write_items. Une fiche est suivie de la liste de ses cartes. ' +
      'Une copie est donnée sans ses fichiers, listés à part (à lire avec get_copy_files).',
    {
      type: 'object',
      properties: {
        collection: { type: 'string', enum: [...READABLE_COLLECTIONS], description: 'La collection de l’élément.' },
        id: { type: 'string', description: 'L’id de l’élément (voir get_context ou list_items).' },
      },
      required: ['collection', 'id'],
      additionalProperties: false,
    },
  ),
  readOnly(
    'get_deadlines',
    'Lire les échéances',
    'Échéances à venir (DS, compositions, bacs blancs, évaluations, oraux…) avec type, date, J-n, programme et préparation ; ' +
      'facultativement celles des derniers jours.',
    {
      type: 'object',
      properties: { past_days: { type: 'integer', minimum: 0, maximum: 365, description: 'Facultatif : ajoute les échéances passées de ce nombre de jours.' } },
      additionalProperties: false,
    },
  ),
  readOnly(
    'get_study_time',
    'Lire le temps révisé',
    'Temps de travail des 14 derniers jours, chronométré ou compté tout seul (cartes, lecture) : total, par matière, par type, cette semaine et la précédente, ' +
      'aujourd’hui, fiches et chapitres les plus travaillés (durées seulement).',
  ),
  readOnly(
    'get_copy_files',
    'Voir les photos d’une copie',
    'Images d’une copie (photos des pages, PDF), seulement quand Romain le demande pour une copie précise. Fichiers numérotés comme dans get_item. ' +
      `« apercu » : petites images (jusqu’à ${MAX_PREVIEWS_PER_CALL} par appel) ; « complet » : un fichier en taille réelle par appel (pour lire l’écriture). ` +
      'Lecture seule ; ne décris pas le nom d’un élève visible sur une copie de référence.',
    {
      type: 'object',
      properties: {
        copy_id: { type: 'string', description: 'L’id de la copie.' },
        files: { type: 'array', items: { type: 'integer', minimum: 1 }, description: 'Facultatif : numéros des fichiers (1 = le premier). Par défaut : les premiers.' },
        size: { type: 'string', enum: ['apercu', 'complet'], description: 'Taille : « apercu » (par défaut) ou « complet ».' },
      },
      required: ['copy_id'],
      additionalProperties: false,
    },
  ),
  {
    name: 'write_items',
    title: 'Écrire dans les cours',
    description:
      'Crée ou met à jour des éléments du Dashboard Cours (fiches, flashcards, chapitres, échéances, profils, analyses de copies…), directement sur le compte de Romain : ' +
      'l’app les reçoit par la synchronisation. « data » est un bloc au format "dashboard-import" version 1 (mêmes champs que la consigne du Projet), ' +
      'par exemple { "fiches": [ { …fiche complète… } ] }. Chaque élément est complet (pas de champ partiel) : pour modifier, pars de get_item. ' +
      'Création ou mise à jour par id, statut et niveau existants gardés ; aucune suppression possible ; "settings", les habitudes et les fichiers des copies sont refusés. ' +
      'Une flashcard (« cards ») = { id: "carte-<ficheId>-<nn>", subjectId, ficheId (ou chapterId sans ficheId), front, back } : front et back en Markdown court avec formules, ' +
      '50 au plus par écriture ; lis d’abord celles de la fiche (get_item) pour ne pas en refaire ni changer d’id ; réécrire une carte garde son avancement, « review » est ignoré. ' +
      '« progress » : true applique aussi le statut envoyé d’une fiche existante et AJOUTE les jours cochés envoyés (reviewedOn) d’une fiche ou d’un chapitre existant ' +
      '(pour cocher « révisé aujourd’hui » ou changer le statut d’une fiche que Romain t’a donné, sauf si elle a des cartes : elles le calculent ; le « status » d’un chapitre est technique : a_revoir à la création, sans effet ensuite ; aucun jour n’est jamais retiré, le niveau saisi est gardé). ' +
      'Annonce à Romain ce que tu vas écrire avant d’écrire ; « dry_run » : true montre ce qui changerait sans rien enregistrer.',
    inputSchema: {
      type: 'object',
      properties: {
        data: { type: 'object', description: 'Bloc "dashboard-import" v1 : listes subjects, teachers, chapters, fiches, cards, deadlines, events, journal, studySessions, studentProfiles, copies…' },
        note: { type: 'string', maxLength: 500, description: 'Pourquoi, en une phrase (gardé dans le journal visible dans l’app).' },
        progress: {
          type: 'boolean',
          description: 'Facultatif : true = appliquer le statut envoyé des fiches et ajouter les jours cochés envoyés des fiches et chapitres existants (rien n’est retiré).',
        },
        dry_run: { type: 'boolean', description: 'Facultatif : true = vérifier et résumer sans enregistrer.' },
      },
      required: ['data'],
      additionalProperties: false,
    },
    annotations: { title: 'Écrire dans les cours', readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  },
];

const text = (value: string): ToolResult => ({ content: [{ type: 'text', text: value }] });
const failure = (value: string): ToolResult => ({ content: [{ type: 'text', text: value }], isError: true });

const MESSAGES = {
  noDocument: 'Le compte en ligne de Romain est encore vide : il doit d’abord ouvrir l’app, se connecter et envoyer ses données (Paramètres → Compte en ligne).',
  outdated: (version: number) =>
    `Les données ont été enregistrées par une version plus récente de l’app (format ${version}, le connecteur connaît le format ${SCHEMA_VERSION}). ` +
    'Rien n’est écrit : il faut redéployer le connecteur (dis-le à Romain).',
  busy: 'Le compte a changé plusieurs fois pendant l’écriture (l’app synchronisait). Rien n’est écrit : réessaie dans un instant.',
};

/** The account's data, read with the app's own checks (migration, strict schema); a message when it cannot be. */
async function readData(store: ConnectorStore): Promise<{ ok: true; doc: RemoteDocument; data: AppData } | { ok: false; message: string }> {
  const doc = await store.readDocument();
  if (!doc) return { ok: false, message: MESSAGES.noDocument };
  if (doc.schemaVersion > SCHEMA_VERSION) return { ok: false, message: MESSAGES.outdated(doc.schemaVersion) };
  const read = readCloudData(doc);
  if (!read.ok) return { ok: false, message: read.error };
  return { ok: true, doc, data: read.data };
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let start = 0; start < bytes.length; start += 0x8000) binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  return btoa(binary);
}

/** Saves a write of Claude, again on the newest document if the app saved in between (3 tries). */
async function write(store: ConnectorStore, args: Record<string, unknown>): Promise<ToolResult> {
  const note = asString(args.note)?.slice(0, 500);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const read = await readData(store);
    if (!read.ok) return failure(read.message);
    const plan = planWrite(read.data, args.data, { progress: args.progress === true });
    if (!plan.ok) return failure(['Écriture refusée, rien n’a été enregistré :', ...plan.errors.map((e) => `- ${e}`)].join('\n'));
    const details = plan.details.length ? `\n${plan.details.map((d) => `- ${d}`).join('\n')}` : '';
    const warnings = plan.warnings.map((w) => `\nAttention : ${w}`).join('');
    if (!plan.changed) return text(`Rien à enregistrer : les données du compte sont déjà ainsi.${warnings}`);
    if (args.dry_run === true) return text(`Essai (rien n’est enregistré) : ${plan.summary}.${details}${warnings}`);
    try {
      const saved = await store.saveDocument(read.doc.revision, SCHEMA_VERSION, plan.data);
      let journal = '';
      try {
        await store.logChange({ summary: plan.summary, ...(note ? { note } : {}), revisionBefore: read.doc.revision, revisionAfter: saved.revision });
      } catch {
        journal = '\n(Le journal de l’app n’a pas pu noter ce changement ; les données, elles, sont enregistrées.)';
      }
      return text(`Enregistré : ${plan.summary}.${details}${warnings}\nL’app le recevra à sa prochaine synchronisation (quelques secondes si elle est ouverte).${journal}`);
    } catch (error) {
      if (error instanceof StoreError && error.kind === 'conflict') continue;
      throw error;
    }
  }
  return failure(MESSAGES.busy);
}

async function copyFiles(store: ConnectorStore, data: AppData, args: Record<string, unknown>): Promise<ToolResult> {
  const id = asString(args.copy_id);
  const copy = id ? data.copies.find((c) => c.id === id) : undefined;
  if (!copy) return failure(`Copie « ${id ?? ''} » introuvable : vérifie l’id avec list_items (collection copies).`);
  const files = copy.files ?? [];
  if (files.length === 0) return text(`La copie « ${copy.title} » n’a aucun fichier (photo ou PDF).`);
  const full = args.size === 'complet';
  const wanted = Array.isArray(args.files) && args.files.length ? args.files : files.map((_, index) => index + 1);
  const numbers = wanted.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= files.length);
  if (numbers.length === 0) return failure(`Numéros de fichiers invalides : la copie a ${files.length} fichier${files.length > 1 ? 's' : ''} (1 à ${files.length}).`);
  const limit = full ? 1 : MAX_PREVIEWS_PER_CALL;
  const chosen = numbers.slice(0, limit);
  const content: ToolContent[] = [];
  const notes: string[] = [];
  const { files: listed } = copyForClaude(copy);
  for (const number of chosen) {
    const file = files[number - 1]!;
    const usePreview = !full && file.thumb === true;
    if (!full && !usePreview && file.type === 'application/pdf') {
      notes.push(`Fichier ${number} : PDF sans aperçu ; demande-le avec size « complet ».`);
      continue;
    }
    const read = await store.readFile(usePreview ? thumbPath(file.path) : file.path);
    if (!read) {
      notes.push(`Fichier ${number} : illisible sur le serveur (supprimé, ou pas encore envoyé depuis l’app).`);
      continue;
    }
    if (file.type === 'application/pdf' && !usePreview) {
      // An embedded file: Claude reads it when it can; otherwise Romain opens it in the app.
      content.push({ type: 'text', text: `Fichier ${listed[number - 1]} (PDF joint ; si tu ne peux pas le lire, demande à Romain une photo des pages) :` });
      content.push({ type: 'resource', resource: { uri: `dashboard-cours://copies/${encodeURIComponent(copy.id)}/${number}`, mimeType: 'application/pdf', blob: toBase64(read.bytes) } });
      continue;
    }
    content.push({ type: 'text', text: `Fichier ${listed[number - 1]}${usePreview ? ' — aperçu' : ''} :` });
    content.push({ type: 'image', data: toBase64(read.bytes), mimeType: usePreview ? 'image/jpeg' : read.type || file.type });
  }
  const rest = numbers.length - chosen.length;
  if (rest > 0) notes.push(`${rest} autre${rest > 1 ? 's' : ''} fichier${rest > 1 ? 's' : ''} demandé${rest > 1 ? 's' : ''} : rappelle l’outil avec les numéros suivants.`);
  if (!full) notes.push('Aperçus réduits : pour lire l’écriture, demande un fichier avec size « complet ».');
  return { content: [{ type: 'text', text: `Copie « ${copy.title} » (${files.length} fichier${files.length > 1 ? 's' : ''}).` }, ...content, ...notes.map((t) => ({ type: 'text' as const, text: t }))] };
}

/** Runs one tool for the signed-in account. Unknown tool or arguments: an error result, never an exception. */
export async function callTool(name: string, rawArgs: unknown, store: ConnectorStore, now: Date = new Date()): Promise<ToolResult> {
  const args = (typeof rawArgs === 'object' && rawArgs !== null && !Array.isArray(rawArgs) ? rawArgs : {}) as Record<string, unknown>;
  const today = parisToday(now);
  try {
    if (name === 'write_items') return await write(store, args);
    if (!TOOLS.some((tool) => tool.name === name)) return failure(`Outil inconnu : ${name}.`);
    const read = await readData(store);
    if (!read.ok) return failure(read.message);
    const { data } = read;
    switch (name) {
      case 'get_context':
        return text(buildChatContext(data, today));
      case 'get_activity_report':
        return text(buildActivityReport(data, today).join('\n'));
      case 'get_evening_review':
        return text(eveningReview(data, today).join('\n'));
      case 'get_deadlines': {
        const past = typeof args.past_days === 'number' && Number.isInteger(args.past_days) ? Math.min(365, Math.max(0, args.past_days)) : 0;
        return text(deadlinesReport(data, today, past).join('\n'));
      }
      case 'get_study_time':
        return text(studyTimeReport(data, today).join('\n'));
      case 'list_items': {
        if (!isReadableCollection(args.collection)) return failure(`Collection inconnue. Choisis parmi : ${READABLE_COLLECTIONS.join(', ')}.`);
        return text(listItems(data, args.collection, asString(args.subject_id)).join('\n'));
      }
      case 'get_item': {
        if (!isReadableCollection(args.collection)) return failure(`Collection inconnue. Choisis parmi : ${READABLE_COLLECTIONS.join(', ')}.`);
        const id = asString(args.id) ?? '';
        const item = getItem(data, args.collection, id);
        return item ? text(item) : failure(`Aucun élément « ${id} » dans ${args.collection} : vérifie l’id avec list_items.`);
      }
      case 'get_copy_files':
        return await copyFiles(store, data, args);
    }
    return failure(`Outil inconnu : ${name}.`);
  } catch (error) {
    if (error instanceof StoreError) return failure(error.message);
    return failure('Le serveur n’a pas répondu comme prévu. Réessaie dans un instant.');
  }
}

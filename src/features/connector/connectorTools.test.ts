// @vitest-environment node
// The tools of the Claude connector on a real Postgres dressed like Supabase (PGlite, scripts 001, 002, 003):
// two accounts, each call with the user's own rights (P2-M24 acceptance criteria: a change written by Claude
// lands in the account's document, never in another account; an invalid write is refused with a clear message;
// nothing can be deleted; a revision conflict is retried on the newest document).
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { addUser, asUser, createPgliteConnectorStore, createPgliteFiles, createSupabaseLikeDb } from '../../test/pgliteSupabase';
import { makeCard, makeChapter, makeCopy, makeData, makeDeadline, makeFiche, makeGrade, makeHabitDay, makeMood, makeScreenTime, makeSleepLog, makeSubject, makeTraining } from '../../test/fixtures';
import { toCloudData } from '../account/cloudSync';
import { SCHEMA_VERSION } from '../../store/migrations';
import { TRACKING_KEYS, type AppData } from '../../store/data';
import { starterHabits } from '../habits/starter';
import { LIST_LIMIT } from './connectorData';
import { callTool, StoreError, TOOLS, type ConnectorStore, type ToolResult } from './connectorTools';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const NOW = new Date('2026-12-02T18:00:00Z');

let db: PGlite;

async function saveAs(userId: string, data: AppData, expected: number | null = null, version = SCHEMA_VERSION) {
  await asUser(db, userId, (tx) => tx.query('select public.save_document($1, $2, $3)', [expected, version, JSON.stringify(toCloudData(data))]));
}

async function docOf(userId: string) {
  const { rows } = await db.query<{ revision: string | number; data: AppData; schema_version: number }>('select revision, data, schema_version from public.app_documents where user_id = $1', [userId]);
  return rows[0] ? { ...rows[0], revision: Number(rows[0].revision) } : null;
}

async function changesOf(userId: string) {
  return (await db.query<Record<string, unknown>>('select summary, note, client_id, revision_before, revision_after from public.claude_changes where user_id = $1 order by id', [userId])).rows;
}

const textOf = (result: ToolResult) => result.content.map((c) => (c.type === 'text' ? c.text : `[${c.type}]`)).join('\n');

const dataA = makeData({
  subjects: [makeSubject(), makeSubject({ id: 'maths', name: 'Maths', coef: 16 })],
  chapters: [makeChapter({ id: 'ch-asie', title: 'Asie', status: 'moyen', level: 2, reviewedOn: ['2026-11-30'] })],
  fiches: [makeFiche({ id: 'japon', title: 'Japon', contentMd: 'Avant', status: 'maitrise', reviewedOn: ['2026-12-01'], lastReviewedAt: '2026-12-01' })],
  deadlines: [makeDeadline({ id: 'ds-histoire', date: '2026-12-10', chapterIds: ['ch-asie'] })],
  copies: [
    makeCopy({
      id: 'copie-ds1',
      analysisMd: 'Bonne intro',
      files: [
        { path: 'c-ds1/p1.jpg', name: 'page 1.jpg', type: 'image/jpeg', size: 120_000, thumb: true },
        { path: 'c-ds1/sujet.pdf', name: 'sujet.pdf', type: 'application/pdf', size: 300_000 },
      ],
    }),
  ],
});
const dataB = makeData({ subjects: [makeSubject({ id: 'svt', name: 'SVT secret de B' })], fiches: [makeFiche({ id: 'fiche-b', subjectId: 'svt', title: 'Secret de B' })] });

describe('Claude connector tools (P2-M24)', () => {
  beforeAll(async () => {
    db = await createSupabaseLikeDb();
  }, 30_000);

  beforeEach(async () => {
    await db.exec('delete from public.claude_changes; truncate public.app_document_history, public.app_documents; delete from storage.objects; delete from auth.users;');
    await addUser(db, A, 'a@example.test');
    await addUser(db, B, 'b@example.test');
    await saveAs(A, dataA);
    await saveAs(B, dataB);
  });

  it('lists read-only tools and one write tool, with the hints Claude expects', () => {
    expect(TOOLS.map((t) => t.name)).toEqual(['get_context', 'get_activity_report', 'get_evening_review', 'list_items', 'get_item', 'get_deadlines', 'get_study_time', 'get_copy_files', 'write_items']);
    for (const tool of TOOLS) {
      expect(tool.name.length).toBeLessThanOrEqual(64);
      expect(tool.annotations.title).toBeTruthy();
      expect(tool.annotations.readOnlyHint).toBe(tool.name !== 'write_items');
      expect(tool.annotations.destructiveHint).toBe(tool.name === 'write_items');
    }
  });

  it('reads the context, the report, the deadlines and one item of the signed-in account only', async () => {
    const store = createPgliteConnectorStore(db, A);
    const context = textOf(await callTool('get_context', {}, store, NOW));
    expect(context).toContain('- japon : Japon');
    expect(context).not.toContain('Secret de B');
    expect(textOf(await callTool('get_activity_report', {}, store, NOW))).toContain('Mes révisions des 14 derniers jours');
    expect(textOf(await callTool('get_deadlines', {}, store, NOW))).toContain('ds-histoire : DS « DS n°2 » (Histoire), J-8 (2026-12-10)');
    expect(textOf(await callTool('get_study_time', {}, store, NOW))).toContain('aucun temps chronométré');
    expect(textOf(await callTool('list_items', { collection: 'fiches' }, store, NOW))).toBe('- japon : Japon (Histoire, cours du 2026-11-17, maîtrisée)');
    const fiche = await callTool('get_item', { collection: 'fiches', id: 'japon' }, store, NOW);
    expect(JSON.parse(textOf(fiche))).toEqual({ fiches: [dataA.fiches[0]] });
    // B's ids do not exist for A.
    const other = await callTool('get_item', { collection: 'fiches', id: 'fiche-b' }, store, NOW);
    expect(other.isError).toBe(true);
    expect(textOf(other)).toContain('Aucun élément « fiche-b »');
  });

  it('gives a copy without the paths of its files, listed apart by number', async () => {
    const result = textOf(await callTool('get_item', { collection: 'copies', id: 'copie-ds1' }, createPgliteConnectorStore(db, A), NOW));
    expect(result).not.toContain('c-ds1/');
    expect(result).toContain('1. page 1.jpg (photo, 117 Ko)');
    expect(result).toContain('2. sujet.pdf (PDF, 293 Ko)');
    expect(JSON.parse(result.slice(0, result.indexOf('\n\nFichiers'))).copies[0]).not.toHaveProperty('files');
  });

  it('writes a change into the account, keeps the progress, logs it, and the next read sees it', async () => {
    const store = createPgliteConnectorStore(db, A);
    const fiche = { ...dataA.fiches[0]!, contentMd: 'Avant\n\nAjout de Claude', status: 'a_revoir', reviewedOn: [] };
    const deadline = makeDeadline({ id: 'ds-maths', subjectId: 'maths', title: 'DS de maths', date: '2026-12-15' });
    const result = await callTool('write_items', { data: { fiches: [fiche], deadlines: [deadline] }, note: 'Phrase demandée par Romain' }, store, NOW);
    expect(result.isError).toBeUndefined();
    expect(textOf(result)).toContain('Enregistré : 1 fiche mise à jour, 1 échéance ajoutée.');
    const doc = await docOf(A);
    expect(doc!.revision).toBe(2);
    expect(doc!.schema_version).toBe(SCHEMA_VERSION);
    const saved = doc!.data.fiches.find((f) => f.id === 'japon')!;
    expect(saved.contentMd).toBe('Avant\n\nAjout de Claude');
    // keepProgress: Claude's status and empty days do not overwrite Romain's progress.
    expect(saved.status).toBe('maitrise');
    expect(saved.reviewedOn).toEqual(['2026-12-01']);
    expect(doc!.data.deadlines.map((d) => d.id)).toEqual(['ds-histoire', 'ds-maths']);
    expect(await changesOf(A)).toEqual([
      { summary: '1 fiche mise à jour, 1 échéance ajoutée', note: 'Phrase demandée par Romain', client_id: 'claude-test', revision_before: 1, revision_after: 2 },
    ]);
    expect(textOf(await callTool('get_item', { collection: 'fiches', id: 'japon' }, store, NOW))).toContain('Ajout de Claude');
    // B is untouched.
    expect((await docOf(B))!.revision).toBe(1);
    expect(await changesOf(B)).toEqual([]);
  });

  it('never writes into another account: B’s write lands in B’s document only', async () => {
    const result = await callTool('write_items', { data: { subjects: [makeSubject({ id: 'svt', name: 'SVT modifiée' })] } }, createPgliteConnectorStore(db, B), NOW);
    expect(textOf(result)).toContain('1 matière mise à jour');
    expect((await docOf(A))!.revision).toBe(1);
    expect((await docOf(A))!.data.subjects.map((s) => s.name)).toEqual(['Histoire', 'Maths']);
    expect((await docOf(B))!.data.subjects[0]!.name).toBe('SVT modifiée');
  });

  it('refuses an invalid write with the messages of the import screen, and saves nothing', async () => {
    const store = createPgliteConnectorStore(db, A);
    const bad = await callTool('write_items', { data: { fiches: [{ ...dataA.fiches[0], courseDate: '2026-02-30', couleur: 'rouge' }] } }, store, NOW);
    expect(bad.isError).toBe(true);
    expect(textOf(bad)).toContain('Écriture refusée, rien n’a été enregistré');
    expect(textOf(bad)).toContain('Fiche n°1 « Japon »');
    const broken = await callTool('write_items', { data: { fiches: [makeFiche({ id: 'neuve', subjectId: 'physique' })] } }, store, NOW);
    expect(textOf(broken)).toContain('Lien cassé : Fiche « Asie-Pacifique » : matière « physique » introuvable');
    const settings = await callTool('write_items', { data: { settings: { ...makeData().settings } } }, store, NOW);
    expect(textOf(settings)).toContain('Paramètres : ils se modifient seulement dans l’app');
    const files = await callTool('write_items', { data: { copies: [{ ...makeCopy({ id: 'copie-ds1' }), files: [] }] } }, store, NOW);
    expect(textOf(files)).toContain('les fichiers ("files") et "anonymized" se gèrent seulement dans l’app');
    const empty = await callTool('write_items', { data: 'pas du json' }, store, NOW);
    expect(textOf(empty)).toContain('n’est pas un JSON valide');
    expect((await docOf(A))!.revision).toBe(1);
    expect(await changesOf(A)).toEqual([]);
  });

  it('never reads nor writes the private « Cycle et suivi » data (P2-M10)', async () => {
    const tracked = {
      ...dataA,
      settings: { ...dataA.settings, cycleTracking: true, firstName: 'Prénom-privé', nightStartedAt: '2026-12-01T01:57' },
      habits: starterHabits('2026-12-01'),
      habitDays: [makeHabitDay('2026-12-01', ['habitude-lit'], ['habitude-dents-matin'])],
      trainingLogs: [makeTraining({ date: '2026-12-01', kind: 'autre', label: 'Sport privé', durationMin: 437 })],
      moodLogs: [makeMood({ date: '2026-12-01' })],
      grades: [makeGrade({ id: 'note-privee', title: 'Note privée' })],
      sleepLogs: [makeSleepLog({ date: '2026-12-01', bedtime: '01:23' })],
      screenTimeLogs: [makeScreenTime({ date: '2026-12-01', topApp: 'Appli privée' })],
    };
    await db.exec('truncate public.app_document_history, public.app_documents;');
    await saveAs(A, tracked);
    const store = createPgliteConnectorStore(db, A);
    const read = [
      textOf(await callTool('get_context', {}, store, NOW)),
      textOf(await callTool('get_activity_report', {}, store, NOW)),
      textOf(await callTool('get_evening_review', {}, store, NOW)),
      textOf(await callTool('get_study_time', {}, store, NOW)),
      textOf(await callTool('list_items', { collection: 'habits' }, store, NOW)),
      textOf(await callTool('list_items', { collection: 'habitDays' }, store, NOW)),
      textOf(await callTool('get_item', { collection: 'habitDays', id: 'habitudes-2026-12-01' }, store, NOW)),
    ].join('\n');
    // P2-M30: the habits are open for reading, with what was checked by hand only.
    expect(read).toContain('- habitude-lit : Faire mon lit (au réveil, depuis le 2026-12-01)');
    expect(read).toContain('- habitudes-2026-12-01 : 2026-12-01, cochées à la main : Faire mon lit ; pas ce jour-là : Me brosser les dents');
    const secrets = ['note-privee', 'Note privée', '01:23', 'Appli privée', 'sommeil', 'ecran-', 'Prénom-privé', '01:57', 'Sport privé', '437', 'sport-2026', 'ressenti'];
    for (const secret of secrets) expect(read).not.toContain(secret);
    for (const collection of TRACKING_KEYS) {
      expect((await callTool('list_items', { collection }, store, NOW)).isError, collection).toBe(true);
      expect((await callTool('get_item', { collection, id: 'note-privee' }, store, NOW)).isError, collection).toBe(true);
    }
    const write = await callTool('write_items', { data: { grades: [makeGrade({ id: 'n2' })], sleepLogs: [], screenTimeLogs: [makeScreenTime({ date: '2026-12-02' })] } }, store, NOW);
    expect(write.isError).toBe(true);
    expect(textOf(write)).toContain('"grades" : ces données privées se saisissent seulement dans l’app');
    expect(textOf(write)).toContain('"sleepLogs"');
    for (const data of [{ trainingLogs: [makeTraining()] }, { moodLogs: [makeMood()] }])
      expect(textOf(await callTool('write_items', { data }, store, NOW))).toContain('ces données privées se saisissent seulement dans l’app');
    for (const data of [{ habits: starterHabits('2026-12-02') }, { habitDays: [makeHabitDay('2026-12-02', ['habitude-lit'])] }]) {
      const refusal = await callTool('write_items', { data }, store, NOW);
      expect(refusal.isError).toBe(true);
      expect(textOf(refusal)).toContain('Ça se coche dans l’app pour l’instant.');
    }
    const doc = await docOf(A);
    expect(doc!.revision).toBe(1);
    expect(doc!.data.grades).toEqual(tracked.grades);
  });

  it('cannot delete anything: a shorter list or an empty one leaves every item in place', async () => {
    const store = createPgliteConnectorStore(db, A);
    const result = await callTool('write_items', { data: { fiches: [], chapters: [], copies: [] } }, store, NOW);
    expect(textOf(result)).toBe('Rien à enregistrer : les données du compte sont déjà ainsi.');
    const doc = await docOf(A);
    expect(doc!.revision).toBe(1);
    expect(doc!.data.fiches).toHaveLength(1);
    // A copy updated by Claude keeps its files (analysis written by Claude).
    await callTool('write_items', { data: { copies: [makeCopy({ id: 'copie-ds1', analysisMd: 'Analyse de Claude' })] } }, store, NOW);
    const copy = (await docOf(A))!.data.copies[0]!;
    expect(copy.analysisMd).toBe('Analyse de Claude');
    expect(copy.files).toHaveLength(2);
  });

  it('reads the evening review of the signed-in account only (P2-M25)', async () => {
    const review = textOf(await callTool('get_evening_review', {}, createPgliteConnectorStore(db, A), NOW));
    expect(review).toContain('Bilan du soir du mercredi 2 décembre 2026 (2026-12-02).');
    // The DS is 8 days away: not among the DS of the next 7 days, but its program is in the revisions of the day.
    expect(review).toContain('DS et évaluations des 7 prochains jours :\n- (aucun)');
    expect(review).toContain('- chapitre ch-asie : Ch1 – Asie (Histoire, niveau 2, révisé 1 fois) pour « DS n°2 » (J-8)');
    expect(review).toContain('pas encore écrit (id à utiliser : journal-2026-12-02)');
    expect(review).toContain('Questions à poser à Romain');
    expect(review).not.toContain('Secret de B');
    const other = textOf(await callTool('get_evening_review', {}, createPgliteConnectorStore(db, B), NOW));
    expect(other).not.toContain('ds-histoire');
    expect(other).not.toContain('Japon');
  });

  it('writes the evening answers: journal, homework done, fiche checked today with progress, time (P2-M25)', async () => {
    const store = createPgliteConnectorStore(db, A);
    await saveAs(A, { ...dataA, events: [{ id: 'dm', title: 'DM 3', date: '2026-12-03', category: 'devoir', blocksRevision: false, subjectId: 'maths', done: false }] }, 1);
    const fiche = { ...dataA.fiches[0]!, reviewedOn: ['2026-12-02'], lastReviewedAt: '2026-12-02' };
    const data = {
      journal: [{ id: 'journal-2026-12-02', date: '2026-12-02', text: 'Journée calme, DS rendu.' }],
      events: [{ id: 'dm', title: 'DM 3', date: '2026-12-03', category: 'devoir', blocksRevision: false, subjectId: 'maths', done: true }],
      fiches: [fiche],
      studySessions: [{ id: 'session-2026-12-02-maths', subjectId: 'maths', date: '2026-12-02', start: '12:00', durationMin: 40, type: 'exercices' }],
    };
    // Without progress, the fiche keeps its days (P2-M24 rule); with it, today's day is added.
    const result = await callTool('write_items', { data, progress: true, note: 'Bilan du soir' }, store, NOW);
    expect(textOf(result)).toContain('Enregistré : 1 fiche mise à jour, 1 événement mis à jour, 1 bilan du soir ajouté, 1 session de révision ajoutée.');
    const saved = (await docOf(A))!.data;
    expect(saved.fiches[0]!.reviewedOn).toEqual(['2026-12-01', '2026-12-02']);
    expect(saved.fiches[0]!.status).toBe('maitrise');
    expect(saved.events[0]!.done).toBe(true);
    expect(saved.journal.map((j) => j.text)).toEqual(['Journée calme, DS rendu.']);
    expect(saved.studySessions.map((s) => s.durationMin)).toEqual([40]);
    expect((await docOf(B))!.revision).toBe(1);
    const review = textOf(await callTool('get_evening_review', {}, store, NOW));
    expect(review).toContain('- fiche japon : Japon (Histoire)');
    expect(review).toContain('déjà écrit (id journal-2026-12-02) : « Journée calme, DS rendu. »');
    expect(review).toContain('Temps chronométré aujourd’hui : 40 min (1 session)');
  });

  it('reads the flashcards: one line each, after their fiche, or one card without its progress (P2-M28)', async () => {
    const store = createPgliteConnectorStore(db, A);
    const seen = { step: 3, dueOn: '2026-12-10', lastOn: '2026-11-26', count: 6, lapses: 2 };
    const cards = [
      makeCard({ id: 'carte-japon-10', ficheId: 'japon', front: 'Monnaie ?', back: 'Le yen.', suspended: true }),
      makeCard({ id: 'carte-japon-2', ficheId: 'japon', front: 'Capitale du Japon ?', back: 'Tokyo,\nsur Honshu.', review: seen }),
      makeCard({ id: 'carte-asie-1', ficheId: undefined, chapterId: 'ch-asie', front: 'Plus grand pays d’Asie ?', back: 'La Chine.' }),
      ...Array.from({ length: LIST_LIMIT }, (_, i) => makeCard({ id: `carte-maths-${i}`, subjectId: 'maths', ficheId: 'limites', front: `Question ${i} ?` })),
    ];
    await saveAs(A, { ...dataA, fiches: [...dataA.fiches, makeFiche({ id: 'limites', subjectId: 'maths', title: 'Limites' })], cards }, 1);

    expect(textOf(await callTool('list_items', { collection: 'cards', subject_id: 'histoire' }, store, NOW)).split('\n')).toEqual([
      '- carte-asie-1 : Plus grand pays d’Asie ? → La Chine. (Histoire, chapitre ch-asie, jamais vue)',
      '- carte-japon-2 : Capitale du Japon ? → Tokyo, sur Honshu. (Histoire, fiche japon, étape 3 sur 6, ratée 2 fois)',
      '- carte-japon-10 : Monnaie ? → Le yen. (Histoire, fiche japon, mise de côté)',
    ]);
    const all = textOf(await callTool('list_items', { collection: 'cards' }, store, NOW)).split('\n');
    expect(all).toHaveLength(LIST_LIMIT + 1);
    expect(all[LIST_LIMIT]).toBe('… et 3 autres : précise une matière (subject_id), ou lis une fiche avec get_item : ses cartes y sont toutes.');
    expect(textOf(await callTool('list_items', { collection: 'fiches' }, store, NOW))).toContain('- limites : Limites (Maths, cours du 2026-11-17, à revoir, 200 cartes)');

    const fiche = textOf(await callTool('get_item', { collection: 'fiches', id: 'japon' }, store, NOW));
    const [json, ...rest] = fiche.split('\n\nCartes de cette fiche (2), à ne pas réécrire en double ni renuméroter :\n');
    expect(JSON.parse(json!)).toEqual({ fiches: [dataA.fiches[0]] });
    expect(rest.join('')).toBe(
      '- carte-japon-2 : Capitale du Japon ? → Tokyo, sur Honshu. (étape 3 sur 6, ratée 2 fois)\n- carte-japon-10 : Monnaie ? → Le yen. (mise de côté)\n\n' +
        'Statut dans l’app : maîtrisée. Il suit les cartes : le champ "status" ne se change plus.',
    );
    expect(textOf(await callTool('get_item', { collection: 'chapters', id: 'ch-asie' }, store, NOW))).toContain('Cartes de ce chapitre, sans fiche (1)');

    const card = textOf(await callTool('get_item', { collection: 'cards', id: 'carte-japon-2' }, store, NOW));
    const [cardJson, state] = card.split('\n\n');
    expect(JSON.parse(cardJson!)).toEqual({ cards: [{ id: 'carte-japon-2', subjectId: 'histoire', ficheId: 'japon', front: 'Capitale du Japon ?', back: 'Tokyo,\nsur Honshu.' }] });
    expect(state).toBe('Avancement (il ne change que dans l’app) : étape 3 sur 6, ratée 2 fois.');

    // Hundreds of cards, and the context stays short.
    const context = textOf(await callTool('get_context', {}, store, NOW));
    expect(context).toContain(', 200 cartes)');
    expect(context).not.toContain('Capitale du Japon');
    expect(context).not.toContain('carte-');
    expect(textOf(await callTool('get_activity_report', {}, store, NOW))).toContain('- flashcards : 1 carte vue, dont 1 sue (100 %)');
  });

  it('writes flashcards but never their progress, and rewriting one keeps where Romain stands (P2-M28, criterion 6)', async () => {
    const store = createPgliteConnectorStore(db, A);
    const review = { step: 4, dueOn: '2026-12-28', lastOn: '2026-11-28', count: 7, lapses: 1 };
    const known = makeCard({ id: 'carte-japon-01', ficheId: 'japon', review, suspended: true });
    await saveAs(A, { ...dataA, cards: [known] }, 1);

    const result = await callTool(
      'write_items',
      {
        data: {
          cards: [
            { id: 'carte-japon-01', subjectId: 'histoire', ficheId: 'japon', front: 'Capitale du Japon ?', back: 'Tokyo.' },
            { id: 'carte-japon-02', subjectId: 'histoire', ficheId: 'japon', front: 'Monnaie du Japon ?', back: 'Le yen.', review: { step: 6, n: 'importe quoi' }, suspended: true },
          ],
        },
      },
      store,
      NOW,
    );
    expect(result.isError).toBeUndefined();
    expect(textOf(result).split('\n')).toEqual([
      'Enregistré : 1 carte ajoutée, 1 carte mise à jour.',
      '- carte ajoutée : carte-japon-02 « Monnaie du Japon ? »',
      '- carte mise à jour : carte-japon-01 « Capitale du Japon ? »',
      'Attention : avancement ignoré pour 1 carte (« review », « suspended ») : il ne change que dans l’app, quand Romain répond.',
      'L’app le recevra à sa prochaine synchronisation (quelques secondes si elle est ouverte).',
    ]);
    expect((await docOf(A))!.data.cards).toEqual([
      { ...known, front: 'Capitale du Japon ?', back: 'Tokyo.' },
      { id: 'carte-japon-02', subjectId: 'histoire', ficheId: 'japon', front: 'Monnaie du Japon ?', back: 'Le yen.' },
    ]);

    // Only the progress sent: nothing to save, and Claude is told.
    const same = await callTool('write_items', { data: { cards: [{ id: 'carte-japon-02', subjectId: 'histoire', ficheId: 'japon', front: 'Monnaie du Japon ?', back: 'Le yen.', review }] } }, store, NOW);
    expect(textOf(same)).toMatch(/^Rien à enregistrer : les données du compte sont déjà ainsi\.\nAttention : avancement ignoré pour 1 carte/);
    expect((await docOf(A))!.revision).toBe(3);

    // Nothing is deleted, and a card needs its fiche.
    expect(textOf(await callTool('write_items', { data: { cards: [] } }, store, NOW))).toContain('Rien à enregistrer');
    const orphan = await callTool('write_items', { data: { cards: [makeCard({ id: 'x', ficheId: 'inconnue' })] } }, store, NOW);
    expect(textOf(orphan)).toContain('Lien cassé');
    const lost = await callTool('write_items', { data: { cards: [makeCard({ id: 'y', ficheId: undefined })] } }, store, NOW);
    expect(textOf(lost)).toContain('donne sa fiche (ficheId) ou son chapitre (chapterId)');
    expect((await docOf(A))!.data.cards).toHaveLength(2);
  });

  it('leaves the status of a fiche to its flashcards, once it has some (P2-M28)', async () => {
    const store = createPgliteConnectorStore(db, A);
    const fiche = { ...dataA.fiches[0]!, status: 'moyen', reviewedOn: ['2026-12-02'] };
    const before = await callTool('write_items', { data: { fiches: [fiche] }, progress: true, dry_run: true }, store, NOW);
    expect(textOf(before)).not.toContain('Attention');
    await saveAs(A, { ...dataA, cards: [makeCard({ id: 'carte-japon-01', ficheId: 'japon' })] }, 1);
    const result = await callTool('write_items', { data: { fiches: [fiche] }, progress: true }, store, NOW);
    expect(textOf(result)).toContain('Attention : statut de la fiche « Japon » ignoré : il est calculé par ses cartes.');
    const saved = (await docOf(A))!.data.fiches[0]!;
    expect(saved.status).toBe('maitrise');
    expect(saved.reviewedOn).toEqual(['2026-12-01', '2026-12-02']);
  });

  it('shows a dry run without saving it', async () => {
    const result = await callTool('write_items', { data: { fiches: [makeFiche({ id: 'neuve', title: 'Chine' })] }, dry_run: true }, createPgliteConnectorStore(db, A), NOW);
    expect(textOf(result)).toBe('Essai (rien n’est enregistré) : 1 fiche ajoutée.\n- fiche ajoutée : neuve « Chine »');
    expect((await docOf(A))!.revision).toBe(1);
  });

  it('writes again on the newest document when the app saved in between (revision conflict)', async () => {
    const base = createPgliteConnectorStore(db, A);
    let raced = false;
    const racing: ConnectorStore = {
      ...base,
      async saveDocument(expected, version, data) {
        if (!raced) {
          raced = true; // The app saves a new chapter just before Claude's write.
          await saveAs(A, { ...dataA, chapters: [...dataA.chapters, makeChapter({ id: 'ch-app', title: 'Écrit par l’app' })] }, 1);
        }
        return base.saveDocument(expected, version, data);
      },
    };
    const result = await callTool('write_items', { data: { fiches: [{ ...dataA.fiches[0]!, title: 'Japon (Claude)' }] } }, racing, NOW);
    expect(textOf(result)).toContain('Enregistré : 1 fiche mise à jour');
    const doc = await docOf(A);
    expect(doc!.revision).toBe(3);
    expect(doc!.data.chapters.map((c) => c.id)).toEqual(['ch-asie', 'ch-app']);
    expect(doc!.data.fiches[0]!.title).toBe('Japon (Claude)');
    expect(await changesOf(A)).toEqual([expect.objectContaining({ revision_before: 2, revision_after: 3 })]);
  });

  it('gives up after three conflicts without overwriting anything', async () => {
    const base = createPgliteConnectorStore(db, A);
    const busy: ConnectorStore = { ...base, saveDocument: async () => Promise.reject(new StoreError('conflict', 'x')) };
    const result = await callTool('write_items', { data: { fiches: [makeFiche({ id: 'neuve' })] } }, busy, NOW);
    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('Rien n’est écrit : réessaie');
  });

  it('refuses to write over a document saved by a newer version of the app (redeploy the connector)', async () => {
    await db.query('update public.app_documents set schema_version = $1 where user_id = $2', [SCHEMA_VERSION + 1, A]);
    const store = createPgliteConnectorStore(db, A);
    const result = await callTool('write_items', { data: { fiches: [makeFiche({ id: 'neuve' })] } }, store, NOW);
    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('il faut redéployer le connecteur');
    expect(textOf(await callTool('get_context', {}, store, NOW))).toContain('redéployer le connecteur');
  });

  it('says so when the account has no document yet', async () => {
    await db.query('delete from public.app_documents where user_id = $1', [A]);
    const result = await callTool('get_context', {}, createPgliteConnectorStore(db, A), NOW);
    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('Le compte en ligne de Romain est encore vide');
  });

  it('logs nothing with a token that is not an OAuth client’s, but the write itself is kept', async () => {
    const result = await callTool('write_items', { data: { fiches: [makeFiche({ id: 'neuve' })] } }, createPgliteConnectorStore(db, A, null), NOW);
    expect(textOf(result)).toContain('Le journal de l’app n’a pas pu noter ce changement');
    expect((await docOf(A))!.revision).toBe(2);
    expect(await changesOf(A)).toEqual([]);
  });

  it('sends the images of a copy on demand, previews or one file in full size, PDF as an embedded file', async () => {
    const files = createPgliteFiles(db, { id: A, email: 'a@example.test' });
    await files.upload('c-ds1/p1.jpg', new Blob([new Uint8Array(10)], { type: 'image/jpeg' }), 'image/jpeg');
    await files.upload('c-ds1/p1.thumb.jpg', new Blob([new Uint8Array(5)], { type: 'image/jpeg' }), 'image/jpeg');
    await files.upload('c-ds1/sujet.pdf', new Blob([new Uint8Array(20)], { type: 'application/pdf' }), 'application/pdf');
    const store = createPgliteConnectorStore(db, A);

    const previews = await callTool('get_copy_files', { copy_id: 'copie-ds1' }, store, NOW);
    expect(previews.content.map((c) => c.type)).toEqual(['text', 'text', 'image', 'text', 'text']);
    expect(textOf(previews)).toContain('Fichier 1. page 1.jpg (photo, 117 Ko) — aperçu');
    expect(textOf(previews)).toContain('Fichier 2 : PDF sans aperçu ; demande-le avec size « complet ».');

    const full = await callTool('get_copy_files', { copy_id: 'copie-ds1', files: [1, 2], size: 'complet' }, store, NOW);
    expect(full.content.filter((c) => c.type === 'image')).toEqual([{ type: 'image', data: expect.any(String), mimeType: 'image/jpeg' }]);
    expect(textOf(full)).toContain('1 autre fichier demandé');

    const pdf = await callTool('get_copy_files', { copy_id: 'copie-ds1', files: [2], size: 'complet' }, store, NOW);
    expect(pdf.content.find((c) => c.type === 'resource')).toEqual({
      type: 'resource',
      resource: { uri: 'dashboard-cours://copies/copie-ds1/2', mimeType: 'application/pdf', blob: expect.any(String) },
    });

    // B never reads A's files, even with A's paths: the copy is not in B's data, and storage rules refuse the read.
    expect(textOf(await callTool('get_copy_files', { copy_id: 'copie-ds1' }, createPgliteConnectorStore(db, B), NOW))).toContain('introuvable');
    expect(await createPgliteConnectorStore(db, B).readFile('c-ds1/p1.jpg')).toBeNull();
  });

  it('answers unknown tools and arguments with an error result, never an exception', async () => {
    const store = createPgliteConnectorStore(db, A);
    expect((await callTool('delete_items', {}, store, NOW)).isError).toBe(true);
    expect(textOf(await callTool('list_items', { collection: 'settings' }, store, NOW))).toContain('Collection inconnue');
    expect(textOf(await callTool('get_copy_files', { copy_id: 'copie-ds1', files: [9] }, store, NOW))).toContain('Numéros de fichiers invalides');
  });
});

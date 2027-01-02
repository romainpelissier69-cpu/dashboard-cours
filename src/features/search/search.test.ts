import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeCard, makeChapter, makeCopy, makeData, makeDeadline, makeFiche, makeSubject } from '../../test/fixtures';
import type { CalendarEvent } from '../../lib/schemas';
import type { AppData } from '../../store/data';
import { chapterLabel } from '../chapters/chapters';
import { openedItem, readRecent, RECENT_KEY, rememberOpened } from './recent';
import { buildIndex, contentExcerpt, getIndex, highlight, normalize, parseQuery, search, type SearchFilter } from './search';

const TODAY = '2026-12-10';
const maths = makeSubject({ id: 'maths', name: 'Mathématiques' });
const histoire = makeSubject({ id: 'histoire', name: 'Histoire' });
const event = (patch: Partial<CalendarEvent> & { id: string; title: string }): CalendarEvent => ({ date: '2026-12-12', category: 'devoir', blocksRevision: false, ...patch });

function find(data: Partial<AppData>, text: string, filter?: SearchFilter): string[] {
  const index = buildIndex(makeData({ subjects: [maths, histoire], ...data }), TODAY);
  return search(index, parseQuery(text), filter).flatMap((g) => g.hits.map((h) => `${g.group}:${h.entry.id}`));
}

describe('normalisation', () => {
  it('ignores accents, case, apostrophes, hyphens and ligatures', () => {
    expect(normalize('L’Œuvre d’Éluard')).toContain(' l oeuvre d eluard ');
    expect(normalize('Auto-évaluation')).toBe(' auto evaluation autoevaluation ');
  });
});

describe('search', () => {
  const recurrence = makeFiche({ id: 'rec', subjectId: 'maths', title: 'Raisonnement par récurrence' });

  it('finds « Raisonnement par récurrence » from any start of word, in any order, all the words being asked', () => {
    for (const text of ['recurrence', 'RÉCUR', 'recur raison', 'maths recurrence', 'mathematiques récurrence']) expect(find({ fiches: [recurrence] }, text)).toContain('fiches:rec');
    // The start of a word, not its middle; and every word.
    expect(find({ fiches: [recurrence] }, 'currence')).toEqual([]);
    expect(find({ fiches: [recurrence] }, 'recurrence limite')).toEqual([]);
  });

  it('is neutral on apostrophes, hyphens and œ', () => {
    const fiches = [
      makeFiche({ id: 'a', title: 'L’économie-monde' }),
      makeFiche({ id: 'b', title: 'Aujourd’hui, l’œuvre' }),
      makeFiche({ id: 'c', title: 'Asie' }),
    ];
    expect(find({ fiches }, "l'economie monde")).toEqual(['fiches:a']);
    expect(find({ fiches }, 'economiemonde')).toEqual(['fiches:a']);
    expect(find({ fiches }, 'oeuvre')).toEqual(['fiches:b']);
    expect(find({ fiches }, 'œuvre aujourdhui')).toEqual(['fiches:b']);
    expect(find({ fiches }, 'l’asie')[0]).toBe('fiches:c');
  });

  it('understands chapter numbers, alone or with the subject', () => {
    const chapters = [
      makeChapter({ id: 'm6', subjectId: 'maths', number: 6, title: 'Limites' }),
      makeChapter({ id: 'h6', subjectId: 'histoire', number: 6, title: 'Guerre froide' }),
      makeChapter({ id: 'm16', subjectId: 'maths', number: 16, title: 'Intégrales' }),
      makeChapter({ id: 'm60', subjectId: 'maths', number: 60, title: 'Lois' }),
    ];
    for (const text of ['ch6', 'ch 6', 'Ch. 6', 'chapitre 6', 'CHAPITRE 6']) expect(find({ chapters }, text)).toEqual(['chapitres:h6', 'chapitres:m6']);
    expect(find({ chapters }, 'maths ch6')).toEqual(['chapitres:m6']);
    expect(find({ chapters }, 'ch 6 limites')).toEqual(['chapitres:m6']);
  });

  it('ranks exact title, start, word of the title, keyword or subject, then content; ties: most recent, then alphabetical', () => {
    const fiches = [
      makeFiche({ id: 'contenu', title: 'Autre', contentMd: 'On parle de limites ici.' }),
      makeFiche({ id: 'tag', title: 'Fonctions', tags: ['limites'] }),
      makeFiche({ id: 'mot', title: 'Calcul de limites' }),
      makeFiche({ id: 'debut', title: 'Limites de suites' }),
      makeFiche({ id: 'exact', title: 'Limites' }),
    ];
    expect(find({ fiches }, 'limites')).toEqual(['exact', 'debut', 'mot', 'tag', 'contenu'].map((id) => `fiches:${id}`));
    const ties = [
      makeFiche({ id: 'b', title: 'Asie B', courseDate: '2026-11-10' }),
      makeFiche({ id: 'a', title: 'Asie A', courseDate: '2026-11-10' }),
      makeFiche({ id: 'z', title: 'Asie Z', courseDate: '2026-11-20' }),
    ];
    expect(find({ fiches: ties }, 'asie')).toEqual(['fiches:z', 'fiches:a', 'fiches:b']);
  });

  it('puts the coming dates first, soonest first, then the past; a repeated event counts for its next day', () => {
    const deadlines = [
      makeDeadline({ id: 'passe', title: 'DS Asie', date: '2026-11-01' }),
      makeDeadline({ id: 'hier', title: 'DS Asie', date: '2026-12-09' }),
      makeDeadline({ id: 'loin', title: 'DS Asie', date: '2027-01-15' }),
      makeDeadline({ id: 'bientot', title: 'DS Asie', date: TODAY }),
    ];
    expect(find({ deadlines }, 'asie')).toEqual(['bientot', 'loin', 'hier', 'passe'].map((id) => `echeances:${id}`));
    const events = [event({ id: 'club', title: 'Club', date: '2026-09-02', category: 'perso', recurrence: { freq: 'weekly' } })];
    const [group] = search(buildIndex(makeData({ events }), TODAY), parseQuery('club'));
    expect(group!.hits[0]!.entry).toMatchObject({ date: '2026-12-16', to: '/agenda?vue=jour&date=2026-12-16' });
  });

  it('keeps the order of the groups and follows the filters', () => {
    const data = {
      subjects: [makeSubject({ id: 'asie', name: 'Asie' })],
      fiches: [makeFiche({ id: 'f', subjectId: 'asie', title: 'Asie' })],
      chapters: [makeChapter({ id: 'c', subjectId: 'asie', title: 'Asie' })],
      deadlines: [makeDeadline({ id: 'd', subjectId: 'asie', title: 'Asie' })],
      events: [event({ id: 'e', title: 'Exposé Asie' })],
      copies: [makeCopy({ id: 'k', subjectId: 'asie', title: 'Asie' })],
      cards: [makeCard({ id: 'q', subjectId: 'asie', ficheId: 'f', front: 'Asie : combien d’habitants ?' })],
    };
    expect(find(data, 'asie')).toEqual(['fiches:f', 'chapitres:c', 'matieres:asie', 'echeances:d', 'agenda:e', 'copies:k', 'cartes:q']);
    expect(find(data, 'asie', 'cours')).toEqual(['fiches:f', 'chapitres:c', 'matieres:asie', 'cartes:q']);
    expect(find(data, 'asie', 'dates')).toEqual(['echeances:d', 'agenda:e']);
    expect(find(data, '  ')).toEqual([]);
  });

  it('finds a flashcard by its question or its answer, never by its subject or its fiche alone', () => {
    const data = {
      fiches: [makeFiche({ id: 'f', subjectId: 'maths', title: 'Formes indéterminées' })],
      chapters: [makeChapter({ id: 'c', subjectId: 'maths', number: 3, title: 'Suites' })],
      cards: [
        makeCard({ id: 'q1', subjectId: 'maths', ficheId: 'f', front: 'Que vaut $\\lim_{x \\to 0} \\sin x$ en zéro ?', back: 'Elle est **nulle**.' }),
        makeCard({ id: 'q2', subjectId: 'maths', ficheId: undefined, chapterId: 'c', front: 'Suite majorée ?', back: 'Un plafond.' }),
        makeCard({ id: 'perdue', subjectId: 'maths', ficheId: 'effacee', front: 'Suite perdue ?' }),
      ],
    };
    expect(find(data, 'nulle')).toEqual(['cartes:q1']);
    expect(find(data, 'zero maths')).toEqual(['cartes:q1']);
    expect(find(data, 'indeterminees zero')).toEqual(['cartes:q1']);
    expect(find(data, 'maths')).toEqual(['fiches:f', 'chapitres:c', 'matieres:maths']);
    expect(find(data, 'formes')).toEqual(['fiches:f']);
    // Its TeX commands are not words; and it opens the page where it can be changed.
    expect(find(data, 'lim')).toEqual([]);
    const index = buildIndex(makeData({ subjects: [maths], ...data }), TODAY);
    expect(index.entries.filter((e) => e.group === 'cartes').map((e) => [e.to, e.detail])).toEqual([
      ['/fiches/f?carte=q1', 'Formes indéterminées'],
      ['/chapitres/c?carte=q2', chapterLabel(data.chapters[0]!)],
    ]);
  });

  it('never finds « Cycle et suivi », the journal nor « Mon profil », even with the module on', () => {
    const secret = 'zebre';
    const base = makeData();
    const data: AppData = {
      ...base,
      subjects: [maths],
      journal: [{ id: 'j', date: TODAY, text: secret }],
      studentProfiles: [{ id: 'p', subjectId: 'maths', strengths: [secret], weaknesses: [secret], notesMd: secret, updatedAt: TODAY }],
      grades: [{ id: 'g', subjectId: 'maths', date: TODAY, title: secret, grade: { value: 7, outOf: 20 } }],
      sleepLogs: [{ id: 's', date: TODAY, bedtime: '23:00', wakeTime: '07:00' }] as AppData['sleepLogs'],
      screenTimeLogs: [{ id: 't', date: TODAY, minutes: 90, topApp: secret }],
      habits: [{ id: 'h', name: secret, icon: 'bed', moment: 'soir', order: 0, from: TODAY }],
      habitDays: [{ id: 'hd', date: TODAY, done: ['h'] }],
      trainingLogs: [{ id: 'tr', date: TODAY, kind: 'autre', label: secret }],
      moodLogs: [{ id: 'm', date: TODAY, body: 1 }],
      settings: { ...base.settings, cycleTracking: true, firstName: secret },
    };
    const index = buildIndex(data, TODAY);
    expect(search(index, parseQuery(secret))).toEqual([]);
    expect(index.entries.map((e) => e.group)).toEqual(['matieres']);
    // A copy is found by its title, but its grade is not in the index.
    const withCopy = buildIndex({ ...data, copies: [makeCopy({ id: 'k', title: 'DS', grade: { value: 7, outOf: 20 } })] }, TODAY);
    expect(JSON.stringify(withCopy)).not.toContain('outOf');
  });
});

describe('excerpt and highlighting', () => {
  const shown = (contentMd: string, text: string) => {
    const [group] = search(buildIndex(makeData({ fiches: [makeFiche({ title: 'X', contentMd })] }), TODAY), parseQuery(text));
    return group?.hits[0] && contentExcerpt(group.hits[0].entry, parseQuery(text));
  };

  it('shows the passage around the word, without Markdown marks', () => {
    expect(shown('# Titre\n\nRien ici.\n\n- Le **théorème** de [Bolzano](https://exemple.fr) sert `souvent`.', 'bolz')).toEqual([
      { type: 'text', text: 'Le théorème de Bolzano sert souvent.' },
    ]);
    const long = `${'avant '.repeat(40)}cible ${'après '.repeat(60)}`;
    const [piece] = shown(long, 'cible')!;
    expect(piece).toMatchObject({ type: 'text' });
    const { text } = piece as { text: string };
    expect(text).toMatch(/^… avant .*cible après .* …$/);
    expect(text.length).toBeLessThan(170);
  });

  it('keeps a formula whole or leaves it out, and never searches its commands', () => {
    const source = `La dérivée $f'(a) = \\lim_{h \\to 0} \\frac{f(a+h)-f(a)}{h}$ donne la pente.`;
    // Too long to stand before the word: left out whole, « … » instead.
    expect(shown(source, 'pente')).toEqual([{ type: 'text', text: '… donne la pente.' }]);
    expect(shown(source, 'derivee')).toEqual([
      { type: 'text', text: 'La dérivée ' },
      { type: 'math', tex: "f'(a) = \\lim_{h \\to 0} \\frac{f(a+h)-f(a)}{h}" },
      { type: 'text', text: ' donne la pente.' },
    ]);
    const huge = `Le mot $${'x+'.repeat(200)}1$ fin.`;
    expect(shown(huge, 'mot')).toEqual([{ type: 'text', text: 'Le mot …' }]);
    expect(shown(source, 'frac')).toBeUndefined();
  });

  it('marks the start of the words found, accents and ligatures included', () => {
    const marked = (text: string, query: string) => highlight(text, parseQuery(query)).map((p) => (p.marked ? `[${p.text}]` : p.text)).join('');
    expect(marked('Raisonnement par récurrence', 'recur')).toBe('Raisonnement par [récur]rence');
    expect(marked('Chœur et cœur', 'coeu')).toBe('Chœur et [cœu]r');
    expect(marked('Rien', 'zut')).toBe('Rien');
  });
});

describe('index kept in memory', () => {
  it('is computed again only when the data or the day change', () => {
    const data = makeData({ subjects: [maths] });
    const index = getIndex(data, TODAY);
    expect(getIndex({ ...data, settings: { ...data.settings } } as AppData, TODAY)).toBe(index);
    expect(getIndex({ ...data, fiches: [] }, TODAY)).not.toBe(index);
    expect(getIndex(data, '2026-12-11')).not.toBe(getIndex(data, TODAY));
  });

  it('stays fluid with 300 fiches of 5 000 characters and 1 000 flashcards', () => {
    const words = ['fonction', 'dérivée', 'limite', 'suite', 'récurrence', 'vecteur', '**important**', '$x^2 + 1$', 'l’étude'];
    const text = (seed: number) => {
      let out = `# Fiche ${seed}\n\n`;
      for (let i = 0; out.length < 5000; i++) out += `${words[(i * 7 + seed) % words.length]} ${i % 40 === 39 ? '\n\n' : ''}`;
      return out;
    };
    const fiches = Array.from({ length: 300 }, (_, i) => makeFiche({ id: `f${i}`, title: `Fiche ${i}`, contentMd: text(i) }));
    const cards = Array.from({ length: 1000 }, (_, i) => makeCard({ id: `c${i}`, ficheId: `f${i % 300}`, front: text(i).slice(0, 120), back: text(i + 1).slice(0, 180) }));
    const data = makeData({ subjects: [histoire], fiches, cards });
    const start = performance.now();
    const index = buildIndex(data, TODAY);
    const built = performance.now() - start;
    const times = ['r', 're', 'recur', 'recurrence', 'derivee limite', 'introuvable'].map((q) => {
      const from = performance.now();
      search(index, parseQuery(q));
      return performance.now() - from;
    });
    if (process.env.MEASURE) console.log(`index ${built.toFixed(0)} ms, keystroke max ${Math.max(...times).toFixed(1)} ms`);
    // Wide margins: this only catches a change that would make typing slow.
    expect(built).toBeLessThan(3000);
    expect(Math.max(...times)).toBeLessThan(200);
  });
});

describe('last opened on this device', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('keeps the most recent first, once each, and reads the route', () => {
    rememberOpened({ kind: 'fiche', id: 'a' });
    rememberOpened({ kind: 'chapter', id: 'a' });
    rememberOpened({ kind: 'fiche', id: 'a' });
    expect(readRecent()).toEqual([
      { kind: 'fiche', id: 'a' },
      { kind: 'chapter', id: 'a' },
    ]);
    expect(openedItem('/fiches/asie-1/plein-ecran')).toEqual({ kind: 'fiche', id: 'asie-1' });
    expect(openedItem('/chapitres/ch%201')).toEqual({ kind: 'chapter', id: 'ch 1' });
    expect(openedItem('/matieres/maths')).toBeNull();
  });

  it('survives a damaged or forbidden storage', () => {
    localStorage.setItem(RECENT_KEY, '{oops');
    expect(readRecent()).toEqual([]);
    localStorage.setItem(RECENT_KEY, '[1, {"kind":"fiche"}, {"kind":"fiche","id":"x"}]');
    expect(readRecent()).toEqual([{ kind: 'fiche', id: 'x' }]);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    expect(readRecent()).toEqual([]);
    expect(() => rememberOpened({ kind: 'fiche', id: 'y' })).not.toThrow();
  });
});

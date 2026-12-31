import { useEffect, useMemo, useState, type MutableRefObject, type ReactNode } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { MathTex } from '../../ui/MathTex';
import { SubjectChip } from '../../ui/SubjectChip';
import { formatLongDate, formatShortDate, todayLocal } from '../../lib/dates';
import type { Piece } from '../../lib/excerpt';
import { useAppStore } from '../../store/useAppStore';
import { readRecent, RECENT_SHOWN } from './recent';
import type { KeyHandler } from './SearchHost';
import { contentExcerpt, getIndex, GROUP_LABELS, GROUP_LIMIT, highlight, parseQuery, search, type Query, type SearchEntry, type SearchFilter, type SearchGroup } from './search';

type Props = {
  text: string;
  filter: SearchFilter;
  onChoose: (to: string) => void;
  onFilter: (filter: SearchFilter) => void;
  /** Id of the line chosen with the arrows, for the field (`aria-activedescendant`). */
  onActive: (id: string | undefined) => void;
  keys: MutableRefObject<KeyHandler | null>;
};

type Line = { id: string; run: () => void };

function Marked({ text, query }: { text: string; query: Query }) {
  return (
    <>
      {highlight(text, query).map((part, i) =>
        part.marked ? (
          <mark key={i} className="rounded-[0.2rem] bg-primary-soft px-px text-primary">
            {part.text}
          </mark>
        ) : (
          part.text
        ),
      )}
    </>
  );
}

/** Text and formulas of a course, with the words found marked. */
function Pieces({ pieces, query }: { pieces: readonly Piece[]; query: Query }) {
  return <>{pieces.map((piece, i) => (piece.type === 'math' ? <MathTex key={i} tex={piece.tex} /> : <Marked key={i} text={piece.text} query={query} />))}</>;
}

function dateText(entry: SearchEntry): string | undefined {
  if (!entry.date) return undefined;
  if (entry.group === 'echeances' || entry.group === 'agenda') return formatLongDate(entry.date);
  return entry.group === 'chapitres' ? undefined : formatShortDate(entry.date);
}

/** Results of the search, or the last items opened while nothing is typed. Loaded on demand. */
export function SearchResults({ text, filter, onChoose, onFilter, onActive, keys }: Props) {
  const data = useAppStore(
    useShallow((s) => ({ subjects: s.subjects, chapters: s.chapters, fiches: s.fiches, deadlines: s.deadlines, events: s.events, copies: s.copies, cards: s.cards })),
  );
  const today = todayLocal();
  const index = getIndex(data, today);
  const query = useMemo(() => parseQuery(text), [text]);
  const results = useMemo(() => search(index, query, filter), [index, query, filter]);
  const [expanded, setExpanded] = useState<ReadonlySet<SearchGroup>>(new Set());
  const [active, setActive] = useState(-1);
  const subjectById = new Map(data.subjects.map((s) => [s.id, s]));

  // A new search starts folded, with no line chosen.
  const key = `${filter}|${query.text}`;
  const [shownKey, setShownKey] = useState(key);
  if (shownKey !== key) {
    setShownKey(key);
    setExpanded(new Set());
    setActive(-1);
  }

  const searching = query.terms.length > 0;
  const recent = useMemo(() => {
    const byKey = new Map(index.entries.map((e) => [`${e.group}:${e.id}`, e]));
    return readRecent()
      .flatMap((item) => byKey.get(`${item.kind === 'fiche' ? 'fiches' : 'chapitres'}:${item.id}`) ?? [])
      .slice(0, RECENT_SHOWN);
  }, [index]);

  // Everything the arrows go through, in the order shown.
  const lines: Line[] = [];
  const groups: { key: string; title: string; content: ReactNode[] }[] = [];

  function addLine(run: () => void, className: string, content: ReactNode, label?: string): ReactNode {
    const position = lines.length;
    const id = `search-line-${position}`;
    lines.push({ id, run });
    return (
      <div
        key={id}
        id={id}
        role="option"
        aria-selected={active === position}
        aria-label={label}
        onClick={run}
        className={`cursor-pointer rounded-control px-3 ${active === position ? 'bg-surface-sunken ring-1 ring-inset ring-primary/40' : 'hover:bg-surface-sunken/70'} ${className}`}
      >
        {content}
      </div>
    );
  }

  function entryLine(entry: SearchEntry, inContent: boolean): ReactNode {
    const subject = entry.subjectId ? subjectById.get(entry.subjectId) : undefined;
    const excerpt = inContent ? contentExcerpt(entry, query) : null;
    const facts = [entry.detail, dateText(entry)].filter(Boolean).join(' · ');
    return addLine(
      () => onChoose(entry.to),
      'py-2.5',
      <>
        <p className={`break-words text-sm font-semibold text-text ${entry.titlePieces ? 'line-clamp-2' : ''}`}>
          {entry.titlePieces ? <Pieces pieces={entry.titlePieces} query={query} /> : <Marked text={entry.title} query={query} />}
        </p>
        {(entry.group !== 'matieres' || facts) && (
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-muted">
            {subject && <SubjectChip color={subject.color}>{subject.name}</SubjectChip>}
            {facts && <span className="min-w-0 break-words">{facts}</span>}
          </p>
        )}
        {excerpt && (
          <p className="mt-1 break-words text-caption text-muted">
            <Pieces pieces={excerpt} query={query} />
          </p>
        )}
      </>,
    );
  }

  if (searching) {
    for (const { group, hits } of results) {
      const shown = expanded.has(group) ? hits : hits.slice(0, GROUP_LIMIT);
      const content = shown.map((hit) => entryLine(hit.entry, hit.inContent));
      if (shown.length < hits.length) {
        content.push(
          addLine(
            () => setExpanded(new Set([...expanded, group])),
            'flex min-h-[44px] items-center text-sm font-semibold text-primary',
            hits.length - shown.length === 1 ? 'Voir l’autre' : `Voir les ${hits.length - shown.length} autres`,
          ),
        );
      }
      groups.push({ key: group, title: `${GROUP_LABELS[group]} (${hits.length})`, content });
    }
  } else if (filter !== 'dates' && recent.length > 0) {
    groups.push({ key: 'recent', title: 'Ouverts récemment', content: recent.map((entry) => entryLine(entry, false)) });
  }

  const count = results.reduce((sum, g) => sum + g.hits.length, 0);
  const activeLine = lines[active]?.id;

  useEffect(() => onActive(activeLine), [activeLine, onActive]);
  useEffect(() => {
    if (activeLine) document.getElementById(activeLine)?.scrollIntoView?.({ block: 'nearest' });
  }, [activeLine]);
  useEffect(() => {
    keys.current = (pressed) => {
      if (lines.length === 0) return false;
      if (pressed === 'ArrowDown') setActive((active + 1) % lines.length);
      else if (pressed === 'ArrowUp') setActive(active <= 0 ? lines.length - 1 : active - 1);
      // Enter without a choice opens the first result, but nothing while the field is empty.
      else if (active >= 0) lines[active]?.run();
      else if (searching) lines[0]!.run();
      else return false;
      return true;
    };
    return () => {
      keys.current = null;
    };
  });

  return (
    <>
      <p className="sr-only" role="status">
        {!searching ? '' : count === 0 ? 'Aucun résultat' : `${count} résultat${count > 1 ? 's' : ''}`}
      </p>
      <div id="search-results" role="listbox" aria-label={searching ? 'Résultats' : 'Ouverts récemment'}>
        {groups.map((group) => (
          <div key={group.key} role="group" aria-labelledby={`search-group-${group.key}`} className="pb-2">
            <p id={`search-group-${group.key}`} className="px-3 pb-1 pt-2 text-overline uppercase text-muted">
              {group.title}
            </p>
            {group.content}
          </div>
        ))}
      </div>
      {searching && count === 0 && (
        <div className="px-3 py-6 text-center text-sm text-muted">
          <p className="break-words font-semibold text-text">Rien pour « {text.trim()} »</p>
          <p className="mt-1">Essaie un seul mot, ou juste son début.</p>
          {filter !== 'tout' && (
            <button type="button" className="mt-2 min-h-[44px] rounded-control px-3 font-semibold text-primary hover:underline" onClick={() => onFilter('tout')}>
              Chercher dans tout
            </button>
          )}
        </div>
      )}
      {!searching && groups.length === 0 && (
        <p className="px-3 py-6 text-center text-sm text-muted">
          {filter === 'dates' ? 'Tape le nom d’un DS, d’un devoir ou d’une matière.' : 'Tape un mot du titre ou du cours, une matière, ou « ch6 » pour un chapitre.'}
        </p>
      )}
    </>
  );
}

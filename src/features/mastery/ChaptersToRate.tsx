import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ChevronDown } from 'lucide-react';
import { Card } from '../../ui/Card';
import { SubjectChip } from '../../ui/SubjectChip';
import { showToast } from '../../ui/toast';
import type { Chapter, Level } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { useFiches } from '../cards/useFiches';
import { chapterLabel, sortChapters } from '../chapters/chapters';
import { sortSubjects } from '../subjects/subjects';
import { readFolded, writeFolded } from './toRateFold';
import { LevelPicker } from './LevelPicker';
import { chaptersToRate, levelLegend, withLevel } from './mastery';

/** Lines shown at first: the card stays small even when a whole year is to be rated. */
const SHOWN = 5;

/** What the old status said (before P2-M27), as a reminder only: it is never turned into a level. */
const OLD_STATUS: Partial<Record<Chapter['status'], string>> = { maitrise: 'maîtrisé', moyen: 'moyen' };

/** « N chapitres à évaluer »: one line per chapter without a level, rated in one tap. Gone when nothing is left. */
export function ChaptersToRate() {
  const subjects = useAppStore((s) => s.subjects);
  const chapters = useAppStore((s) => s.chapters);
  const fiches = useFiches();
  const upsertChapter = useAppStore((s) => s.upsertChapter);
  const [folded, setFolded] = useState(readFolded);
  const [all, setAll] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  /** Line rated last: the keyboard focus goes to the one that takes its place. */
  const ratedIndex = useRef<number | null>(null);

  const waiting = chaptersToRate(chapters, subjects, fiches);
  const sortedSubjects = sortSubjects(subjects);
  const ordered = sortedSubjects.flatMap((subject) => sortChapters(waiting.filter((c) => c.subjectId === subject.id)));
  const shown = all ? ordered : ordered.slice(0, SHOWN);

  useEffect(() => {
    if (ratedIndex.current === null) return;
    const rows = listRef.current?.querySelectorAll<HTMLElement>('[role="group"]');
    rows?.[Math.min(ratedIndex.current, rows.length - 1)]?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
    ratedIndex.current = null;
  }, [ordered.length]);

  if (ordered.length === 0) return null;

  function rate(chapter: Chapter, level: Level) {
    ratedIndex.current = shown.indexOf(chapter);
    upsertChapter(withLevel(chapter, level));
    showToast(`${chapterLabel(chapter)} : niveau ${level}`, { label: 'Annuler', run: () => useAppStore.getState().undo() });
  }

  function toggle() {
    writeFolded(!folded);
    setFolded(!folded);
  }

  return (
    <Card className="mb-6" aria-labelledby="to-rate-title">
      <h2 id="to-rate-title" className="text-heading text-brand">
        <button type="button" className="flex min-h-[44px] w-full items-center justify-between gap-3 text-left" aria-expanded={!folded} aria-controls="to-rate-list" onClick={toggle}>
          {ordered.length} chapitre{ordered.length > 1 ? 's' : ''} à évaluer
          <ChevronDown size={18} className={`shrink-0 text-muted transition-transform ${folded ? '' : 'rotate-180'}`} aria-hidden="true" />
        </button>
      </h2>
      {!folded && (
        <div id="to-rate-list" ref={listRef}>
          <p className="text-caption text-muted">Où en es-tu ? Un appui sur 0 à 4 suffit. Le niveau sert à trier tes révisions.</p>
          {sortedSubjects.map((subject) => {
            const rows = shown.filter((c) => c.subjectId === subject.id);
            if (rows.length === 0) return null;
            const legend = levelLegend(subject.kind);
            return (
              <section key={subject.id} className="mt-4" aria-label={`À évaluer en ${subject.name}`}>
                <SubjectChip color={subject.color}>{subject.name}</SubjectChip>
                {legend && <p className="mt-1.5 text-caption text-muted">{legend}</p>}
                <ul className="mt-1 divide-y divide-border">
                  {rows.map((chapter) => (
                    <li key={chapter.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-4">
                      <div className="min-w-0 flex-1 text-sm">
                        <Link to={`/chapitres/${chapter.id}`} className="break-words font-semibold hover:text-primary hover:underline">
                          {chapterLabel(chapter)}
                        </Link>
                        {OLD_STATUS[chapter.status] && <p className="text-caption text-muted">Avant, tu avais mis : {OLD_STATUS[chapter.status]}</p>}
                      </div>
                      <div className="sm:w-64">
                        <LevelPicker compact kind={subject.kind} value={undefined} label={`Niveau de ${chapterLabel(chapter)}`} onChange={(level) => rate(chapter, level)} />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          {ordered.length > SHOWN && (
            <button type="button" className="mt-1 min-h-[44px] text-sm font-semibold text-primary hover:underline" onClick={() => setAll(!all)}>
              {all ? 'Voir moins' : `Voir les ${ordered.length - SHOWN} autres`}
            </button>
          )}
        </div>
      )}
    </Card>
  );
}

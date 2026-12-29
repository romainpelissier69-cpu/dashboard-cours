import { useState } from 'react';
import { Card } from '../../ui/Card';
import { Button } from '../../ui/Button';
import type { Chapter, Level, Subject, SubjectKind } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { useFiches } from '../cards/useFiches';
import { KindToggle } from './KindToggle';
import { LevelPicker } from './LevelPicker';
import { effectiveLevel, KIND_LABELS, suggestKind, withLevel } from './mastery';

/** The kind of subject is chosen here when it is missing, or changed on request. */
function KindChooser({ subject, onDone, onCancel }: { subject: Subject; onDone: (kind: SubjectKind) => void; onCancel?: () => void }) {
  const suggested = suggestKind(subject.name);
  const [kind, setKind] = useState<SubjectKind | undefined>(subject.kind ?? suggested);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">
        {subject.kind ? 'Change le type de la matière : tes niveaux sont gardés, seuls les mots changent.' : 'De quel type est cette matière ? Les niveaux n’ont pas les mêmes mots en sciences et en lettres.'}
      </p>
      <KindToggle label={`Type de la matière ${subject.name}`} value={kind} onChange={setKind} suggested={suggested} />
      <div className="flex gap-2">
        <Button className="min-h-[44px]" disabled={!kind} onClick={() => kind && onDone(kind)}>
          Valider
        </Button>
        {onCancel && (
          <Button variant="secondary" className="min-h-[44px]" onClick={onCancel}>
            Annuler
          </Button>
        )}
      </div>
    </div>
  );
}

/** Level of mastery of a chapter, from 0 to 4, set in one tap; level 1 of a scientific chapter is derived from its fiches. */
export function ChapterMastery({ chapter, subject }: { chapter: Chapter; subject: Subject | undefined }) {
  const upsertChapter = useAppStore((s) => s.upsertChapter);
  const upsertSubject = useAppStore((s) => s.upsertSubject);
  const fiches = useFiches();
  const [changingKind, setChangingKind] = useState(false);

  if (!subject) return null;
  const shown = effectiveLevel(chapter, subject.kind, fiches);
  const set = (level: Level) => upsertChapter(withLevel(chapter, level));

  return (
    <Card className="mb-6" aria-labelledby="mastery-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 id="mastery-title" className="text-heading text-brand">
          Niveau de maîtrise
        </h2>
        {subject.kind && !changingKind && (
          <button
            type="button"
            className="min-h-[44px] text-caption font-semibold text-muted underline-offset-2 hover:text-text hover:underline"
            onClick={() => setChangingKind(true)}
          >
            Matière {KIND_LABELS[subject.kind].toLowerCase()} · changer
          </button>
        )}
      </div>
      {!subject.kind || changingKind ? (
        <KindChooser
          subject={subject}
          onDone={(kind) => {
            upsertSubject({ ...subject, kind });
            setChangingKind(false);
          }}
          onCancel={subject.kind ? () => setChangingKind(false) : undefined}
        />
      ) : (
        <>
          <LevelPicker
            kind={subject.kind}
            value={shown.level}
            onChange={set}
            label="Niveau de maîtrise du chapitre"
            minLevel={shown.auto ? 1 : 0}
            auto={shown.auto}
          />
          {shown.auto && <p className="mt-1 text-caption text-muted">Niveau 1 automatique : toutes les fiches du chapitre sont maîtrisées. Les niveaux plus hauts se règlent à la main.</p>}
          {chapter.level !== undefined && (
            <button
              type="button"
              className="mt-1 min-h-[44px] text-caption font-semibold text-muted underline-offset-2 hover:text-text hover:underline"
              onClick={() => upsertChapter(withLevel(chapter, undefined))}
            >
              Retirer le niveau
            </button>
          )}
        </>
      )}
    </Card>
  );
}

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { addDays, formatShortDate, todayLocal } from '../../lib/dates';
import { newId } from '../../lib/ids';
import { capitalizeFirst } from '../../lib/text';
import {
  DEADLINE_TYPES,
  deadlineSchema,
  type Chapter,
  type Deadline,
  type DeadlineType,
  type Fiche,
  type Level,
  type Subject,
} from '../../lib/schemas';
import { chapterLabel, sortChapters } from '../chapters/chapters';
import { sortFiches } from '../fiches/fiches';
import { LevelPicker } from '../mastery/LevelPicker';
import { effectiveLevel, kindOfSubject, levelLegend } from '../mastery/mastery';
import { DEFAULT_DEADLINE_MIN } from '../planner/planner';
import { sortSubjects } from '../subjects/subjects';
import { DEADLINE_TYPE_LABELS, defaultWeight, WEIGHT_LABELS } from './deadlines';
import { autoProgram, autoProgramRule, emptyAutoText, hasAutoProgram, isManualProgram } from './program';

type Props = {
  initial?: Deadline;
  subjects: Subject[];
  fiches: Fiche[];
  /** Chapters (V2.1): when the subject has some, the program is chosen chapter by chapter. */
  chapters?: Chapter[];
  /** Other deadlines, to compute the program since the previous test of the subject. */
  deadlines?: Deadline[];
  /** `chapterLevels`: levels set while choosing the program (only the chapters touched). */
  onSubmit: (deadline: Deadline, chapterLevels: Record<string, Level>) => void;
  onCancel: () => void;
  /** Opens on the program instead of the title (« Corriger »). */
  focusProgram?: boolean;
};

type FieldKey = 'subjectId' | 'title' | 'date' | 'startTime' | 'durationMin' | 'ficheIds';
type Errors = Partial<Record<FieldKey, string>>;

export function DeadlineForm({ initial, subjects, fiches, chapters = [], deadlines = [], onSubmit, onCancel, focusProgram = false }: Props) {
  const sortedSubjects = sortSubjects(subjects);
  const [subjectId, setSubjectId] = useState(initial?.subjectId ?? sortedSubjects[0]?.id ?? '');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [type, setType] = useState<DeadlineType>(initial?.type ?? 'DS');
  const [date, setDate] = useState(initial?.date ?? addDays(todayLocal(), 7));
  const [startTime, setStartTime] = useState(initial?.startTime ?? '');
  const [durationMin, setDurationMin] = useState(initial?.durationMin ? String(initial.durationMin) : '');
  const [weight, setWeight] = useState(String(initial?.weight ?? defaultWeight('DS')));
  // At creation only, the importance follows the type until it is chosen by hand (never on an existing deadline).
  const [weightTouched, setWeightTouched] = useState(false);
  const [scopeMode, setScopeMode] = useState<'all' | 'some'>(initial?.ficheIds.length ? 'some' : 'all');
  const [selected, setSelected] = useState<Set<string>>(() => new Set(initial?.ficheIds ?? []));
  const [errors, setErrors] = useState<Errors>({});
  const prefix = initial ? `deadline-${initial.id}` : 'deadline-new';
  // DS, composition, bac blanc: « Automatique » (nothing stored) unless a program was chosen.
  const [mode, setMode] = useState<'auto' | 'manual'>(initial && isManualProgram(initial) ? 'manual' : 'auto');
  /** Chapters ticked by hand; null = the proposal, which follows the subject, the type and the date. */
  const [program, setProgram] = useState<Set<string> | null>(() => (initial?.chapterIds?.length ? new Set(initial.chapterIds) : null));
  // A program made of fiches stays made of fiches, even once the subject has chapters.
  const [keepFiches, setKeepFiches] = useState(Boolean(initial?.ficheIds.length && !initial.chapterIds?.length));
  const [levels, setLevels] = useState<Record<string, Level>>({});
  const programRef = useRef<HTMLFieldSetElement>(null);

  useEffect(() => {
    if (!focusProgram) return;
    const section = programRef.current;
    section?.scrollIntoView?.({ block: 'center' });
    section?.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true });
  }, [focusProgram]);

  const today = todayLocal();
  const subjectFiches = sortFiches(fiches.filter((f) => f.subjectId === subjectId));
  const subjectChapters = sortChapters(chapters.filter((c) => c.subjectId === subjectId));
  const kind = kindOfSubject(subjectId, subjects);
  const byChapters = subjectChapters.length > 0 && !keepFiches;
  const canBeAuto = hasAutoProgram(type);
  const isAuto = canBeAuto && mode === 'auto';
  const computed = autoProgram({ id: initial?.id ?? '', subjectId, date, type }, { deadlines, fiches, chapters }, today);
  const proposal = () => new Set(computed.chapters.map((c) => c.id));
  const chosen = program ?? proposal();

  /** « Je choisis » starts from the computed list, already ticked. */
  function chooseByHand() {
    if (mode === 'manual') return;
    setMode('manual');
    setScopeMode('some');
    setKeepFiches(false);
    setProgram(proposal());
    setSelected(new Set(computed.fiches.map((f) => f.id)));
  }

  function toggleChapter(id: string) {
    setProgram((current) => {
      const next = new Set(current ?? proposal());
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleFiche(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    // Keep only fiches (or chapters) that still belong to the chosen subject, in display order.
    // An automatic program stores nothing: both lists stay empty.
    const ficheIds =
      isAuto || byChapters || (!canBeAuto && scopeMode === 'all') ? [] : subjectFiches.filter((f) => selected.has(f.id)).map((f) => f.id);
    const chapterIds = isAuto || !byChapters ? [] : subjectChapters.filter((c) => chosen.has(c.id)).map((c) => c.id);
    const candidate = {
      id: initial?.id ?? newId(`${DEADLINE_TYPE_LABELS[type]} ${title}`),
      subjectId,
      title,
      type,
      date,
      ...(startTime ? { startTime } : {}),
      ...(durationMin.trim() ? { durationMin: Number(durationMin) } : {}),
      weight: Number(weight),
      ficheIds,
      ...(chapterIds.length > 0 || initial?.chapterIds ? { chapterIds } : {}),
    };
    const result = deadlineSchema.safeParse(candidate);
    const next: Errors = {};
    if (!result.success) {
      for (const issue of result.error.issues) next[issue.path[0] as FieldKey] ??= issue.message;
    }
    if (!subjectId) next.subjectId = 'Choisis une matière';
    const orAuto = canBeAuto ? ', ou choisis « Automatique »' : '';
    if (!isAuto && byChapters && chapterIds.length === 0) next.ficheIds = `Coche au moins un chapitre au programme${orAuto}.`;
    if (!isAuto && !byChapters && (canBeAuto || scopeMode === 'some') && ficheIds.length === 0) {
      next.ficheIds = `Coche au moins une fiche${orAuto || ', ou choisis « Toutes les fiches »'}.`;
    }
    if (!result.success || Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }
    onSubmit(result.data, levels);
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Titre" htmlFor={`${prefix}-title`} error={errors.title}>
          <input
            id={`${prefix}-title`}
            className={inputClass}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="DS n°2 — Asie"
            autoFocus={!focusProgram}
          />
        </Field>
        <Field label="Matière" htmlFor={`${prefix}-subject`} error={errors.subjectId}>
          <select
            id={`${prefix}-subject`}
            className={inputClass}
            value={subjectId}
            onChange={(e) => {
              setSubjectId(e.target.value);
              setSelected(new Set());
              setProgram(null);
              setKeepFiches(false);
            }}
          >
            {sortedSubjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Type" htmlFor={`${prefix}-type`}>
          <select
            id={`${prefix}-type`}
            className={inputClass}
            value={type}
            onChange={(e) => {
              const next = e.target.value as DeadlineType;
              setType(next);
              if (!initial && !weightTouched) setWeight(String(defaultWeight(next)));
            }}
          >
            {DEADLINE_TYPES.map((t) => (
              <option key={t} value={t}>
                {DEADLINE_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Importance" htmlFor={`${prefix}-weight`}>
          <select id={`${prefix}-weight`} className={inputClass} value={weight}
            onChange={(e) => {
              setWeight(e.target.value);
              setWeightTouched(true);
            }}
          >
            {([1, 2, 3] as const).map((w) => (
              <option key={w} value={w}>
                {WEIGHT_LABELS[w]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Date" htmlFor={`${prefix}-date`} error={errors.date}>
          <input
            id={`${prefix}-date`}
            type="date"
            className={inputClass}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Heure" htmlFor={`${prefix}-time`} hint="Facultatif ; s’affiche dans l’Agenda" error={errors.startTime}>
            <input
              id={`${prefix}-time`}
              type="time"
              className={inputClass}
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
          </Field>
          <Field
            label="Durée (min)"
            htmlFor={`${prefix}-duration`}
            hint={`Facultatif ; ${DEFAULT_DEADLINE_MIN} min si vide`}
            error={errors.durationMin}
          >
            <input
              id={`${prefix}-duration`}
              type="number"
              min={5}
              step={5}
              placeholder={String(DEFAULT_DEADLINE_MIN)}
              className={inputClass}
              value={durationMin}
              onChange={(e) => setDurationMin(e.target.value)}
            />
          </Field>
        </div>
      </div>

      <fieldset ref={programRef} className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">{byChapters || canBeAuto ? 'Programme à réviser' : 'Périmètre (fiches à réviser)'}</legend>

        {canBeAuto && (
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['auto', 'Automatique', () => setMode('auto')],
                ['manual', 'Je choisis', chooseByHand],
              ] as const
            ).map(([value, label, choose]) => (
              <label
                key={value}
                className={`fx-press flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-control border px-3 text-sm font-semibold transition-colors focus-within:ring-2 focus-within:ring-primary ${
                  mode === value ? 'border-primary/50 bg-primary-soft text-primary' : 'border-border text-text hover:bg-surface-sunken'
                }`}
              >
                <input type="radio" name={`${prefix}-program-mode`} className="sr-only" checked={mode === value} onChange={choose} />
                {label}
              </label>
            ))}
          </div>
        )}

        {isAuto ? (
          <div className="rounded-control border border-border bg-surface-sunken/50 px-3 py-2.5 text-sm">
            <p className="text-caption text-muted">
              {computed.empty
                ? emptyAutoText({ type }, computed)
                : `${capitalizeFirst(autoProgramRule(computed, today))}. La liste se met à jour toute seule.`}
            </p>
            {!computed.empty && (
              <ul className="mt-2 flex flex-col gap-1.5" aria-label="Programme automatique">
                {[...computed.chapters.map((c) => ({ id: c.id, label: chapterLabel(c) })), ...computed.fiches.map((f) => ({ id: f.id, label: f.title }))].map(
                  (item) => (
                    <li key={item.id} className="flex items-start gap-2 font-medium">
                      <span className="mt-[0.45rem] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                      <span className="min-w-0 break-words">{item.label}</span>
                    </li>
                  ),
                )}
              </ul>
            )}
          </div>
        ) : byChapters ? (
          <>
            <p className="text-caption text-muted">
              Coche les chapitres au programme et indique ton niveau dans chacun, de 0 à 4{levelLegend(kind) ? ` : ${levelLegend(kind)}.` : '.'}
            </p>
            <div className="flex flex-wrap gap-1.5">
              <Button variant="ghost" className="px-2.5 py-1 text-caption" onClick={() => setProgram(proposal())}>
                {type === 'composition' ? 'Depuis la dernière composition' : 'Depuis le dernier DS'}
              </Button>
              <Button variant="ghost" className="px-2.5 py-1 text-caption" onClick={() => setProgram(new Set(subjectChapters.map((c) => c.id)))}>
                Tout cocher
              </Button>
              <Button variant="ghost" className="px-2.5 py-1 text-caption" onClick={() => setProgram(new Set())}>
                Tout décocher
              </Button>
            </div>
            <ul className="flex flex-col divide-y divide-border rounded-control border border-border">
              {subjectChapters.map((chapter) => {
                const label = chapterLabel(chapter);
                const checked = chosen.has(chapter.id);
                const shown = effectiveLevel(chapter, kind, fiches);
                return (
                  <li key={chapter.id} className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 ${checked ? '' : 'opacity-70'}`}>
                    <label className="flex min-w-[12rem] flex-1 cursor-pointer items-center gap-2.5 text-sm font-medium">
                      <input type="checkbox" className="h-4 w-4 accent-primary" checked={checked} onChange={() => toggleChapter(chapter.id)} />
                      {label}
                    </label>
                    <div className="w-full sm:w-64">
                      <LevelPicker
                        compact
                        kind={kind}
                        label={`Niveau de ${label}`}
                        value={levels[chapter.id] ?? shown.level}
                        minLevel={shown.auto ? 1 : 0}
                        onChange={(level) => setLevels((current) => ({ ...current, [chapter.id]: level }))}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <>
            {!canBeAuto && (
              <>
                <label className="flex items-center gap-2 text-sm">
                  <input type="radio" name={`${prefix}-scope`} checked={scopeMode === 'all'} onChange={() => setScopeMode('all')} />
                  Toutes les fiches de la matière{subjectFiches.length > 0 && ` (${subjectFiches.length})`}
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name={`${prefix}-scope`}
                    checked={scopeMode === 'some'}
                    onChange={() => setScopeMode('some')}
                    disabled={subjectFiches.length === 0}
                  />
                  Choisir les fiches
                </label>
              </>
            )}
            {canBeAuto && subjectFiches.length === 0 && <p className="text-caption text-muted">Pas encore de fiche dans cette matière.</p>}
            {(canBeAuto || scopeMode === 'some') && subjectFiches.length > 0 && (
              <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto rounded-control border border-border p-2">
                {subjectFiches.map((fiche) => (
                  <li key={fiche.id}>
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={selected.has(fiche.id)} onChange={() => toggleFiche(fiche.id)} />
                      <span className="flex-1">{fiche.title}</span>
                      <span className="text-xs text-muted">{formatShortDate(fiche.courseDate)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            {keepFiches && subjectChapters.length > 0 && (
              <Button variant="ghost" className="self-start px-2.5 py-1 text-caption" onClick={() => setKeepFiches(false)}>
                Choisir plutôt des chapitres
              </Button>
            )}
          </>
        )}
        {errors.ficheIds && (
          <p className="text-xs text-danger" role="alert">
            {errors.ficheIds}
          </p>
        )}
      </fieldset>

      <div className="flex gap-2">
        <Button type="submit">{initial ? 'Enregistrer' : "Ajouter l’échéance"}</Button>
        <Button variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
      </div>
    </form>
  );
}

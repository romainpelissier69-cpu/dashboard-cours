import { useState, type FormEvent } from 'react';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { addDays, formatShortDate, todayLocal } from '../../lib/dates';
import { newId } from '../../lib/ids';
import {
  DEADLINE_TYPES,
  deadlineSchema,
  type Chapter,
  type Deadline,
  type DeadlineType,
  type Fiche,
  type FicheStatus,
  type Subject,
} from '../../lib/schemas';
import { chapterLabel, sortChapters, suggestedChapters } from '../chapters/chapters';
import { sortFiches } from '../fiches/fiches';
import { StatusPicker } from '../fiches/StatusPicker';
import { DEFAULT_DEADLINE_MIN } from '../planner/planner';
import { sortSubjects } from '../subjects/subjects';
import { DEADLINE_TYPE_LABELS, defaultWeight, WEIGHT_LABELS } from './deadlines';

type Props = {
  initial?: Deadline;
  subjects: Subject[];
  fiches: Fiche[];
  /** Chapters (V2.1): when the subject has some, the program is chosen chapter by chapter. */
  chapters?: Chapter[];
  /** Other deadlines, to suggest the chapters since the previous test of the subject. */
  deadlines?: Deadline[];
  /** `chapterStatuses`: mastery set while choosing the program (only the changed chapters). */
  onSubmit: (deadline: Deadline, chapterStatuses: Record<string, FicheStatus>) => void;
  onCancel: () => void;
};

type FieldKey = 'subjectId' | 'title' | 'date' | 'startTime' | 'durationMin' | 'ficheIds';
type Errors = Partial<Record<FieldKey, string>>;

export function DeadlineForm({ initial, subjects, fiches, chapters = [], deadlines = [], onSubmit, onCancel }: Props) {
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
  const others = deadlines.filter((d) => d.id !== initial?.id);
  const suggestion = (forSubject: string, forDate: string) =>
    new Set(suggestedChapters(chapters, others, forSubject, forDate).map((c) => c.id));
  const [program, setProgram] = useState<Set<string>>(() =>
    initial?.chapterIds?.length ? new Set(initial.chapterIds) : suggestion(subjectId, date),
  );
  const [statuses, setStatuses] = useState<Record<string, FicheStatus>>({});

  const subjectFiches = sortFiches(fiches.filter((f) => f.subjectId === subjectId));
  const subjectChapters = sortChapters(chapters.filter((c) => c.subjectId === subjectId));
  const byChapters = subjectChapters.length > 0;

  function toggleChapter(id: string) {
    setProgram((current) => {
      const next = new Set(current);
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
    const ficheIds = byChapters || scopeMode === 'all' ? [] : subjectFiches.filter((f) => selected.has(f.id)).map((f) => f.id);
    const chapterIds = subjectChapters.filter((c) => program.has(c.id)).map((c) => c.id);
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
      ...(byChapters ? { chapterIds } : {}),
    };
    const result = deadlineSchema.safeParse(candidate);
    const next: Errors = {};
    if (!result.success) {
      for (const issue of result.error.issues) next[issue.path[0] as FieldKey] ??= issue.message;
    }
    if (!subjectId) next.subjectId = 'Choisis une matière';
    if (byChapters && chapterIds.length === 0) next.ficheIds = 'Coche au moins un chapitre au programme.';
    if (!byChapters && scopeMode === 'some' && ficheIds.length === 0) {
      next.ficheIds = 'Coche au moins une fiche, ou choisis « Toutes les fiches ».';
    }
    if (!result.success || Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }
    onSubmit(result.data, statuses);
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
            autoFocus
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
              setProgram(suggestion(e.target.value, date));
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

      {byChapters ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold">Programme : chapitres à revoir</legend>
          <p className="-mt-1 text-caption text-muted">Coche les chapitres de cette évaluation et indique où tu en es dans chacun.</p>
          <div className="flex flex-wrap gap-1.5">
            <Button variant="ghost" className="px-2.5 py-1 text-caption" onClick={() => setProgram(suggestion(subjectId, date))}>
              Depuis le dernier DS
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
              const checked = program.has(chapter.id);
              return (
                <li key={chapter.id} className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 ${checked ? '' : 'opacity-70'}`}>
                  <label className="flex min-w-[12rem] flex-1 cursor-pointer items-center gap-2.5 text-sm font-medium">
                    <input type="checkbox" className="h-4 w-4 accent-primary" checked={checked} onChange={() => toggleChapter(chapter.id)} />
                    {label}
                  </label>
                  <StatusPicker
                    compact
                    label={`Maîtrise de ${label}`}
                    value={statuses[chapter.id] ?? chapter.status}
                    onChange={(status) => setStatuses((current) => ({ ...current, [chapter.id]: status }))}
                  />
                </li>
              );
            })}
          </ul>
          {errors.ficheIds && (
            <p className="text-xs text-danger" role="alert">
              {errors.ficheIds}
            </p>
          )}
        </fieldset>
      ) : (
      <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">Périmètre (fiches à réviser)</legend>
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
          {scopeMode === 'some' && (
            <ul className="ml-6 flex max-h-56 flex-col gap-1 overflow-y-auto rounded-control border border-border p-2">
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
          {errors.ficheIds && (
            <p className="text-xs text-danger" role="alert">
              {errors.ficheIds}
            </p>
          )}
        </fieldset>
      )}

      <div className="flex gap-2">
        <Button type="submit">{initial ? 'Enregistrer' : "Ajouter l’échéance"}</Button>
        <Button variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
      </div>
    </form>
  );
}

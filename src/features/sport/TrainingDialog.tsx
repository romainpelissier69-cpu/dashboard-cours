import { useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { DialogFrame } from '../../ui/DialogFrame';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { useDismiss } from '../../ui/useDismiss';
import { formatWeekdayDate, todayLocal } from '../../lib/dates';
import { RATINGS, TRAINING_KINDS, type TrainingKind, type TrainingLog } from '../../lib/schemas';
import { capitalizeFirst } from '../../lib/text';
import { formatMinutes } from '../../lib/time';
import { deleteTraining, trainingLogId, upsertTraining } from '../../store/lifeOperations';
import { useAppStore } from '../../store/useAppStore';
import { removeTraining, saveTraining } from '../habits/habitActions';
import { occurrenceContext } from '../habits/habits';
import { INTENSITY_LABELS, TRAINING_KIND_LABELS } from '../habits/labels';
import { lastOfKind, plannedKinds } from './training';

const DURATIONS = [30, 45, 60, 90, 120, 150];
const MAX_DURATION = 600;

/** One answer of a row. `hint`: the value of the last time, only shown: nothing is saved without a tap. */
function Choice({ pressed, hint, label, onClick, children }: { pressed: boolean; hint: boolean; label?: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={label && (hint ? `${label}, comme la dernière fois` : label)}
      onClick={onClick}
      className={`fx-press flex min-h-[44px] items-center justify-center rounded-control border px-1.5 text-center text-sm font-semibold leading-tight ${
        pressed ? 'border-primary/40 bg-primary-soft text-primary' : hint ? 'border-dashed border-border-strong text-muted hover:bg-surface-sunken' : 'border-border text-text hover:bg-surface-sunken'
      }`}
    >
      {children}
    </button>
  );
}

type Props = {
  date: string;
  /** The training to correct; without it, the last one of the day, or a new one. */
  log?: TrainingLog;
  /** Starts with a new training even when the day has one. */
  fresh?: boolean;
  /** The day can be changed (Sport tab). */
  pickDate?: boolean;
  onClose: () => void;
};

/** « Entraînement »: one tap saves it; duration and intensity come after, if wanted. */
export function TrainingDialog({ date: firstDate, log, fresh = false, pickDate = false, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onClose, '[data-autofocus]');
  const logs = useAppStore((s) => s.trainingLogs);
  const [date, setDate] = useState(log?.date ?? firstDate);
  const [currentId, setCurrentId] = useState(() => log?.id ?? (fresh ? undefined : logs.filter((l) => l.date === firstDate).at(-1)?.id));
  const [other, setOther] = useState(false);
  const [error, setError] = useState<string>();
  const current = logs.find((l) => l.id === currentId);
  const planned = plannedKinds(date, occurrenceContext(useAppStore.getState()));
  const last = current ? lastOfKind(logs, current) : {};
  const today = todayLocal();

  function choose(kind: TrainingKind) {
    if (current?.kind === kind) return;
    const id = trainingLogId(logs.filter((l) => l.id !== currentId), date, kind);
    if (!current) saveTraining({ id, date, kind });
    else {
      // The id says the day and the kind: another kind is another entry, in one step.
      const { label: _label, ...rest } = current;
      void _label;
      useAppStore.getState().update((data) => upsertTraining(deleteTraining(data, current.id), { ...rest, id, kind }));
    }
    setCurrentId(id);
  }

  function change(patch: Partial<TrainingLog>) {
    if (!current) return;
    const next = { ...current, ...patch };
    for (const key of ['durationMin', 'intensity', 'label'] as const) if (next[key] === undefined) delete next[key];
    saveTraining(next);
  }

  function typeDuration(text: string) {
    if (!text.trim()) return setError(undefined);
    const minutes = Number(text);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > MAX_DURATION) return setError(`De 1 à ${MAX_DURATION} minutes.`);
    setError(undefined);
    change({ durationMin: minutes });
  }

  return createPortal(
    <DialogFrame ref={ref} labelledBy="training-title" describedBy="training-hint">
      <div className="-mx-1 flex max-h-[78vh] flex-col gap-4 overflow-y-auto px-1">
        <div>
          <h2 id="training-title" className="text-heading text-brand">
            Entraînement
          </h2>
          <p id="training-hint" className="mt-1 text-sm text-muted" aria-live="polite">
            {capitalizeFirst(formatWeekdayDate(date))}. {current ? 'Enregistré. Le reste est facultatif.' : 'Un appui suffit.'}
          </p>
        </div>
        {pickDate && !current && (
          <Field label="Jour" htmlFor="training-date">
            <input id="training-date" type="date" className={inputClass} value={date} max={today} onChange={(event) => setDate(event.target.value || today)} />
          </Field>
        )}
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Type d’entraînement">
          {TRAINING_KINDS.map((kind, index) => {
            const pressed = current?.kind === kind;
            const expected = !current && planned.includes(kind);
            return (
              <button
                key={kind}
                type="button"
                aria-pressed={pressed}
                data-autofocus={(planned[0] ? planned[0] === kind : index === 0) || undefined}
                onClick={() => choose(kind)}
                className={`fx-press flex min-h-[72px] flex-col items-center justify-center gap-0.5 rounded-control border text-base font-semibold ${
                  pressed ? 'border-primary/40 bg-primary-soft text-primary' : expected ? 'border-primary bg-surface-raised text-text' : 'border-border text-text hover:bg-surface-sunken'
                }`}
              >
                <span className="inline-flex items-center gap-1">
                  {pressed && <Check size={16} strokeWidth={3} aria-hidden="true" />}
                  {TRAINING_KIND_LABELS[kind]}
                </span>
                {expected && <span className="text-caption font-medium text-muted">Prévu</span>}
              </button>
            );
          })}
        </div>
        {current && (
          <>
            {current.kind === 'autre' && (
              <Field label="Lequel ? (facultatif)" htmlFor="training-label">
                <input
                  key={current.id}
                  id="training-label"
                  className={inputClass}
                  maxLength={40}
                  autoComplete="off"
                  defaultValue={current.label ?? ''}
                  onBlur={(event) => {
                    const label = event.target.value.trim() || undefined;
                    if (label !== current.label) change({ label });
                  }}
                />
              </Field>
            )}
            <fieldset>
              <legend className="text-sm font-semibold text-text">Durée (facultatif)</legend>
              <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                {DURATIONS.map((minutes) => (
                  <Choice
                    key={minutes}
                    pressed={current.durationMin === minutes}
                    hint={current.durationMin === undefined && last.durationMin === minutes}
                    label={formatMinutes(minutes)}
                    onClick={() => {
                      setOther(false);
                      change({ durationMin: current.durationMin === minutes ? undefined : minutes });
                    }}
                  >
                    {formatMinutes(minutes)}
                  </Choice>
                ))}
                <Choice pressed={other || (current.durationMin !== undefined && !DURATIONS.includes(current.durationMin))} hint={false} onClick={() => setOther(!other)}>
                  {current.durationMin !== undefined && !DURATIONS.includes(current.durationMin) ? formatMinutes(current.durationMin) : 'Autre'}
                </Choice>
              </div>
              {other && (
                <Field label="Durée en minutes" htmlFor="training-duration" error={error} className="mt-2">
                  <input id="training-duration" inputMode="numeric" autoComplete="off" className={inputClass} defaultValue={current.durationMin ?? ''} onChange={(event) => typeDuration(event.target.value)} />
                </Field>
              )}
            </fieldset>
            <fieldset>
              <legend className="text-sm font-semibold text-text">Intensité (facultatif)</legend>
              <div className="mt-1.5 grid grid-cols-5 gap-1.5">
                {RATINGS.map((value) => (
                  <Choice
                    key={value}
                    pressed={current.intensity === value}
                    hint={current.intensity === undefined && last.intensity === value}
                    label={INTENSITY_LABELS[value]}
                    onClick={() => change({ intensity: current.intensity === value ? undefined : value })}
                  >
                    <span className="text-xs">{INTENSITY_LABELS[value]}</span>
                  </Choice>
                ))}
              </div>
            </fieldset>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex">
                <Button
                  variant="danger"
                  aria-label="Supprimer cet entraînement"
                  className="min-h-[44px]"
                  onClick={() => {
                    removeTraining(current.id);
                    onClose();
                  }}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </Button>
                <Button variant="ghost" className="min-h-[44px] px-2" onClick={() => setCurrentId(undefined)}>
                  <Plus size={16} aria-hidden="true" /> Un deuxième
                </Button>
              </div>
              <Button className="min-h-[44px]" onClick={onClose}>
                Terminé
              </Button>
            </div>
          </>
        )}
        {!current && (
          <Button variant="secondary" className="min-h-[44px] self-end" onClick={onClose}>
            Annuler
          </Button>
        )}
      </div>
    </DialogFrame>,
    document.body,
  );
}

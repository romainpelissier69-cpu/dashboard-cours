import { useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../../ui/Button';
import { DialogFrame } from '../../ui/DialogFrame';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { useDismiss } from '../../ui/useDismiss';
import { currentTimeLocal, todayLocal } from '../../lib/dates';
import { fromMinutes, toMinutes } from '../../lib/time';
import { clockLabel } from '../../lib/words';
import { clearNight } from '../../store/lifeOperations';
import { useAppStore } from '../../store/useAppStore';
import { bedtimeProposals, estimateNight } from '../habits/estimates';
import { openNight } from '../habits/habits';
import { DontKnow } from './DontKnow';
import { moveBedtime, recordNight } from './nightActions';
import { nightLabel, sleepMinutesOk } from './tracking';

/**
 * `bedtime`: awake, but « Je vais dormir » was forgotten. `wake`: the night was never closed.
 * `move`: corrects the bedtime of the open night.
 */
export type NightQuestionKind = 'bedtime' | 'wake' | 'move';

const TITLES: Record<NightQuestionKind, string> = {
  bedtime: 'À quelle heure tu t’es couché ?',
  wake: 'À quelle heure tu t’es levé ?',
  move: 'À quelle heure tu t’es couché ?',
};

const around = (time: string) => [-30, 0, 30].map((by) => fromMinutes((toMinutes(time) + by + 24 * 60) % (24 * 60)));

/** Asks the one time that is missing: three proposals, a field, or « Je ne sais plus ». */
export function NightQuestion({ kind, onClose }: { kind: NightQuestionKind; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onClose, '[data-autofocus]');
  // The moment of the question: the wake-up time, even if answering takes a while.
  const [now] = useState(() => new Date());
  const logs = useAppStore((s) => s.sleepLogs);
  const settings = useAppStore((s) => s.settings);
  const night = openNight({ sleepLogs: logs, settings }, now);
  const date = kind === 'bedtime' ? todayLocal(now) : (night?.wakeDay ?? todayLocal(now));
  const estimate = estimateNight(logs, date);
  const [time, setTime] = useState(kind === 'move' ? (night?.bedtime ?? '') : '');
  const [error, setError] = useState<string>();
  const proposals = kind === 'bedtime' ? bedtimeProposals(logs, date) : kind === 'wake' ? around(estimate?.wakeTime ?? '07:00') : [];

  function answer(value: string, estimated = false) {
    if (!value) return setError('Indique une heure.');
    if (kind === 'move') {
      const wrong = moveBedtime(value, now);
      return wrong ? setError(wrong) : onClose();
    }
    const log = kind === 'bedtime' ? { date, bedtime: value, wakeTime: currentTimeLocal(now) } : { date, bedtime: night?.bedtime ?? '23:00', wakeTime: value };
    if (!sleepMinutesOk(log)) return setError('Cette nuit durerait plus de 16 heures : vérifie l’heure.');
    recordNight({ ...log, ...(estimated ? { estimated } : {}) }, now);
    onClose();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    answer(time);
  }

  const guess = kind === 'bedtime' ? estimate?.bedtime : kind === 'wake' ? estimate?.wakeTime : undefined;
  return createPortal(
    <DialogFrame ref={ref} labelledBy="night-question-title" describedBy="night-question-hint">
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <div>
          <h2 id="night-question-title" className="text-heading text-brand">
            {TITLES[kind]}
          </h2>
          <p id="night-question-hint" className="mt-1 text-sm text-muted">
            {nightLabel(date)}
            {kind === 'wake' && night ? `, couché à ${clockLabel(night.bedtime)}` : ''}
          </p>
        </div>
        {proposals.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {proposals.map((value, index) => (
              <Button key={value} variant="secondary" className="min-h-[48px] tabular-nums" onClick={() => answer(value)} data-autofocus={index === 1 || undefined}>
                {clockLabel(value)}
              </Button>
            ))}
          </div>
        )}
        <Field label={kind === 'move' ? 'Heure du coucher' : 'Autre heure'} htmlFor="night-question-time" error={error}>
          <input
            id="night-question-time"
            type="time"
            className={`${inputClass} min-h-[44px]`}
            value={time}
            onChange={(event) => {
              setTime(event.target.value);
              setError(undefined);
            }}
          />
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <DontKnow onClick={guess ? () => answer(guess, true) : undefined} />
          <div className="ml-auto flex gap-2">
            {kind === 'wake' ? (
              <Button
                variant="secondary"
                className="min-h-[44px]"
                onClick={() => {
                  useAppStore.getState().update(clearNight);
                  onClose();
                }}
              >
                Laisser vide
              </Button>
            ) : (
              <Button variant="secondary" onClick={onClose} className="min-h-[44px]">
                Annuler
              </Button>
            )}
            <Button type="submit" className="min-h-[44px]">
              Enregistrer
            </Button>
          </div>
        </div>
      </form>
    </DialogFrame>,
    document.body,
  );
}

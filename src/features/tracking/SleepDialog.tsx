import { useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { DialogFrame } from '../../ui/DialogFrame';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { showToast } from '../../ui/toast';
import { useDismiss } from '../../ui/useDismiss';
import { todayLocal } from '../../lib/dates';
import { MAX_SLEEP_MIN, SLEEP_QUALITIES, sleepMinutes, type SleepLog, type SleepQuality } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { saveNight } from '../../store/lifeOperations';
import { estimateNight } from '../habits/estimates';
import { DontKnow } from './DontKnow';
import { formatHours, nightLabel, SLEEP_QUALITY_LABELS } from './tracking';

const undoAction = { label: 'Annuler', run: () => useAppStore.getState().undo() };

type Props = { log?: SleepLog; /** Wake-up day of a new night: today by default. */ defaultDate?: string; onClose: () => void };

/**
 * Enters or corrects one night (P2-M10). A night is dated by its wake-up day; saving a day that already has a
 * night corrects it (one entry per night, never two).
 */
export function SleepDialog({ log, defaultDate, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onClose);
  const logs = useAppStore((s) => s.sleepLogs);
  const update = useAppStore((s) => s.update);
  const remove = useAppStore((s) => s.deleteSleepLog);
  const today = todayLocal();
  // A new night starts from the times of the last one (habits change slowly).
  const last = [...logs].sort((a, b) => b.date.localeCompare(a.date))[0];
  const [date, setDate] = useState(log?.date ?? defaultDate ?? today);
  const [bedtime, setBedtime] = useState(log?.bedtime ?? last?.bedtime ?? '23:00');
  const [wakeTime, setWakeTime] = useState(log?.wakeTime ?? last?.wakeTime ?? '07:00');
  const [quality, setQuality] = useState<SleepQuality | undefined>(log?.quality);
  const minutes = bedtime && wakeTime ? sleepMinutes(bedtime, wakeTime) : 0;
  const error =
    !bedtime || !wakeTime
      ? 'Indique l’heure de coucher et l’heure de lever.'
      : minutes === 0
        ? 'Le coucher et le lever ne peuvent pas être à la même heure.'
        : minutes > MAX_SLEEP_MIN
          ? 'Nuit de plus de 16 heures : vérifie les heures (le coucher est-il bien le soir ?).'
          : undefined;
  const replaced = logs.find((l) => l.date === date && l.date !== log?.date);
  const entered = logs.find((l) => l.date === date);
  const estimate = entered && !entered.estimated ? null : estimateNight(logs, date);

  function dontKnow() {
    if (!estimate) return;
    update((data) => saveNight(data, { date, ...estimate, estimated: true }, log?.date));
    showToast('Nuit estimée', undoAction);
    onClose();
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (error) return;
    // Typed by hand, the night is a real one: « estimé » goes.
    update((data) => saveNight(data, { date, bedtime, wakeTime, ...(quality ? { quality } : {}) }, log?.date));
    showToast(log || replaced ? 'Nuit corrigée' : 'Nuit enregistrée', undoAction);
    onClose();
  }

  function destroy() {
    if (!log) return;
    remove(log.date);
    showToast('Nuit supprimée', undoAction);
    onClose();
  }

  return createPortal(
    <DialogFrame ref={ref} labelledBy="sleep-title" describedBy="sleep-hint">
      <form onSubmit={save} className="-mx-1 flex max-h-[78vh] flex-col gap-4 overflow-y-auto px-1" noValidate>
        <div>
          <h2 id="sleep-title" className="text-heading text-brand">
            {log ? 'Corriger la nuit' : 'Saisir une nuit'}
          </h2>
          <p id="sleep-hint" className="mt-1 text-sm text-muted">
            {nightLabel(date)}. {log?.estimated ? 'Valeur estimée : l’enregistrer la rend réelle.' : 'La nuit porte la date du réveil.'}
          </p>
        </div>
        <Field label="Jour du réveil" htmlFor="sleep-date">
          <input id="sleep-date" type="date" className={inputClass} value={date} max={today} required onChange={(e) => setDate(e.target.value || today)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Coucher" htmlFor="sleep-bedtime">
            <input id="sleep-bedtime" type="time" className={inputClass} value={bedtime} required onChange={(e) => setBedtime(e.target.value)} />
          </Field>
          <Field label="Lever" htmlFor="sleep-wake">
            <input id="sleep-wake" type="time" className={inputClass} value={wakeTime} required onChange={(e) => setWakeTime(e.target.value)} />
          </Field>
        </div>
        <p className="-mt-2 text-sm" aria-live="polite">
          Durée : <strong className="tabular-nums">{error ? '—' : formatHours(minutes)}</strong>
        </p>
        <fieldset>
          <legend className="text-sm font-semibold text-text">Qualité (facultatif)</legend>
          <div className="mt-1.5 grid grid-cols-5 gap-1.5">
            {SLEEP_QUALITIES.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={quality === value}
                aria-label={`${value} sur 5 : ${SLEEP_QUALITY_LABELS[value]}`}
                title={SLEEP_QUALITY_LABELS[value]}
                onClick={() => setQuality(quality === value ? undefined : value)}
                className={`min-h-[44px] rounded-control border text-sm font-semibold tabular-nums ${
                  quality === value ? 'border-primary/40 bg-primary-soft text-primary' : 'border-border text-text hover:bg-surface-sunken'
                }`}
              >
                {value}
              </button>
            ))}
          </div>
          <p className="mt-1 text-caption text-muted">{quality ? SLEEP_QUALITY_LABELS[quality] : '1 très mauvaise · 3 moyenne · 5 très bonne'}</p>
        </fieldset>
        {replaced && (
          <p className="rounded-control border border-warning/25 bg-warning-soft px-3 py-2 text-caption font-medium text-warning">
            Cette nuit est déjà saisie ({replaced.bedtime} → {replaced.wakeTime}) : l’enregistrer la corrige, sans en créer une deuxième.
          </p>
        )}
        {error && (
          <p className="text-caption font-medium text-danger" role="alert">
            {error}
          </p>
        )}
        <div className="flex items-center justify-between gap-2">
          {log ? (
            <Button variant="danger" onClick={destroy} aria-label="Supprimer la nuit" className="min-h-[44px]">
              <Trash2 size={16} aria-hidden="true" /> <span className="hidden sm:inline">Supprimer</span>
            </Button>
          ) : (
            <DontKnow onClick={estimate ? dontKnow : undefined} />
          )}
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose} className="min-h-[44px]">
              Annuler
            </Button>
            <Button type="submit" className="min-h-[44px]" disabled={error !== undefined}>
              Enregistrer
            </Button>
          </div>
        </div>
      </form>
    </DialogFrame>,
    document.body,
  );
}

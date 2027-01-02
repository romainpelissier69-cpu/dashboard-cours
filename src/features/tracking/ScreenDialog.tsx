import { useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { DialogFrame } from '../../ui/DialogFrame';
import { Field } from '../../ui/Field';
import { Stepper } from '../../ui/Stepper';
import { inputClass } from '../../ui/styles';
import { showToast } from '../../ui/toast';
import { useDismiss } from '../../ui/useDismiss';
import { formatLongDate, todayLocal } from '../../lib/dates';
import type { ScreenTimeLog } from '../../lib/schemas';
import { formatMinutes } from '../../lib/time';
import { useAppStore } from '../../store/useAppStore';
import { estimateScreen, screenShortcuts } from '../habits/estimates';
import { DontKnow } from './DontKnow';
import { readScreenInput } from './tracking';

const undoAction = { label: 'Annuler', run: () => useAppStore.getState().undo() };
const DAY_MIN = 24 * 60;

type Props = {
  log?: ScreenTimeLog;
  defaultDate?: string;
  /** « Laisser vide »: this day is not asked about again. */
  onLeaveEmpty?: () => void;
  onClose: () => void;
};

/** Enters or corrects the screen time of one day, without the keyboard (P2-M30): one entry per day, never two. */
export function ScreenDialog({ log, defaultDate, onLeaveEmpty, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onClose, '[data-autofocus]');
  const logs = useAppStore((s) => s.screenTimeLogs);
  const habits = useAppStore((s) => s.habits);
  const setScreenTime = useAppStore((s) => s.setScreenTime);
  const remove = useAppStore((s) => s.deleteScreenTime);
  const today = todayLocal();
  const [date, setDate] = useState(log?.date ?? defaultDate ?? today);
  const [hours, setHours] = useState(log ? String(Math.floor(log.minutes / 60)) : '');
  const [minutes, setMinutes] = useState(log ? String(log.minutes % 60) : '');
  const [topApp, setTopApp] = useState(log?.topApp ?? '');
  const [error, setError] = useState<string>();
  const entered = logs.find((l) => l.date === date);
  const replaced = date !== log?.date && entered;
  const estimate = entered && !entered.estimated ? null : estimateScreen(logs, date);
  const goal = habits.find((h) => h.auto === 'ecran' && h.from <= date && (!h.until || date <= h.until))?.target;

  function record(total: number) {
    setScreenTime({ date, minutes: total, ...(topApp.trim() ? { topApp: topApp.trim() } : {}) }, log?.date);
    showToast(log || replaced ? 'Temps d’écran corrigé' : 'Temps d’écran enregistré', undoAction);
    onClose();
  }

  function save(event: FormEvent) {
    event.preventDefault();
    const read = readScreenInput(hours, minutes);
    if (!read.ok) return setError(read.error);
    record(read.minutes);
  }

  function step(by: number) {
    const read = readScreenInput(hours || '0', minutes || '0');
    const total = Math.min(DAY_MIN, Math.max(0, (read.ok ? read.minutes : 0) + by));
    setHours(String(Math.floor(total / 60)));
    setMinutes(String(total % 60));
    setError(undefined);
  }

  function dontKnow() {
    if (estimate === null) return;
    setScreenTime({ date, minutes: estimate, estimated: true }, log?.date);
    showToast(`Temps d’écran estimé : ${formatMinutes(estimate)}`, undoAction);
    onClose();
  }

  function destroy() {
    if (!log) return;
    remove(log.date);
    showToast('Temps d’écran supprimé', undoAction);
    onClose();
  }

  return createPortal(
    <DialogFrame ref={ref} labelledBy="screen-title" describedBy="screen-hint">
      <form onSubmit={save} className="-mx-1 flex max-h-[78vh] flex-col gap-4 overflow-y-auto px-1" noValidate>
        <div>
          <h2 id="screen-title" className="text-heading text-brand">
            {log ? 'Corriger le temps d’écran' : 'Saisir le temps d’écran'}
          </h2>
          <p id="screen-hint" className="mt-1 text-sm text-muted">
            {log?.estimated ? 'Valeur estimée : l’enregistrer la rend réelle.' : 'Le total de la journée, lu dans Réglages › Temps d’écran de l’iPhone.'}
          </p>
        </div>
        <fieldset>
          <legend className="text-sm font-semibold text-text">D’un appui</legend>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {screenShortcuts(logs, date).map((value, index) => (
              <Button key={value} variant="secondary" className="min-h-[44px] tabular-nums" onClick={() => record(value)} data-autofocus={index === 0 || undefined}>
                {formatMinutes(value)}
              </Button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="text-sm font-semibold text-text">Ou au plus juste</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-3">
            <Stepper
              id="screen-hours"
              label="Heures"
              unit="h"
              value={hours}
              onStep={(direction) => step(direction * 60)}
              onChange={(text) => {
                setHours(text);
                setError(undefined);
              }}
            />
            <Stepper
              id="screen-minutes"
              label="Minutes"
              unit="min"
              value={minutes}
              onStep={(direction) => step(direction * 5)}
              onChange={(text) => {
                setMinutes(text);
                setError(undefined);
              }}
            />
          </div>
          {typeof goal === 'number' && <p className="mt-2 text-center text-caption text-muted">Objectif : moins de {formatMinutes(goal)}</p>}
        </fieldset>
        <Field label="Jour" htmlFor="screen-date" hint={formatLongDate(date)}>
          <input id="screen-date" type="date" className={inputClass} value={date} max={today} required onChange={(e) => setDate(e.target.value || today)} />
        </Field>
        <details className="rounded-control bg-surface-sunken/60 px-3.5 py-1 text-sm">
          <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold text-text">Plus de détails</summary>
          <Field label="Appli la plus utilisée (facultatif)" htmlFor="screen-app" className="pb-3">
            <input id="screen-app" className={inputClass} value={topApp} maxLength={60} autoComplete="off" onChange={(e) => setTopApp(e.target.value)} />
          </Field>
        </details>
        {replaced && (
          <p className="rounded-control border border-warning/25 bg-warning-soft px-3 py-2 text-caption font-medium text-warning">
            Ce jour est déjà saisi : l’enregistrer le corrige, sans créer de deuxième relevé.
          </p>
        )}
        {error && (
          <p className="text-caption font-medium text-danger" role="alert">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {log && !log.estimated ? (
            <Button variant="danger" onClick={destroy} aria-label="Supprimer ce relevé" className="min-h-[44px]">
              <Trash2 size={16} aria-hidden="true" /> <span className="hidden sm:inline">Supprimer</span>
            </Button>
          ) : (
            <DontKnow onClick={estimate === null ? undefined : dontKnow} />
          )}
          <div className="ml-auto flex gap-2">
            {onLeaveEmpty && !entered ? (
              <Button variant="secondary" onClick={onLeaveEmpty} className="min-h-[44px]">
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

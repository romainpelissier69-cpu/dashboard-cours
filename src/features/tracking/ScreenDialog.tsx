import { useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { DialogFrame } from '../../ui/DialogFrame';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { showToast } from '../../ui/toast';
import { useDismiss } from '../../ui/useDismiss';
import { formatLongDate, todayLocal } from '../../lib/dates';
import type { ScreenTimeLog } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { readScreenInput } from './tracking';

const undoAction = { label: 'Annuler', run: () => useAppStore.getState().undo() };

type Props = { log?: ScreenTimeLog; defaultDate?: string; onClose: () => void };

/** Enters or corrects the screen time of one day (P2-M10): one entry per day, never two. */
export function ScreenDialog({ log, defaultDate, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onClose);
  const logs = useAppStore((s) => s.screenTimeLogs);
  const setScreenTime = useAppStore((s) => s.setScreenTime);
  const remove = useAppStore((s) => s.deleteScreenTime);
  const today = todayLocal();
  const [date, setDate] = useState(log?.date ?? defaultDate ?? today);
  const [hours, setHours] = useState(log ? String(Math.floor(log.minutes / 60)) : '');
  const [minutes, setMinutes] = useState(log ? String(log.minutes % 60) : '');
  const [topApp, setTopApp] = useState(log?.topApp ?? '');
  const [error, setError] = useState<string>();
  const replaced = logs.find((l) => l.date === date && l.date !== log?.date);

  function save(event: FormEvent) {
    event.preventDefault();
    const read = readScreenInput(hours, minutes);
    if (!read.ok) return setError(read.error);
    setScreenTime({ date, minutes: read.minutes, ...(topApp.trim() ? { topApp: topApp.trim() } : {}) }, log?.date);
    showToast(log || replaced ? 'Temps d’écran corrigé' : 'Temps d’écran enregistré', undoAction);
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
            Le total de la journée, lu dans Réglages › Temps d’écran de l’iPhone.
          </p>
        </div>
        <Field label="Jour" htmlFor="screen-date" hint={formatLongDate(date)}>
          <input id="screen-date" type="date" className={inputClass} value={date} max={today} required onChange={(e) => setDate(e.target.value || today)} />
        </Field>
        <fieldset>
          <legend className="text-sm font-semibold text-text">Total de la journée</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-3">
            <label className="flex items-center gap-2 text-sm">
              <input
                id="screen-hours"
                inputMode="numeric"
                autoComplete="off"
                className={inputClass}
                value={hours}
                placeholder="2"
                aria-label="Heures"
                onChange={(e) => {
                  setHours(e.target.value);
                  setError(undefined);
                }}
              />
              <span aria-hidden="true">h</span>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                id="screen-minutes"
                inputMode="numeric"
                autoComplete="off"
                className={inputClass}
                value={minutes}
                placeholder="35"
                aria-label="Minutes"
                onChange={(e) => {
                  setMinutes(e.target.value);
                  setError(undefined);
                }}
              />
              <span aria-hidden="true">min</span>
            </label>
          </div>
        </fieldset>
        <Field label="Appli la plus utilisée (facultatif)" htmlFor="screen-app">
          <input id="screen-app" className={inputClass} value={topApp} maxLength={60} autoComplete="off" onChange={(e) => setTopApp(e.target.value)} />
        </Field>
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
        <div className="flex items-center justify-between gap-2">
          {log ? (
            <Button variant="danger" onClick={destroy} aria-label="Supprimer ce relevé" className="min-h-[44px]">
              <Trash2 size={16} aria-hidden="true" /> <span className="hidden sm:inline">Supprimer</span>
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose} className="min-h-[44px]">
              Annuler
            </Button>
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

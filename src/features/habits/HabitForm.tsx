import { useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../../ui/Button';
import { DialogFrame } from '../../ui/DialogFrame';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { useDismiss } from '../../ui/useDismiss';
import { HABIT_ICONS, HABIT_MOMENTS, type Habit, type HabitIcon, type HabitMoment } from '../../lib/schemas';
import type { Weekday } from '../../lib/schemas';
import { WEEKDAY_SHORT } from '../schedule/schedule';
import { createHabit, saveHabit } from './habitActions';
import { HABIT_ICON_CHOICES } from './habitIcons';
import { HABIT_MOMENT_LABELS } from './labels';

const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 7];
const DAY_NAMES = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const chip = (pressed: boolean) =>
  `fx-press flex min-h-[44px] items-center justify-center rounded-control border px-2 text-sm font-semibold ${
    pressed ? 'border-primary/40 bg-primary-soft text-primary' : 'border-border text-text hover:bg-surface-sunken'
  }`;

/** Adds or changes a habit: a name, a moment, an icon; the rest under « Plus d'options ». */
export function HabitForm({ habit, onClose }: { habit?: Habit; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onClose);
  const [name, setName] = useState(habit?.name ?? '');
  const [moment, setMoment] = useState<HabitMoment>(habit?.moment ?? 'reveil');
  const [icon, setIcon] = useState<HabitIcon>(habit?.icon ?? 'sparkles');
  const [weekdays, setWeekdays] = useState<Weekday[]>(habit?.weekdays ?? WEEKDAYS);
  const [bonus, setBonus] = useState(habit?.bonus === true);
  const [error, setError] = useState<string>();

  function save(event: FormEvent) {
    event.preventDefault();
    const clean = name.trim().replace(/\s+/g, ' ');
    if (!clean) return setError('Donne-lui un nom.');
    if (weekdays.length === 0) return setError('Choisis au moins un jour.');
    const edit = {
      name: clean,
      icon,
      moment,
      weekdays: weekdays.length === 7 ? undefined : [...weekdays].sort((a, b) => a - b),
      bonus: bonus ? (true as const) : undefined,
    };
    if (habit) saveHabit(habit.id, edit);
    else createHabit(edit);
    onClose();
  }

  return createPortal(
    <DialogFrame ref={ref} labelledBy="habit-form-title">
      <form onSubmit={save} className="-mx-1 flex max-h-[78vh] flex-col gap-4 overflow-y-auto px-1" noValidate>
        <h2 id="habit-form-title" className="text-heading text-brand">
          {habit ? 'Modifier l’habitude' : 'Nouvelle habitude'}
        </h2>
        <Field label="Nom" htmlFor="habit-name">
          <input
            id="habit-name"
            className={inputClass}
            value={name}
            maxLength={60}
            autoComplete="off"
            onChange={(event) => {
              setName(event.target.value);
              setError(undefined);
            }}
          />
        </Field>
        <fieldset>
          <legend className="text-sm font-semibold text-text">Moment</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5">
            {HABIT_MOMENTS.map((value) => (
              <button key={value} type="button" aria-pressed={moment === value} onClick={() => setMoment(value)} className={chip(moment === value)}>
                {HABIT_MOMENT_LABELS[value]}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="text-sm font-semibold text-text">Icône</legend>
          <div className="mt-1.5 grid grid-cols-6 gap-1.5 sm:grid-cols-8">
            {HABIT_ICONS.map((value) => {
              const { icon: Icon, label } = HABIT_ICON_CHOICES[value];
              return (
                <button key={value} type="button" aria-pressed={icon === value} aria-label={label} title={label} onClick={() => setIcon(value)} className={`${chip(icon === value)} !px-0`}>
                  <Icon size={18} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </fieldset>
        {/* A bonus that checks itself stays one: it is never counted as missed. */}
        {habit?.auto !== 'sport' && (
          <details className="rounded-control bg-surface-sunken/60 px-3.5 py-1 text-sm" open={weekdays.length < 7 || bonus || undefined}>
            <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold text-text">Plus d’options</summary>
            <fieldset className="pb-3">
              <legend className="text-sm text-text">Jours</legend>
              <div className="mt-1.5 grid grid-cols-7 gap-1">
                {WEEKDAYS.map((day) => {
                  const on = weekdays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={on}
                      aria-label={DAY_NAMES[day - 1]}
                      onClick={() => {
                        setWeekdays(on ? weekdays.filter((d) => d !== day) : [...weekdays, day]);
                        setError(undefined);
                      }}
                      className={`${chip(on)} !px-0 !text-xs`}
                    >
                      {WEEKDAY_SHORT[day]}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <label className="flex min-h-[44px] cursor-pointer items-center gap-3 pb-2">
              <input type="checkbox" className="h-5 w-5 shrink-0 accent-primary" checked={bonus} onChange={(event) => setBonus(event.target.checked)} />
              <span>
                <strong>Bonus</strong> : elle ajoute au score, et n’est jamais comptée comme manquée.
              </span>
            </label>
          </details>
        )}
        {habit && <p className="text-caption text-muted">Le nom et le moment changent aussi dans le passé. Les jours et le bonus changent à partir d’aujourd’hui.</p>}
        {error && (
          <p className="text-caption font-medium text-danger" role="alert">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} className="min-h-[44px]">
            Annuler
          </Button>
          <Button type="submit" className="min-h-[44px]">
            {habit ? 'Enregistrer' : 'Ajouter'}
          </Button>
        </div>
      </form>
    </DialogFrame>,
    document.body,
  );
}

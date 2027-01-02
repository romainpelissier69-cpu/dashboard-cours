import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { HABIT_MOMENTS, type Habit, type HabitDay, type Weekday } from '../../lib/schemas';
import { formatMinutes } from '../../lib/time';
import { clockLabel } from '../../lib/words';
import { WEEKDAY_SHORT } from '../schedule/schedule';
import { removeHabit, reorderHabits, resumeHabit, setGoal, stopHabit } from './habitActions';
import { HABIT_ICON_CHOICES } from './habitIcons';
import { checkedDays, habitsByRoot, isBedtimeGoal, isStopped } from './habits';
import { HABIT_MOMENT_LABELS } from './labels';

const SCREEN_GOALS = Array.from({ length: 16 }, (_, i) => (i + 1) * 30);

type Props = { habits: Habit[]; habitDays: HabitDay[]; today: string; onEdit: (habit: Habit) => void };

/** The list itself: change, order, stop, take up again, and the two goals. */
export function ManageHabits({ habits, habitDays, today, onEdit }: Props) {
  const all = habitsByRoot(habits);
  const current = all.filter((habit) => !isStopped(habit, today));
  const stopped = all.filter((habit) => isStopped(habit, today));
  const goals = current.filter((habit) => habit.auto === 'ecran' || habit.auto === 'coucher');
  const [deleting, setDeleting] = useState<Habit>();
  const lost = deleting ? checkedDays({ habitDays }, deleting.id) : 0;

  return (
    <Card aria-labelledby="manage-title">
      <h2 id="manage-title" className="text-heading text-brand">
        Gérer
      </h2>
      {goals.length > 0 && (
        <div className="mt-3 rounded-control bg-surface-sunken/60 p-3.5">
          <h3 className="text-sm font-semibold text-text">Objectifs</h3>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {goals.map((habit) => (
              <Goal key={habit.id} habit={habit} />
            ))}
          </div>
          <p className="mt-2 text-caption text-muted">Les jours passés gardent l’ancien objectif.</p>
        </div>
      )}
      {HABIT_MOMENTS.map((moment) => {
        const list = current.filter((habit) => habit.moment === moment);
        if (list.length === 0) return null;
        const move = (at: number, by: -1 | 1) => {
          const ids = list.map((habit) => habit.id);
          [ids[at], ids[at + by]] = [ids[at + by]!, ids[at]!];
          reorderHabits(ids);
        };
        return (
          <section key={moment} className="mt-4" aria-label={HABIT_MOMENT_LABELS[moment]}>
            <h3 className="text-sm font-semibold text-text">{HABIT_MOMENT_LABELS[moment]}</h3>
            <ul className="mt-1 divide-y divide-border">
              {list.map((habit, at) => (
                <li key={habit.id} className="flex flex-wrap items-center gap-x-1 py-1">
                  <Name habit={habit} />
                  <span className="ml-auto flex items-center">
                    <Move label={`Monter ${habit.name}`} disabled={at === 0} onClick={() => move(at, -1)} up />
                    <Move label={`Descendre ${habit.name}`} disabled={at === list.length - 1} onClick={() => move(at, 1)} />
                    <Button variant="ghost" className="min-h-[44px] px-2" aria-label={`Modifier ${habit.name}`} onClick={() => onEdit(habit)}>
                      Modifier
                    </Button>
                    <Button variant="ghost" className="min-h-[44px] px-2" aria-label={`Arrêter ${habit.name}`} onClick={() => stopHabit(habit)}>
                      Arrêter
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {stopped.length > 0 && (
        <section className="mt-4" aria-label="Arrêtées">
          <h3 className="text-sm font-semibold text-text">Arrêtées</h3>
          <ul className="mt-1 divide-y divide-border">
            {stopped.map((habit) => (
              <li key={habit.id} className="flex flex-wrap items-center gap-x-1 py-1">
                <Name habit={habit} />
                <span className="ml-auto flex items-center">
                  <Button variant="ghost" className="min-h-[44px] px-2" aria-label={`Reprendre ${habit.name}`} onClick={() => resumeHabit(habit)}>
                    Reprendre
                  </Button>
                  <Button variant="ghost" className="min-h-[44px] px-2" aria-label={`Supprimer ${habit.name}`} onClick={() => setDeleting(habit)}>
                    Supprimer
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {deleting && (
        <ConfirmDialog
          title={`Supprimer « ${deleting.name} » ?`}
          message={lost === 0 ? 'Aucun jour coché ne sera perdu.' : `${lost} jour${lost > 1 ? 's cochés seront perdus' : ' coché sera perdu'}. Arrêtée, elle garde son historique.`}
          onCancel={() => setDeleting(undefined)}
          onConfirm={() => {
            removeHabit(deleting);
            setDeleting(undefined);
          }}
        />
      )}
    </Card>
  );
}

function Name({ habit }: { habit: Habit }) {
  const { icon: Icon } = HABIT_ICON_CHOICES[habit.icon];
  const days = habit.weekdays?.map((day: Weekday) => WEEKDAY_SHORT[day]).join(', ');
  const note = [habit.auto && 'se coche seule', habit.bonus && 'bonus', days].filter(Boolean).join(' · ');
  return (
    <span className="flex min-h-[44px] min-w-0 items-center gap-3 text-sm">
      <Icon size={18} className="shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0">
        <span className="block font-medium text-text">{habit.name}</span>
        {note && <span className="block text-caption text-muted">{note}</span>}
      </span>
    </span>
  );
}

function Move({ label, disabled, onClick, up = false }: { label: string; disabled: boolean; onClick: () => void; up?: boolean }) {
  const Icon = up ? ChevronUp : ChevronDown;
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="flex h-11 w-11 items-center justify-center rounded-control text-muted hover:bg-surface-sunken hover:text-text disabled:opacity-25 disabled:hover:bg-transparent">
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}

function Goal({ habit }: { habit: Habit }) {
  const target = habit.target!;
  const [time, setTime] = useState(String(target));
  const [error, setError] = useState<string>();
  if (habit.auto === 'ecran') {
    const goals = SCREEN_GOALS.includes(Number(target)) ? SCREEN_GOALS : [...SCREEN_GOALS, Number(target)].sort((a, b) => a - b);
    return (
      <Field label="Temps d’écran : moins de" htmlFor="goal-screen">
        <select id="goal-screen" className={`${inputClass} min-h-[44px]`} value={Number(target)} onChange={(event) => setGoal(habit, Number(event.target.value))}>
          {goals.map((minutes) => (
            <option key={minutes} value={minutes}>
              {formatMinutes(minutes)}
            </option>
          ))}
        </select>
      </Field>
    );
  }
  return (
    <Field label="Au lit avant" htmlFor="goal-bedtime" hint={clockLabel(String(target))} error={error}>
      <input
        id="goal-bedtime"
        type="time"
        className={`${inputClass} min-h-[44px]`}
        value={time}
        onChange={(event) => setTime(event.target.value)}
        // Saved once it is complete: a time picker changes at every turn of its wheels.
        onBlur={() => {
          if (!time || time === target) return setTime(String(target));
          if (!isBedtimeGoal(time)) return setError('Choisis une heure du soir, à partir de 18 h.');
          setError(undefined);
          setGoal(habit, time);
        }}
      />
    </Field>
  );
}

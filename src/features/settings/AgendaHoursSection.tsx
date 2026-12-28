import { useState, type FormEvent } from 'react';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { settingsSchema } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';

/**
 * Hours shown by the agenda: the only settings of the former planner that are still used (P2-M27). The others stay in
 * the data, untouched.
 */
export function AgendaHoursSection() {
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const [dayStart, setDayStart] = useState(settings.dayStart);
  const [dayEnd, setDayEnd] = useState(settings.dayEnd);
  const [errors, setErrors] = useState<{ start?: string; end?: string }>({});
  const [saved, setSaved] = useState(false);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = settingsSchema.safeParse({ ...settings, dayStart, dayEnd });
    if (!result.success) {
      const issues = result.error.issues;
      const start = issues.find((issue) => issue.path[0] === 'dayStart')?.message;
      // An error on a setting no longer shown (start of the week-end) comes from an end that is too early.
      const end = issues.find((issue) => issue.path[0] !== 'dayStart')?.message;
      setErrors({ start, end });
      setSaved(false);
      return;
    }
    setErrors({});
    updateSettings({ dayStart, dayEnd });
    setSaved(true);
  }

  return (
    <Card aria-labelledby="agenda-hours-title">
      <h2 id="agenda-hours-title" className="text-heading text-brand">
        Heures affichées dans l’agenda
      </h2>
      <p className="mt-1 text-sm text-muted">La grille s’agrandit toute seule si un cours ou un événement dépasse.</p>
      <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit} noValidate>
        <Field label="Début de journée" htmlFor="agenda-day-start" error={errors.start}>
          <input
            id="agenda-day-start"
            type="time"
            className={inputClass}
            value={dayStart}
            onChange={(e) => {
              setDayStart(e.target.value);
              setSaved(false);
            }}
          />
        </Field>
        <Field label="Fin de journée" htmlFor="agenda-day-end" error={errors.end}>
          <input
            id="agenda-day-end"
            type="time"
            className={inputClass}
            value={dayEnd}
            onChange={(e) => {
              setDayEnd(e.target.value);
              setSaved(false);
            }}
          />
        </Field>
        <div className="flex items-center gap-3 sm:col-span-2">
          <Button type="submit">Enregistrer</Button>
          {saved && (
            <span className="text-sm text-success" role="status">
              Heures enregistrées.
            </span>
          )}
        </div>
      </form>
    </Card>
  );
}

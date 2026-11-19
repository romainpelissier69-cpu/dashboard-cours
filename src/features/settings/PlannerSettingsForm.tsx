import { useState, type FormEvent } from 'react';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { settingsSchema, type Settings } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';

type EditableKey = Exclude<keyof Settings, 'lastExportAt' | 'referenceEvenWeek'>;

const timeFields: { key: EditableKey; label: string }[] = [
  { key: 'dayStart', label: 'Début de journée' },
  { key: 'dayEnd', label: 'Fin de journée' },
];

const numberFields: { key: EditableKey; label: string; hint: string }[] = [
  { key: 'maxMinutesPerDayWeek', label: 'Révision max. en semaine', hint: 'minutes par jour' },
  { key: 'maxMinutesPerDayWeekend', label: 'Révision max. le week-end', hint: 'minutes par jour' },
  { key: 'sessionMinMin', label: 'Session minimale', hint: 'minutes' },
  { key: 'sessionMaxMin', label: 'Session maximale', hint: 'minutes' },
  { key: 'baseMinutesPerFiche', label: 'Temps de base par fiche', hint: 'minutes pour une première révision' },
];

export function PlannerSettingsForm() {
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const [draft, setDraft] = useState<Record<EditableKey, string>>(() => ({
    dayStart: settings.dayStart,
    dayEnd: settings.dayEnd,
    maxMinutesPerDayWeek: String(settings.maxMinutesPerDayWeek),
    maxMinutesPerDayWeekend: String(settings.maxMinutesPerDayWeekend),
    sessionMinMin: String(settings.sessionMinMin),
    sessionMaxMin: String(settings.sessionMaxMin),
    baseMinutesPerFiche: String(settings.baseMinutesPerFiche),
  }));
  const [errors, setErrors] = useState<Partial<Record<EditableKey, string>>>({});
  const [saved, setSaved] = useState(false);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const candidate = {
      ...settings,
      dayStart: draft.dayStart,
      dayEnd: draft.dayEnd,
      maxMinutesPerDayWeek: Number(draft.maxMinutesPerDayWeek),
      maxMinutesPerDayWeekend: Number(draft.maxMinutesPerDayWeekend),
      sessionMinMin: Number(draft.sessionMinMin),
      sessionMaxMin: Number(draft.sessionMaxMin),
      baseMinutesPerFiche: Number(draft.baseMinutesPerFiche),
    };
    const result = settingsSchema.safeParse(candidate);
    if (!result.success) {
      const next: Partial<Record<EditableKey, string>> = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0] as EditableKey;
        next[key] ??= issue.message;
      }
      setErrors(next);
      setSaved(false);
      return;
    }
    setErrors({});
    updateSettings(result.data);
    setSaved(true);
  }

  const set = (key: EditableKey, value: string) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setSaved(false);
  };

  return (
    <Card aria-labelledby="planner-settings-title">
      <h2 id="planner-settings-title" className="text-lg font-semibold">
        Planning de révision
      </h2>
      <p className="mt-1 text-sm text-muted">Ces réglages serviront à générer ton planning automatiquement.</p>
      <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit} noValidate>
        {timeFields.map(({ key, label }) => (
          <Field key={key} label={label} htmlFor={`settings-${key}`} error={errors[key]}>
            <input
              id={`settings-${key}`}
              type="time"
              className={inputClass}
              value={draft[key]}
              onChange={(e) => set(key, e.target.value)}
            />
          </Field>
        ))}
        {numberFields.map(({ key, label, hint }) => (
          <Field key={key} label={label} htmlFor={`settings-${key}`} hint={hint} error={errors[key]}>
            <input
              id={`settings-${key}`}
              type="number"
              min={0}
              step={5}
              className={inputClass}
              value={draft[key]}
              onChange={(e) => set(key, e.target.value)}
            />
          </Field>
        ))}
        <div className="flex items-center gap-3 sm:col-span-2">
          <Button type="submit">Enregistrer</Button>
          {saved && (
            <span className="text-sm text-success" role="status">
              Réglages enregistrés.
            </span>
          )}
        </div>
      </form>
    </Card>
  );
}

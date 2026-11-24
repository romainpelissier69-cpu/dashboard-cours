import { useState, type FormEvent } from 'react';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { settingsSchema, type Settings } from '../../lib/schemas';
import { useAppStore } from '../../store/useAppStore';
import { preferencesFromDraft, preferencesToDraft, type PreferenceDraft } from './plannerPreferences';

type BaseKey = 'dayStart' | 'dayEnd' | 'maxMinutesPerDayWeek' | 'maxMinutesPerDayWeekend' | 'sessionMinMin' | 'sessionMaxMin' | 'baseMinutesPerFiche';
type TextKey = BaseKey | Exclude<keyof PreferenceDraft, 'replanMissed'>;

const timeFields: { key: BaseKey; label: string }[] = [
  { key: 'dayStart', label: 'Début de journée' },
  { key: 'dayEnd', label: 'Fin de journée' },
];

const numberFields: { key: BaseKey; label: string; hint: string }[] = [
  { key: 'maxMinutesPerDayWeek', label: 'Révision max. en semaine', hint: 'minutes par jour' },
  { key: 'maxMinutesPerDayWeekend', label: 'Révision max. le week-end', hint: 'minutes par jour' },
  { key: 'sessionMinMin', label: 'Séance minimale', hint: 'minutes' },
  { key: 'sessionMaxMin', label: 'Séance maximale', hint: 'minutes' },
  { key: 'baseMinutesPerFiche', label: 'Temps de base par fiche', hint: 'minutes pour une première révision' },
];

const preferenceFields: { key: TextKey; label: string; hint: string; type: 'time' | 'number' }[] = [
  { key: 'dayStartWeekend', label: 'Début de journée le week-end', hint: 'Vide : comme en semaine', type: 'time' },
  { key: 'breakMin', label: 'Pause entre deux séances', hint: 'minutes (0 : aucune)', type: 'number' },
  { key: 'afterSportMin', label: 'Délai après le sport', hint: 'minutes libres après chaque créneau de sport', type: 'number' },
  { key: 'preferredStart', label: 'Plage préférée : début', hint: 'Les séances y vont d’abord (vide : aucune)', type: 'time' },
  { key: 'preferredEnd', label: 'Plage préférée : fin', hint: 'Ensuite, le reste de la journée', type: 'time' },
];

/** Field of the form that shows the error of a settings path. */
function fieldOfPath(path: readonly PropertyKey[]): TextKey {
  if (path[0] === 'preferredWindow') return path[1] === 'start' ? 'preferredStart' : 'preferredEnd';
  return path[0] as TextKey;
}

export function PlannerSettingsForm() {
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const [draft, setDraft] = useState<Record<TextKey, string>>(() => {
    const { replanMissed: _replan, ...preferences } = preferencesToDraft(settings);
    void _replan;
    return {
      dayStart: settings.dayStart,
      dayEnd: settings.dayEnd,
      maxMinutesPerDayWeek: String(settings.maxMinutesPerDayWeek),
      maxMinutesPerDayWeekend: String(settings.maxMinutesPerDayWeekend),
      sessionMinMin: String(settings.sessionMinMin),
      sessionMaxMin: String(settings.sessionMaxMin),
      baseMinutesPerFiche: String(settings.baseMinutesPerFiche),
      ...preferences,
    };
  });
  const [replanMissed, setReplanMissed] = useState(settings.replanMissed === true);
  const [errors, setErrors] = useState<Partial<Record<TextKey, string>>>({});
  const [saved, setSaved] = useState(false);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const preferences = preferencesFromDraft({ ...draft, replanMissed });
    const candidate = {
      ...settings,
      dayStart: draft.dayStart,
      dayEnd: draft.dayEnd,
      maxMinutesPerDayWeek: Number(draft.maxMinutesPerDayWeek),
      maxMinutesPerDayWeekend: Number(draft.maxMinutesPerDayWeekend),
      sessionMinMin: Number(draft.sessionMinMin),
      sessionMaxMin: Number(draft.sessionMaxMin),
      baseMinutesPerFiche: Number(draft.baseMinutesPerFiche),
      ...preferences,
    };
    const result = settingsSchema.safeParse(candidate);
    if (!result.success) {
      const next: Partial<Record<TextKey, string>> = {};
      for (const issue of result.error.issues) next[fieldOfPath(issue.path)] ??= issue.message;
      setErrors(next);
      setSaved(false);
      return;
    }
    setErrors({});
    // Explicit `undefined` values clear the preferences that were emptied.
    updateSettings({ ...result.data, ...preferences } as Partial<Settings>);
    setSaved(true);
  }

  const set = (key: TextKey, value: string) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setSaved(false);
  };

  const input = (key: TextKey, type: 'time' | 'number') => (
    <input
      id={`settings-${key}`}
      type={type}
      {...(type === 'number' ? { min: 0, step: 5 } : {})}
      className={inputClass}
      value={draft[key]}
      onChange={(e) => set(key, e.target.value)}
    />
  );

  return (
    <Card aria-labelledby="planner-settings-title">
      <h2 id="planner-settings-title" className="text-heading text-brand">
        Planning de révision
      </h2>
      <p className="mt-1 text-sm text-muted">Ces réglages servent à générer ton planning. Après un changement, régénère-le.</p>
      <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit} noValidate>
        {timeFields.map(({ key, label }) => (
          <Field key={key} label={label} htmlFor={`settings-${key}`} error={errors[key]}>
            {input(key, 'time')}
          </Field>
        ))}
        {numberFields.map(({ key, label, hint }) => (
          <Field key={key} label={label} htmlFor={`settings-${key}`} hint={hint} error={errors[key]}>
            {input(key, 'number')}
          </Field>
        ))}

        <h3 className="mt-2 font-semibold sm:col-span-2">Préférences (facultatif)</h3>
        {preferenceFields.map(({ key, label, hint, type }) => (
          <Field key={key} label={label} htmlFor={`settings-${key}`} hint={hint} error={errors[key]}>
            {input(key, type)}
          </Field>
        ))}
        <label className="flex items-start gap-2 text-sm sm:col-span-2">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 accent-primary"
            checked={replanMissed}
            onChange={(e) => {
              setReplanMissed(e.target.checked);
              setSaved(false);
            }}
          />
          <span>
            Reproposer les séances manquées
            <span className="block text-xs text-muted">
              Une séance passée non cochée est replacée avant son échéance quand tu régénères le planning.
            </span>
          </span>
        </label>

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

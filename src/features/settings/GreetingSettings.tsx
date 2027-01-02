import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { FIRST_NAME_MAX, useDevicePrefs } from '../../lib/devicePrefs';
import { setFirstName, useFirstName } from '../../store/firstName';
import { useAppStore } from '../../store/useAppStore';

/** Paramètres → Apparence: the first name of the greeting, and the animation that opens the app (V4). */
export function GreetingSettings() {
  const { opening, setOpening } = useDevicePrefs();
  const firstName = useFirstName();
  const [text, setText] = useState(firstName ?? '');
  const field = useRef<HTMLInputElement>(null);
  const { hash } = useLocation();

  // « Ajouter ton prénom » of Aujourd'hui.
  useEffect(() => {
    if (hash !== '#prenom') return;
    field.current?.focus({ preventScroll: true });
    field.current?.scrollIntoView?.({ block: 'center' });
  }, [hash]);

  return (
    <div className="mt-5 flex flex-col gap-4 border-t border-border pt-5">
      <Field label="Ton prénom" htmlFor="first-name" hint="Pour te saluer dans Aujourd’hui. Il suit ton compte ; Claude ne le voit pas.">
        <input
          ref={field}
          id="first-name"
          type="text"
          autoComplete="given-name"
          maxLength={FIRST_NAME_MAX}
          className={`${inputClass} min-h-[44px] sm:max-w-xs`}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setFirstName(event.target.value);
          }}
          onBlur={() => setText(useAppStore.getState().settings.firstName ?? '')}
        />
      </Field>
      <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-control bg-surface-sunken p-3 text-sm">
        <input
          type="checkbox"
          role="switch"
          className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
          checked={opening}
          onChange={(event) => setOpening(event.target.checked)}
        />
        <span>
          <strong>Animation d’ouverture</strong>
          <span className="block text-muted">Ta salutation en plein écran pendant trois secondes, à l’ouverture de l’app. Un appui la passe.</span>
        </span>
      </label>
    </div>
  );
}

import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../../ui/Button';
import { DialogFrame } from '../../ui/DialogFrame';
import { Field } from '../../ui/Field';
import { inputClass } from '../../ui/styles';
import { useDismiss } from '../../ui/useDismiss';
import { formatDuration } from './study';
import { MAX_SESSION_MIN } from './timer';
import { discardStudy, resumeStudy, stopStudy } from './timerActions';

/** Asked when a timer is stopped after more than 4 hours: it was probably forgotten. The timer is paused meanwhile. */
export function LongSessionDialog({ minutes, onClose }: { minutes: number; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const resume = () => {
    resumeStudy();
    onClose();
  };
  useDismiss(ref, resume, '#long-minutes');
  const [value, setValue] = useState(String(Math.min(minutes, MAX_SESSION_MIN)));
  const duration = Number(value);
  const valid = Number.isInteger(duration) && duration >= 1 && duration <= MAX_SESSION_MIN;

  return createPortal(
    <DialogFrame ref={ref} labelledBy="long-title" describedBy="long-message">
      <h2 id="long-title" className="text-heading text-brand">
        Chronomètre oublié ?
      </h2>
      <p id="long-message" className="mt-1.5 text-sm text-muted">
        Il affiche {formatDuration(minutes)}. Garde cette durée ou corrige-la avant d’enregistrer.
      </p>
      <Field label="Durée à enregistrer (min)" htmlFor="long-minutes" className="mt-4">
        <input
          id="long-minutes"
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_SESSION_MIN}
          className={inputClass}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </Field>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button
          variant="ghost"
          className="min-h-[44px]"
          onClick={() => {
            discardStudy();
            onClose();
          }}
        >
          Ne rien garder
        </Button>
        <Button variant="secondary" className="min-h-[44px]" onClick={resume}>
          Reprendre
        </Button>
        <Button
          className="min-h-[44px]"
          disabled={!valid}
          onClick={() => {
            stopStudy(duration);
            onClose();
          }}
        >
          Enregistrer
        </Button>
      </div>
    </DialogFrame>,
    document.body,
  );
}

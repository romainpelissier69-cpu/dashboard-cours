import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../../ui/Button';
import { DialogFrame } from '../../ui/DialogFrame';
import { useDismiss } from '../../ui/useDismiss';
import { formatWeekdayDate } from '../../lib/dates';
import { RATINGS, type Rating } from '../../lib/schemas';
import { capitalizeFirst } from '../../lib/text';
import { useAppStore } from '../../store/useAppStore';
import { saveMood } from '../habits/habitActions';
import { MOOD_LABELS } from '../habits/labels';

const CLOSE_MS = 600;
const MOUTHS: Record<Rating, string> = {
  1: 'M11 24c2.5-4.5 10.5-4.5 13 0',
  2: 'M11.5 23c2.5-2.3 9.5-2.3 12 0',
  3: 'M12 22h11',
  4: 'M11.5 21c2.5 2.3 9.5 2.3 12 0',
  5: 'M11 20c2.5 5 10.5 5 13 0',
};

/** A face in one line, in the color of the text: no color says that an answer is good or bad. */
function Face({ value }: { value: Rating }) {
  return (
    <svg viewBox="0 0 35 35" width="35" height="35" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
      <circle cx="17.5" cy="17.5" r="15" />
      <path d="M12.5 13v1.500M22.5 13v1.5" strokeWidth="2.25" />
      <path d={MOUTHS[value]} />
    </svg>
  );
}

const ROWS = [
  { key: 'body', label: 'Physique' },
  { key: 'mind', label: 'Mental' },
] as const;

/** « Comment tu te sens ? »: two taps, and it closes by itself. The app never comments on the answer. */
export function MoodDialog({ date, onClose }: { date: string; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onClose, '[data-autofocus]');
  const log = useAppStore((s) => s.moodLogs.find((l) => l.date === date));
  const [touched, setTouched] = useState(0);
  const complete = log?.body !== undefined && log.mind !== undefined;
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!touched || !complete) return;
    const timer = window.setTimeout(() => close.current(), CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [touched, complete]);

  return createPortal(
    <DialogFrame ref={ref} labelledBy="mood-title" describedBy="mood-hint">
      <h2 id="mood-title" className="text-heading text-brand">
        Comment tu te sens ?
      </h2>
      <p id="mood-hint" className="mt-1 text-sm text-muted">
        {capitalizeFirst(formatWeekdayDate(date))}
      </p>
      {ROWS.map(({ key, label }, row) => (
        <fieldset key={key} className="mt-4">
          <legend className="text-sm font-semibold text-text">{label}</legend>
          <div className="mt-1.5 grid grid-cols-5 gap-1.5">
            {RATINGS.map((value) => {
              const pressed = log?.[key] === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={pressed}
                  aria-label={`${label} : ${MOOD_LABELS[value].toLowerCase()}`}
                  data-autofocus={(row === 0 && value === 3) || undefined}
                  onClick={() => {
                    saveMood(date, { [key]: pressed ? undefined : value });
                    setTouched((count) => count + 1);
                  }}
                  className={`fx-press flex min-h-[68px] flex-col items-center justify-center gap-1 rounded-control border px-0.5 text-xs font-medium leading-none ${
                    pressed ? 'border-primary/40 bg-primary-soft text-primary' : 'border-border text-text hover:bg-surface-sunken'
                  }`}
                >
                  <Face value={value} />
                  {MOOD_LABELS[value]}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      <div className="mt-5 flex justify-end">
        <Button variant="secondary" className="min-h-[44px]" onClick={onClose}>
          Fermer
        </Button>
      </div>
    </DialogFrame>,
    document.body,
  );
}

import { useEffect, useRef, type ReactNode } from 'react';
import { Minus, Plus } from 'lucide-react';

const HOLD_MS = 450;
const REPEAT_MS = 110;

/** « − » or « + » of a big number: one step per tap, and it goes on while it is held. */
function StepButton({ label, onStep, children }: { label: string; onStep: () => void; children: ReactNode }) {
  const step = useRef(onStep);
  step.current = onStep;
  const timer = useRef(0);
  const held = useRef(false);
  const stop = () => window.clearTimeout(timer.current);
  useEffect(() => stop, []);
  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={() => {
        held.current = false;
        const repeat = () => {
          held.current = true;
          step.current();
          timer.current = window.setTimeout(repeat, REPEAT_MS);
        };
        stop();
        timer.current = window.setTimeout(repeat, HOLD_MS);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(event) => event.preventDefault()}
      onClick={() => {
        if (!held.current) step.current();
        held.current = false;
      }}
      className="fx-press flex h-12 w-11 shrink-0 touch-manipulation select-none items-center justify-center rounded-control border border-border bg-surface-raised text-text [-webkit-touch-callout:none] hover:bg-surface-sunken"
    >
      {children}
    </button>
  );
}

type Props = { id: string; label: string; unit: string; value: string; onChange: (text: string) => void; onStep: (direction: 1 | -1) => void };

/** A big number set by taps; it can still be typed. */
export function Stepper({ id, label, unit, value, onChange, onStep }: Props) {
  return (
    <div className="flex min-w-0 items-center gap-1">
      <StepButton label={`${label} : moins`} onStep={() => onStep(-1)}>
        <Minus size={18} aria-hidden="true" />
      </StepButton>
      <span className="flex min-w-0 flex-1 flex-col items-center">
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          aria-label={label}
          placeholder="0"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="w-full min-w-0 rounded-control bg-transparent text-center text-title tabular-nums text-brand placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <span aria-hidden="true" className="text-caption text-muted">
          {unit}
        </span>
      </span>
      <StepButton label={`${label} : plus`} onStep={() => onStep(1)}>
        <Plus size={18} aria-hidden="true" />
      </StepButton>
    </div>
  );
}

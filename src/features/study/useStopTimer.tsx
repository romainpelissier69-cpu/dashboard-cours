import { useState, type ReactNode } from 'react';
import { LongSessionDialog } from './LongSessionDialog';
import { stopStudy } from './timerActions';

/** « Arrêter » for any timer control: saves the session, or asks first when it lasted more than 4 hours. */
export function useStopTimer(): { stop: () => void; dialog: ReactNode } {
  const [confirm, setConfirm] = useState<number | null>(null);
  const stop = () => {
    const outcome = stopStudy();
    if (typeof outcome === 'object') setConfirm(outcome.confirm);
  };
  const dialog = confirm !== null ? <LongSessionDialog minutes={confirm} onClose={() => setConfirm(null)} /> : null;
  return { stop, dialog };
}

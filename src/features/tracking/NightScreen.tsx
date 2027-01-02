// What « Je vais dormir » and « Je suis réveillé » show over the page (P2-M30). Nothing here blocks the app.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { Button } from '../../ui/Button';
import { popClass } from '../../ui/styles';
import { motionTokens } from '../../ui/tokens';
import { SLEEP_QUALITIES } from '../../lib/schemas';
import { toMinutes } from '../../lib/time';
import { clockLabel } from '../../lib/words';
import { useAppStore } from '../../store/useAppStore';
import { lessonsOn } from '../schedule/schoolDays';
import { occurrenceContext } from '../habits/habits';
import { forgetWoken, rateNight, shiftWakeTime, useNightScreen, type JustWoken } from './nightActions';
import { formatHours, sleepDuration, SLEEP_QUALITY_LABELS } from './tracking';

const GOOD_NIGHT_MS = 1200;
const WOKEN_MS = 8000;
const LATE_MIN = 10 * 60;

/** « Bonne nuit. »: the screen gets dark and a moon rises, for 1.2 s. A tap ends it. */
function GoodNight() {
  const end = () => useNightScreen.setState({ goodNight: false });
  const reduce = useReducedMotion();
  useEffect(() => {
    const timer = window.setTimeout(end, reduce ? 0 : GOOD_NIGHT_MS);
    return () => window.clearTimeout(timer);
  }, [reduce]);
  if (reduce) return null;
  return (
    <motion.div
      data-theme="dark"
      data-testid="good-night"
      onPointerDown={end}
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-5 bg-background/95 text-text"
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      transition={{ duration: GOOD_NIGHT_MS / 1000, times: [0, 0.25, 0.75, 1], ease: 'easeInOut' }}
    >
      <motion.svg
        viewBox="0 0 96 96"
        width="96"
        height="96"
        fill="none"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        initial={{ y: 56 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.8, ease: motionTokens.easeOut }}
      >
        <path d="M58 16a33 33 0 1 0 22 46A27 27 0 0 1 58 16z" className="fill-primary-soft stroke-primary" />
        <path d="M78 20v8M74 24h8M88 40v5M85.5 42.5h5" className="stroke-accent-strong" />
      </motion.svg>
      <p className="text-title">Bonne nuit.</p>
    </motion.div>
  );
}

/** The night just saved: its length, one optional question, and the wake-up time to correct. */
function Woken({ woken }: { woken: JustWoken }) {
  const { date, wokeAt } = woken;
  const log = useAppStore((s) => s.sleepLogs.find((l) => l.date === date));
  const schoolDay = useRef(lessonsOn(date, occurrenceContext(useAppStore.getState())).length > 0).current;
  // Opened late on a school day: the wake-up was surely earlier.
  const [correcting, setCorrecting] = useState(schoolDay && toMinutes(wokeAt) >= LATE_MIN);
  const [touched, setTouched] = useState(false);
  const close = () => useNightScreen.setState({ woken: null });

  useEffect(() => {
    if (touched) return;
    const timer = window.setTimeout(close, WOKEN_MS);
    return () => window.clearTimeout(timer);
  }, [touched]);
  const gone = !log;
  useEffect(() => {
    if (gone) close();
  }, [gone]);
  if (!log) return null;

  const rate = (quality: (typeof SLEEP_QUALITIES)[number]) => {
    rateNight(date, quality);
    window.setTimeout(close, 600);
  };
  return (
    <div className="toast-offset pointer-events-none fixed inset-x-0 z-40 flex justify-center px-4">
      <motion.section
        aria-label="Ta nuit"
        className={`${popClass} pointer-events-auto w-full max-w-sm p-4`}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: motionTokens.base, ease: motionTokens.easeOut }}
        onPointerDown={() => setTouched(true)}
        onFocus={() => setTouched(true)}
      >
        <div className="flex items-start justify-between gap-2">
          <div role="status">
            <p className="text-heading text-brand">
              {formatHours(sleepDuration(log))} de sommeil{log.estimated ? ' (estimé)' : ''}
            </p>
            <p className="text-caption text-muted">
              {clockLabel(log.bedtime)} → {clockLabel(log.wakeTime)}
            </p>
          </div>
          <div className="-mr-2 -mt-2 flex items-center">
            <Button variant="ghost" className="min-h-[44px] px-2" onClick={() => forgetWoken(woken)}>
              Annuler
            </Button>
            <button type="button" onClick={close} aria-label="Fermer" className="flex h-11 w-11 items-center justify-center rounded-control text-muted hover:bg-surface-sunken hover:text-text">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
        {correcting ? (
          <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="Heure du réveil">
            <span className="text-sm text-muted">Réveillé plus tôt ?</span>
            {[-15, -5, 5].map((by) => (
              <Button key={by} variant="secondary" className="min-h-[44px] tabular-nums" aria-label={`${by < 0 ? 'Moins' : 'Plus'} ${Math.abs(by)} minutes`} onClick={() => shiftWakeTime(date, by, wokeAt)}>
                {by < 0 ? '−' : '+'} {Math.abs(by)}
              </Button>
            ))}
          </div>
        ) : (
          <button type="button" onClick={() => setCorrecting(true)} className="min-h-[44px] text-sm font-semibold text-primary hover:underline">
            Réveillé plus tôt ?
          </button>
        )}
        <fieldset className="mt-1">
          <legend className="text-sm font-semibold text-text">Tu as bien dormi ? (facultatif)</legend>
          <div className="mt-1.5 grid grid-cols-5 gap-1.5">
            {SLEEP_QUALITIES.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={log.quality === value}
                aria-label={`${value} sur 5 : ${SLEEP_QUALITY_LABELS[value]}`}
                onClick={() => rate(value)}
                className={`flex min-h-[48px] items-center justify-center rounded-control border px-0.5 text-center text-xs font-semibold leading-tight ${
                  log.quality === value ? 'border-primary/40 bg-primary-soft text-primary' : 'border-border text-text hover:bg-surface-sunken'
                }`}
              >
                {SLEEP_QUALITY_LABELS[value]}
              </button>
            ))}
          </div>
        </fieldset>
      </motion.section>
    </div>
  );
}

export function NightScreen() {
  const { goodNight, woken } = useNightScreen();
  return createPortal(
    <>
      {goodNight && <GoodNight />}
      {woken && <Woken key={woken.date + woken.wokeAt} woken={woken} />}
    </>,
    document.body,
  );
}

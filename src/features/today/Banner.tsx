import { useId } from 'react';
import { Link } from 'react-router';
import { motion } from 'framer-motion';
import { itemVariants } from '../../ui/motion';
import { formatWeekdayDate, todayLocal } from '../../lib/dates';
import { useDevicePrefs } from '../../lib/devicePrefs';
import { capitalizeFirst } from '../../lib/text';
import { ProgressBar } from '../../ui/ProgressBar';
import { GreetingText } from './GreetingText';
import { greetingClass } from './greetingClass';
import { greeting } from './today';

/** Hills under a low sun, in the colors of the palette: far from the text, and hidden on a phone. */
function BannerArt() {
  return (
    <svg
      viewBox="0 0 420 176"
      preserveAspectRatio="xMaxYMax slice"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-[42%] max-w-[30rem] opacity-[0.35] [mask-image:linear-gradient(to_right,transparent,black_45%)] sm:block"
    >
      <circle cx="318" cy="84" r="34" className="fill-primary" opacity="0.5" />
      <circle cx="318" cy="84" r="52" className="stroke-primary" strokeWidth="1.5" strokeDasharray="2 7" strokeLinecap="round" />
      <path d="M0 150c60-46 112-52 168-26 50 23 88 10 128-14 46-27 88-24 124-4v70H0z" className="fill-primary" opacity="0.35" />
      <path d="M0 176c70-40 140-44 206-22 74 24 138 16 214-22v44z" className="fill-primary" opacity="0.65" />
    </svg>
  );
}

type Props = {
  now: Date;
  /** What is done today, once there are habits (M30): the line then counts, and the bar fills. */
  progress?: { done: number; total: number };
  /** The opening animation is playing: its own copy of the greeting is on screen, over this one. */
  covered?: boolean;
};

/** First block of Aujourd'hui: the date, the greeting and the line of the day. */
export function Banner({ now, progress, covered = false }: Props) {
  const titleId = useId();
  const firstName = useDevicePrefs((state) => state.firstName);
  const setFirstName = useDevicePrefs((state) => state.setFirstName);
  const text = greeting(now, firstName);
  const ratio = progress && progress.total > 0 ? progress.done / progress.total : 0;
  return (
    <motion.section
      variants={itemVariants}
      data-banner
      aria-labelledby={titleId}
      className="theme-dark-island relative flex min-h-[148px] flex-col justify-center overflow-hidden rounded-[1.75rem] border border-[color:var(--hero-edge)] bg-gradient-hero p-5 shadow-pop sm:min-h-[176px] sm:p-8"
    >
      <BannerArt />
      <div className="relative">
        <p className="text-sm font-medium text-muted">{capitalizeFirst(formatWeekdayDate(todayLocal(now)))}</p>
        <h1 id={titleId} data-greeting title={text} className={`mt-1 ${greetingClass}`} style={covered ? { opacity: 0 } : undefined}>
          <GreetingText text={text} />
        </h1>
        {progress ? (
          <div className="mt-2 max-w-md">
            <p className="flex items-baseline justify-between gap-3 text-sm text-text">
              <span>
                {progress.done} faite{progress.done > 1 ? 's' : ''} sur {progress.total} aujourd’hui
              </span>
              <span className="font-semibold tabular-nums">{Math.round(ratio * 100)} %</span>
            </p>
            <ProgressBar className="mt-2 h-2" value={ratio} label="Ta journée" />
          </div>
        ) : (
          <p className="mt-2 text-sm text-text">Ta journée se remplira ici.</p>
        )}
        {firstName === null && (
          <p className="-mb-2.5 mt-1 flex flex-wrap items-center gap-x-5 text-sm">
            <Link to="/parametres#prenom" className="inline-flex min-h-[44px] items-center font-semibold text-primary hover:underline">
              Ajouter ton prénom
            </Link>
            <button type="button" onClick={() => setFirstName('')} className="inline-flex min-h-[44px] items-center text-muted hover:text-text">
              Non merci
            </button>
          </p>
        )}
      </div>
    </motion.section>
  );
}

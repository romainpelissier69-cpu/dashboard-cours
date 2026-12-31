// Illustrations of the other tabs to come (V4), loaded with the « Bientôt » screen.
import { LifeArt, type LifeArtProps } from './lifeArt';

/** Health: a heart and its beat. */
export function HealthArt(props: LifeArtProps) {
  return (
    <LifeArt {...props}>
      <path d="M80 96C59 80 47 69 47 53a16 16 0 0 1 33-6 16 16 0 0 1 33 6c0 16-12 27-33 43z" className="fill-accent stroke-accent-strong" />
      <path d="M40 66h23l6-12 9 23 7-15 4 4h31" className="stroke-primary" />
    </LifeArt>
  );
}

/** Money: a wallet and a coin going in. */
export function MoneyArt(props: LifeArtProps) {
  return (
    <LifeArt {...props}>
      <circle cx="74" cy="33" r="10" className="stroke-accent-strong" />
      <path d="M74 29v8" className="stroke-accent-strong" />
      <path d="M54 50h50a7 7 0 0 1 7 7v32a7 7 0 0 1-7 7H54a7 7 0 0 1-7-7V57a7 7 0 0 1 7-7z" className="stroke-primary" />
      <path d="M56 58h30" className="stroke-primary" opacity="0.6" />
      <path d="M115 66H98a7 7 0 0 0 0 14h17z" className="fill-primary-soft stroke-primary" />
      <path d="M99 73h.01" className="stroke-primary" />
    </LifeArt>
  );
}

/** Goals: an arrow in the middle of its target. */
export function GoalsArt(props: LifeArtProps) {
  return (
    <LifeArt {...props}>
      <circle cx="76" cy="66" r="31" className="stroke-primary" />
      <circle cx="76" cy="66" r="19" className="stroke-primary" opacity="0.7" />
      <circle cx="76" cy="66" r="8" className="fill-accent stroke-accent-strong" />
      <path d="M76 66l30-30" className="stroke-accent-strong" />
      <path d="M103 39v-9l9-8v9h9l-9 8z" className="stroke-accent-strong" />
    </LifeArt>
  );
}

/** Journal: an open notebook, its ribbon, a few lines. */
export function JournalArt(props: LifeArtProps) {
  return (
    <LifeArt {...props}>
      <path d="M80 42c-9-7-21-9-36-7v52c15-2 27 0 36 7 9-7 21-9 36-7V35c-15-2-27 0-36 7z" className="stroke-primary" />
      <path d="M80 42v52" className="stroke-primary" />
      <path d="M53 48c6 0 12 1 17 4M53 58c6 0 12 1 17 4M53 68c6 0 12 1 17 4" className="stroke-muted" opacity="0.6" />
      <path d="M93 38v24l6-5 6 5V36c-4 0-8 1-12 2z" className="fill-accent stroke-accent-strong" />
    </LifeArt>
  );
}

// Illustrations of the life tabs that Aujourd'hui also shows in its small tiles (V4). Same hand as
// illustrations.tsx: 2 px round strokes, palette colors, one filled area. `--art-stroke` thickens the lines when
// the drawing is small.
import type { ReactNode } from 'react';
import { Art, Halo, type ArtProps } from './illustrations';

export type LifeArtProps = ArtProps & {
  /** Small tile: no halo, the drawing fills the frame. */
  compact?: boolean;
};

export function LifeArt({ compact = false, children, ...props }: LifeArtProps & { children: ReactNode }) {
  return (
    <Art {...(compact ? { viewBox: '38 20 84 84' } : {})} {...props}>
      {!compact && <Halo />}
      <g style={{ strokeWidth: 'var(--art-stroke, 2)' }}>{children}</g>
    </Art>
  );
}

/** Habits: a sprout growing in its pot, one tick on the pot. */
export function HabitsArt(props: LifeArtProps) {
  return (
    <LifeArt {...props}>
      <path d="M80 72V48" className="stroke-success" />
      <path d="M80 62c-1-13-10-19-24-18 0 12 9 20 24 18z" className="stroke-success" />
      <path d="M80 50c1-14 11-21 26-19 0 13-10 21-26 19z" className="stroke-success" />
      <path d="M58 72h44l-4 22a5 5 0 0 1-5 4H67a5 5 0 0 1-5-4z" className="fill-primary-soft stroke-primary" />
      <path d="M73 85l5 5 9-10" className="stroke-primary" />
    </LifeArt>
  );
}

/** Sport: a dumbbell on the floor. */
export function SportArt(props: LifeArtProps) {
  return (
    <LifeArt {...props}>
      <path d="M70 62h20M44 62h5M111 62h5" className="stroke-primary" />
      <rect x="59" y="40" width="11" height="44" rx="5" className="fill-primary-soft stroke-primary" />
      <rect x="90" y="40" width="11" height="44" rx="5" className="fill-primary-soft stroke-primary" />
      <path d="M59 48h-5a5 5 0 0 0-5 5v18a5 5 0 0 0 5 5h5M101 48h5a5 5 0 0 1 5 5v18a5 5 0 0 1-5 5h-5" className="stroke-primary" />
      <path d="M52 96h56" className="stroke-muted" opacity="0.6" />
      <path d="M70 30l4-6M80 28v-7M90 30l-4-6" className="stroke-accent-strong" />
    </LifeArt>
  );
}

/** Taking care of oneself: a flower opening, two leaves. */
export function SelfCareArt(props: LifeArtProps) {
  return (
    <LifeArt {...props}>
      <path d="M80 62v36" className="stroke-success" />
      <path d="M80 88c-3-9-11-12-20-10 1 9 9 13 20 10zM80 82c3-8 10-11 19-9-1 8-9 12-19 9z" className="stroke-success" />
      <g className="stroke-accent-strong">
        <path d="M80 41c-7-6-7-14 0-19 7 5 7 13 0 19z" />
        <path d="M75 45c-9 1-15-4-15-12 8-2 14 3 15 12zM85 45c9 1 15-4 15-12-8-2-14 3-15 12z" />
        <path d="M74 51c-6 7-14 7-19 1 5-7 13-7 19-1zM86 51c6 7 14 7 19 1-5-7-13-7-19-1z" />
      </g>
      <circle cx="80" cy="50" r="8" className="fill-accent stroke-accent-strong" />
    </LifeArt>
  );
}

/** Home: a small house, its door open on the light. */
export function HouseArt(props: LifeArtProps) {
  return (
    <LifeArt {...props}>
      <path d="M94 38v-9h8v16" className="stroke-primary" />
      <path d="M46 62l34-30 34 30" className="stroke-primary" />
      <path d="M55 55v37a5 5 0 0 0 5 5h40a5 5 0 0 0 5-5V55" className="stroke-primary" />
      <path d="M71 97V78a9 9 0 0 1 18 0v19z" className="fill-accent stroke-accent-strong" />
      <circle cx="80" cy="54" r="5" className="stroke-primary" />
      <path d="M42 97h13M105 97h13" className="stroke-muted" opacity="0.6" />
    </LifeArt>
  );
}

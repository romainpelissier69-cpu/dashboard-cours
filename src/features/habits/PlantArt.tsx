// The small plant of a habit (P2-M30): a sprout while it is to do, a flower once it is done. Three flowers drawn for
// the app; a habit always keeps the same one. Painted with the colors of the palette.
import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { motionTokens } from '../../ui/tokens';
import { flowerOf } from './labels';

const turn = (count: number, draw: (angle: number) => ReactNode) => Array.from({ length: count }, (_, i) => draw((360 / count) * i));

/** Petals around (0, 0), and the middle of the flower. */
const FLOWERS = [
  // A daisy: eight thin petals.
  <g key="daisy">
    <g className="fill-primary-soft stroke-primary">{turn(8, (angle) => <ellipse key={angle} cy="-7.4" rx="2.3" ry="4.2" transform={`rotate(${angle})`} />)}</g>
    <circle r="3.4" className="fill-accent-strong" />
  </g>,
  // Five round petals.
  <g key="round">
    <g className="fill-accent stroke-accent-strong">{turn(5, (angle) => <circle key={angle} cy="-6" r="4.3" transform={`rotate(${angle})`} />)}</g>
    <circle r="3" className="fill-primary" />
  </g>,
  // Six pointed petals, like a star.
  <g key="star">
    <g className="fill-success-soft stroke-success">{turn(6, (angle) => <path key={angle} d="M0-1.5c-4-3-3.6-7.5 0-10.5 3.6 3 4 7.5 0 10.5z" transform={`rotate(${angle})`} />)}</g>
    <circle r="3" className="fill-primary" />
  </g>,
];

export function PlantArt({ id, open, className = '' }: { id: string; open: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 40 40" width="40" height="40" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-plant={open ? 'fleur' : 'pousse'} className={className}>
      <path d="M20 37V19" className="stroke-success" />
      <path d="M20 33c-1.2-4.4-4.6-6.4-9-5.6.4 4.4 4.4 6.6 9 5.6zM20 30c1.2-4.4 4.6-6.4 9-5.6-.4 4.4-4.4 6.6-9 5.6z" className="stroke-success" />
      {/* Closed: two young leaves at the top of the stem. */}
      <motion.path
        d="M20 20c-.4-4-2.8-6-6-6 0 3.8 2.4 6 6 6zM20 20c.4-4 2.8-6 6-6 0 3.8-2.4 6-6 6z"
        className="stroke-success"
        initial={false}
        animate={{ opacity: open ? 0 : 1 }}
        transition={{ duration: motionTokens.fast }}
      />
      <g transform="translate(20 14)">
        <motion.g
          style={{ transformBox: 'view-box', transformOrigin: '0px 0px' }}
          initial={false}
          animate={open ? { opacity: 1, scale: 1, rotate: 0 } : { opacity: 0, scale: 0, rotate: -50 }}
          transition={open ? { duration: 0.45, ease: motionTokens.easeOut } : { duration: motionTokens.fast }}
        >
          {FLOWERS[flowerOf(id)]}
        </motion.g>
      </g>
    </svg>
  );
}

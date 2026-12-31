// Small hand-drawn SVG illustrations (conception §9). Geometric line art painted with the theme tokens,
// so they work in both themes. Purely decorative: always hidden from screen readers.
import type { SVGProps } from 'react';

export type ArtProps = SVGProps<SVGSVGElement>;

export function Art({ children, viewBox = '0 0 160 120', className = 'h-28 w-auto', ...rest }: ArtProps) {
  return (
    <svg viewBox={viewBox} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className={className} {...rest}>
      {children}
    </svg>
  );
}

/** Halo and orbit lines common to the illustrations. */
export function Halo() {
  return (
    <>
      <circle cx="80" cy="62" r="50" className="fill-primary-soft" opacity="0.55" />
      <circle cx="80" cy="62" r="56" className="stroke-primary" strokeWidth="1" strokeDasharray="2 6" opacity="0.45" />
    </>
  );
}

/** No fiche yet: a small stack of cards. */
export function FichesArt(props: ArtProps) {
  return (
    <Art {...props}>
      <Halo />
      <rect x="52" y="30" width="56" height="70" rx="9" className="fill-surface stroke-border-strong" strokeWidth="1.5" transform="rotate(-8 80 65)" />
      <rect x="54" y="26" width="56" height="70" rx="9" className="fill-surface-raised stroke-primary" strokeWidth="2" />
      <path d="M64 42h26M64 52h36M64 62h30M64 72h18" className="stroke-muted" strokeWidth="2.5" opacity="0.6" />
      <circle cx="104" cy="88" r="11" className="fill-primary" />
      <path d="M99 88l3.5 3.5L109 85" className="stroke-primary-foreground" strokeWidth="2.5" />
      <path d="M118 30l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" className="fill-accent-strong" />
    </Art>
  );
}

/** No deadline: a calendar page with a flag. */
export function DeadlinesArt(props: ArtProps) {
  return (
    <Art {...props}>
      <Halo />
      <rect x="46" y="32" width="68" height="64" rx="10" className="fill-surface-raised stroke-primary" strokeWidth="2" />
      <path d="M46 48h68" className="stroke-primary" strokeWidth="2" />
      <path d="M62 26v12M98 26v12" className="stroke-primary" strokeWidth="3" />
      <g className="fill-border-strong" opacity="0.7">
        <circle cx="60" cy="60" r="3" />
        <circle cx="74" cy="60" r="3" />
        <circle cx="88" cy="60" r="3" />
        <circle cx="60" cy="74" r="3" />
        <circle cx="74" cy="74" r="3" />
        <circle cx="60" cy="86" r="3" />
      </g>
      <path d="M92 70v22" className="stroke-accent-strong" strokeWidth="2.5" />
      <path d="M92 70h14l-4 5 4 5H92" className="fill-accent stroke-accent-strong" strokeWidth="2" />
    </Art>
  );
}

/** Free day: a sun rising over calm lines. */
export function FreeDayArt(props: ArtProps) {
  return (
    <Art {...props}>
      <Halo />
      <circle cx="80" cy="66" r="20" className="fill-accent stroke-accent-strong" strokeWidth="2" />
      <path d="M80 34v-8M56 44l-6-6M104 44l6-6M48 66h-8M120 66h-8" className="stroke-accent-strong" strokeWidth="2.5" />
      <path d="M36 72h88" className="stroke-primary" strokeWidth="2.5" />
      <path d="M48 82h64M62 92h36" className="stroke-primary" strokeWidth="2.5" opacity="0.5" />
    </Art>
  );
}

/** Nothing found with the current filters: a magnifier over a dotted path. */
export function NoResultsArt(props: ArtProps) {
  return (
    <Art {...props}>
      <Halo />
      <path d="M34 92c18-10 30 6 46-4s28-22 46-10" className="stroke-border-strong" strokeWidth="2" strokeDasharray="1 7" />
      <circle cx="76" cy="56" r="20" className="fill-surface-raised stroke-primary" strokeWidth="3" />
      <path d="M91 71l15 15" className="stroke-primary" strokeWidth="5" />
      <path d="M68 56h16" className="stroke-muted" strokeWidth="3" opacity="0.6" />
    </Art>
  );
}

/** Import: a document sliding into a tray. */
export function ImportArt(props: ArtProps) {
  return (
    <Art {...props}>
      <Halo />
      <path d="M60 22h30l14 14v40a6 6 0 0 1-6 6H60a6 6 0 0 1-6-6V28a6 6 0 0 1 6-6z" className="fill-surface-raised stroke-primary" strokeWidth="2" />
      <path d="M90 22v14h14" className="stroke-primary" strokeWidth="2" />
      <path d="M64 46h24M64 56h30M64 66h18" className="stroke-muted" strokeWidth="2.5" opacity="0.6" />
      <path d="M40 84h20l6 10h28l6-10h20v14a6 6 0 0 1-6 6H46a6 6 0 0 1-6-6z" className="fill-primary-soft stroke-primary" strokeWidth="2" />
      <path d="M80 70v14m-6-6l6 6 6-6" className="stroke-accent-strong" strokeWidth="2.5" />
    </Art>
  );
}

/** Missing page or element: a compass pointing nowhere. */
export function NotFoundArt(props: ArtProps) {
  return (
    <Art {...props}>
      <Halo />
      <circle cx="80" cy="62" r="30" className="fill-surface-raised stroke-primary" strokeWidth="2.5" />
      <path d="M80 36v6M80 82v6M54 62h6M100 62h6" className="stroke-primary" strokeWidth="2" opacity="0.6" />
      <path d="M92 48l-8 18-16 8 8-18z" className="fill-accent stroke-accent-strong" strokeWidth="2" />
      <circle cx="80" cy="62" r="3" className="fill-primary" />
    </Art>
  );
}

/** Abstract shapes of the welcome banner (orbits, arcs, dots). */
export function HeroArt(props: ArtProps) {
  return (
    <Art viewBox="0 0 320 200" className="h-full w-auto" {...props}>
      <circle cx="230" cy="96" r="92" stroke="white" strokeOpacity="0.08" strokeWidth="1.5" />
      <circle cx="230" cy="96" r="64" stroke="white" strokeOpacity="0.12" strokeWidth="1.5" strokeDasharray="3 7" />
      <path d="M150 170a92 92 0 0 1 156-118" className="stroke-primary" strokeWidth="3" strokeOpacity="0.8" />
      <path d="M190 40a64 64 0 0 1 96 46" className="stroke-accent-strong" strokeWidth="3" strokeOpacity="0.85" />
      <circle cx="230" cy="96" r="26" className="fill-primary" fillOpacity="0.16" />
      <circle cx="230" cy="96" r="9" className="fill-primary" fillOpacity="0.9" />
      <circle cx="306" cy="52" r="5" className="fill-accent-strong" />
      <circle cx="166" cy="164" r="4" className="fill-primary-strong" />
      <circle cx="286" cy="86" r="3" fill="white" fillOpacity="0.6" />
      <path d="M118 44l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="white" fillOpacity="0.5" />
    </Art>
  );
}

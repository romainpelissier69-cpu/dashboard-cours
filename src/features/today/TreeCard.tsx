import { TreeDeciduous } from 'lucide-react';
import { Card } from '../../ui/Card';
import { bodyClass, CardTitle } from './cardParts';

/** A tree with two branches and three round clusters of leaves. Each part is a named group: M33 will move them. */
export function TreeArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 160" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className={className}>
      <g id="ground">
        <path d="M22 146c30-11 58-14 88-14s60 4 88 14" className="stroke-success" opacity="0.55" />
        <path d="M52 146c16-5 34-8 58-8s44 3 60 8z" className="fill-success-soft" />
        <path d="M58 137l-3-7M63 136l1-8M158 137l3-6M152 135l-1-7M176 141l4-6" className="stroke-success" opacity="0.8" />
      </g>
      <g id="trunk">
        <path
          d="M101 139c4-14 5-27 3-40-2-9-9-16-19-21l3-5c9 3 16 8 20 14 0-9 0-17-1-26h7c0 10 0 19 1 28 4-8 11-14 21-18l3 5c-11 5-18 13-20 24-2 14 0 26 5 39z"
          className="fill-warning-soft stroke-warning"
        />
        <path d="M110 131c1-9 1-18 0-27" className="stroke-warning" opacity="0.55" />
      </g>
      <g id="crown-left">
        <path
          d="M83 83c-7 5-17 4-22-2-9 2-18-4-18-13-6-5-6-14 1-18 0-9 9-15 17-12 6-6 17-5 21 2 9 0 14 8 11 16 5 7 2 16-6 18 0 4-1 7-4 9z"
          className="fill-success-soft stroke-success"
        />
        <path d="M52 63c1-5 5-8 10-8M70 72c4 0 7-2 9-5" className="stroke-success" opacity="0.6" />
      </g>
      <g id="crown-right">
        <path
          d="M139 81c6 6 17 6 22 0 9 2 18-3 18-12 7-5 7-14 0-18 1-9-8-15-16-13-5-6-16-6-21 1-9-1-15 7-12 15-6 6-4 16 4 18 0 4 2 7 5 9z"
          className="fill-success-soft stroke-success"
        />
        <path d="M146 60c1-4 5-7 9-7M162 71c4-1 7-3 8-7" className="stroke-success" opacity="0.6" />
      </g>
      <g id="crown-top">
        <path
          d="M91 62c-9 1-16-6-15-14-7-5-7-15 0-19 0-10 10-16 19-12 6-8 21-9 27-1 10-3 19 4 18 13 7 5 6 15-1 19 1 9-7 15-15 14-7 7-26 7-33 0z"
          className="fill-success-soft stroke-success"
        />
        <path d="M88 45c1-6 6-10 12-9M106 25c4-3 10-3 13 0M122 47c5 0 9-3 11-7" className="stroke-success" opacity="0.6" />
      </g>
    </svg>
  );
}

/** Place of the tree (M33 brings it to life). */
export function TreeCard() {
  return (
    <Card flush aria-labelledby="tree-title" className={`flex flex-col ${bodyClass}`}>
      <CardTitle id="tree-title" icon={TreeDeciduous}>
        Mon arbre
      </CardTitle>
      <div className="flex flex-1 flex-col items-center justify-center gap-2 pt-2 text-center">
        <TreeArt className="h-auto w-[220px] max-w-full" />
        <p className="text-caption text-muted">Il grandira avec toi.</p>
      </div>
    </Card>
  );
}

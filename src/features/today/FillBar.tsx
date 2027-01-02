import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Check, ChevronRight } from 'lucide-react';
import { Card } from '../../ui/Card';
import { COMPACT_QUERY, useMediaQuery } from '../../ui/useMediaQuery';
import type { TodayAction, TodayItem } from './today';

const MAX_PILLS = 4;

/** A small flower: this is a moment for oneself, not a list of chores. */
function FlowerArt() {
  return (
    <svg viewBox="0 0 36 36" width="36" height="36" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d="M18 20v13" className="stroke-success" />
      <path d="M18 30c-1-4-4-6-8-5 0 4 4 6 8 5zM18 27c1-3 4-5 8-4 0 3-4 5-8 4z" className="stroke-success" />
      <g className="stroke-accent-strong">
        {[0, 72, 144, 216, 288].map((angle) => (
          <path key={angle} d="M18 10.5c-3.2-2.5-3.2-6 0-8.5 3.2 2.5 3.2 6 0 8.5z" transform={`rotate(${angle} 18 13)`} />
        ))}
      </g>
      <circle cx="18" cy="13" r="3.2" className="fill-accent stroke-accent-strong" />
    </svg>
  );
}

type Run = (action: Exclude<TodayAction, { kind: 'link' }>, item: TodayItem) => void;

function ActionLink({ item, onAction, className, children, label }: { item: TodayItem; onAction: Run; className: string; children: ReactNode; label?: string }) {
  const { action } = item;
  if (action.kind === 'link') {
    return (
      <Link to={action.to} className={className} aria-label={label}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" onClick={() => onAction(action, item)} className={className} aria-haspopup={action.kind === 'dialog' ? 'dialog' : undefined} aria-label={label}>
      {children}
    </button>
  );
}

/** Thin bar under the banner: what is left to fill in today, and the way to the courses. */
export function FillBar({ items, onAction }: { items: TodayItem[]; onAction: Run }) {
  const compact = useMediaQuery(COMPACT_QUERY);
  const left = items.filter((item) => !item.done);
  const next = left[0];
  const more = left.length - MAX_PILLS;

  let state: ReactNode;
  if (items.length === 0) state = 'Rien à remplir pour l’instant.';
  else if (!next)
    state = (
      <span className="inline-flex items-center gap-1 text-text">
        <Check size={14} strokeWidth={3} className="text-success" aria-hidden="true" /> Tout est rempli.
      </span>
    );
  else if (compact) state = left.map((item) => item.label).join(' · ');
  else state = left.length === 1 ? 'Il reste une chose' : `Il reste ${left.length} choses`;

  const heading = (
    <>
      <FlowerArt />
      <span className="min-w-0 flex-1 text-left lg:flex-none">
        <span id="fill-title" role="heading" aria-level={2} className="block text-sm font-semibold text-brand">
          À remplir aujourd’hui
        </span>
        <span className="block truncate text-caption text-muted">{state}</span>
      </span>
    </>
  );

  return (
    <Card
      flush
      aria-labelledby="fill-title"
      className="flex min-h-[64px] flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4 sm:px-5 sm:py-2.5"
    >
      {/* Below 1024 px there is no room for the pills: the whole line opens the first thing left. */}
      {compact && next ? (
        <div className="flex min-w-0 flex-1">
          <ActionLink item={next} onAction={onAction} className="-mx-2 flex min-h-[44px] min-w-0 flex-1 items-center gap-3 rounded-control px-2 hover:bg-surface-sunken/70">
            {heading}
            <span className="sr-only">, commencer par {next.label}</span>
            <ChevronRight size={16} className="shrink-0 text-muted" aria-hidden="true" />
          </ActionLink>
        </div>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {heading}
          {!compact && left.length > 0 && (
            <ul className="ml-3 flex min-w-0 flex-wrap items-center gap-2" aria-label="Ce qu’il reste">
              {left.slice(0, MAX_PILLS).map((item) => (
                <li key={item.id}>
                  <ActionLink
                    item={item}
                    onAction={onAction}
                    className="fx-lift relative inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-surface-sunken px-3 text-sm font-medium text-text after:absolute after:-inset-y-1.5 after:inset-x-0"
                  >
                    <item.icon size={15} className="text-primary" aria-hidden="true" /> {item.label}
                  </ActionLink>
                </li>
              ))}
              {more > 0 && <li className="text-sm font-medium text-muted">+ {more}</li>}
            </ul>
          )}
        </div>
      )}
      <Link
        to="/cours"
        className="btn btn-secondary fx-press fx-icon inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-control border border-border bg-surface-raised px-4 text-sm font-semibold text-text hover:border-border-strong/60 hover:bg-surface-sunken"
      >
        Focus cours <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </Card>
  );
}

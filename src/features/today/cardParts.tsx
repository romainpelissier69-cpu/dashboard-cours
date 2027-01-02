import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';

/** Name of a card of Aujourd'hui, with its icon and sometimes the way to its tab. */
export function CardTitle({ id, icon: Icon, children, to }: { id: string; icon: LucideIcon; children: string; to?: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 id={id} className="flex min-w-0 items-center gap-2 text-heading text-brand">
        <Icon size={18} className="shrink-0 text-primary" aria-hidden="true" />
        <span className="truncate">{children}</span>
      </h2>
      {to && (
        <CardLink to={to} label={`Ouvrir ${children}`} />
      )}
    </div>
  );
}

/** The way from a card to its tab. */
export function CardLink({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      aria-label={label}
      className="fx-icon relative -my-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-muted after:absolute after:-inset-1.5 hover:bg-surface-sunken hover:text-text"
    >
      <ArrowRight size={16} aria-hidden="true" />
    </Link>
  );
}

/** Shared inside of the cards: 16 px on a phone, 20 px elsewhere. */
export const bodyClass = 'p-4 sm:p-5';

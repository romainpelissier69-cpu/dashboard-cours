import { Search } from 'lucide-react';
import type { SearchFilter } from './search';
import { openSearch, shortcutLabel } from './openSearch';

/** Magnifying glass of the phone header. */
export function SearchButton() {
  return (
    <button
      type="button"
      onClick={(e) => openSearch('tout', e.currentTarget)}
      aria-label="Rechercher"
      title="Rechercher"
      aria-haspopup="dialog"
      className="fx-press flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-muted hover:bg-surface-sunken hover:text-text"
    >
      <Search size={19} aria-hidden="true" />
    </button>
  );
}

/**
 * Sidebar of a computer: a small magnifying glass that unrolls into a field under the pointer (V3.1 feedback).
 * The button takes its full width at once and only the drawing is animated (transform, opacity): the parts are
 * placed against the wrapper and ignore the pointer, so the empty space beside the glass never opens it.
 */
export function SidebarSearch({ className = '' }: { className?: string }) {
  const part = 'pointer-events-none absolute transition duration-300 ease-out';
  return (
    <div className={`relative h-11 ${className}`}>
      <button
        type="button"
        onClick={(e) => openSearch('tout', e.currentTarget)}
        aria-label="Rechercher"
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K"
        className="group h-11 w-11 rounded-control text-sm text-muted hover:w-full hover:text-text"
      >
        <span
          className={`${part} inset-0 origin-left scale-x-[0.2] rounded-control border border-border-strong/80 bg-surface-sunken/70 opacity-0 group-hover:scale-x-100 group-hover:opacity-100`}
          aria-hidden="true"
        />
        <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
        <span className={`${part} inset-y-0 left-[2.625rem] right-3 flex -translate-x-2 items-center justify-between opacity-0 group-hover:translate-x-0 group-hover:opacity-100`} aria-hidden="true">
          Rechercher
          <kbd className="rounded-[0.4rem] border border-border px-1.5 py-0.5 font-sans text-[0.65rem] font-semibold">{shortcutLabel()}</kbd>
        </span>
      </button>
    </div>
  );
}

type FieldProps = { label: string; filter?: SearchFilter; className?: string };

/** Looks like a field, opens the search: typing happens in the panel, the same everywhere. */
export function SearchField({ label, filter = 'tout', className = '' }: FieldProps) {
  return (
    <button
      type="button"
      onClick={(e) => openSearch(filter, e.currentTarget)}
      aria-haspopup="dialog"
      className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-control border border-border-strong/80 bg-surface-sunken/70 px-3 text-left text-sm text-muted transition-colors hover:border-border-strong hover:text-text ${className}`}
    >
      <Search size={17} className="shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </button>
  );
}

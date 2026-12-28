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

type FieldProps = { label: string; filter?: SearchFilter; /** Shows the keyboard shortcut (computer). */ withShortcut?: boolean; className?: string };

/** Looks like a field, opens the search: typing happens in the panel, the same everywhere. */
export function SearchField({ label, filter = 'tout', withShortcut = false, className = '' }: FieldProps) {
  return (
    <button
      type="button"
      onClick={(e) => openSearch(filter, e.currentTarget)}
      aria-haspopup="dialog"
      aria-keyshortcuts={withShortcut ? 'Control+K Meta+K' : undefined}
      className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-control border border-border-strong/80 bg-surface-sunken/70 px-3 text-left text-sm text-muted transition-colors hover:border-border-strong hover:text-text ${className}`}
    >
      <Search size={17} className="shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {withShortcut && (
        <kbd className="shrink-0 rounded-[0.4rem] border border-border px-1.5 py-0.5 font-sans text-[0.65rem] font-semibold" aria-hidden="true">
          {shortcutLabel()}
        </kbd>
      )}
    </button>
  );
}

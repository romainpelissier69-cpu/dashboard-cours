import { lazy, Suspense, useCallback, useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { useLocation, useNavigate } from 'react-router';
import { Search } from 'lucide-react';
import { DialogFrame } from '../../ui/DialogFrame';
import { todayLocal } from '../../lib/dates';
import { useAppStore } from '../../store/useAppStore';
import type { SearchFilter } from './search';
import { registerSearch } from './openSearch';

// The frame and its field are always there (the focus cannot wait for a download); the rest is loaded when idle.
const loadResults = () => import('./SearchResults');
const SearchResults = lazy(() => loadResults().then((module) => ({ default: module.SearchResults })));

const FILTERS: { id: SearchFilter; label: string }[] = [
  { id: 'tout', label: 'Tout' },
  { id: 'cours', label: 'Cours' },
  { id: 'dates', label: 'Dates' },
];

/** Lets the results answer the arrows and Enter typed in the field; true when the key was used. */
export type KeyHandler = (key: string) => boolean;

type OpenState = { filter: SearchFilter; from: HTMLElement | null };

const isSearchEntry = (state: unknown) => typeof state === 'object' && state !== null && (state as { search?: unknown }).search === true;

/**
 * The search of the app (P2-M27), one for every entry point. Opening adds a step to the history, so « Retour » closes
 * it; a result takes the place of that step, so « Retour » goes back to the screen the search was opened from.
 */
export function SearchHost() {
  const [open, setOpen] = useState<OpenState | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const live = useRef({ open, location, navigate });
  useEffect(() => {
    live.current = { open, location, navigate };
  });

  const show = useCallback((filter: SearchFilter, from: HTMLElement | null) => {
    const { open: already, location: here, navigate: go } = live.current;
    if (already) {
      inputRef.current?.focus();
      return;
    }
    // Rendered at once, then focused: everything happens inside the tap, or the iPhone keeps its keyboard closed.
    flushSync(() => setOpen({ filter, from }));
    inputRef.current?.focus();
    go({ pathname: here.pathname, search: here.search }, { state: { ...(here.state as object | null), search: true } });
  }, []);

  useEffect(() => registerSearch(show), [show]);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      // Not over a question waiting for an answer.
      if (!live.current.open && document.querySelector('[aria-modal="true"]')) return;
      show('tout', document.activeElement instanceof HTMLElement ? document.activeElement : null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [show]);

  // « Retour » of the browser (or the choice of a result) leaves the step of the search: the panel closes.
  const onSearchEntry = useRef(false);
  useEffect(() => {
    if (!isSearchEntry(location.state)) {
      if (onSearchEntry.current) setOpen(null);
      onSearchEntry.current = false;
    } else if (live.current.open) {
      onSearchEntry.current = true;
    } else {
      // A reload or « Suivant » on that step: it becomes an ordinary one.
      const { search: _search, ...state } = location.state as Record<string, unknown>;
      void _search;
      live.current.navigate({ pathname: location.pathname, search: location.search }, { replace: true, state });
    }
  }, [location]);

  // Everything the panel needs, ready before the first search and without slowing the start of the app.
  useEffect(() => {
    const prepare = () => {
      void loadResults().catch(() => undefined);
      void import('./search').then((module) => module.getIndex(useAppStore.getState(), todayLocal())).catch(() => undefined);
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(prepare, { timeout: 5000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = window.setTimeout(prepare, 2000);
    return () => window.clearTimeout(timer);
  }, []);

  if (!open) return null;
  return (
    <SearchPanel
      initialFilter={open.filter}
      from={open.from}
      inputRef={inputRef}
      onClose={() => {
        setOpen(null);
        if (onSearchEntry.current) navigate(-1);
        onSearchEntry.current = false;
      }}
      onChoose={(to) => {
        navigate(to, { replace: true });
        window.scrollTo(0, 0);
        document.getElementById('contenu')?.focus({ preventScroll: true });
      }}
    />
  );
}

type PanelProps = {
  initialFilter: SearchFilter;
  from: HTMLElement | null;
  inputRef: RefObject<HTMLInputElement>;
  onClose: () => void;
  onChoose: (to: string) => void;
};

function SearchPanel({ initialFilter, from, inputRef, onClose, onChoose }: PanelProps) {
  const [text, setText] = useState('');
  const [filter, setFilter] = useState(initialFilter);
  const [activeId, setActiveId] = useState<string | undefined>();
  const panelRef = useRef<HTMLDivElement>(null);
  const keys = useRef<KeyHandler | null>(null);
  const closeRef = useRef(onClose);
  /** A result was chosen: the focus goes to the new screen, not back to the button. */
  const chosen = useRef(false);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) closeRef.current();
    };
    // Escape works wherever the focus is.
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      closeRef.current();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
      if (!chosen.current && from && document.contains(from)) from.focus({ preventScroll: true });
    };
  }, [from]);

  function choose(to: string) {
    chosen.current = true;
    onChoose(to);
  }

  /** Tab stays inside the panel. */
  function trap(event: KeyboardEvent) {
    if (event.key !== 'Tab') return;
    const items = [...(panelRef.current?.querySelectorAll<HTMLElement>('input, button') ?? [])];
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  return createPortal(
    <DialogFrame ref={panelRef} role="dialog" layout="screen" labelledBy="search-title">
      <div className="flex min-h-0 flex-1 flex-col pt-[env(safe-area-inset-top)]" onKeyDown={trap}>
        <h2 id="search-title" className="sr-only">
          Rechercher
        </h2>
        <div className="flex items-center gap-2 border-b border-border px-3 py-2 sm:px-4">
          <Search size={19} className="shrink-0 text-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-label="Rechercher"
            aria-expanded="true"
            aria-controls="search-results"
            aria-activedescendant={activeId}
            aria-autocomplete="list"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            placeholder="Fiche, chapitre, devoir…"
            className="min-h-[44px] min-w-0 flex-1 bg-transparent text-base text-text outline-none placeholder:text-muted"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key) && !e.nativeEvent.isComposing && keys.current?.(e.key)) e.preventDefault();
            }}
          />
          <button type="button" onClick={onClose} className="min-h-[44px] shrink-0 rounded-control px-2.5 text-sm font-semibold text-primary hover:bg-surface-sunken">
            Fermer
          </button>
        </div>
        <div role="group" aria-label="Chercher dans" className="flex gap-2 px-3 pt-3 sm:px-4">
          {FILTERS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
              className={`fx-press min-h-[44px] rounded-full border px-4 text-sm font-semibold sm:min-h-[36px] ${
                filter === id ? 'border-primary/40 bg-primary-soft text-primary' : 'border-border text-muted hover:bg-surface-sunken hover:text-text'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {/* A finger that scrolls the results puts the phone's keyboard away, or it would hide the last ones. */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1.5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 sm:px-2" onTouchMove={() => inputRef.current?.blur()}>
          <Suspense fallback={<p className="px-3 py-4 text-sm text-muted">Chargement…</p>}>
            <SearchResults text={text} filter={filter} onChoose={choose} onFilter={setFilter} onActive={setActiveId} keys={keys} />
          </Suspense>
        </div>
      </div>
    </DialogFrame>,
    document.body,
  );
}

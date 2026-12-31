// `/cartes` (P2-M28, conception §6.6): one card at a time, full screen, made for the thumb. Loaded on demand. Each
// answer is saved at once, so leaving at any time loses nothing.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { motion } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { BookOpen, MoreHorizontal, PauseCircle, Pencil, Undo2, X } from 'lucide-react';
import { Button } from '../../ui/Button';
import { ContextMenu, type MenuItem } from '../../ui/ContextMenu';
import type { Point } from '../../ui/FloatingPanel';
import { preloadMath } from '../../ui/katexLoader';
import { Markdown } from '../../ui/Markdown';
import { APP_NAME } from '../../ui/PageHeader';
import { ProgressBar } from '../../ui/ProgressBar';
import type { ReaderState } from '../../ui/readerReturn';
import { SubjectChip } from '../../ui/SubjectChip';
import { Toaster } from '../../ui/Toaster';
import { motionTokens } from '../../ui/tokens';
import { todayLocal } from '../../lib/dates';
import type { Flashcard } from '../../lib/schemas';
import type { AppData } from '../../store/data';
import { useAppStore } from '../../store/useAppStore';
import { holdSync } from '../account/autoSync';
import { chapterLabel } from '../chapters/chapters';
import { countCardTime, useCardTime } from '../study/autoTime';
import { announceRevised, answerCard, markRevised, restoreReview, suspendCard } from './cardActions';
import { CardForm } from './CardForm';
import { countKnown, readScope, scopeCards, type CardScope } from './cardScope';
import {
  addCards,
  answeredIds,
  cardsLeft,
  giveAnswer,
  MAX_CARD_MS,
  revisedFiches,
  sessionProgress,
  sessionSummary,
  startSession,
  undoAnswer,
  type SessionEntry,
  type SessionState,
} from './cardSession';
import { CardsRequest } from './CardsRequest';
import { countCards, knownText, nextCardsText, withFixedSpaces } from './cardsText';
import { recordPace } from './pace';
import { SessionEnd } from './SessionEnd';
import { SourceDialog } from './SourceDialog';
import { ANSWER_LABELS, ANSWERS, dailyPlan, delayLabel, extraCards, nextBatch, nextReview, type Answer } from './spacing';

/** A second tap this soon was meant for the button that was there before, not for the one that took its place. */
const TAP_GUARD_MS = 250;
/** Formulas are waited for before the first card, but not for ever (first use offline). */
const MATH_TIMEOUT_MS = 2500;

const answerClasses: Record<Answer, string> = {
  pas_su: 'border-danger/40 bg-danger-soft text-danger hover:border-danger',
  moyen: 'border-warning/40 bg-warning-soft text-warning hover:border-warning',
  su: 'border-success/40 bg-success-soft text-success hover:border-success',
};
/** The menu opens under its button, aligned on the right. */
const MENU_WIDTH = 214;

/** Short texts are centered, like on a paper card; lists, tables and long answers read from the left. */
function isShort(text: string): boolean {
  return text.length <= 160 && !/^\s*(?:(?:[-*+]|\d+[.)])\s|\||>|```)/m.test(text);
}

/** What the student chose to revise, in one line. */
function titleOf({ kind, id }: CardScope, data: Pick<AppData, 'deadlines' | 'fiches' | 'chapters' | 'subjects'>): string | undefined {
  if (kind === 'ds') return data.deadlines.find((d) => d.id === id)?.title;
  if (kind === 'fiche') return data.fiches.find((f) => f.id === id)?.title;
  if (kind === 'matiere') return data.subjects.find((s) => s.id === id)?.name;
  const chapter = data.chapters.find((c) => c.id === id);
  return chapter && chapterLabel(chapter);
}

const iconButtonClass =
  'fx-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface-sunken hover:text-text disabled:opacity-35';

/** Time the card has been on the screen, in milliseconds, without the moments the page was hidden (phone locked). */
function useCardClock(card: unknown): () => number {
  const clock = useRef({ since: 0, spent: 0 });
  useEffect(() => {
    const hidden = () => document.visibilityState === 'hidden';
    clock.current = { since: hidden() ? 0 : Date.now(), spent: 0 };
    const onVisibility = () => {
      const { since, spent } = clock.current;
      if (hidden()) clock.current = { since: 0, spent: spent + (since ? Date.now() - since : 0) };
      else if (!since) clock.current = { since: Date.now(), spent };
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [card]);
  return useCallback(() => clock.current.spent + (clock.current.since ? Date.now() - clock.current.since : 0), []);
}

/** Waits for KaTeX and its fonts when a card has a formula, so nothing jumps once the card shows. */
function useMathReady(cards: readonly Flashcard[], session: SessionState): boolean {
  const [ready, setReady] = useState(() => {
    const ids = new Set(session.queue.map((entry) => entry.cardId));
    return !cards.some((card) => ids.has(card.id) && (card.front.includes('$') || card.back.includes('$')));
  });
  useEffect(() => {
    if (ready) return;
    const timeout = window.setTimeout(() => setReady(true), MATH_TIMEOUT_MS);
    void preloadMath().then(() => setReady(true));
    return () => window.clearTimeout(timeout);
  }, [ready]);
  return ready;
}

/**
 * « Plus rien à cocher »: checks the fiches this session revised, when it ends, when leaving and when the page is hidden.
 * One message (« 4 fiches marquées révisées »), whose « Annuler » is respected until the end of the session.
 */
function useRevisedMarks(session: SessionState, over: boolean): void {
  const latest = useRef(session);
  latest.current = session;
  const marks = useRef({ unannounced: [] as string[], refused: new Set<string>() });

  const mark = useCallback((announce: boolean) => {
    const { fiches, cards } = useAppStore.getState();
    const { refused, unannounced } = marks.current;
    const fresh = revisedFiches(fiches, cards, answeredIds(latest.current), todayLocal()).filter((id) => !refused.has(id));
    markRevised(fresh, true);
    unannounced.push(...fresh);
    if (!announce || unannounced.length === 0) return;
    marks.current.unannounced = [];
    announceRevised(unannounced, () => unannounced.forEach((id) => refused.add(id)));
  }, []);

  useEffect(() => {
    if (over) mark(true);
  }, [over, mark]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') mark(false);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      mark(true);
    };
  }, [mark]);
}

/** `/cartes`: the session of the day. `/cartes?ds=<id>` (or `fiche`, `chapitre`, `matiere`): the cards asked for. */
export function CardSessionPage() {
  const { search } = useLocation();
  // Other cards are another session.
  return <CardSession key={search} scope={readScope(search)} />;
}

/** `scope`: cards the student chose, by batches, outside the dose of the day; `null` for the session of the day. */
function CardSession({ scope }: { scope: CardScope | null }) {
  const free = scope !== null;
  const navigate = useNavigate();
  const origin = useLocation().state as (ReaderState & { extra?: boolean }) | null;
  const data = useAppStore(
    useShallow((s) => ({ cards: s.cards, fiches: s.fiches, chapters: s.chapters, deadlines: s.deadlines, subjects: s.subjects })),
  );
  const upsertCard = useAppStore((s) => s.upsertCard);
  const byId = useMemo(() => new Map(data.cards.map((card) => [card.id, card])), [data.cards]);

  const [session, setSession] = useState(() => {
    if (scope) return startSession(nextBatch(scopeCards(scope, data, todayLocal())));
    const { queue } = dailyPlan(data, todayLocal());
    return startSession(queue.length === 0 && origin?.extra ? extraCards(data, todayLocal()) : queue);
  });
  const left = useMemo(() => cardsLeft(session, byId), [session, byId]);
  const entry = left[0];
  const card = entry && byId.get(entry.cardId);

  /** The card whose answer is on the screen: another card always starts on its question. */
  const [shownFor, setShownFor] = useState<SessionEntry | null>(null);
  const shown = entry !== undefined && shownFor === entry;
  const [overlay, setOverlay] = useState<'fiche' | 'form' | null>(null);
  const [menu, setMenu] = useState<Point | null>(null);

  const ready = useMathReady(data.cards, session);
  const clock = useCardClock(entry);
  const over = entry === undefined;
  useRevisedMarks(session, over);
  useCardTime(!over);
  // Last, so that everything above leaves with the answers: one sending for the whole session.
  useEffect(() => (over ? undefined : holdSync()), [over]);

  /** When the buttons at the bottom last changed. */
  const changedAt = useRef(0);
  useEffect(() => {
    changedAt.current = Date.now();
  }, [entry, shown]);
  const guarded = (action: () => void) => () => {
    if (Date.now() - changedAt.current >= TAP_GUARD_MS) action();
  };

  const cardRef = useRef<HTMLElement>(null);
  useEffect(() => {
    // Screen readers read the question, then the answer; the keyboard no longer acts on the previous button.
    if (ready) cardRef.current?.focus({ preventScroll: true });
  }, [entry, shown, ready]);

  useEffect(() => {
    document.title = `Flashcards · ${APP_NAME}`;
  }, []);

  const quit = () => {
    if (origin?.from) navigate(-1);
    else navigate('/cours');
  };

  const answer = (value: Answer) => {
    if (!entry || !card || !shown) return;
    const spentMs = Math.min(clock(), MAX_CARD_MS);
    recordPace(spentMs / 1000, entry.repeat > 0);
    countCardTime(card.subjectId, spentMs);
    setSession(giveAnswer(session, entry, value, card.review, spentMs));
    answerCard(card.id, value, free);
  };

  const undo = () => {
    const back = undoAnswer(session);
    if (!back) return;
    setSession(back.state);
    // Straight to its answer: another button is all that is needed.
    setShownFor(back.state.queue[0] ?? null);
    restoreReview(back.undone.cardId, back.undone.before);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || overlay || menu) return;
      if (event.key === 'Escape') return quit();
      if (event.repeat || !entry) return;
      if (event.key === ' ') {
        // A focused button keeps its own Space.
        if (event.target instanceof Element && event.target.closest('button, a')) return;
        event.preventDefault();
        if (!shown) setShownFor(entry);
        return;
      }
      // By place as well as by character: on a French keyboard the key « 1 » types « & ».
      const digit = /^Digit([123])$/.exec(event.code)?.[1] ?? /^[123]$/.exec(event.key)?.[0];
      if (digit && shown) answer(ANSWERS[Number(digit) - 1]!);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const today = todayLocal();
  const progress = sessionProgress(session, left);
  const subject = data.subjects.find((s) => s.id === card?.subjectId);
  const fiche = data.fiches.find((f) => f.id === card?.ficheId);
  const chapter = data.chapters.find((c) => c.id === card?.chapterId);
  const source = fiche ? { title: fiche.title, contentMd: fiche.contentMd } : chapter ? { title: chapterLabel(chapter), contentMd: chapter.contentMd } : undefined;
  const scopeTitle = scope && titleOf(scope, data);

  const menuItems: MenuItem[] = card
    ? [
        ...(source ? [{ label: fiche ? 'Voir la fiche' : 'Voir le cours', icon: BookOpen, onSelect: () => setOverlay('fiche') }] : []),
        { label: 'Modifier la carte', icon: Pencil, onSelect: () => setOverlay('form') },
        { label: 'Mettre de côté', icon: PauseCircle, onSelect: () => suspendCard(card.id) },
      ]
    : [];

  let body: ReactNode;
  let actions: ReactNode;
  if (entry && card) {
    body = !ready ? (
      <p className="m-auto text-sm text-muted" role="status">
        Chargement…
      </p>
    ) : (
      <motion.section
        key={`${session.answers.length}:${card.id}:${shown ? 'verso' : 'recto'}`}
        ref={cardRef}
        tabIndex={-1}
        aria-label={shown ? 'Réponse' : 'Question'}
        className="surface-card min-h-0 w-full flex-1 overflow-y-auto overscroll-contain rounded-card border border-border bg-surface px-5 py-6 focus:outline-none sm:px-8"
        initial={shown ? { opacity: 0, rotateY: -75 } : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, rotateY: 0, y: 0 }}
        transition={{ duration: shown ? motionTokens.enter : 0.2, ease: motionTokens.easeOut }}
      >
        <div className="flex min-h-full flex-col justify-center">
          {shown && (
            <div className={`mb-4 border-b border-border pb-3 opacity-80 ${isShort(card.front) ? 'text-balance text-center' : ''}`}>
              <Markdown source={withFixedSpaces(card.front)} />
            </div>
          )}
          <div className={isShort(shown ? card.back : card.front) ? 'text-balance text-center' : ''}>
            <Markdown source={withFixedSpaces(shown ? card.back : card.front)} size="card" />
          </div>
        </div>
      </motion.section>
    );
    actions = shown ? (
      ANSWERS.map((value, index) => (
        <button
          key={value}
          type="button"
          onClick={guarded(() => answer(value))}
          className={`fx-press col-span-2 flex h-full touch-manipulation flex-col items-center justify-center rounded-control border-2 px-1 ${answerClasses[value]}`}
        >
          <span className="text-base font-bold sm:text-lg">
            {ANSWER_LABELS[value]}
            <kbd className="ml-2 hidden font-sans text-caption font-semibold opacity-70 md:inline" aria-hidden="true">
              {index + 1}
            </kbd>
          </span>
          <span className="text-caption font-medium">{delayLabel(nextReview(card.review, value, today, free).dueOn, today)}</span>
        </button>
      ))
    ) : (
      <Button size="lg" className="col-span-6 h-full touch-manipulation" onClick={guarded(() => setShownFor(entry))}>
        Voir la réponse
        <kbd className="ml-2 hidden font-sans text-caption font-semibold opacity-80 md:inline" aria-hidden="true">
          Espace
        </kbd>
      </Button>
    );
  } else {
    const last = byId.get(session.answers[session.answers.length - 1]?.cardId ?? '');
    const played = session.answers.length > 0;
    let more: Flashcard[];
    let moreLabel: string;
    if (scope) {
      const cards = scopeCards(scope, data, today);
      more = nextBatch(cards, answeredIds(session), undefined, last);
      moreLabel = more.length > 1 ? `${more.length} suivantes` : 'La suivante';
      body = (
        <SessionEnd
          title={!played ? 'Aucune carte à réviser ici' : more.length > 0 ? 'Lot terminé' : 'Tu as vu toutes les cartes'}
          summary={played ? sessionSummary(session) : undefined}
        >
          {played && (
            <>
              {/* Named first: this is where the whole DS (or fiche) stands, not the count of this session above. */}
              {scopeTitle && <p className="break-words">{scopeTitle}</p>}
              <p className="font-semibold text-text">{`En tout : ${knownText(countKnown(cards))}`}</p>
            </>
          )}
        </SessionEnd>
      );
    } else if (data.cards.length === 0) {
      more = [];
      moreLabel = '';
      body = (
        <SessionEnd title="Pas encore de carte">
          <CardsRequest />
        </SessionEnd>
      );
    } else {
      const plan = dailyPlan(data, today);
      more = plan.queue.length > 0 ? plan.queue : extraCards(data, today, last);
      moreLabel = plan.queue.length > 0 ? `Continuer (${more.length})` : `Encore ${more.length}`;
      body = (
        <SessionEnd
          title={played || plan.done > 0 ? 'C’est fait pour aujourd’hui' : 'Aucune carte à voir aujourd’hui'}
          summary={played ? sessionSummary(session) : undefined}
        >
          {plan.nextOn && <p>{nextCardsText(plan.nextOn, today)}</p>}
        </SessionEnd>
      );
    }
    actions = (
      <>
        {more.length > 0 && (
          <Button variant="secondary" size="lg" className="col-span-3 h-full touch-manipulation" onClick={guarded(() => setSession(addCards(session, more)))}>
            {moreLabel}
          </Button>
        )}
        <Button size="lg" className={`h-full touch-manipulation ${more.length > 0 ? 'col-span-3' : 'col-span-6'}`} onClick={guarded(quit)}>
          Terminer
        </Button>
      </>
    );
  }

  return (
    <div className="card-session fixed inset-0 flex flex-col bg-background">
      <header className="shrink-0 pt-[env(safe-area-inset-top)]">
        <div className="px-safe mx-auto flex w-full max-w-3xl items-center gap-1 py-1.5">
          <button type="button" onClick={quit} aria-label="Quitter la session" title="Quitter (Échap)" className={`${iconButtonClass} -ml-2`}>
            <X size={22} aria-hidden="true" />
          </button>
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            {entry ? (
              <>
                <p className="shrink-0 text-sm font-bold tabular-nums text-brand">
                  {progress.repeats > 0 ? (
                    `Encore ${countCards(progress.repeats)} à revoir`
                  ) : (
                    <>
                      <span className="sr-only">Carte </span>
                      {progress.position} / {progress.total}
                    </>
                  )}
                </p>
                {subject && <SubjectChip color={subject.color}>{subject.name}</SubjectChip>}
              </>
            ) : (
              <p className="text-sm font-bold text-brand">Flashcards</p>
            )}
          </div>
          <button type="button" onClick={undo} disabled={session.answers.length === 0} aria-label="Annuler la dernière réponse" title="Annuler la dernière réponse" className={iconButtonClass}>
            <Undo2 size={20} aria-hidden="true" />
          </button>
          {menuItems.length > 0 && (
            <button
              type="button"
              aria-label="Autres actions"
              aria-haspopup="menu"
              aria-expanded={menu !== null}
              className={`${iconButtonClass} -mr-2`}
              onClick={(event) => {
                const { right, bottom } = event.currentTarget.getBoundingClientRect();
                setMenu({ x: right - MENU_WIDTH, y: bottom + 4 });
              }}
            >
              <MoreHorizontal size={22} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="px-safe mx-auto max-w-3xl">
          <ProgressBar className="h-1" delay={0} label="Avancement de la session" value={progress.total > 0 ? answeredIds(session).size / progress.total : 1} />
        </div>
      </header>

      {/* Pressing anywhere shows the answer; the buttons below never move. */}
      <main
        className="px-safe mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col overflow-y-auto pt-4 [perspective:1200px]"
        onClick={(event) => {
          if (entry && ready && !shown && !(event.target as Element).closest('a, button')) setShownFor(entry);
        }}
      >
        {entry && <h1 className="sr-only">Flashcards</h1>}
        {body}
      </main>
      <div className="px-safe mx-auto w-full max-w-3xl shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
        <div className="grid h-[4.5rem] grid-cols-6 gap-2">{actions}</div>
      </div>

      {menu && <ContextMenu anchor={menu} label="Autres actions" items={menuItems} onClose={() => setMenu(null)} />}
      {overlay === 'fiche' && source && <SourceDialog title={source.title} contentMd={source.contentMd} onClose={() => setOverlay(null)} />}
      {overlay === 'form' && card && (
        <CardForm
          card={card}
          onSave={(next) => {
            upsertCard(next);
            setOverlay(null);
          }}
          onClose={() => setOverlay(null)}
        />
      )}
      <Toaster />
    </div>
  );
}

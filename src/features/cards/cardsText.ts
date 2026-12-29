// Short sentences shared by the home screen, the session and the pages with flashcards (P2-M28). Pure.
import { addDays, formatLongDate } from '../../lib/dates';
import { MAX_CARD_STEP, type Flashcard } from '../../lib/schemas';
import { delayLabel, isDue, isNew } from './spacing';

export function countCards(count: number): string {
  return `${count} carte${count > 1 ? 's' : ''}`;
}

/** « , 12 cartes » after a fiche in the texts for Claude, the ones set aside included; nothing for a fiche without any. */
export function cardCountSuffix(cards: readonly Pick<Flashcard, 'ficheId'>[]): (ficheId: string) => string {
  const counts = new Map<string, number>();
  for (const { ficheId } of cards) if (ficheId !== undefined) counts.set(ficheId, (counts.get(ficheId) ?? 0) + 1);
  return (ficheId) => (counts.has(ficheId) ? `, ${countCards(counts.get(ficheId)!)}` : '');
}

/** « 34 cartes sues sur 60 »: where a DS, a fiche or a subject stands. */
export function knownText({ known, total }: { known: number; total: number }): string {
  return `${known} carte${known > 1 ? 's' : ''} sue${known > 1 ? 's' : ''} sur ${total}`;
}

/** Where a card stands: « jamais vue », « à revoir aujourd’hui », « revient dans 7 jours », « acquise, revient… ». */
export function cardStateText(card: Pick<Flashcard, 'review'>, today: string): string {
  if (isNew(card)) return 'jamais vue';
  if (isDue(card, today)) return 'à revoir aujourd’hui';
  return `${card.review!.step === MAX_CARD_STEP ? 'acquise, ' : ''}revient ${delayLabel(card.review!.dueOn, today)}`;
}

/** « Prochaines cartes demain. », « Prochaines cartes vendredi 2 janvier. »; empty when nothing is planned. */
export function nextCardsText(nextOn: string | undefined, today: string): string {
  if (!nextOn) return '';
  const day = nextOn <= addDays(today, 1) ? 'demain' : formatLongDate(nextOn).replace(/ \d{4}$/, '');
  return `Prochaines cartes ${day}.`;
}

/** Text of a card ready to be laid out: « ? », « : » or « » » never start a line. Formulas stay as they are. */
export function withFixedSpaces(text: string): string {
  const fixed = (part: string) => part.replace(/ (?=[?!:;»])/g, '\u202f').replace(/« /g, '«\u202f');
  return text
    .split('$')
    .map((part, index) => (index % 2 === 0 ? fixed(part) : part))
    .join('$');
}

/** The only line about what waits: grey, without a word of reproach. */
export function postponedText(postponed: number): string {
  return postponed === 1 ? '1 autre attendra demain.' : `${postponed} autres attendront demain.`;
}

/**
 * The request to paste in the Claude project to get flashcards: Claude writes them, the app never does. Same text as
 * the ready-made prompt of `docs/prompts-et-consignes/02-prompts-du-soir.md`.
 */
export const CARDS_REQUEST = `Fais les cartes des chapitres du prochain DS.

1. Lis mon contexte (get_context) : trouve le prochain DS, puis les chapitres et les fiches de son programme.
2. Lis chaque fiche en entier (get_item) : ses cartes sont listées à la suite. N’en refais aucune et ne change jamais leur id.
3. Écris 8 à 15 cartes par fiche dans la collection « cards », en suivant la partie FLASHCARDS de ta consigne : une seule idée par carte, une question précise, une réponse en une ou deux lignes, rien qui ne soit dans la fiche.
4. Enregistre par paquets de 50 cartes au plus, puis dis-moi combien tu en as écrit et ce dont tu doutes.`;

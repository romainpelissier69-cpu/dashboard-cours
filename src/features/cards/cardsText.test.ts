import { describe, expect, it } from 'vitest';
import { nextCardsText, postponedText, withFixedSpaces } from './cardsText';

describe('texts of the flashcards', () => {
  it('says when the next cards come', () => {
    expect(nextCardsText('2026-12-30', '2026-12-29')).toBe('Prochaines cartes demain.');
    expect(nextCardsText('2027-01-01', '2026-12-29')).toBe('Prochaines cartes vendredi 1er janvier.');
    expect(nextCardsText(undefined, '2026-12-29')).toBe('');
  });

  it('agrees in number', () => {
    expect(postponedText(1)).toBe('1 autre attendra demain.');
    expect(postponedText(25)).toBe('25 autres attendront demain.');
  });

  it('keeps the punctuation with its word, and never touches a formula', () => {
    expect(withFixedSpaces('Qui dit « je pense » ?')).toBe('Qui dit «\u202fje pense\u202f»\u202f?');
    expect(withFixedSpaces('Limite de $f : x \\mapsto x ; y$ : ?')).toBe('Limite de $f : x \\mapsto x ; y$\u202f:\u202f?');
  });
});
